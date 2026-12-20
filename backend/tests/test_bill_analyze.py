from fastapi.testclient import TestClient

from app.config import settings
from app.main import app
from app.services.bill_inference import BILL_SAMPLE_PROFILES

client = TestClient(app, raise_server_exceptions=False)


def test_bill_samples_endpoint_returns_three_12_month_profiles():
    resp = client.get("/api/v1/bill-samples")
    assert resp.status_code == 200
    samples = resp.json()
    assert len(samples) == 3
    keys = {s["key"] for s in samples}
    assert keys == {"normal", "suspicious", "faulty"}
    for item in samples:
        assert len(item["months"]) == 12
        assert all(isinstance(v, (int, float)) and v >= 0 for v in item["months"])


def test_analyze_bills_on_sample_profiles_runs_xgboost_and_shap():
    profiles_by_key = {p.key: p.months for p in BILL_SAMPLE_PROFILES}
    results = {}

    for key, months in profiles_by_key.items():
        resp = client.post("/api/v1/analyze-bills", json={"months": months})
        assert resp.status_code == 200
        body = resp.json()
        results[key] = body

        assert body["mode"] == "xgboost_shap"
        assert body["risk_band"] in {"low", "moderate", "high"}
        assert body["classification"] in {"normal", "suspicious"}
        assert body["is_calibrated"] is False
        assert len(body["chart"]["months"]) == 12
        assert len(body["chart"]["values"]) == 12
        assert len(body["chart"]["peer_reference"]) == 12
        assert len(body["alternative_explanations"]) >= 1
        assert len(body["verification_steps"]) >= 1
        assert "SGCC" in body["disclaimer"]

        if body["risk_band"] != "low":
            assert body["classification"] == "suspicious"
            assert len(body["top_factors"]) >= 1
            for factor in body["top_factors"]:
                assert factor["feature"]
                assert factor["label"]
                assert factor["direction"] in {"increases_suspicion", "decreases_suspicion"}
                assert factor["impact"] > 0

    assert results["normal"]["risk_band"] == "low"
    assert results["normal"]["classification"] == "normal"
    assert results["suspicious"]["risk_band"] in {"moderate", "high"}
    assert results["suspicious"]["classification"] == "suspicious"


def test_analyze_bills_supports_custom_month_labels():
    labels = [f"2026-{m:02d}" for m in range(1, 13)]
    months = BILL_SAMPLE_PROFILES[0].months
    resp = client.post(
        "/api/v1/analyze-bills",
        json={"months": months, "month_labels": labels},
    )
    assert resp.status_code == 200
    assert resp.json()["chart"]["months"] == labels


def test_analyze_bills_rejects_invalid_payloads_with_422_error_response():
    invalid_payloads = [
        {"months": [200.0] * 11},
        {"months": [200.0] * 13},
        {"months": [200.0] * 11 + [-5.0]},
        {"months": [200.0] * 11 + ["not-a-number"]},
    ]
    for payload in invalid_payloads:
        resp = client.post("/api/v1/analyze-bills", json=payload)
        assert resp.status_code == 422
        body = resp.json()
        assert body["error"]["code"] == "VALIDATION_ERROR"

    non_finite_resp = client.post(
        "/api/v1/analyze-bills",
        content='{"months": [200,200,200,200,200,200,200,200,200,200,200,NaN]}',
        headers={"Content-Type": "application/json"},
    )
    assert non_finite_resp.status_code == 422
    assert non_finite_resp.json()["error"]["code"] == "VALIDATION_ERROR"


def test_analyze_bills_rate_limited_with_429_and_cors(monkeypatch):
    monkeypatch.setattr(settings, "rate_limit_analyze_per_minute", 2)
    monkeypatch.setattr(settings, "rate_limit_enabled", True)

    payload = {"months": BILL_SAMPLE_PROFILES[0].months}
    headers = {
        "Origin": "http://localhost:5173",
        "X-Forwarded-For": "203.0.113.88",
    }

    assert client.post("/api/v1/analyze-bills", json=payload, headers=headers).status_code == 200
    assert client.post("/api/v1/analyze-bills", json=payload, headers=headers).status_code == 200

    blocked = client.post("/api/v1/analyze-bills", json=payload, headers=headers)
    assert blocked.status_code == 429
    assert int(blocked.headers["Retry-After"]) >= 1
    assert blocked.headers.get("Access-Control-Allow-Origin") == "http://localhost:5173"
    assert blocked.json()["error"]["code"] == "RATE_LIMIT_EXCEEDED"


def test_analyze_bills_returns_503_when_model_dir_missing(monkeypatch, tmp_path):
    import app.services.bill_inference as bi

    monkeypatch.setattr(settings, "bill_model_dir", str(tmp_path / "missing"))
    monkeypatch.setattr(bi, "_LOADED_ARTIFACTS", None)

    resp = client.post("/api/v1/analyze-bills", json={"months": BILL_SAMPLE_PROFILES[0].months})
    assert resp.status_code == 503
    assert resp.json()["error"]["code"] == "SERVICE_UNAVAILABLE"
