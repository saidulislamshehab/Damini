import json
from fastapi.testclient import TestClient

from app.main import app

client = TestClient(app)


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
