import json
from fastapi.testclient import TestClient

from app.main import app

client = TestClient(app)


def test_root_and_healthz_endpoints():
    root_resp = client.get("/")
    assert root_resp.status_code == 200
    assert root_resp.json()["status"] == "ok"

    hz_resp = client.get("/healthz")
    assert hz_resp.status_code == 200
    assert hz_resp.json()["status"] == "ok"


def test_health_endpoint():
    resp = client.get("/api/v1/health")
    assert resp.status_code == 200
    data = resp.json()
    assert data["status"] == "ok"
    assert data["mode"] == "mock"
    assert data["expected_window_days"] == 1034


def test_samples_endpoint():
    resp = client.get("/api/v1/samples")
    assert resp.status_code == 200
    samples = resp.json()
    assert len(samples) >= 3


def test_analyze_valid_csv_with_drop_and_vacation_context():
    rows = ["date,kwh"]
    for day in range(1, 21):
        val = 1.8 if 12 <= day <= 15 else 11.2
        rows.append(f"2026-11-{day:02d},{val}")
    csv_bytes = "\n".join(rows).encode("utf-8")

    # Without vacation context -> suspicious
    resp_flagged = client.post(
        "/api/v1/analyze",
        files={"file": ("usage.csv", csv_bytes, "text/csv")},
    )
    assert resp_flagged.status_code == 200
    assert resp_flagged.json()["classification"] == "suspicious"

    # With matching vacation context -> normal
    ctx = json.dumps([{"start_date": "2026-11-12", "end_date": "2026-11-15", "type": "vacation"}])
    resp_ctx = client.post(
        "/api/v1/analyze",
        files={"file": ("usage.csv", csv_bytes, "text/csv")},
        data={"context_json": ctx},
    )
    assert resp_ctx.status_code == 200
    assert resp_ctx.json()["classification"] == "normal"


def test_analyze_rejects_missing_columns_with_error_response():
    bad_csv = b"day,units\n2026-11-01,10.5\n"
    resp = client.post(
        "/api/v1/analyze",
        files={"file": ("bad.csv", bad_csv, "text/csv")},
    )
    assert resp.status_code == 422
    body = resp.json()
    assert body["error"]["code"] == "INVALID_CSV_SCHEMA"
    assert "kwh" in body["error"]["details"]["missing_columns"]


def test_analyze_separates_null_from_zero_kwh():
    csv_data = b"date,kwh\n2026-11-01,10.0\n2026-11-02,\n2026-11-03,0.0\n2026-11-04,10.5\n"
    resp = client.post(
        "/api/v1/analyze",
        files={"file": ("gaps.csv", csv_data, "text/csv")},
    )
    assert resp.status_code == 200
    body = resp.json()
    assert body["data_completeness_pct"] == 75.0
    assert body["time_series"][1]["is_missing"] is True
    assert body["time_series"][1]["kwh"] is None
    assert body["time_series"][2]["is_missing"] is False
    assert body["time_series"][2]["kwh"] == 0.0


def test_analyze_auto_fetch_endpoint():
    resp = client.post(
        "/api/v1/analyze",
        json={
            "source": "auto_fetch",
            "provider": "DESCO",
            "meter_id": "MTR-DHK-4092",
            "context_intervals": [],
        },
    )
    assert resp.status_code == 200
    body = resp.json()
    assert body["data_completeness_pct"] == 100.0
    assert len(body["time_series"]) == 30


def test_analyze_rejects_oversized_csv_file():
    oversized = b"date,kwh\n" + (b"2026-11-01,10.0\n" * 350_000)
    resp = client.post(
        "/api/v1/analyze",
        files={"file": ("large.csv", oversized, "text/csv")},
    )
    assert resp.status_code == 400
    body = resp.json()
    assert body["error"]["code"] == "FILE_TOO_LARGE"


def test_analyze_rejects_non_csv_extension():
    resp = client.post(
        "/api/v1/analyze",
        files={"file": ("usage.txt", b"date,kwh\n2026-11-01,10.0\n", "text/plain")},
    )
    assert resp.status_code == 422
    assert resp.json()["error"]["code"] == "INVALID_FILE_TYPE"


def test_analyze_mime_type_validation_and_charset_stripping():
    valid_with_charset = client.post(
        "/api/v1/analyze",
        files={"file": ("usage.csv", b"date,kwh\n2026-11-01,10.0\n", "text/csv; charset=utf-8")},
    )
    assert valid_with_charset.status_code == 200

    valid_plain = client.post(
        "/api/v1/analyze",
        files={"file": ("usage.csv", b"date,kwh\n2026-11-01,10.0\n", "text/plain; charset=utf-8")},
    )
    assert valid_plain.status_code == 200

    for bad_mime in ("application/pdf", "application/octet-stream"):
        rejected = client.post(
            "/api/v1/analyze",
            files={"file": ("usage.csv", b"date,kwh\n2026-11-01,10.0\n", bad_mime)},
        )
        assert rejected.status_code == 422
        body = rejected.json()
        assert body["error"]["code"] == "INVALID_MIME_TYPE"
        assert body["error"]["details"]["content_type"] == bad_mime


def test_analyze_rejects_negative_and_non_finite_kwh():
    for bad_val in ("-1.5", "inf", "-inf"):
        csv_data = f"date,kwh\n2026-11-01,{bad_val}\n".encode("utf-8")
        resp = client.post(
            "/api/v1/analyze",
            files={"file": ("bad_kwh.csv", csv_data, "text/csv")},
        )
        assert resp.status_code == 422
        assert resp.json()["error"]["code"] == "NEGATIVE_OR_INVALID_KWH"


def test_analyze_rejects_invalid_date_format_and_duplicate_dates():
    bad_date_csv = b"date,kwh\n11/01/2026,10.0\n"
    resp_date = client.post(
        "/api/v1/analyze",
        files={"file": ("bad_date.csv", bad_date_csv, "text/csv")},
    )
    assert resp_date.status_code == 422
    assert resp_date.json()["error"]["code"] == "INVALID_DATE_FORMAT"

    dup_csv = b"date,kwh\n2026-11-01,10.0\n2026-11-01,12.0\n"
    resp_dup = client.post(
        "/api/v1/analyze",
        files={"file": ("dup.csv", dup_csv, "text/csv")},
    )
    assert resp_dup.status_code == 422
    body = resp_dup.json()
    assert body["error"]["code"] == "DUPLICATE_DATES"
    assert "2026-11-01" in body["error"]["details"]["duplicate_dates"]


def test_analyze_rejects_malformed_context_json():
    csv_data = b"date,kwh\n2026-11-01,10.0\n"
    for bad_ctx in ("{not-valid-json", json.dumps([{"start_date": "2026-11-01", "end_date": "2026-11-02", "type": "unknown"}])):
        resp = client.post(
            "/api/v1/analyze",
            files={"file": ("usage.csv", csv_data, "text/csv")},
            data={"context_json": bad_ctx},
        )
        assert resp.status_code == 422
        assert resp.json()["error"]["code"] == "INVALID_CONTEXT_JSON"


def test_analyze_rejects_missing_input_with_400():
    resp = client.post("/api/v1/analyze")
    assert resp.status_code == 400
    assert resp.json()["error"]["code"] == "MISSING_INPUT"
