import uuid
from app.schemas.analysis import (
    AnalysisResponse,
    ContextInterval,
    SuspiciousInterval,
    TimeSeriesPoint,
    TopFactor,
)
from app.services.mock_ai import MockInferenceOutput


_FEATURE_LABELS = {
    "pct_drop": "Percentage drop relative to household historical mean",
    "low_usage_days": "Days recorded below 10% of typical household demand",
    "cv_usage": "Day-to-day consumption consistency (coefficient of variation)",
}


def build_analysis_response(
    dates: list[str],
    kwh_values: list[float | None],
    completeness_pct: float,
    context_intervals: list[ContextInterval],
    inference: MockInferenceOutput,
) -> AnalysisResponse:
    """Convert raw AIInferenceOutput into a non-accusatory, consumer-readable AnalysisResponse."""
    is_suspicious = inference.classification == "suspicious"
    risk_band = "high" if inference.raw_probability >= 0.7 else "moderate" if inference.raw_probability >= 0.4 else "low"

    flagged_ranges = [
        (w["start_date"], w["end_date"]) for w in inference.suspicious_windows
    ]

    def _is_flagged(d: str) -> bool:
        return any(s <= d <= e for s, e in flagged_ranges)

    suspicious_intervals = [
        SuspiciousInterval(
            start_date=w["start_date"],
            end_date=w["end_date"],
            reason="Recorded daily consumption dropped sharply below your historical household baseline.",
            shap_impact=round(float(w["shap_sum"]), 3),
        )
        for w in inference.suspicious_windows
    ]

    top_factors = [
        TopFactor(
            feature=f["feature_name"],
            label=_FEATURE_LABELS.get(f["feature_name"], f["feature_name"]),
            direction="increases_suspicion" if f["shap_value"] >= 0 else "decreases_suspicion",
            impact=round(abs(float(f["shap_value"])), 3),
        )
        for f in inference.top_shap_features
    ]

    if is_suspicious and suspicious_intervals:
        win = suspicious_intervals[0]
        summary = (
            f"An unusual drop in recorded electricity consumption was detected between "
            f"{win.start_date} and {win.end_date} compared to your historical baseline."
        )
    elif context_intervals:
        summary = (
            "Consumption remained consistent with your historical baseline and provided "
            "vacation/outage context intervals."
        )
    else:
        summary = "Your daily electricity consumption aligns with your typical household baseline."

    alternative_explanations = (
        [
            "Temporary household absence or unrecorded family vacation",
            "Prolonged Bangladesh load shedding, feeder maintenance, or power outage",
            "Meter LCD/display fault or delayed portal telemetry synchronization",
        ]
        if is_suspicious
        else ["Normal day-to-day variation from weather and household appliance cycles"]
    )

    verification_steps = (
        [
            "Check if your household was unoccupied or experienced load shedding during the highlighted dates.",
            "Compare your meter LCD reading directly against your latest utility statement without breaking any seal.",
            "Contact your utility provider (DESCO/DPDC/BPDB/NESCO/BREB/WZPDCL) if readings do not match.",
        ]
        if is_suspicious
        else [
            "No unusual pattern requires investigation for this period.",
            "Continue exporting periodic daily kWh logs for future baseline comparisons.",
        ]
    )

    series = [
        TimeSeriesPoint(
            date=d,
            kwh=v,
            is_missing=(v is None),
            is_flagged=_is_flagged(d),
        )
        for d, v in zip(dates, kwh_values)
    ]

    return AnalysisResponse(
        analysis_id=str(uuid.uuid4()),
        model_version=inference.model_version,
        classification="suspicious" if is_suspicious else "normal",
        anomaly_score=round(float(inference.raw_probability), 4),
        risk_band=risk_band,
        is_calibrated=inference.is_calibrated,
        data_completeness_pct=completeness_pct,
        summary=summary,
        suspicious_intervals=suspicious_intervals,
        top_factors=top_factors,
        alternative_explanations=alternative_explanations,
        verification_steps=verification_steps,
        time_series=series,
    )
