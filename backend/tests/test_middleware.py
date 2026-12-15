import json
import logging
import uuid

from fastapi.testclient import TestClient

from app.config import settings
from app.main import app

client = TestClient(app, raise_server_exceptions=False)


def test_request_id_generated_and_logged_without_sensitive_payload(caplog):
    caplog.set_level(logging.INFO, logger="damini.access")
    access_logger = logging.getLogger("damini.access")
    access_logger.addHandler(caplog.handler)
    try:
        csv_data = b"date,kwh\n2026-11-01,12.34\n"
        ctx = json.dumps([{"start_date": "2026-11-01", "end_date": "2026-11-01", "type": "vacation"}])
        resp = client.post(
            "/api/v1/analyze",
            files={"file": ("usage.csv", csv_data, "text/csv")},
            data={"context_json": ctx},
        )
    finally:
        access_logger.removeHandler(caplog.handler)

    assert resp.status_code == 200
    request_id = resp.headers.get("X-Request-ID")
    assert request_id is not None
    uuid.UUID(request_id)

    assert len(caplog.records) == 1
    logged = json.loads(caplog.records[0].getMessage())
    assert set(logged.keys()) == {
        "timestamp",
        "request_id",
        "method",
        "path",
        "status_code",
        "latency_ms",
    }
    assert logged["request_id"] == request_id
    assert logged["method"] == "POST"
    assert logged["path"] == "/api/v1/analyze"
    assert logged["status_code"] == 200
    assert isinstance(logged["latency_ms"], float)
    raw_msg = caplog.records[0].getMessage()
    assert "12.34" not in raw_msg
    assert "vacation" not in raw_msg


def test_request_id_preserves_valid_header_and_rejects_invalid():
    valid = client.get("/api/v1/health", headers={"X-Request-ID": "trace-abc_123"})
    assert valid.status_code == 200
    assert valid.headers["X-Request-ID"] == "trace-abc_123"

    invalid = client.get("/api/v1/health", headers={"X-Request-ID": "bad id with spaces!"})
    assert invalid.status_code == 200
    assert invalid.headers["X-Request-ID"] != "bad id with spaces!"
    uuid.UUID(invalid.headers["X-Request-ID"])


def test_rate_limit_blocks_excess_analyze_requests_with_cors_and_retry_after(monkeypatch):
    monkeypatch.setattr(settings, "rate_limit_analyze_per_minute", 2)
    monkeypatch.setattr(settings, "rate_limit_enabled", True)

    payload = {
        "source": "auto_fetch",
        "provider": "DESCO",
        "meter_id": "MTR-DHK-1001",
        "context_intervals": [],
    }
    headers = {
        "Origin": "http://localhost:5173",
        "X-Forwarded-For": "203.0.113.42, 10.0.0.1",
    }

    assert client.post("/api/v1/analyze", json=payload, headers=headers).status_code == 200
    assert client.post("/api/v1/analyze", json=payload, headers=headers).status_code == 200

    blocked = client.post("/api/v1/analyze", json=payload, headers=headers)
    assert blocked.status_code == 429
    assert int(blocked.headers["Retry-After"]) >= 1
    assert blocked.headers.get("X-Request-ID")
    assert blocked.headers.get("Access-Control-Allow-Origin") == "http://localhost:5173"

    body = blocked.json()
    assert body["error"]["code"] == "RATE_LIMIT_EXCEEDED"
    assert body["error"]["details"]["limit"] == 2

    # Different IP is unaffected
    other_ip = client.post(
        "/api/v1/analyze",
        json=payload,
        headers={"X-Forwarded-For": "198.51.100.7"},
    )
    assert other_ip.status_code == 200

    # Health endpoint is not rate-limited
    assert client.get("/api/v1/health", headers=headers).status_code == 200


def test_http_errors_and_validation_errors_return_error_response():
    not_found = client.get("/api/v1/nonexistent", headers={"Origin": "http://localhost:5173"})
    assert not_found.status_code == 404
    assert not_found.headers.get("Access-Control-Allow-Origin") == "http://localhost:5173"
    assert not_found.json()["error"]["code"] == "NOT_FOUND"

    method_not_allowed = client.delete("/api/v1/health")
    assert method_not_allowed.status_code == 405
    assert method_not_allowed.json()["error"]["code"] == "METHOD_NOT_ALLOWED"

    validation_err = client.post("/api/v1/analyze", data={"file": "not-an-upload-file"})
    assert validation_err.status_code == 422
    validation_body = validation_err.json()
    assert validation_body["error"]["code"] == "VALIDATION_ERROR"
    assert "errors" in validation_body["error"]["details"]
