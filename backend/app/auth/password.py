import base64
import hashlib
import secrets

from itsdangerous import URLSafeTimedSerializer, SignatureExpired, BadSignature

from app.core.config import settings

_signer = URLSafeTimedSerializer(settings.SESSION_SECRET_KEY, salt="password-reset")

RESET_TOKEN_MAX_AGE = 3600  # 1 hour


def hash_password(password: str) -> str:
    salt = secrets.token_bytes(32)
    key = hashlib.pbkdf2_hmac("sha256", password.encode(), salt, 480_000)
    return base64.b64encode(salt + key).decode()


def verify_password(password: str, hashed: str) -> bool:
    data = base64.b64decode(hashed.encode())
    salt, stored_key = data[:32], data[32:]
    key = hashlib.pbkdf2_hmac("sha256", password.encode(), salt, 480_000)
    return secrets.compare_digest(key, stored_key)


def create_reset_token(email: str) -> str:
    return _signer.dumps(email)


def verify_reset_token(token: str) -> str:
    """Returns email or raises SignatureExpired / BadSignature."""
    return _signer.loads(token, max_age=RESET_TOKEN_MAX_AGE)
