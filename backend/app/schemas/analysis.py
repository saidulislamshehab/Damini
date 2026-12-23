import math
from typing import Any, Literal
from pydantic import BaseModel, Field, field_validator


class HealthResponse(BaseModel):
    status: Literal["ok"]
    mode: Literal["mock", "live"]
    model_version: str
    expected_window_days: int
    bill_model_ready: bool = False
    ml_model_version: str = "damini-bill-xgb-v1"
    postgres_connected: bool = False
    postgres_database: str | None = None
    postgres_tables: int = 0
    ai_gateway_configured: bool = False


class ContextInterval(BaseModel):
    start_date: str = Field(..., pattern=r"^\d{4}-\d{2}-\d{2}$")
    end_date: str = Field(..., pattern=r"^\d{4}-\d{2}-\d{2}$")
    type: Literal["vacation", "outage"]


class AutoFetchAnalyzeRequest(BaseModel):
    source: Literal["auto_fetch"]
    provider: Literal["DESCO", "DPDC", "BPDB", "BREB", "NESCO", "WZPDCL"]
    meter_id: str = Field(..., min_length=3, max_length=64)
    context_intervals: list[ContextInterval] = Field(default_factory=list)


class SuspiciousInterval(BaseModel):
    start_date: str
    end_date: str
    reason: str
    shap_impact: float


class TopFactor(BaseModel):
    feature: str
    label: str
    direction: Literal["increases_suspicion", "decreases_suspicion"]
    impact: float


class TimeSeriesPoint(BaseModel):
    date: str
    kwh: float | None
    is_missing: bool
    is_flagged: bool


class AnalysisResponse(BaseModel):
    analysis_id: str
    model_version: str
    classification: Literal["normal", "suspicious"]
    anomaly_score: float
    risk_band: Literal["low", "moderate", "high"]
    is_calibrated: bool
    data_completeness_pct: float
    summary: str
    suspicious_intervals: list[SuspiciousInterval]
    top_factors: list[TopFactor]
    alternative_explanations: list[str]
    verification_steps: list[str]
    time_series: list[TimeSeriesPoint]


class SampleProfileMeta(BaseModel):
    id: str
    label: str
    description: str
    classification: Literal["normal", "suspicious"]


class ErrorDetail(BaseModel):
    code: str
    message: str
    details: dict[str, Any] = Field(default_factory=dict)


class ErrorResponse(BaseModel):
    error: ErrorDetail


class BillAnalyzeRequest(BaseModel):
    months: list[float] = Field(..., min_length=12, max_length=12)
    month_labels: list[str] | None = Field(default=None, min_length=12, max_length=12)

    @field_validator("months")
    @classmethod
    def validate_months(cls, values: list[float]) -> list[float]:
        for idx, val in enumerate(values, start=1):
            if not math.isfinite(val) or val < 0.0:
                raise ValueError(
                    f"Month {idx} must be a finite non-negative kWh number."
                )
        return values


class BillSampleProfile(BaseModel):
    key: Literal["normal", "suspicious", "faulty"]
    label: str
    description: str
    months: list[float]


class BillChartData(BaseModel):
    months: list[str]
    values: list[float]
    peer_reference: list[float]


class BillRuleNote(BaseModel):
    code: str
    text: str
    source: Literal["rule"] = "rule"


class BillAnalysisResponse(BaseModel):
    mode: Literal["xgboost_shap"] = "xgboost_shap"
    classification: Literal["normal", "suspicious"]
    risk_band: Literal["low", "moderate", "high"]
    is_calibrated: bool = False
    summary: str
    top_factors: list[TopFactor]
    rule_notes: list[BillRuleNote]
    chart: BillChartData
    alternative_explanations: list[str]
    verification_steps: list[str]
    disclaimer: str
