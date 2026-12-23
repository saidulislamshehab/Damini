from __future__ import annotations

import math
from dataclasses import dataclass
from datetime import datetime, timezone
from typing import Any

from app.config import settings
from app.services.bill_inference import (
    BILL_DISCLAIMER,
    analyze_monthly_bills,
)


@dataclass
class CanonicalInferenceResult:
    inference_status: str  # "completed" | "insufficient_data" | "error"
    explanation_status: str  # "available" | "unavailable" | "skipped"
    model_version: str
    feature_version: str
    inference_timestamp: str
    data_source: str
    is_provisional: bool
    data_completeness: float
    classification: str | None = None
    risk_band: str | None = None
    summary: str = ""
    top_factors: list[dict[str, Any]] | None = None
    rule_notes: list[dict[str, Any]] | None = None
    months: list[str] | None = None
    values: list[float] | None = None
    peer_reference: list[float] | None = None
    alternative_explanations: list[str] | None = None
    verification_steps: list[str] | None = None
    disclaimer: str = BILL_DISCLAIMER
    error_message: str | None = None


def validate_twelve_month_input(months: list[float]) -> str | None:
    """Strictly validate the 12-month chronological kWh model input."""
    if len(months) != 12:
        return f"Expected exactly 12 monthly kWh values, got {len(months)}."
    for idx, val in enumerate(months, start=1):
        if val is None or not isinstance(val, (int, float)) or not math.isfinite(val):
            return f"Month {idx} must be a finite numeric value."
        if val < 0.0:
            return f"Month {idx} must be non-negative (got {val})."
    return None


def run_bill_model_inference(
    months: list[float],
    month_labels: list[str] | None = None,
    *,
    data_source: str = "SIMULATED",
    is_provisional: bool = False,
    data_completeness: float = 100.0,
) -> CanonicalInferenceResult:
    """Run canonical XGBoost + SHAP inference with normalized provenance metadata."""
    now_iso = datetime.now(timezone.utc).isoformat()

    validation_error = validate_twelve_month_input(months)
    if validation_error:
        return CanonicalInferenceResult(
            inference_status="insufficient_data",
            explanation_status="skipped",
            model_version=settings.ml_model_version,
            feature_version=settings.ml_feature_version,
            inference_timestamp=now_iso,
            data_source=data_source,
            is_provisional=is_provisional,
            data_completeness=round(float(data_completeness), 2),
            error_message=validation_error,
        )

    resp = analyze_monthly_bills(months=months, month_labels=month_labels)

    summary = resp.summary
    if is_provisional:
        summary = f"[PROVISIONAL — current month projected] {summary}"

    return CanonicalInferenceResult(
        inference_status="completed",
        explanation_status="available",
        model_version=settings.ml_model_version,
        feature_version=settings.ml_feature_version,
        inference_timestamp=now_iso,
        data_source=data_source,
        is_provisional=is_provisional,
        data_completeness=round(float(data_completeness), 2),
        classification=resp.classification,
        risk_band=resp.risk_band,
        summary=summary,
        top_factors=[f.model_dump() for f in resp.top_factors],
        rule_notes=[n.model_dump() for n in resp.rule_notes],
        months=resp.chart.months,
        values=resp.chart.values,
        peer_reference=resp.chart.peer_reference,
        alternative_explanations=resp.alternative_explanations,
        verification_steps=resp.verification_steps,
        disclaimer=resp.disclaimer,
    )
