# System Architecture

**Document Status:** `VERIFIED` (existing notebook) / `PROPOSED` (web application)  
**Last Updated:** 2026-12-11

---

## 1. Existing vs. Proposed Architecture

- **Existing (`VERIFIED`):** Standalone Jupyter notebook ([01_explore_data.ipynb](file:///I:/Damini/xai-electricity-theft/notebooks/01_explore_data.ipynb)) reading `data/raw/data set.csv` and saving `final_xgboost_windowed_model.json`, `scaler.pkl`, `feature_columns.pkl`, and `shap_explainer.pkl` locally to `models/`. `src/*.py` files are empty placeholders.
- **Proposed (`PROPOSED`):** A clean 3-layer modular architecture (React Frontend → FastAPI REST Backend → In-Process AI/SHAP Inference Service), with optional SQLite/PostgreSQL persistence.

---

## 2. High-Level Architecture Diagram

```mermaid
flowchart TB
    User["Household Consumer (Browser)"] -->|HTTPS / JSON| FE["React + TypeScript Frontend (Shehab)"]
    FE -->|REST API /api/v1/*| BE["FastAPI Backend & Validation (Turja)"]
    BE -->|Validates CSV & Context| VAL["Data Validation & Normalization"]
    VAL -->|Daily kWh Array| AI["AI Inference & SHAP Service (Erin & Initiator)"]
    AI -->|Loads| ART["Model Artifacts (.json, .pkl)"]
    AI -->|Prediction + SHAP Values| EX["Plain-Language Explanation Builder"]
    EX -->|Structured JSON| BE
    BE -->|Optional Read/Write| DB[("SQLite / PostgreSQL (Optional MVP)")]
    BE -->|AnalysisResponse JSON| FE
```

---

## 3. Request Sequence Diagram

```mermaid
sequenceDiagram
    actor Consumer
    participant FE as React Frontend
    participant BE as FastAPI Backend
    participant AI as AI & SHAP Engine

    Consumer->>FE: Upload daily_usage.csv + optional vacation dates
    FE->>FE: Client-side file & size check
    FE->>BE: POST /api/v1/analyze (multipart or JSON)
    BE->>BE: Validate schema, dates, kWh range, completeness
    alt Validation fails
        BE-->>FE: 422 Unprocessable Entity (ErrorResponse)
        FE-->>Consumer: Show actionable fix instructions
    else Validation succeeds
        BE->>AI: run_inference(daily_series, context_intervals)
        AI->>AI: Preprocess + engineer 603 features + MinMaxScaler
        AI->>AI: XGBClassifier.predict_proba() + TreeExplainer.shap_values()
        AI-->>BE: InferenceResult (score, label, top_windows, shap_factors)
        BE-->>FE: 200 OK (AnalysisResponse)
        FE-->>Consumer: Render consumption chart + plain-language XAI report
    end
```

---

## 4. Component Responsibilities & Boundaries

| Component | Owner | Responsibilities |
|---|---|---|
| Frontend (`frontend/`) | Shehab | CSV upload UI, demo profile selector, optional vacation/outage inputs, Recharts time-series visualization, XAI explanation cards, mock API mode. |
| Backend (`backend/` / `src/api/`) | Turja | FastAPI routing, Pydantic validation, CSV parsing, error formatting, rate limiting, optional DB persistence, calling `ai_service` (or mock AI). |
| AI & XAI (`src/`) | Erin & Project Initiator | `data_loader.py`, `features.py`, `train.py`, `evaluate.py`, plus inference & SHAP explanation mapping. |
| Shared Contracts (`docs/02-architecture/api-contract.md`) | Tanjim (Coordinator) | Single source of truth for JSON schemas, error codes, and versioning. |

---

## 5. Architectural Decisions

- **ADR-001 (Unified Python Backend for MVP):** Use FastAPI for both HTTP endpoints and in-process XGBoost/SHAP inference to avoid managing two backend runtimes in a 5-person university project. *(Alternative: Node.js/Express + Python FastAPI microservice; see [tech-stack.md](file:///I:/Damini/xai-electricity-theft/docs/01-foundation/tech-stack.md).)*
- **ADR-002 (Stateless-First MVP):** Analysis can run without mandatory user accounts or database writes; persistence is optional and isolated behind a repository interface.
- **ADR-003 (Deferred Cross-Household Network):** Multi-household peer comparison and CNN embedding similarity are deferred to post-MVP research; see [cross-household-analysis.md](file:///I:/Damini/xai-electricity-theft/docs/02-architecture/cross-household-analysis.md).
