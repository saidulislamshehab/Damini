from __future__ import annotations

import json
import logging
import re
import time
import uuid
from datetime import datetime, timezone

from starlette.datastructures import Headers, MutableHeaders
from starlette.types import ASGIApp, Message, Receive, Scope, Send

_REQUEST_ID_PATTERN = re.compile(r"^[A-Za-z0-9._-]{1,64}$")


def _get_access_logger() -> logging.Logger:
    logger = logging.getLogger("damini.access")
    if not logger.handlers:
        handler = logging.StreamHandler()
        handler.setFormatter(logging.Formatter("%(message)s"))
        logger.addHandler(handler)
        logger.setLevel(logging.INFO)
        logger.propagate = False
    return logger


_access_logger = _get_access_logger()


def _resolve_request_id(headers: Headers) -> str:
    raw = (headers.get("x-request-id") or "").strip()
    if raw and _REQUEST_ID_PATTERN.fullmatch(raw):
        return raw
    return str(uuid.uuid4())


class RequestLoggingMiddleware:
    """Assign X-Request-ID and emit privacy-safe single-line JSON access logs."""

    def __init__(self, app: ASGIApp) -> None:
        self.app = app

    async def __call__(self, scope: Scope, receive: Receive, send: Send) -> None:
        if scope["type"] != "http":
            await self.app(scope, receive, send)
            return

        headers = Headers(scope=scope)
        request_id = _resolve_request_id(headers)
        scope.setdefault("state", {})["request_id"] = request_id

        method = scope.get("method", "")
        path = scope.get("path", "")
        start = time.perf_counter()
        status_code = 500

        async def send_with_request_id(message: Message) -> None:
            nonlocal status_code
            if message["type"] == "http.response.start":
                status_code = int(message["status"])
                resp_headers = MutableHeaders(scope=message)
                resp_headers["X-Request-ID"] = request_id
            await send(message)

        try:
            await self.app(scope, receive, send_with_request_id)
        finally:
            latency_ms = round((time.perf_counter() - start) * 1000.0, 2)
            log_entry = {
                "timestamp": datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ"),
                "request_id": request_id,
                "method": method,
                "path": path,
                "status_code": status_code,
                "latency_ms": latency_ms,
            }
            _access_logger.info(json.dumps(log_entry, separators=(",", ":")))
