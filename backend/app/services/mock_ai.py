from dataclasses import dataclass
from datetime import date, timedelta
from app.schemas.analysis import ContextInterval, SampleProfileMeta


@dataclass
class MockInferenceOutput:
    model_version: str
    raw_probability: float
    classification: str
    is_calibrated: bool
    shap_expected_value: float
    top_shap_features: list[dict]
    suspicious_windows: list[dict]


SAMPLE_PROFILES: list[SampleProfileMeta] = [
    SampleProfileMeta(
        id="suspicious_drop",
        label="Unusual Multi-Day Drop (Primary XGBoost Target)",
        description="Sharp drop below household baseline without marked absence dates.",
        classification="suspicious",
    ),
    SampleProfileMeta(
        id="normal_household",
        label="Normal Household Pattern",
        description="Steady daily consumption aligned with historical baseline.",
        classification="normal",
    ),
    SampleProfileMeta(
        id="vacation_context",
        label="Vacation Context Applied",
        description="Low consumption explained by user-provided absence dates.",
        classification="normal",
    ),
]


def generate_auto_fetch_series(provider: str, meter_id: str) -> tuple[list[str], list[float | None]]:
    """Generate deterministic simulated daily telemetry for MVP Automatic Meter Fetch."""
    start = date(2026, 11, 1)
    dates: list[str] = []
    values: list[float | None] = []

    seed = sum(ord(ch) for ch in f"{provider}:{meter_id}")
    trigger_drop = (seed % 2) == 0

    for day_idx in range(30):
        current = start + timedelta(days=day_idx)
        dates.append(current.isoformat())
        base = 11.2 + ((day_idx + seed) % 5 - 2) * 0.35
        if trigger_drop and 12 <= day_idx <= 18:
            values.append(round(1.9 + (day_idx % 2) * 0.3, 2))
        else:
            values.append(round(max(0.5, base), 2))

    return dates, values


def _date_in_context(iso_date: str, intervals: list[ContextInterval]) -> bool:
    for item in intervals:
        if item.start_date <= iso_date <= item.end_date:
            return True
    return False


def run_mock_inference(
    dates: list[str],
    kwh_values: list[float | None],
    context_intervals: list[ContextInterval],
    model_version: str,
) -> MockInferenceOutput:
    """Deterministic mock matching AIInferenceOutput in docs/02-architecture/api-contract.md."""
    non_null = [v for v in kwh_values if v is not None]
    mean_kwh = sum(non_null) / len(non_null) if non_null else 0.0

    unexplained_low_indices = [
        idx
        for idx, (d, v) in enumerate(zip(dates, kwh_values))
        if v is not None and mean_kwh > 0 and v < mean_kwh * 0.4 and not _date_in_context(d, context_intervals)
    ]

    is_suspicious = len(unexplained_low_indices) >= 3
    if is_suspicious:
        start_idx = unexplained_low_indices[0]
        end_idx = unexplained_low_indices[-1]
        return MockInferenceOutput(
            model_version=model_version,
            raw_probability=0.78,
            classification="suspicious",
            is_calibrated=False,
            shap_expected_value=0.085,
            top_shap_features=[
                {
                    "feature_name": "pct_drop",
                    "feature_value": 0.74,
                    "shap_value": 0.41,
                },
                {
                    "feature_name": "low_usage_days",
                    "feature_value": len(unexplained_low_indices),
                    "shap_value": 0.24,
                },
            ],
            suspicious_windows=[
                {
                    "window_index": 0,
                    "start_date": dates[start_idx],
                    "end_date": dates[end_idx],
                    "shap_sum": 0.41,
                }
            ],
        )

    return MockInferenceOutput(
        model_version=model_version,
        raw_probability=0.14,
        classification="normal",
        is_calibrated=False,
        shap_expected_value=0.085,
        top_shap_features=[
            {
                "feature_name": "cv_usage",
                "feature_value": 0.11,
                "shap_value": -0.18,
            }
        ],
        suspicious_windows=[],
    )
