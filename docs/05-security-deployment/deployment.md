# Deployment & Local Setup Guide

**Document Status:** `PROPOSED` (app deployment) / `VERIFIED` (existing Python env)  
**Last Updated:** 2026-12-11

---

## 1. Local Development Environment (`VERIFIED` + `PROPOSED`)

### Existing Python AI Environment (`VERIFIED`)
```bash
python -m venv .venv
# Windows: .venv\Scripts\activate  |  macOS/Linux: source .venv/bin/activate
pip install -r requirements.txt
```
*Note: Local model artifacts (`models/*.json`, `models/*.pkl`) and raw data (`data/raw/data set.csv`) are gitignored and must be shared securely among team members.*

### Proposed App Commands (Once Implemented in Phase 3)
- **Backend (FastAPI):** `uvicorn app.main:app --reload --port 8000` (with `USE_MOCK_AI=true` before `src/inference.py` is ready).
- **Frontend (React + Vite):** `npm install && npm run dev` (with `VITE_USE_MOCK_API=true` before backend is ready).

---

## 2. Affordable University Hosting Options (`PROPOSED`)

| Component | Recommended Free/Low-Cost Host | Notes |
|---|---|---|
| **Frontend** | Vercel or Cloudflare Pages | Free static hosting for Vite/React builds. |
| **Backend + AI (FastAPI)** | Render, Railway, or Hugging Face Spaces (Docker) | Must support Python + `xgboost` + `shap` memory (~512 MB–1 GB RAM). |
| **Database (if enabled)** | SQLite (single-instance) or Supabase / Neon PostgreSQL | Free tier sufficient for demo traffic. |

---

## 3. Rollback & Monitoring

- **Model Versioning:** Tag every `AnalysisResponse` with `model_version`; keep previous `.json`/`.pkl` artifacts in backup storage for instant rollback.
- **Health Checks:** Monitor `GET /api/v1/health` for HTTP `200` and model readiness.
