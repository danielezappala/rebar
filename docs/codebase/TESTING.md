# TESTING.md — Testing Guide

## Running tests

```bash
# All tests (inside Docker)
make test

# Backend tests only (inside Docker)
docker compose exec backend pytest

# Backend tests locally (outside Docker — requires app_test database)
cd backend
SQLALCHEMY_DATABASE_URI=postgresql+asyncpg://app:app@localhost/app_test pytest -v

# Frontend tests only (inside Docker)
docker compose exec frontend npm test

# Frontend tests locally
cd frontend && npm test

# Frontend watch mode
cd frontend && npm run test:watch
```

---

## Backend tests

### Framework and configuration

- **pytest** with **pytest-asyncio** (`asyncio_mode = "auto"`)
- Test path: `backend/tests/`
- Coverage minimum: 65% (enforced in CI with `--cov-fail-under=65`)

### Fixtures (`backend/tests/conftest.py`)

#### `db_session`

Creates a fresh database schema for each test and drops it after. Uses `NullPool` to prevent connection leakage across per-test event loops.

```python
@pytest_asyncio.fixture
async def db_session():
    engine = create_async_engine(TEST_DATABASE_URL, poolclass=NullPool)
    async with engine.begin() as conn:
        await conn.run_sync(Base.metadata.create_all)
    factory = async_sessionmaker(bind=engine, ...)
    async with factory() as session:
        yield session
    async with engine.begin() as conn:
        await conn.run_sync(Base.metadata.drop_all)
    await engine.dispose()
```

**When to use**: Tests that need a real database but no authenticated HTTP client.

#### `anon_client`

Unauthenticated `httpx.AsyncClient` pointing at the FastAPI app via `ASGITransport`. Does not depend on `db_session`.

```python
@pytest_asyncio.fixture
async def anon_client():
    async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as client:
        yield client
```

**When to use**: Testing 401 responses from protected endpoints.

#### `superuser_client`

Authenticated HTTP client with a real `User(is_superuser=True)` inserted into the test DB. Uses `app.dependency_overrides` to inject the test DB session and bypass authentication.

```python
@pytest_asyncio.fixture
async def superuser_client(db_session):
    user = User(email="test@example.com", is_active=True, is_superuser=True)
    db_session.add(user)
    await db_session.commit()

    app.dependency_overrides[get_db] = lambda: (yield db_session)
    app.dependency_overrides[get_current_user] = lambda: user
    # ...
```

**When to use**: Testing protected endpoints that require authentication and permissions. The real `User` in the DB satisfies FK constraints for `audit_log` calls.

### Global test setup

`conftest.py` calls `_patch_global_engine()` at import time. This replaces `app.db.base.engine` and `app.db.base.SessionLocal` with `NullPool` variants pointing at the test database. This ensures that health/system endpoints hit the same test DB, not the production DB.

### Writing a backend test

```python
# test_users.py
async def test_list_users_ok(superuser_client):
    r = await superuser_client.get("/api/v1/users")
    assert r.status_code == 200
    data = r.json()
    assert "items" in data
    assert "total" in data

async def test_list_users_unauthenticated(anon_client):
    r = await anon_client.get("/api/v1/users")
    assert r.status_code == 401
```

### Test database

- Default URL: `postgresql+asyncpg://app:app@localhost/app_test`
- Overridable via `SQLALCHEMY_DATABASE_URI` environment variable.
- Schema is created and dropped per test — no state leaks between tests.
- In CI, a `postgres:16` service container provides this database.

---

## Frontend tests

### Framework and configuration

- **Vitest** with **jsdom** environment
- **@testing-library/react** for component rendering and user event simulation
- Test path: `frontend/src/test/`

### Global setup (`frontend/src/test/setup.ts`)

The global setup file mocks `react-i18next` for all tests:
- `useTranslation()` returns a `t` function that returns the key as-is (with `{{var}}` interpolation).
- `i18n.changeLanguage` is a no-op mock.
- This means test assertions should use translation keys, not translated strings.

```typescript
// setup.ts — already configured globally in vite.config.ts
vi.mock('react-i18next', () => ({
  useTranslation: () => ({
    t: (key: string, opts?) => {
      // returns key with {{var}} interpolation
    },
  }),
}));
```

### Writing a frontend test

```typescript
// test/UsersPage.test.tsx
import { render, screen } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';
import { vi } from 'vitest';
import UsersPage from '../features/users/UsersPage';
import * as usersApi from '../features/users/api';

// Mock the API module
vi.mock('../features/users/api');
// Mock AuthContext if needed
vi.mock('../features/auth/AuthContext', () => ({
  useAuth: () => ({ user: { is_superuser: true, permissions: [] } }),
}));

test('renders users table', async () => {
  vi.mocked(usersApi.getUsers).mockResolvedValue({ items: [], total: 0 });

  const queryClient = new QueryClient();
  render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter>
        <UsersPage />
      </MemoryRouter>
    </QueryClientProvider>
  );

  expect(await screen.findByText('users.no_results')).toBeInTheDocument();
});
```

### Existing test files

| File | What it tests |
|---|---|
| `test/LoginPage.test.tsx` | Login form rendering, OIDC button, email/password submission |
| `test/SystemPage.test.tsx` | System page rendering with mocked API response |

---

## CI coverage requirements

| Check | Threshold |
|---|---|
| Backend coverage (`--cov-fail-under`) | 65% |
| Frontend coverage | Not enforced in CI |

---

## Test environment variables

For local backend testing outside Docker:

```bash
export SQLALCHEMY_DATABASE_URI=postgresql+asyncpg://app:app@localhost/app_test
export POSTGRES_SERVER=localhost
export POSTGRES_USER=app
export POSTGRES_PASSWORD=app
export POSTGRES_DB=app_test
export REDIS_HOST=localhost
export SESSION_SECRET_KEY=test-secret
export ENVIRONMENT=test   # disables OIDC_CLIENT_ID validation
```

`ENVIRONMENT=test` is required — without it, the `Settings` model validator will raise because `OIDC_CLIENT_ID` is not set.
