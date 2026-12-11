# Repository & Application Folder Structure

**Document Status:** `VERIFIED` (existing) / `PROPOSED` (target)  
**Last Updated:** 2026-12-11

---

## 1. Actual Existing Repository Structure (`VERIFIED`)

```text
xai-electricity-theft/
├── .gitignore                  # Ignores .venv/, __pycache__/, data/raw/, data/processed/, models/
├── README.md                   # Updated root overview
├── AGENTS.md                   # AI coding agent instructions
├── requirements.txt            # 118 pinned Python packages
├── output.png                  # Feature importance plot (8 baseline features)
├── outputafterfeatures.png     # Duplicate feature importance plot
├── notebooks/
│   └── 01_explore_data.ipynb   # 65-cell EDA, XGBoost, LSTM, Stacking, SHAP notebook
├── src/                        # Currently 0-byte placeholder files
│   ├── __init__.py
│   ├── data_loader.py
│   ├── evaluate.py
│   ├── features.py
│   └── train.py
└── docs/                       # Generated Markdown documentation system
```

*Note: Existing files in `src/` and `notebooks/` are preserved untouched during documentation.*

---

## 2. Proposed Application Structure (`PROPOSED`)

```text
xai-electricity-theft/
├── docs/                       # Documentation (Tanjim coordinates)
├── notebooks/                  # Research & experiments (Erin & Initiator)
├── src/                        # Core AI/ML & XAI package (Erin & Initiator)
│   ├── __init__.py
│   ├── data_loader.py          # CSV loading & validation helpers
│   ├── features.py             # 15 global + 588 weekly windowed features
│   ├── train.py                # Reproducible training & calibration
│   ├── evaluate.py             # Leakage-free CV, PR-AUC, ROC-AUC, confusion matrix
│   └── inference.py            # [PROPOSED] Production predict + SHAP TreeExplainer
├── backend/                    # FastAPI application (Turja)
│   ├── app/
│   │   ├── main.py             # FastAPI entrypoint & CORS
│   │   ├── routes/             # /api/v1/health, /api/v1/analyze, /api/v1/samples
│   │   ├── schemas/            # Pydantic models matching api-contract.md
│   │   ├── services/           # CSV parser, validation, mock_ai.py, ai_bridge.py
│   │   └── db/                 # Optional SQLite/PostgreSQL models
│   └── tests/
├── frontend/                   # React + TypeScript + Vite (Shehab)
│   ├── src/
│   │   ├── components/         # UploadForm, ConsumptionChart, XaiReport, ContextForm
│   │   ├── mocks/              # Mock JSON responses matching api-contract.md
│   │   ├── services/           # API client (switches between mock and live)
│   │   ├── pages/              # Home/Analyze, About/Methodology
│   │   └── types/              # TypeScript interfaces matching api-contract.md
│   └── tests/
├── models/                     # Gitignored local model artifacts (.json, .pkl)
└── data/                       # Gitignored raw/processed datasets
```

---

## 3. Directory Ownership & Conflict Prevention

| Directory / File | Primary Owner | Rule |
|---|---|---|
| `src/` & `notebooks/` | Erin & Project Initiator | Only AI team edits model/feature code. |
| `backend/` | Turja | Backend team owns API routes, validation, and DB. |
| `frontend/` | Shehab | Frontend team owns UI, charts, and client state. |
| `docs/` & `AGENTS.md` | Tanjim | Documentation & integration coordinator. |
| `docs/02-architecture/api-contract.md` | Tanjim (shared sign-off) | **Never modify without notifying Shehab, Turja, and Erin.** |
| `requirements.txt`, `.gitignore`, `README.md` | Shared (Tanjim coordinates) | Announce dependency or root config changes before merging. |
