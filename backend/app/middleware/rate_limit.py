from __future__ import annotations

import math
import threading
import time
from collections import deque

from fastapi.responses import JSONResponse
from starlette.datastructures import Headers
from starlette.types import ASGIApp, Receive, Scope, Send

from app.config import settings
from app.schemas.analysis import ErrorDetail, ErrorResponse

_PROTECTED_METHOD = "POST"
_PROTECTED_PATHS = frozenset({"/api/v1/analyze", "/api/v1/analyze-bills"})
_DEFAULT_WINDOW_SECONDS = 60


class SlidingWindowRateLimiter:
    """Thread-safe in-memory sliding-window rate limiter keyed by client IP."""

    def __init__(self, window_seconds: int = _DEFAULT_WINDOW_SECONDS) -> None:
        self.window_seconds = window_seconds
        self._lock = threading.Lock()
        self._hits: dict[str, deque[float]] = {}

    def check_and_record(self, key: str, limit: int) -> tuple[bool, int]:
        """Return (allowed, retry_after_seconds) for the given client key."""
        now = time.monotonic()
        cutoff = now - self.window_seconds

        with self._lock:
            timestamps = self._hits.get(key)
            if timestamps is None:
                timestamps = deque()
                self._hits[key] = timestamps

            while timestamps and timestamps[0] <= cutoff:
                timestamps.popleft()

            if len(timestamps) >= limit:
                retry_after = max(1, math.ceil(self.window_seconds - (now - timestamps[0])))
                return False, retry_after

            timestamps.append(now)
            return True, 0

    def reset(self) -> None:
        """Clear all recorded request timestamps."""
        with self._lock:
            self._hits.clear()


_rate_limiter = SlidingWindowRateLimiter()


def reset_rate_limiter() -> None:
    """Reset the shared rate-limiter state (intended for test isolation)."""
    _rate_limiter.reset()


def _extract_client_ip(scope: Scope) -> str:
    headers = Headers(scope=scope)
    forwarded_for = headers.get("x-forwarded-for")
    if forwarded_for:
        first_ip = forwarded_for.split(",", 1)[0].strip()
        if first_ip:
            return first_ip

    client = scope.get("client")
    if client and client[0]:
        return str(client[0])

    return "unknown"


class RateLimitMiddleware:
    """ASGI middleware enforcing per-IP sliding-window limits on POST /api/v1/analyze."""

    def __init__(self, app: ASGIApp, limiter: SlidingWindowRateLimiter | None = None) -> None:
        self.app = app
        self.limiter = limiter or _rate_limiter

    async def __call__(self, scope: Scope, receive: Receive, send: Send) -> None:
        if scope["type"] != "http":
            await self.app(scope, receive, send)
            return

        method = str(scope.get("method", "")).upper()
        path = str(scope.get("path", "")).rstrip("/") or "/"

        if (
            not settings.rate_limit_enabled
            or settings.rate_limit_analyze_per_minute <= 0
            or method != _PROTECTED_METHOD
            or path not in _PROTECTED_PATHS
        ):
            await self.app(scope, receive, send)
            return

        limit = settings.rate_limit_analyze_per_minute
        client_ip = _extract_client_ip(scope)
        allowed, retry_after = self.limiter.check_and_record(client_ip, limit)

        if not allowed:
            payload = ErrorResponse(
                error=ErrorDetail(
                    code="RATE_LIMIT_EXCEEDED",
                    message="Too many analysis requests. Please wait before trying again.",
                    details={
                        "limit": limit,
                        "window_seconds": self.limiter.window_seconds,
                        "retry_after_seconds": retry_after,
                    },
                )
            )
            response = JSONResponse(
                status_code=429,
                content=payload.model_dump(),
                headers={"Retry-After": str(retry_after)},
            )
            await response(scope, receive, send)
            return

        await self.app(scope, receive, send)
