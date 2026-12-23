from app.config import settings
from app.ml.model_service import CanonicalInferenceResult, run_bill_model_inference
from app.schemas.analysis import ContextInterval
from app.services.mock_ai import MockInferenceOutput, run_mock_inference


def run_ai_inference(
    dates: list[str],
    kwh_values: list[float | None],
    context_intervals: list[ContextInterval],
) -> MockInferenceOutput:
    """Route daily-series inference to mock_ai in mock mode.

    For production XGBoost + SHAP inference, use `run_canonical_bill_inference`
    (12 chronological monthly kWh values, 16 features).
    """
    if settings.use_mock_ai:
        return run_mock_inference(
            dates=dates,
            kwh_values=kwh_values,
            context_intervals=context_intervals,
            model_version=settings.model_version,
        )

    raise RuntimeError(
        "Live daily 603-feature inference requires src/inference.py; "
        "use run_canonical_bill_inference() for the trained 12-month XGBoost+SHAP model."
    )


def run_canonical_bill_inference(
    months: list[float],
    month_labels: list[str] | None = None,
    *,
    data_source: str = "SIMULATED",
    is_provisional: bool = False,
    data_completeness: float = 100.0,
) -> CanonicalInferenceResult:
    """Execute the canonical trained 12-month XGBoost + SHAP TreeExplainer model."""
    return run_bill_model_inference(
        months=months,
        month_labels=month_labels,
        data_source=data_source,
        is_provisional=is_provisional,
        data_completeness=data_completeness,
    )
