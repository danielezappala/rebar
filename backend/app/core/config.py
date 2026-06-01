from pydantic import model_validator
from pydantic_settings import BaseSettings, SettingsConfigDict
from typing import List

class Settings(BaseSettings):
    PROJECT_NAME: str = "Scaffolding Gestionale"
    API_V1_STR: str = "/api/v1"
    
    # Database
    POSTGRES_SERVER: str
    POSTGRES_USER: str
    POSTGRES_PASSWORD: str
    POSTGRES_DB: str
    SQLALCHEMY_DATABASE_URI: str | None = None

    @property
    def database_url(self) -> str:
        if self.SQLALCHEMY_DATABASE_URI:
            return self.SQLALCHEMY_DATABASE_URI
        return f"postgresql+asyncpg://{self.POSTGRES_USER}:{self.POSTGRES_PASSWORD}@{self.POSTGRES_SERVER}/{self.POSTGRES_DB}"

    # Redis
    REDIS_HOST: str = "redis"
    REDIS_PORT: int = 6379

    @property
    def redis_url(self) -> str:
        return f"redis://{self.REDIS_HOST}:{self.REDIS_PORT}/0"
    
    # Auth — OIDC (provider-agnostic)
    # Per Google: OIDC_ISSUER=https://accounts.google.com
    # Per Keycloak: OIDC_ISSUER=https://keycloak.example.com/realms/myrealm
    OIDC_ISSUER: str = "https://accounts.google.com"
    OIDC_CLIENT_ID: str | None = None
    OIDC_CLIENT_SECRET: str | None = None
    OIDC_SCOPES: str = "openid email profile"
    OIDC_REDIRECT_URI: str = "http://localhost:8000/api/v1/auth/oidc/callback"

    SESSION_SECRET_KEY: str = "change-me-in-production"

    @property
    def oidc_client(self):
        """Lazy-built OIDCClient singleton."""
        from app.auth.oidc import OIDCClient
        return OIDCClient(
            issuer=self.OIDC_ISSUER,
            client_id=self.OIDC_CLIENT_ID or "",
            client_secret=self.OIDC_CLIENT_SECRET,
            scopes=self.OIDC_SCOPES.split(),
        )
    
    # Seed
    INITIAL_SUPERUSER_EMAIL: str | None = None
    INITIAL_SUPERUSER_NAME: str = "Administrator"

    # Sentry
    SENTRY_DSN: str | None = None
    SENTRY_TRACES_SAMPLE_RATE: float = 0.1

    # App metadata
    APP_VERSION: str = "0.1.0"
    ENVIRONMENT: str = "development"
    FRONTEND_URL: str = "http://localhost:5173"
    LOG_LEVEL: str = "INFO"

    # Storage (S3 / MinIO)
    STORAGE_ENDPOINT_URL: str | None = None          # None = real AWS S3
    STORAGE_ACCESS_KEY: str = "minioadmin"
    STORAGE_SECRET_KEY: str = "minioadmin"
    STORAGE_BUCKET: str = "scaffolding"
    STORAGE_REGION: str = "us-east-1"
    STORAGE_PUBLIC_URL: str | None = None            # public base URL if bucket is public
    # Comma-separated list of allowed MIME types for uploads. Empty = allow all.
    # Example: "application/pdf,image/jpeg,image/png"
    ATTACHMENT_ALLOWED_TYPES: str = ""

    # CORS
    BACKEND_CORS_ORIGINS: List[str] = ["http://localhost:5173"]

    # Email / SMTP
    EMAILS_ENABLED: bool = False
    SMTP_HOST: str = "localhost"
    SMTP_PORT: int = 1025
    SMTP_USER: str | None = None
    SMTP_PASSWORD: str | None = None
    SMTP_FROM: str = "noreply@scaffolding.local"
    SMTP_TLS: bool = False

    @model_validator(mode="after")
    def _require_oidc_client_id(self) -> "Settings":
        if self.ENVIRONMENT not in ("test", "ci") and not self.OIDC_CLIENT_ID:
            raise ValueError(
                "OIDC_CLIENT_ID is not set.\n"
                "Add OIDC_ISSUER, OIDC_CLIENT_ID and OIDC_CLIENT_SECRET to your .env file.\n"
                "See .env.example for instructions."
            )
        return self

    model_config = SettingsConfigDict(case_sensitive=True, env_file=".env", extra="ignore")

settings = Settings()
