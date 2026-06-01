"""Provider-agnostic OIDC module.

Supports any OIDC-compliant provider (Google, Keycloak, Auth0, Entra ID…)
by reading the discovery document at {issuer}/.well-known/openid-configuration.

Usage:
    oidc = OIDCClient(settings)
    auth_url, state, verifier = oidc.build_auth_url(redirect_uri)
    token_response = await oidc.exchange_code(code, verifier, redirect_uri)
    user_info = await oidc.validate_id_token(token_response.id_token)
"""
import base64
import hashlib
import logging
import secrets
import time
from typing import Any

import httpx
import jwt
from jwt import PyJWKClient, PyJWKClientError
from pydantic import BaseModel

logger = logging.getLogger(__name__)


class OIDCUserInfo(BaseModel):
    """Normalised identity extracted from any OIDC ID token."""
    issuer: str
    subject: str           # iss + sub = stable identity key
    email: str
    email_verified: bool = False
    name: str | None = None
    picture: str | None = None
    raw_claims: dict = {}


class OIDCTokenResponse(BaseModel):
    id_token: str
    access_token: str
    token_type: str = "Bearer"
    expires_in: int | None = None
    refresh_token: str | None = None


class OIDCDiscovery(BaseModel):
    issuer: str
    authorization_endpoint: str
    token_endpoint: str
    jwks_uri: str
    userinfo_endpoint: str | None = None
    scopes_supported: list[str] = []
    response_types_supported: list[str] = []


# Cache: discovery doc + JWKS client
_discovery_cache: dict[str, tuple[OIDCDiscovery, float]] = {}
_jwks_cache: dict[str, tuple[PyJWKClient, float]] = {}
_CACHE_TTL = 3600  # 1 hour


async def _fetch_discovery(issuer: str) -> OIDCDiscovery:
    now = time.time()
    if issuer in _discovery_cache:
        doc, exp = _discovery_cache[issuer]
        if now < exp:
            return doc

    url = issuer.rstrip("/") + "/.well-known/openid-configuration"
    async with httpx.AsyncClient(timeout=10) as client:
        r = await client.get(url)
        r.raise_for_status()
        data = r.json()

    doc = OIDCDiscovery(**{k: data[k] for k in OIDCDiscovery.model_fields if k in data})
    _discovery_cache[issuer] = (doc, now + _CACHE_TTL)
    logger.info("OIDC discovery loaded for issuer %s", issuer)
    return doc


def _get_jwks_client(jwks_uri: str) -> PyJWKClient:
    now = time.time()
    if jwks_uri in _jwks_cache:
        client, exp = _jwks_cache[jwks_uri]
        if now < exp:
            return client

    client = PyJWKClient(jwks_uri, cache_jwk_set=True, lifespan=_CACHE_TTL)
    _jwks_cache[jwks_uri] = (client, now + _CACHE_TTL)
    return client


# ── PKCE helpers ─────────────────────────────────────────────────────────────

def generate_pkce_pair() -> tuple[str, str]:
    """Return (code_verifier, code_challenge)."""
    verifier = base64.urlsafe_b64encode(secrets.token_bytes(32)).rstrip(b"=").decode()
    digest = hashlib.sha256(verifier.encode()).digest()
    challenge = base64.urlsafe_b64encode(digest).rstrip(b"=").decode()
    return verifier, challenge


def generate_state() -> str:
    return secrets.token_urlsafe(24)


# ── OIDC Client ───────────────────────────────────────────────────────────────

class OIDCClient:
    def __init__(
        self,
        issuer: str,
        client_id: str,
        client_secret: str | None,
        scopes: list[str] | None = None,
    ) -> None:
        self.issuer = issuer
        self.client_id = client_id
        self.client_secret = client_secret
        self.scopes = scopes or ["openid", "email", "profile"]

    async def discovery(self) -> OIDCDiscovery:
        return await _fetch_discovery(self.issuer)

    async def build_auth_url(self, redirect_uri: str) -> tuple[str, str, str]:
        """Return (auth_url, state, code_verifier)."""
        doc = await self.discovery()
        state = generate_state()
        verifier, challenge = generate_pkce_pair()

        params: dict[str, str] = {
            "response_type": "code",
            "client_id": self.client_id,
            "redirect_uri": redirect_uri,
            "scope": " ".join(self.scopes),
            "state": state,
            "code_challenge": challenge,
            "code_challenge_method": "S256",
            "access_type": "offline",  # Google-specific but harmless elsewhere
        }
        query = "&".join(f"{k}={v}" for k, v in params.items())
        return f"{doc.authorization_endpoint}?{query}", state, verifier

    async def exchange_code(
        self,
        code: str,
        code_verifier: str,
        redirect_uri: str,
    ) -> OIDCTokenResponse:
        doc = await self.discovery()
        payload: dict[str, str] = {
            "grant_type": "authorization_code",
            "code": code,
            "redirect_uri": redirect_uri,
            "client_id": self.client_id,
            "code_verifier": code_verifier,
        }
        if self.client_secret:
            payload["client_secret"] = self.client_secret

        async with httpx.AsyncClient(timeout=10) as client:
            r = await client.post(doc.token_endpoint, data=payload)
            r.raise_for_status()
            data = r.json()

        if "error" in data:
            raise ValueError(f"Token exchange error: {data.get('error_description', data['error'])}")

        return OIDCTokenResponse(
            id_token=data["id_token"],
            access_token=data["access_token"],
            token_type=data.get("token_type", "Bearer"),
            expires_in=data.get("expires_in"),
            refresh_token=data.get("refresh_token"),
        )

    async def validate_id_token(self, id_token: str) -> OIDCUserInfo:
        """Validate an ID token via JWKS and return normalised user info."""
        doc = await self.discovery()
        jwks_client = _get_jwks_client(doc.jwks_uri)

        try:
            signing_key = jwks_client.get_signing_key_from_jwt(id_token)
        except PyJWKClientError as e:
            raise ValueError(f"JWKS key fetch failed: {e}")

        try:
            claims: dict[str, Any] = jwt.decode(
                id_token,
                signing_key.key,
                algorithms=["RS256", "ES256"],
                audience=self.client_id,
                issuer=self.issuer,
                options={"verify_exp": True},
            )
        except jwt.ExpiredSignatureError:
            raise ValueError("ID token expired")
        except jwt.InvalidTokenError as e:
            raise ValueError(f"Invalid ID token: {e}")

        email = claims.get("email", "")
        if not email:
            raise ValueError("ID token missing email claim")

        return OIDCUserInfo(
            issuer=claims["iss"],
            subject=claims["sub"],
            email=email,
            email_verified=bool(claims.get("email_verified", False)),
            name=claims.get("name"),
            picture=claims.get("picture"),
            raw_claims=claims,
        )
