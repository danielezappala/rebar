import os
import pytest_asyncio
from httpx import AsyncClient, ASGITransport
from sqlalchemy.ext.asyncio import create_async_engine, async_sessionmaker, AsyncSession
from sqlalchemy.pool import NullPool

TEST_DATABASE_URL = os.getenv(
    "SQLALCHEMY_DATABASE_URI",
    "postgresql+asyncpg://app:app@localhost/app_test",
)


def _patch_global_engine() -> None:
    """Replace the global engine/SessionLocal with NullPool variants pointing at the
    test DB.  This prevents asyncpg connection-pool state leaking across per-test
    event loops and ensures health/system endpoints hit the same test DB."""
    import app.db.base as db_base  # noqa: PLC0415

    db_base.engine = create_async_engine(TEST_DATABASE_URL, poolclass=NullPool)
    db_base.SessionLocal = async_sessionmaker(
        bind=db_base.engine, class_=AsyncSession, expire_on_commit=False
    )


_patch_global_engine()


def _import_all_models():
    import app.models.user   # noqa: F401
    import app.models.rbac   # noqa: F401
    import app.models.audit  # noqa: F401
    import app.models.job    # noqa: F401


@pytest_asyncio.fixture
async def db_session():
    _import_all_models()
    from app.db.base import Base

    engine = create_async_engine(TEST_DATABASE_URL, poolclass=NullPool)
    async with engine.begin() as conn:
        await conn.run_sync(Base.metadata.create_all)

    factory = async_sessionmaker(bind=engine, class_=AsyncSession, expire_on_commit=False)
    async with factory() as session:
        yield session

    async with engine.begin() as conn:
        await conn.run_sync(Base.metadata.drop_all)
    await engine.dispose()


@pytest_asyncio.fixture
async def anon_client():
    from app.main import app
    async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as client:
        yield client


@pytest_asyncio.fixture
async def superuser_client(db_session):
    """Authenticated client with a real DB user (superuser). Endpoints that call
    audit_log use actor_id referencing this user, so FK constraints are satisfied."""
    from app.main import app
    from app.db.base import get_db
    from app.auth.dependencies import get_current_user
    from app.models.user import User

    user = User(email="test@example.com", full_name="Test User", is_active=True, is_superuser=True)
    db_session.add(user)
    await db_session.commit()
    await db_session.refresh(user)

    async def _override_db():
        yield db_session

    async def _override_user():
        return user

    app.dependency_overrides[get_db] = _override_db
    app.dependency_overrides[get_current_user] = _override_user

    try:
        async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as client:
            yield client
    finally:
        app.dependency_overrides.clear()
