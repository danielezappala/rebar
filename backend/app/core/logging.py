"""Structured JSON logging configuration."""
import json
import logging
import sys
import time
import uuid
from contextvars import ContextVar

from starlette.middleware.base import BaseHTTPMiddleware
from starlette.requests import Request
from starlette.responses import Response

# Per-request context vars — disponibili ovunque nel processo
request_id_var: ContextVar[str] = ContextVar("request_id", default="-")
user_id_var: ContextVar[int | None] = ContextVar("user_id", default=None)


class JSONFormatter(logging.Formatter):
    """Emit log records as single-line JSON."""

    def format(self, record: logging.LogRecord) -> str:
        payload: dict = {
            "ts": self.formatTime(record, "%Y-%m-%dT%H:%M:%S"),
            "level": record.levelname,
            "logger": record.name,
            "request_id": request_id_var.get("-"),
            "message": record.getMessage(),
        }
        uid = user_id_var.get(None)
        if uid is not None:
            payload["user_id"] = uid
        if record.exc_info:
            payload["exc"] = self.formatException(record.exc_info)
        return json.dumps(payload, ensure_ascii=False)


def configure_logging(level: str = "INFO") -> None:
    """Replace the root logger's handlers with our JSON formatter."""
    root = logging.getLogger()
    root.setLevel(level)
    for h in root.handlers[:]:
        root.removeHandler(h)
    handler = logging.StreamHandler(sys.stdout)
    handler.setFormatter(JSONFormatter())
    root.addHandler(handler)

    # Quiet noisy third-party loggers
    for noisy in ("uvicorn.access", "sqlalchemy.engine"):
        logging.getLogger(noisy).setLevel(logging.WARNING)


class RequestLoggingMiddleware(BaseHTTPMiddleware):
    """Attach request_id to every request and emit a structured access log."""

    _logger = logging.getLogger("app.access")

    async def dispatch(self, request: Request, call_next) -> Response:
        req_id = request.headers.get("X-Request-ID") or uuid.uuid4().hex
        request_id_var.set(req_id)

        # Try to extract user_id from session (best-effort, no DB hit)
        try:
            from app.auth.session import session_manager
            from starlette.requests import Request as StarletteRequest
            cookie = request.cookies.get("session_id")
            if cookie:
                uid = session_manager.get_user_id(cookie)
                user_id_var.set(uid)
        except Exception:
            pass

        t0 = time.perf_counter()
        response: Response = await call_next(request)
        duration_ms = round((time.perf_counter() - t0) * 1000, 1)

        # Skip health / static noise
        if request.url.path not in ("/health", "/"):
            self._logger.info(
                "%s %s %s",
                request.method,
                request.url.path,
                response.status_code,
                extra={},
            )
            # Structured extra via direct JSON write to avoid formatter re-encoding
            log_record = {
                "ts": time.strftime("%Y-%m-%dT%H:%M:%S"),
                "level": "INFO",
                "logger": "app.access",
                "request_id": req_id,
                "method": request.method,
                "path": str(request.url.path),
                "status": response.status_code,
                "duration_ms": duration_ms,
            }
            uid = user_id_var.get(None)
            if uid:
                log_record["user_id"] = uid
            print(json.dumps(log_record, ensure_ascii=False), flush=True)

        response.headers["X-Request-ID"] = req_id
        return response
