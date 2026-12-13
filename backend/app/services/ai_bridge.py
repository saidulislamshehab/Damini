from app.config import settings
from app.schemas.analysis import ContextInterval
from app.services.mock_ai import MockInferenceOutput, run_mock_inference


def run_ai_inference(
    dates: list[str],
    kwh_values: list[float | None],
    context_intervals: list[ContextInterval],
) -> MockInferenceOutput:
    """Route inference to mock_ai in mock mode or src/inference.py when USE_MOCK_AI=false."""
    if settings.use_mock_ai:
        return run_mock_inference(
            dates=dates,
            kwh_values=kwh_values,
            context_intervals=context_intervals,
            model_version=settings.model_version,
        )

    raise RuntimeError(
        "Live AI inference (USE_MOCK_AI=false) requires src/inference.py to be implemented."
    )
