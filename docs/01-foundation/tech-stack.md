# Technology Stack

**Document Status:** `VERIFIED` (existing AI dependencies) / `PROPOSED` (web application stack)  
**Last Updated:** 2026-12-11

---

## 1. Existing Verified Technologies (`VERIFIED`)

Observed directly in [requirements.txt](file:///I:/Damini/xai-electricity-theft/requirements.txt) and [notebooks/01_explore_data.ipynb](file:///I:/Damini/xai-electricity-theft/notebooks/01_explore_data.ipynb):

| Layer | Technology | Observed Version | Purpose |
|---|---|---|---|
| Language | Python | 3.14 (`.venv` `cp314` in notebook) | AI/ML experimentation & inference |
| ML Model | `xgboost` | `3.4.1` | `XGBClassifier` anomaly detection |
| XAI | `shap` | `0.52.0` | `TreeExplainer` local & global attributions |
| Data & Numerics | `pandas`, `numpy`, `scipy` | `3.0.5`, `2.5.3`, `1.18.1` | Time-series cleaning & feature engineering |
| Preprocessing | `scikit-learn`, `joblib` | `1.9.0`, `1.6.0` | `MinMaxScaler`, CV, serialization |
| Visualization | `matplotlib`, `seaborn` | `3.11.1`, `0.13.2` | Notebook plots & SHAP figures |
| Notebooks | `jupyter`, `ipykernel` | `1.1.1`, `7.3.0` | Exploratory research |

*Note: `imbalanced-learn` (`0.14.2`), `lightgbm` (`4.7.0`), and `torch` (`2.14.0+cpu`) were installed ad-hoc inside notebook cells for experiments and are not currently listed in `requirements.txt`.*

---

## 2. Proposed Application Stack (`PROPOSED` — Requires Team Approval)

To keep a 5-member university project simple, maintainable, and fast to integrate, we avoid microservices and heavy cloud orchestration.

| Layer | Proposed Choice | Rationale | Alternatives Evaluated |
|---|---|---|---|
| **Frontend** | **React + TypeScript + Vite** | Strong component ecosystem, fast dev server, strict types matching `api-contract.md`, easy mock-API switching. | Next.js (unnecessary SSR complexity for an upload-and-analyze tool). |
| **Styling** | **Tailwind CSS** | Rapid, consistent implementation of [theme.md](file:///I:/Damini/xai-electricity-theft/docs/03-design/theme.md) and responsive breakpoints. | Plain CSS / CSS Modules, Material UI. |
| **Charts** | **Recharts** (or **Chart.js**) | Clean React integration for time-series line charts with shaded anomaly intervals (`ReferenceArea`). | Plotly.js (heavier bundle), D3.js (higher dev effort). |
| **Backend + AI API** | **FastAPI (Python)** | Serves REST endpoints **and** runs `xgboost` + `shap` + `scikit-learn` in-process. Eliminates Python↔Node IPC overhead for MVP while preserving a clean internal `ai_service` boundary. | **Node.js + Express.js** + separate Python FastAPI AI service (viable if Turja strongly prefers JS/TS, at the cost of running two backend processes). |
| **Validation** | **Pydantic v2** (with FastAPI) | Automatic request/response schema enforcement matching [api-contract.md](file:///I:/Damini/xai-electricity-theft/docs/02-architecture/api-contract.md). | Zod (if Node.js/Express is chosen). |
| **Database** | **SQLite** (dev/MVP) → **PostgreSQL** (optional prod) | Zero-config local persistence if analysis history is enabled; stateless-first MVP can even defer DB. | **MongoDB** (flexible JSON for SHAP outputs, requires Atlas/Docker setup). |
| **Testing** | **pytest** (Backend/AI), **Vitest + React Testing Library** (Frontend) | Lightweight, industry-standard unit and integration testing. | Playwright (for optional E2E). |

---

## 3. Decision Summary (`DECISION PENDING`)

- **Backend Architecture Choice:** Turja and Tanjim must confirm whether to use a **unified FastAPI backend** (recommended for MVP simplicity) or **Node.js/Express + Python FastAPI AI service**. Both options adhere to the exact same [API Contract](file:///I:/Damini/xai-electricity-theft/docs/02-architecture/api-contract.md).
