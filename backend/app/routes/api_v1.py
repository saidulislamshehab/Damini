import json
import urllib.error
import urllib.request
from fastapi import APIRouter, File, Form, HTTPException, Request, UploadFile
from pydantic import ValidationError

from app.config import settings
from app.db.postgres import check_postgres_health
from app.schemas.analysis import (
    AnalysisResponse,
    AutoFetchAnalyzeRequest,
    BillAnalysisResponse,
    BillAnalyzeRequest,
    BillSampleProfile,
    ContextInterval,
    HealthResponse,
    SampleProfileMeta,
)
from app.services.ai_bridge import run_ai_inference
from app.services.bill_inference import (
    BILL_SAMPLE_PROFILES,
    BillModelUnavailableError,
    analyze_monthly_bills,
)
from app.services.csv_validator import CsvValidationError, validate_csv_bytes
from app.services.explanation_mapper import build_analysis_response
from app.services.mock_ai import SAMPLE_PROFILES, generate_auto_fetch_series

router = APIRouter(prefix="/api/v1", tags=["v1"])


@router.get("/health", response_model=HealthResponse)
def get_health() -> HealthResponse:
    """Return service, Postgres pool, AI Gateway, and AI pipeline readiness."""
    pg_health = check_postgres_health()
    return HealthResponse(
        status="ok",
        mode="mock" if settings.use_mock_ai else "live",
        model_version=settings.model_version,
        expected_window_days=settings.expected_window_days,
        postgres_connected=bool(pg_health.get("connected")),
        postgres_database=pg_health.get("database"),
        postgres_tables=int(pg_health.get("damini_tables") or 0),
        ai_gateway_configured=bool(
            settings.neon_ai_gateway_base_url and settings.neon_ai_gateway_token
        ),
    )


@router.get("/ai-gateway/models")
def get_ai_gateway_models():
    """Check available models on Neon AI Gateway using provisioned NEON_AI_GATEWAY_* vars."""
    if not settings.neon_ai_gateway_base_url or not settings.neon_ai_gateway_token:
        return {
            "ok": False,
            "gateway_status": 500,
            "error": "NEON_AI_GATEWAY_BASE_URL or NEON_AI_GATEWAY_TOKEN not configured.",
            "models": [],
        }

    url = f"{settings.neon_ai_gateway_base_url.rstrip('/')}/v1/models"
    req = urllib.request.Request(
        url,
        headers={"Authorization": f"Bearer {settings.neon_ai_gateway_token}"},
        method="GET",
    )
    try:
        with urllib.request.urlopen(req, timeout=10) as resp:
            payload = json.loads(resp.read().decode("utf-8"))
            return {
                "ok": True,
                "gateway_status": resp.status,
                "models": payload.get("data", []),
            }
    except urllib.error.HTTPError as exc:
        raw_err = exc.read().decode("utf-8", errors="replace")
        return {
            "ok": False,
            "gateway_status": exc.code,
            "error": raw_err,
            "models": [],
        }
    except Exception as exc:
        return {
            "ok": False,
            "gateway_status": 502,
            "error": str(exc),
            "models": [],
        }


@router.get("/samples", response_model=list[SampleProfileMeta])
def get_samples() -> list[SampleProfileMeta]:
    """Return anonymized sample household profiles."""
    return SAMPLE_PROFILES


def _parse_context_json(context_json: str | None) -> list[ContextInterval]:
    if not context_json or not context_json.strip():
        return []
    try:
        raw_list = json.loads(context_json)
        if not isinstance(raw_list, list):
            raise ValueError("context_json must be a JSON array.")
        return [ContextInterval.model_validate(item) for item in raw_list]
    except (json.JSONDecodeError, ValidationError, ValueError) as exc:
        raise CsvValidationError(
            code="INVALID_CONTEXT_JSON",
            message="context_json must be a valid JSON list of {start_date, end_date, type} intervals.",
        ) from exc


@router.post("/analyze", response_model=AnalysisResponse)
async def analyze_consumption(
    request: Request,
    file: UploadFile | None = File(default=None),
    context_json: str | None = Form(default=None),
) -> AnalysisResponse:
    """Analyze daily kWh from Manual CSV Upload (multipart) or Automatic Meter Fetch (JSON)."""
    content_type = request.headers.get("content-type", "").lower()

    if "application/json" in content_type:
        try:
            body = await request.json()
            payload = AutoFetchAnalyzeRequest.model_validate(body)
        except (json.JSONDecodeError, ValidationError) as exc:
            raise CsvValidationError(
                code="INVALID_AUTO_FETCH_REQUEST",
                message="Invalid JSON payload for automatic meter fetch.",
            ) from exc

        dates, kwh_values = generate_auto_fetch_series(payload.provider, payload.meter_id)
        inference = run_ai_inference(dates, kwh_values, payload.context_intervals)
        return build_analysis_response(
            dates=dates,
            kwh_values=kwh_values,
            completeness_pct=100.0,
            context_intervals=payload.context_intervals,
            inference=inference,
        )

    if file is None:
        raise CsvValidationError(
            code="MISSING_INPUT",
            message="Provide a CSV file (multipart/form-data) or an automatic fetch JSON request.",
            status_code=400,
        )

    raw_bytes = await file.read()
    validated = validate_csv_bytes(
        raw_bytes,
        file.filename,
        settings.max_csv_bytes,
        content_type=file.content_type,
    )
    context_intervals = _parse_context_json(context_json)
    inference = run_ai_inference(validated.dates, validated.kwh_values, context_intervals)

    return build_analysis_response(
        dates=validated.dates,
        kwh_values=validated.kwh_values,
        completeness_pct=validated.completeness_pct,
        context_intervals=context_intervals,
        inference=inference,
    )


@router.get("/bill-samples", response_model=list[BillSampleProfile])
def get_bill_samples() -> list[BillSampleProfile]:
    """Return 12-month sample billing profiles for the XGBoost + SHAP bill analyzer."""
    return BILL_SAMPLE_PROFILES


@router.post("/analyze-bills", response_model=BillAnalysisResponse)
def analyze_bills_endpoint(payload: BillAnalyzeRequest) -> BillAnalysisResponse:
    """Analyze 12 monthly kWh readings using the trained XGBoost + SHAP TreeExplainer model."""
    try:
        return analyze_monthly_bills(
            months=payload.months,
            month_labels=payload.month_labels,
        )
    except BillModelUnavailableError as exc:
        raise HTTPException(status_code=503, detail=exc.message) from exc
