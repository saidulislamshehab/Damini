# Shared API & AI Inference Contract (`v1`)

**Document Status:** `PROPOSED` — **Single Source of Truth**  
**Coordinator:** Md Tanjimul Islam (Tanjim)  
**Consumers:** Shehab (Frontend), Turja (Backend), Erin & Project Initiator (AI)  
**Last Updated:** 2026-12-11

> **Contract Change Rule:** Any change to request/response fields, units, status codes, or AI inference schemas requires review and sign-off from Tanjim, Shehab, Turja, and Erin before merging.

---

## 1. Conventions

- **Base URL (Proposed):** `/api/v1`
- **Timestamps & Dates:** ISO-8601 (`YYYY-MM-DD` for daily readings; `YYYY-MM-DDTHH:MM:SSZ` UTC for metadata).
- **Units:** `kWh` (kilowatt-hours) per day.
- **Missing Values:** `null` in JSON, empty cell or `NaN` in CSV. **Never** coerce missing telemetry to `0.0` before validation, as `0.0` represents zero recorded consumption (e.g., outage or absence).

---

## 2. Public REST Endpoints (`PROPOSED`)

### `GET /api/v1/health`
Returns service and model readiness.
```json
{
  "status": "ok",
  "mode": "live",
  "model_version": "xgb-windowed-v1",
  "expected_window_days": 1034
}
```

### `GET /api/v1/samples`
Returns pre-loaded anonymized sample profiles for frontend testing and consumer demos.

### `POST /api/v1/analyze`
Accepts either:
- **Manual CSV Upload:** `multipart/form-data` (`file`: CSV, optional `context_json`: JSON string of vacation/outage intervals) or `application/json`.
- **Automatic Meter Fetch (`PROPOSED`):** `application/json` (`{ "source": "auto_fetch", "provider": "DESCO", "meter_id": "MTR-...", "context_intervals": [...] }`) which resolves daily telemetry from an authorized/demo feed into the exact same `AnalysisResponse` schema (never accepting utility portal passwords).

**Example `200 OK` Response (`AnalysisResponse`):**
```json
{
  "analysis_id": "a7f3c910-4b2e-4d8a-9f11-123456789abc",
  "model_version": "xgb-windowed-v1",
  "classification": "suspicious",
  "anomaly_score": 0.78,
  "risk_band": "high",
  "is_calibrated": false,
  "data_completeness_pct": 96.4,
  "summary": "An unusual drop in recorded electricity consumption was detected between 2026-10-05 and 2026-10-18 compared to your historical baseline.",
  "suspicious_intervals": [
    {
      "start_date": "2026-10-05",
      "end_date": "2026-10-18",
      "reason": "Weekly average dropped 74% below household baseline with 6 zero-usage days.",
      "shap_impact": 0.41
    }
  ],
  "top_factors": [
    {
      "feature": "mean_w12",
      "label": "Weekly average consumption (Week 12)",
      "direction": "increases_suspicion",
      "impact": 0.41
    }
  ],
  "alternative_explanations": [
    "Prolonged power outage or grid maintenance",
    "Temporary household absence or vacation",
    "Meter display/communication fault"
  ],
  "verification_steps": [
    "Check if your household was unoccupied during the highlighted dates.",
    "Compare the meter LCD reading against your latest utility bill.",
    "Contact your utility provider (DESCO/DPDC/BPDB/NESCO/BREB/WZPDCL) if readings do not match."
  ],
  "time_series": [
    { "date": "2026-10-01", "kwh": 8.4, "is_missing": false, "is_flagged": false }
  ]
}
```

### Standard `ErrorResponse` (`400`, `422`, `429`, `500`)
```json
{
  "error": {
    "code": "INVALID_CSV_SCHEMA",
    "message": "CSV must contain 'date' and 'kwh' columns.",
    "details": { "missing_columns": ["kwh"] }
  }
}
```

---

## 3. Internal AI Inference Contract (`Backend ↔ AI Service`)

Used by `src/inference.py` (Erin) and `backend/app/services/mock_ai.py` (Turja):

- **Input (`AIInferenceInput`):**
  - `dates`: `list[str]` (sorted ISO-8601 `YYYY-MM-DD`)
  - `kwh_values`: `list[float | None]`
  - `context_intervals`: `list[{start_date, end_date, type: "vacation" | "outage"}]`
- **Output (`AIInferenceOutput`):**
  - `model_version`: `str`
  - `raw_probability`: `float` (`0.0` to `1.0`)
  - `classification`: `"normal" | "suspicious"`
  - `is_calibrated`: `bool`
  - `shap_expected_value`: `float`
  - `top_shap_features`: `list[{feature_name, feature_value, shap_value}]`
  - `suspicious_windows`: `list[{window_index, start_date, end_date, shap_sum}]`
