from typing import Optional
from abc import ABC, abstractmethod
from pydantic import BaseModel

class UserInfo(BaseModel):
    subject: str
    email: str
    name: Optional[str] = None
    picture: Optional[str] = None

class AuthProvider(ABC):
    @abstractmethod
    async def verify_token(self, token: str) -> UserInfo:
        pass
