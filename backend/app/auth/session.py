import secrets
from datetime import timedelta
from typing import Any, Optional
import json

from redis import Redis
from itsdangerous import URLSafeSerializer, BadSignature

from app.core.config import settings

class SessionManager:
    def __init__(self):
        self.redis = Redis(host=settings.REDIS_HOST, port=settings.REDIS_PORT, db=2)
        self.serializer = URLSafeSerializer(settings.SESSION_SECRET_KEY)
        self.session_ttl = timedelta(days=7)

    def create_session(self, user_id: int) -> str:
        session_id = secrets.token_urlsafe(32)
        session_data = {"user_id": user_id}
        self.redis.setex(
            f"session:{session_id}",
            int(self.session_ttl.total_seconds()),
            json.dumps(session_data)
        )
        return self.serializer.dumps(session_id)

    def get_session_data(self, signed_session_id: str) -> Optional[dict]:
        try:
            session_id = self.serializer.loads(signed_session_id)
        except BadSignature:
            return None

        data = self.redis.get(f"session:{session_id}")
        if not data:
            return None
        
        # Refresh TTL on access (sliding window)
        self.redis.expire(f"session:{session_id}", int(self.session_ttl.total_seconds()))
        
        return json.loads(data)

    def delete_session(self, signed_session_id: str):
        try:
            session_id = self.serializer.loads(signed_session_id)
            self.redis.delete(f"session:{session_id}")
        except BadSignature:
            pass

    def store_oidc_state(self, state: str, verifier: str) -> None:
        data = json.dumps({"verifier": verifier})
        self.redis.setex(f"oidc_state:{state}", 300, data)  # 5 min TTL

    def consume_oidc_state(self, state: str) -> Optional[dict]:
        key = f"oidc_state:{state}"
        data = self.redis.get(key)
        if not data:
            return None
        self.redis.delete(key)
        return json.loads(data)

session_manager = SessionManager()
