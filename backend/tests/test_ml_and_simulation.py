from __future__ import annotations

from datetime import date, datetime, timezone

from fastapi.testclient import TestClient

from app.main import app
from app.ml.model_loader import verify_artifact_manifest
from app.ml.model_service import run_bill_model_inference, validate_twelve_month_input
from app.services.bill_inference import BILL_SAMPLE_PROFILES, analyze_monthly_bills
from app.workers.meter_data_generator import (
    VALID_SCENARIOS,
    floor_to_interval,
    generate_historical_bootstrap,
    generate_interval_reading,
)
from app.workers.monthly_aggregator import (
    build_rolling_twelve_month_window,
    project_current_month_kwh,
)

client = TestClient(app)


def test_artifact_manifest_verifies_all_four_artifacts_and_checksums() -> None:
    res = verify_artifact_manifest()
    assert res.ready is True
    assert res.missing_files == []
    assert res.checksum_mismatches == []
    assert res.feature_count == 16
    assert res.feature_order_valid is True
    assert res.thresholds_valid is True
    assert res.peer_ref_valid is True


def test_canonical_inference_matches_upstream_bill_inference_parity() -> None:
    for profile in BILL_SAMPLE_PROFILES:
        direct = analyze_monthly_bills(profile.months)
        canonical = run_bill_model_inference(
            profile.months,
            data_source="SIMULATED",
            is_provisional=False,
            data_completeness=100.0,
        )
        assert canonical.inference_status == "completed"
        assert canonical.explanation_status == "available"
        assert canonical.risk_band == direct.risk_band
        assert canonical.classification == direct.classification
        assert canonical.peer_reference == direct.chart.peer_reference
        assert len(canonical.values or []) == 12


def test_validate_twelve_month_input_rejects_invalid_series() -> None:
    assert validate_twelve_month_input([100.0] * 11) is not None
    assert validate_twelve_month_input([100.0] * 12) is None
    bad_neg = [100.0] * 11 + [-5.0]
    assert validate_twelve_month_input(bad_neg) is not None
    bad_nan = [100.0] * 11 + [float("nan")]
    assert validate_twelve_month_input(bad_nan) is not None


def test_meter_data_generator_deterministic_and_non_negative_across_scenarios() -> None:
    ts = datetime(2026, 12, 15, 14, 27, 45, tzinfo=timezone.utc)
    floored = floor_to_interval(ts, 10)
    assert floored.minute == 20
    assert floored.second == 0

    for scenario in VALID_SCENARIOS:
        r1 = generate_interval_reading("demo-m1", ts, scenario, seed=123)
        r2 = generate_interval_reading("demo-m1", ts, scenario, seed=123)
        assert r1 == r2
        assert r1.data_source == "SIMULATED"
        if not r1.is_missing:
            assert r1.interval_kwh is not None and r1.interval_kwh >= 0.0

    # Verify outage scenario produces valid 0.0 kWh with power_on=False on scheduled outage block
    outage_ts = datetime(2026, 12, 3, 7, 10, 0, tzinfo=timezone.utc)  # 13:10 Asia/Dhaka, day 3 % 3 == 0
    outage_r = generate_interval_reading("demo-out", outage_ts, "outage", seed=42)
    if not outage_r.is_missing:
        assert outage_r.interval_kwh == 0.0
        assert outage_r.power_on is False


def test_historical_bootstrap_creates_12_chronological_completed_months() -> None:
    ref = datetime(2026, 12, 23, 12, 0, tzinfo=timezone.utc)
    months = generate_historical_bootstrap("demo-m1", "underreporting", reference_utc=ref, seed=42)
    assert len(months) == 12
    assert all(m.is_complete and not m.is_projected for m in months)
    assert all(m.data_source == "SIMULATED_BOOTSTRAP" for m in months)
    assert all(m.total_kwh >= 0.0 for m in months)
    # Chronological order ending Nov 2026
    assert months[0].period_start == date(2025, 12, 1)
    assert months[-1].period_start == date(2026, 11, 1)


def test_monthly_projection_and_rolling_window_rules() -> None:
    # Too few elapsed days -> None
    proj, _, reason = project_current_month_kwh(
        observed_kwh=10.0,
        received_readings=144,
        expected_readings_total=4464,
        elapsed_days=1,
        min_days=3,
    )
    assert proj is None
    assert reason and "elapsed_days_below_minimum" in reason

    # Eligible current month -> provisional 12-month window
    completed = [(date(2025 + (m - 1) // 12, ((m - 1) % 12) + 1, 1), 200.0) for m in range(1, 13)]
    window = build_rolling_twelve_month_window(
        completed_months=completed,
        current_month_start=date(2026, 1, 1),
        current_month_observed_kwh=100.0,
        current_month_received=1440,
        current_month_expected=4320,
        current_elapsed_days=10,
        min_projection_days=3,
        min_completeness_pct=50.0,
    )
    assert window.eligible is True
    assert window.is_provisional is True
    assert len(window.monthly_values) == 12
    assert window.monthly_values[-1] == 300.0

    # Insufficient completed months -> eligible False
    short_window = build_rolling_twelve_month_window(completed_months=completed[:8])
    assert short_window.eligible is False


def test_ml_status_and_health_endpoints_report_model_ready() -> None:
    health = client.get("/api/v1/health")
    assert health.status_code == 200
    h_json = health.json()
    assert h_json["bill_model_ready"] is True
    assert h_json["ml_model_version"] == "damini-bill-xgb-v1"

    ml_status = client.get("/api/v1/ml/status")
    assert ml_status.status_code == 200
    m_json = ml_status.json()
    assert m_json["ready"] is True
    assert m_json["feature_count"] == 16
    assert m_json["feature_order_valid"] is True
