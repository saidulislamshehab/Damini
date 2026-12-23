import json
import urllib.error
import urllib.request
from fastapi import APIRouter, File, Form, HTTPException, Request, UploadFile
from pydantic import ValidationError

from app.config import settings
from app.db.postgres import check_postgres_health, get_postgres_pool
from app.ml.model_loader import get_model_readiness, verify_artifact_manifest
from app.workers.simulation_worker import run_simulation_tick
from app.workers.worker_health import WORKER_NAME
from app.schemas.analysis import (
    AnalysisResponse,
    AutoFetchAnalyzeRequest,
    BillAnalysisResponse,
    BillAnalyzeRequest,
    BillSampleProfile,
    ContextInterval,
    HealthResponse,
    PeerBenchmarksResponse,
    PeerCompareResponse,
    SampleProfileMeta,
)
from app.services.ai_bridge import run_ai_inference
from app.services.bill_inference import (
    BILL_SAMPLE_PROFILES,
    BillModelUnavailableError,
    analyze_monthly_bills,
    compare_against_peer_band,
    get_peer_benchmarks,
)
from app.services.csv_validator import CsvValidationError, validate_csv_bytes
from app.services.explanation_mapper import build_analysis_response
from app.services.mock_ai import SAMPLE_PROFILES, generate_auto_fetch_series

router = APIRouter(prefix="/api/v1", tags=["v1"])


@router.get("/health", response_model=HealthResponse)
def get_health() -> HealthResponse:
    """Return service, Postgres pool, AI Gateway, and AI pipeline readiness."""
    pg_health = check_postgres_health()
    ml_ready = get_model_readiness()
    return HealthResponse(
        status="ok",
        mode="mock" if settings.use_mock_ai else "live",
        model_version=settings.model_version,
        expected_window_days=settings.expected_window_days,
        bill_model_ready=bool(ml_ready["bill_model_ready"]),
        ml_model_version=str(ml_ready["ml_model_version"]),
        postgres_connected=bool(pg_health.get("connected")),
        postgres_database=pg_health.get("database"),
        postgres_tables=int(pg_health.get("damini_tables") or 0),
        ai_gateway_configured=bool(
            settings.neon_ai_gateway_base_url and settings.neon_ai_gateway_token
        ),
    )


@router.get("/ml/status")
def get_ml_status() -> dict:
    """Return canonical 12-month XGBoost+SHAP artifact manifest verification status."""
    res = verify_artifact_manifest()
    return {
        "ready": res.ready,
        "model_version": res.model_version,
        "feature_version": res.feature_version,
        "feature_count": res.feature_count,
        "feature_order_valid": res.feature_order_valid,
        "thresholds_valid": res.thresholds_valid,
        "peer_ref_valid": res.peer_ref_valid,
        "missing_files": res.missing_files,
        "checksum_mismatches": res.checksum_mismatches,
        "error": res.error,
    }


@router.get("/simulation/status")
def get_simulation_status() -> dict:
    """Return worker heartbeat status and designated simulated demo meters."""
    pool = get_postgres_pool()
    if pool is None:
        return {"connected": False, "worker": None, "meters": []}

    with pool.connection() as conn:
        with conn.cursor() as cur:
            cur.execute(
                """
                SELECT status, last_heartbeat_at, last_tick_at, next_tick_at,
                       last_inference_at, last_error, ticks_completed,
                       readings_generated, inferences_completed
                FROM damini_worker_status WHERE worker_name = %s
                """,
                (WORKER_NAME,),
            )
            w = cur.fetchone()
            worker = (
                {
                    "status": w[0],
                    "last_heartbeat_at": w[1].isoformat() if w[1] else None,
                    "last_tick_at": w[2].isoformat() if w[2] else None,
                    "next_tick_at": w[3].isoformat() if w[3] else None,
                    "last_inference_at": w[4].isoformat() if w[4] else None,
                    "last_error": w[5],
                    "ticks_completed": int(w[6] or 0),
                    "readings_generated": int(w[7] or 0),
                    "inferences_completed": int(w[8] or 0),
                }
                if w
                else None
            )

            cur.execute(
                """
                SELECT id, label, utility, simulation_scenario, simulation_bootstrapped
                FROM damini_meters
                WHERE is_simulated = TRUE
                ORDER BY created_at ASC
                """
            )
            meters = [
                {
                    "id": row[0],
                    "label": row[1],
                    "utility": row[2],
                    "scenario": row[3],
                    "bootstrapped": bool(row[4]),
                }
                for row in cur.fetchall()
            ]
    return {
        "connected": True,
        "simulation_enabled": settings.simulation_enabled,
        "interval_minutes": settings.simulation_interval_minutes,
        "timezone": settings.simulation_timezone,
        "worker": worker,
        "meters": meters,
    }


@router.get("/simulation/meters/{meter_id}/readings")
def get_simulated_meter_readings(meter_id: str, limit: int = 144) -> dict:
    """Return latest 10-minute readings for a designated simulated demo meter."""
    safe_limit = max(1, min(500, limit))
    pool = get_postgres_pool()
    if pool is None:
        raise HTTPException(status_code=503, detail="Database is not configured.")

    with pool.connection() as conn:
        with conn.cursor() as cur:
            cur.execute(
                "SELECT is_simulated FROM damini_meters WHERE id = %s",
                (meter_id,),
            )
            meta = cur.fetchone()
            if not meta or not meta[0]:
                raise HTTPException(status_code=404, detail="Simulated demo meter not found.")

            cur.execute(
                """
                SELECT timestamp_utc, interval_kwh, power_on, is_missing, data_source, scenario
                FROM damini_meter_readings
                WHERE meter_id = %s
                ORDER BY timestamp_utc DESC
                LIMIT %s
                """,
                (meter_id, safe_limit),
            )
            rows = cur.fetchall()
    rows.reverse()
    return {
        "meter_id": meter_id,
        "data_source": "SIMULATED",
        "timezone": settings.simulation_timezone,
        "readings": [
            {
                "timestamp_utc": r[0].isoformat(),
                "interval_kwh": float(r[1]) if r[1] is not None else None,
                "power_on": bool(r[2]),
                "is_missing": bool(r[3]),
                "data_source": r[4],
                "scenario": r[5],
            }
            for r in rows
        ],
    }


@router.get("/simulation/meters/{meter_id}/monthly")
def get_simulated_meter_monthly(meter_id: str) -> dict:
    """Return monthly consumption aggregates for a designated simulated demo meter."""
    pool = get_postgres_pool()
    if pool is None:
        raise HTTPException(status_code=503, detail="Database is not configured.")

    with pool.connection() as conn:
        with conn.cursor() as cur:
            cur.execute("SELECT is_simulated FROM damini_meters WHERE id = %s", (meter_id,))
            meta = cur.fetchone()
            if not meta or not meta[0]:
                raise HTTPException(status_code=404, detail="Simulated demo meter not found.")

            cur.execute(
                """
                SELECT period_start, period_end, total_kwh, expected_readings,
                       received_readings, completeness_percentage, is_complete,
                       is_projected, data_source
                FROM damini_monthly_aggregates
                WHERE meter_id = %s
                ORDER BY period_start ASC
                """,
                (meter_id,),
            )
            rows = cur.fetchall()
    return {
        "meter_id": meter_id,
        "monthly": [
            {
                "period_start": r[0].isoformat(),
                "period_end": r[1].isoformat(),
                "total_kwh": round(float(r[2]), 2),
                "expected_readings": int(r[3]),
                "received_readings": int(r[4]),
                "completeness_percentage": float(r[5]),
                "is_complete": bool(r[6]),
                "is_projected": bool(r[7]),
                "data_source": r[8],
            }
            for r in rows
        ],
    }


@router.get("/simulation/meters/{meter_id}/analyses")
def get_simulated_meter_analyses(meter_id: str, limit: int = 20) -> dict:
    """Return persisted XGBoost + SHAP analyses for a designated simulated demo meter."""
    safe_limit = max(1, min(100, limit))
    pool = get_postgres_pool()
    if pool is None:
        raise HTTPException(status_code=503, detail="Database is not configured.")

    with pool.connection() as conn:
        with conn.cursor() as cur:
            cur.execute("SELECT is_simulated FROM damini_meters WHERE id = %s", (meter_id,))
            meta = cur.fetchone()
            if not meta or not meta[0]:
                raise HTTPException(status_code=404, detail="Simulated demo meter not found.")

            cur.execute(
                """
                SELECT id, created_at, model_version, feature_version,
                       input_window_start, input_window_end, monthly_input,
                       month_labels, risk_band, classification, summary,
                       reasons, notes, peer_reference, data_completeness,
                       is_provisional, inference_status, explanation_status, source_type
                FROM damini_analyses
                WHERE meter_id = %s
                ORDER BY created_at DESC
                LIMIT %s
                """,
                (meter_id, safe_limit),
            )
            rows = cur.fetchall()
    return {
        "meter_id": meter_id,
        "analyses": [
            {
                "id": r[0],
                "created_at": r[1].isoformat(),
                "model_version": r[2],
                "feature_version": r[3],
                "input_window_start": r[4].isoformat(),
                "input_window_end": r[5].isoformat(),
                "monthly_input": r[6],
                "month_labels": r[7],
                "risk_band": r[8],
                "classification": r[9],
                "summary": r[10],
                "reasons": r[11],
                "notes": r[12],
                "peer_reference": r[13],
                "data_completeness": float(r[14]),
                "is_provisional": bool(r[15]),
                "inference_status": r[16],
                "explanation_status": r[17],
                "source_type": r[18],
            }
            for r in rows
        ],
    }


@router.post("/simulation/trigger")
def trigger_simulation_tick() -> dict:
    """Trigger one idempotent simulation + XGBoost/SHAP inference cycle (demo only)."""
    if not settings.simulation_enabled:
        raise HTTPException(status_code=403, detail="Simulation is disabled.")
    return run_simulation_tick()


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


@router.get("/peer-benchmarks", response_model=PeerBenchmarksResponse)
def get_peer_benchmarks_endpoint() -> PeerBenchmarksResponse:
    """Return the 11 SGCC usage-level peer reference profiles from peer_ref.joblib."""
    try:
        return get_peer_benchmarks()
    except BillModelUnavailableError as exc:
        raise HTTPException(status_code=503, detail=exc.message) from exc


@router.post("/peer-benchmarks/compare", response_model=PeerCompareResponse)
def compare_peer_benchmarks_endpoint(payload: BillAnalyzeRequest) -> PeerCompareResponse:
    """Compare a 12-month kWh series against its matched usage-level peer band."""
    try:
        return compare_against_peer_band(
            months=payload.months,
            month_labels=payload.month_labels,
        )
    except BillModelUnavailableError as exc:
        raise HTTPException(status_code=503, detail=exc.message) from exc
