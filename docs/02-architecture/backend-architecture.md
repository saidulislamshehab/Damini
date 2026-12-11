# Backend Architecture

**Document Status:** `PROPOSED`  
**Owner:** Turja  
**Last Updated:** 2026-12-11

---

## 1. Framework & Layering

- **Framework:** FastAPI (Python) with Uvicorn and Pydantic v2.
- **Layered Structure:**
  - **Routes (`routes/`):** HTTP parsing, status codes, dependency injection.
  - **Schemas (`schemas/`):** Pydantic request/response models matching [api-contract.md](file:///I:/Damini/xai-electricity-theft/docs/02-architecture/api-contract.md).
  - **Services (`services/`):**
    - `csv_validator.py`: Parses uploaded CSV, checks headers (`date`, `kwh`), validates numeric non-negative values, detects duplicate/missing dates, computes `completeness_pct`.
    - `ai_bridge.py`: Calls `src/inference.py` (Erin's module) when `USE_MOCK_AI=false`, or returns deterministic mock `InferenceResult` from `mock_ai.py` when `USE_MOCK_AI=true`.
    - `explanation_mapper.py`: Converts raw SHAP attributions + context intervals (vacations/outages) into consumer-friendly text and verification steps.

---

## 2. Data Validation Rules

1. File extension must be `.csv` and size `<= 5 MB`.
2. Required columns: `date` (ISO-8601 `YYYY-MM-DD`) and `kwh` (float `>= 0.0` or empty/NaN for missing).
3. Reject negative `kwh` values, unparseable dates, or completely empty files with HTTP `422`.
4. Track missing dates separately from explicit `0.0` readings so the frontend and AI layer can distinguish outages/missing telemetry from zero usage.

---

## 3. Mock AI Strategy for Parallel Development

Setting `USE_MOCK_AI=true` in `.env` allows Turja to build and test all FastAPI endpoints, CSV validation, error handling, and database persistence before `src/inference.py` is finalized. The mock service must strictly conform to the `AIInferenceInput` / `AIInferenceOutput` schemas in [api-contract.md](file:///I:/Damini/xai-electricity-theft/docs/02-architecture/api-contract.md).

---

## 4. Logging, Error Handling & Testing

- **Error Handling:** Global exception handlers return the standardized `ErrorResponse` JSON (never raw stack traces).
- **Logging:** Structured JSON logs without logging raw consumer account numbers or full CSV payloads.
- **Testing:** `pytest` + `httpx.AsyncClient` / `TestClient` covering valid CSVs, malformed CSVs, oversized files, vacation context overlap, and mock AI integration.
