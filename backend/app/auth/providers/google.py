from google.oauth2 import id_token
from google.auth.transport import requests
from fastapi import HTTPException, status

from app.auth.providers.base import AuthProvider, UserInfo
from app.core.config import settings

class GoogleAuthProvider(AuthProvider):
    async def verify_token(self, token: str) -> UserInfo:
        try:
            # Verifica l'id_token con Google
            idinfo = id_token.verify_oauth2_token(
                token, requests.Request(), settings.GOOGLE_CLIENT_ID
            )

            return UserInfo(
                subject=idinfo["sub"],
                email=idinfo["email"],
                name=idinfo.get("name"),
                picture=idinfo.get("picture"),
            )
        except ValueError as e:
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail=f"Token Google non valido: {str(e)}",
            )
