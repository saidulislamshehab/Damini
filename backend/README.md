# Damini FastAPI Backend

FastAPI backend for Damini (`api/v1`), implementing schema validation, daily ingestion (**Manual CSV Upload** and **Automatic Meter Fetch**), and the **12-Month XGBoost + SHAP (`TreeExplainer`) Bill Anomaly** pipeline per `docs/02-architecture/backend-architecture.md` and `docs/02-architecture/api-contract.md`.

## Setup & Model Artifacts

1. Create and activate the virtual environment, then install pinned dependencies:

```powershell
cd backend
python -m venv .venv
.\.venv\Scripts\Activate.ps1
pip install -r requirements.txt
Copy-Item .env.example .env
```

2. **12-Month Model Artifacts (`models/bill_anomaly/`):**
   The `models/` directory is gitignored (`models/` in root `.gitignore`), so the 4 trained artifacts from `xerinz/xai-electricity-theft` (branch `bill-anomaly-prototype`) must be placed locally under `D:\Damini\models\bill_anomaly\` (or the path set via `BILL_MODEL_DIR` in `backend/.env`):
   - `bill_model.json`
   - `feat_names.joblib`
   - `peer_ref.joblib`
   - `thresholds.joblib`

   If any of these 4 files are missing, `POST /api/v1/analyze-bills` returns HTTP `503 SERVICE_UNAVAILABLE` while the daily `/api/v1/analyze` pipeline continues running normally.

## Run Locally

```powershell
cd backend
.\.venv\Scripts\python.exe -m uvicorn app.main:app --reload --host 127.0.0.1 --port 8000
```

- Swagger / OpenAPI docs: `http://127.0.0.1:8000/docs`

## Implemented Endpoints (`/api/v1`)

- `GET /api/v1/health` — Service, Postgres pool, and model readiness.
- `GET /api/v1/samples` — Anonymized daily consumption sample profiles.
- `POST /api/v1/analyze` — Daily CSV upload (`multipart/form-data` with `file` and optional `context_json`) or `auto_fetch` (`application/json`).
- `GET /api/v1/bill-samples` — Three 12-month sample billing profiles (`normal`, `suspicious`, `faulty`).
- `POST /api/v1/analyze-bills` — Live 12-month `XGBClassifier` + `shap.TreeExplainer` anomaly analysis (`{"months": [12 non-negative floats], "month_labels": [...]}`), returning uncalibrated percentile `risk_band`, SHAP `top_factors`, informational `rule_notes`, `chart.peer_reference`, `alternative_explanations`, `verification_steps`, and `disclaimer`.

## Run Tests

```powershell
cd backend
.\.venv\Scripts\pytest.exe -v
```
