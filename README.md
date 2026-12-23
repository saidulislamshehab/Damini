<div align="center">

# Damini

### Explainable AI-Powered Electricity Theft Detection & Consumption Intelligence System

An intelligent electricity consumption analysis platform engineered to help household consumers understand suspicious electricity usage through transparent, evidence-based AI predictions.

<p>
  <img src="https://img.shields.io/badge/Python-3.12%20%2F%203.14-3776AB?style=for-the-badge&logo=python&logoColor=white" alt="Python" />
  <img src="https://img.shields.io/badge/XGBoost-3.4.1-EB6E1F?style=for-the-badge" alt="XGBoost" />
  <img src="https://img.shields.io/badge/SHAP-0.52.0-8A2BE2?style=for-the-badge" alt="SHAP" />
  <img src="https://img.shields.io/badge/FastAPI-0.168.0-009688?style=for-the-badge&logo=fastapi&logoColor=white" alt="FastAPI" />
  <img src="https://img.shields.io/badge/React-19.3.1-61DAFB?style=for-the-badge&logo=react&logoColor=black" alt="React" />
  <img src="https://img.shields.io/badge/TypeScript-7.0.2-3178C6?style=for-the-badge&logo=typescript&logoColor=white" alt="TypeScript" />
  <img src="https://img.shields.io/badge/Tailwind_CSS-4.3.5-06B6D4?style=for-the-badge&logo=tailwindcss&logoColor=white" alt="Tailwind CSS" />
  <img src="https://img.shields.io/badge/PostgreSQL-Neon%20Ready-4169E1?style=for-the-badge&logo=postgresql&logoColor=white" alt="PostgreSQL" />
  <img src="https://img.shields.io/badge/GitHub_Actions-CI%2FCD-2088FF?style=for-the-badge&logo=githubactions&logoColor=white" alt="GitHub Actions" />
  <img src="https://img.shields.io/badge/Status-Active%20Integration-F59E0B?style=for-the-badge" alt="Project Status" />
</p>

</div>

---

## Quick Summary

**Damini** is an Explainable AI (XAI) electricity consumption anomaly detection system built for general household electricity consumers (supporting profiles from regional distribution utilities such as **DESCO**, **DPDC**, **BPDB**, **BREB**, **NESCO**, and **WZPDCL**). When households face unexpected electricity bills or suspect irregular meter behavior, traditional black-box AI models only emit an unexplained binary flag—offering no evidence of *when* the abnormality occurred, *which* consumption pattern drove the score, or whether a benign household event explains it.

Damini pairs an **XGBoost (`XGBClassifier`)** anomaly detector—trained in [notebooks/01_explore_data.ipynb](notebooks/01_explore_data.ipynb) on 42,372 customer time series using 603 statistical and weekly windowed features—with **SHAP (`TreeExplainer`)** feature attributions. In the web application ([frontend/](frontend) + [backend/](backend)), consumers can either upload a daily `date, kwh` CSV file or run a simulated/authorized automatic meter fetch alongside optional vacation and outage dates. The system returns an interactive consumption chart, highlighted suspicious intervals, plain-language SHAP explanations, alternative legitimate causes, and safe verification steps.

> **Core Philosophy:** **Augmenting consumer understanding rather than making unverified accusations.** Damini identifies statistically suspicious consumption patterns; it never establishes legal, physical, or forensic proof of electricity theft.

---

## Table of Contents

1. [The Problem](#the-problem)
2. [The Solution](#the-solution)
3. [Implementation Approach](#implementation-approach)
4. [Feature Highlights](#feature-highlights)
5. [Tech Stack](#tech-stack)
6. [System Architecture](#system-architecture)
7. [AI/ML and Explainable AI Pipeline](#aiml-and-explainable-ai-pipeline)
8. [Database Schema & ER Diagram](#database-schema--er-diagram)
9. [Security & Role-Based Access Control](#security--role-based-access-control)
10. [Project Structure](#project-structure)
11. [Getting Started & Setup](#getting-started--setup)
12. [Sample Consumption Data & Demo Scenarios](#sample-consumption-data--demo-scenarios)
13. [Electricity Consumption Analysis & Business Logic Rules](#electricity-consumption-analysis--business-logic-rules)
14. [The 2-Minute Exhibition Demo Script](#the-2-minute-exhibition-demo-script)
15. [Development & Git Workflow](#development--git-workflow)
16. [Troubleshooting](#troubleshooting)
17. [Current Status & Development Roadmap](#current-status--development-roadmap)
18. [Documentation Index](#documentation-index)
19. [Known Limitations & Responsible AI](#known-limitations--responsible-ai)
20. [Team](#team)

---

## The Problem

### Unexpected Electricity Bills
Household consumers frequently encounter sudden spikes in monthly electricity deductions without clear diagnostic tools to determine whether the cause is seasonal appliance load, tariff slab progression, billing discrepancies, meter malfunction, or unauthorized downstream usage. Importantly, **unauthorized consumption billed through a victim's meter increases recorded kWh**, whereas **meter tampering/underreporting decreases recorded kWh**—two opposite signals that require distinct detection logic. While electricity theft may contribute to utility distribution losses, it must never be presented as the sole cause of load shedding or high household bills.

### Black-Box Electricity Theft Detection
Conventional machine learning classifiers output an opaque `normal` or `theft` label. Without temporal localization or feature-level evidence, a household consumer cannot verify whether a flag corresponds to a real anomaly or a harmless routine change.

### Legitimate Consumption Changes
Family vacations, temporary absences, grid load shedding, feeder outages, new appliances, and seasonal weather shifts all alter household kWh curves. Without contextual awareness, anomaly detectors risk generating false positives on innocent households.

### Limited Access to Meter Telemetry
Regional distribution utilities (such as DESCO, DPDC, BPDB, BREB, NESCO, and WZPDCL) do not currently provide an official, documented public developer API for third-party consumer apps. Most households only see monthly bills or portal summaries rather than clean, long-horizon daily kWh exports.

### Sophisticated Consumption Anomalies
Beyond simple sustained drops (consumption underreporting), anomalies can involve missing/interrupted telemetry, substituted normal-looking consumption sequences (causing false negatives), or artificially smooth/periodic synthetic curves.

### Model-to-Product Compatibility
The existing trained XGBoost model in [notebooks/01_explore_data.ipynb](notebooks/01_explore_data.ipynb) expects **1,034 daily readings (147 seven-day weeks)** to populate 603 features (`features_v2`). Ordinary consumers typically only have 30–90 days of exportable history, creating a critical compatibility gap that must be bridged before live `src/inference.py` deployment.

---

## The Solution

Damini resolves these challenges through a modular, contract-driven pipeline separating **research/ML** (`notebooks/`, `src/`), **API validation & orchestration** (`backend/`), and **consumer visualization** (`frontend/`):

1. **Dual Data Acquisition:** Supports **Manual Daily CSV Upload** (`date, kwh`) and a **Simulated/Authorized Automatic Meter Fetch** mode (`POST /api/v1/analyze`) without ever requesting utility portal passwords.
2. **Strict Validation & Missingness Separation:** [csv_validator.py](backend/app/services/csv_validator.py) enforces `.csv` extension, `text/csv` / `text/plain` MIME type, `≤ 5 MB` size, ISO-8601 dates, and preserves missing (`null`/`NaN`) readings separately from valid `0.0` kWh outage/absence days.
3. **Feature Engineering & Classification:** Live 12-month consumption analysis runs `XGBClassifier` (`damini-bill-xgb-v1`, 16 engineered features) with SHA-256 artifact verification in [model_service.py](backend/app/ml/model_service.py), while [notebooks/01_explore_data.ipynb](notebooks/01_explore_data.ipynb) implements the 603-feature daily/weekly research pipeline (`features_v2`).
4. **SHAP Attribution & Consumer Mapping:** `shap.TreeExplainer` attributes predictions to specific months, weeks, and statistical drivers, which [bill_inference.py](backend/app/services/bill_inference.py) and [explanation_mapper.py](backend/app/services/explanation_mapper.py) translate into non-accusatory summaries, alternative legitimate causes, and safe verification checklists.

```mermaid
flowchart LR
    A["Consumer Input<br/>(12-Month Bills or Daily CSV)"] --> B["FastAPI Validation<br/>(Schema, Dates, Completeness)"]
    B --> C["Feature Engineering<br/>(16 Monthly / 603 Daily Features)"]
    C --> D["XGBClassifier<br/>Anomaly Scoring"]
    D --> E["SHAP TreeExplainer<br/>Local Attributions"]
    E --> F["Explanation Mapper<br/>(+ Vacation/Outage Context)"]
    F --> G["React Dashboard<br/>(Charts, Factors, Checklist)"]
```

---

## Implementation Approach

Damini follows a **modular, iterative, incremental, and contract-driven** engineering methodology. Rather than coupling UI, API, and ML experimentation in a single monolith, the team locked a shared API & AI inference contract ([docs/02-architecture/api-contract.md](docs/02-architecture/api-contract.md)) early so frontend, backend, and AI tracks could progress in parallel without merge conflicts.

1. **Requirement Analysis & Planning:** Audited the initial ML repository, defined narrow MVP boundaries ([prd.md](docs/01-foundation/prd.md)), and evaluated utility data-acquisition feasibility ([feasibility-study.md](docs/01-foundation/feasibility-study.md)).
2. **Data Collection & Preprocessing:** Inspected the 42,372-customer daily time-series dataset (`1/1/2014`–`10/25/2016`), applied per-day mode imputation for `11,233,528` missing values, and capped extreme outliers at the 99.5th percentile.
3. **Feature Engineering:** Iterated from 8 baseline statistics to 15 global features plus 588 weekly windowed features (`w0..w146`), forming the 603-feature `features_v2` representation.
4. **AI/ML Model Development & Evaluation:** Benchmarked `XGBClassifier`, `StackingClassifier` (`XGBoost + LightGBM + RandomForest`), and PyTorch `LSTM` models; tuned `XGBClassifier` via 30-iteration `RandomizedSearchCV` (`average_precision`) and evaluated with 5-fold stratified CV (`ROC-AUC 0.8485 ± 0.0029`).
5. **Explainable AI (SHAP) Integration:** Integrated `shap.TreeExplainer` in the research notebook to generate global feature importance and per-customer force plots, and designed consumer-safe explanation mapping in [explanation_mapper.py](backend/app/services/explanation_mapper.py).
6. **System Architecture & Database Design:** Defined the 4-layer architecture ([architecture.md](docs/02-architecture/architecture.md)), strict `date, kwh` CSV validation rules, stateless-first execution, and optional Neon PostgreSQL schema ([scripts/migrate.mjs](scripts/migrate.mjs)).
7. **Frontend & Backend Development:** Built the React + TypeScript + Recharts web app (`frontend/`) and FastAPI REST service (`backend/`) independently against the shared contract.
8. **System Integration:** Connected `frontend/src/services/api.ts` to FastAPI `/api/v1/*` endpoints, while keeping daily `src/inference.py` integration staged behind [ai_bridge.py](backend/app/services/ai_bridge.py).
9. **Testing & Validation:** Verified backend validation, ML/simulation logic, and middleware with `pytest` (`34/34` passing) and frontend components/flows with `Vitest` (`32/32` passing across 7 files) plus `oxlint` and `tsc -b && vite build`.
10. **Deployment & Maintenance:** Configured GitHub Actions CI/CD ([.github/workflows/ci-cd.yml](.github/workflows/ci-cd.yml)), Vercel ([frontend/vercel.json](frontend/vercel.json)), and Render ([render.yaml](render.yaml)) blueprints for repeatable verification and staged deployment.

```mermaid
flowchart LR
    S1["1. Requirements &<br/>Feasibility"] --> S2["2. Data Cleaning &<br/>Preprocessing"]
    S2 --> S3["3. Feature<br/>Engineering (603)"]
    S3 --> S4["4. XGBoost<br/>Training & CV"]
    S4 --> S5["5. SHAP<br/>Integration"]
    S1 --> S6["6. Architecture &<br/>API Contract"]
    S6 --> S7["7. Parallel FE & BE<br/>(Contract-Driven)"]
    S5 --> S8["8. System<br/>Integration"]
    S7 --> S8
    S8 --> S9["9. Pytest & Vitest<br/>Validation"]
    S9 --> S10["10. CI/CD &<br/>Deployment Prep"]
```

---

## Feature Highlights

**Status Legend:**
- 🟢 **Implemented:** Exists in the codebase and verified in this repository.
- 🟡 **In Progress:** Partially implemented or undergoing integration.
- 🔵 **Planned:** Documented in `docs/` or scaffolded, not yet implemented.

| Feature | Description | Status | Primary Implementation |
|---|---|---|---|
| **XGBoost Detection Engine** | Tuned `XGBClassifier` trained on 42,372 customers (`features_v2`, 5-fold ROC-AUC `0.8485 ± 0.0029`). | 🟢 Implemented | [notebooks/01_explore_data.ipynb](notebooks/01_explore_data.ipynb) |
| **SHAP Explainable AI** | `shap.TreeExplainer` global summary and per-customer force plots (TP, FP, FN). | 🟢 Implemented | [notebooks/01_explore_data.ipynb](notebooks/01_explore_data.ipynb) |
| **Consumption Feature Engineering** | 15 global + 588 weekly windowed features (`mean_w*`, `std_w*`, `zero_days_w*`, `max_w*`). | 🟢 Implemented | [notebooks/01_explore_data.ipynb](notebooks/01_explore_data.ipynb) |
| **Modular Python AI Package (`src/`)** | Production `data_loader.py`, `features.py`, `train.py`, `evaluate.py`, and `inference.py` for 1,034-day model. | 🔵 Planned | [src/](src) *(0-byte placeholders)* |
| **Live 12-Month Bill ML + SHAP** | Live `damini-bill-xgb-v1` (`16` features, SHA-256 manifest verification, SHAP, 11 SGCC peer bands). | 🟢 Implemented | [backend/app/ml/model_service.py](backend/app/ml/model_service.py) |
| **FastAPI REST API (`/api/v1`)** | `/health`, `/ml/status`, `/samples`, `/analyze`, `/analyze-bills`, `/bill-samples`, `/peer-benchmarks`, `/simulation/*`. | 🟢 Implemented | [backend/app/routes/api_v1.py](backend/app/routes/api_v1.py) |
| **10-Min Meter Simulation Worker** | Deterministic 10-min telemetry generator, monthly aggregator, and worker heartbeat for demo meters. | 🟢 Implemented | [backend/app/workers/simulation_worker.py](backend/app/workers/simulation_worker.py) |
| **Strict CSV Validation** | Checks extension, MIME, UTF-8, `date`/`kwh` headers, duplicates, `null` vs. `0.0`, completeness %. | 🟢 Implemented | [backend/app/services/csv_validator.py](backend/app/services/csv_validator.py) |
| **AI Bridge & Inference Router** | Routes live 12-month XGBoost+SHAP inference and daily-series analysis through a unified contract interface. | 🟢 Implemented | [backend/app/services/ai_bridge.py](backend/app/services/ai_bridge.py) |
| **Consumer Explanation Mapper** | Converts SHAP factors & context intervals into plain-language summaries and checklists. | 🟢 Implemented | [backend/app/services/explanation_mapper.py](backend/app/services/explanation_mapper.py) |
| **Automatic Meter Telemetry Fetch** | Deterministic 30-day & 10-minute simulated meter telemetry feed for MVP demos (no utility passwords). | 🟢 Implemented | [backend/app/routes/api_v1.py](backend/app/routes/api_v1.py) |
| **Rate Limiting & Request Logging** | Per-IP sliding-window limiter (`10 req/min` on `POST /api/v1/analyze`) and request IDs. | 🟢 Implemented | [backend/app/middleware/rate_limit.py](backend/app/middleware/rate_limit.py) |
| **React Multi-Page Web App** | Landing page, `/analyze`, `/about`, `/guide`, auth pages, and `/dashboard/*` workspace. | 🟢 Implemented | [frontend/src/App.tsx](frontend/src/App.tsx) |
| **Interactive Charts & XAI UI** | Recharts daily/weekly visualizations, anomaly interval shading, and SHAP factor cards. | 🟢 Implemented | [frontend/src/components/results/ConsumptionChart.tsx](frontend/src/components/results/ConsumptionChart.tsx) |
| **PostgreSQL Schema & Migration** | 10 `damini_*` tables (`profiles`, `meters`, `context_intervals`, `reports`, `notifications`, `preferences`, `meter_readings`, `monthly_aggregates`, `analyses`, `worker_status`). | 🟢 Implemented | [scripts/migrate.mjs](scripts/migrate.mjs) |
| **Authentication & Workspace Sync** | Neon Auth (`@neon/auth`), protected `/dashboard` routes, and Hono serverless workspace API. | 🟢 Implemented | [functions/damini.ts](functions/damini.ts) |
| **Cross-Household Intelligence** | Opt-in peer comparison & 1D-CNN embeddings (UI scaffolded at `/dashboard/peer-insights`). | 🔵 Planned | [docs/02-architecture/cross-household-analysis.md](docs/02-architecture/cross-household-analysis.md) |

---

## Tech Stack

### Technology Summary

| Category | Verified Technologies & Versions |
|---|---|
| **Programming Languages** | Python (`3.12` backend / CI, `3.14` notebook), TypeScript (`~7.0.2`), JavaScript (ESM scripts), SQL (PostgreSQL) |
| **Frontend Frameworks & Libraries** | React (`^19.3.1`), Vite (`^8.4.0`), `react-router-dom` (`^7.18.7`), Tailwind CSS (`^4.3.5`), `lucide-react` (`^1.91.0`), `lenis` (`^1.3.30`) |
| **Backend Frameworks & Runtime** | FastAPI (`0.168.0`), Starlette (`1.10.0`), Uvicorn (`0.56.0`), Pydantic (`2.14.4`), Node.js (`22.16+` / `24` in CI), Hono (`^4.13.26`) |
| **Artificial Intelligence & Machine Learning** | XGBoost (`3.4.1`), Scikit-learn (`1.9.0`), Joblib (`1.6.0`); ad-hoc notebook experiments: LightGBM (`4.7.0`), PyTorch (`2.14.0+cpu`), `imbalanced-learn` (`0.14.2`) |
| **Explainable AI** | SHAP (`0.52.0` — `shap.TreeExplainer`, `summary_plot`, `force_plot`) |
| **Data Processing & Visualization** | Pandas (`3.0.5`), NumPy (`2.5.3`), SciPy (`1.18.1`), Recharts (`^3.11.3`), Matplotlib (`3.11.1`), Seaborn (`0.13.2`) |
| **Database** | PostgreSQL via Neon (`psycopg[binary]==3.3.10`, `psycopg-pool==3.3.4`, `pg ^8.23.1`) — optional in stateless MVP mode |
| **Authentication & Security** | `@neon/auth` (`^0.8.2`), `jose` (`^6.3.1`), per-IP `RateLimitMiddleware`, strict CSV/MIME/UTF-8 validation |
| **Research & Development Platforms** | Jupyter Notebook (`1.1.1`), JupyterLab (`4.6.3`), `oxlint` (`^1.94.0`) |
| **Deployment & Hosting** | Vercel (`frontend/vercel.json`), Render (`render.yaml`), Neon Serverless Functions (`@neon/functions ^0.11.0`) |
| **Version Control** | Git, GitHub (`saidulislamshehab/Damini`) |
| **CI/CD** | GitHub Actions ([.github/workflows/ci-cd.yml](.github/workflows/ci-cd.yml)) |
| **Testing Tools** | Pytest (`9.2.0`) + `httpx` (`0.29.0`), Vitest (`^5.1.2`) + `@testing-library/react` (`^16.3.3`) + `jsdom` (`^31.3.0`) |

### Detailed Stack Breakdown

#### Frontend & Application Runtime
- **Framework & Language:** React `^19.3.1`, TypeScript `~7.0.2`, Vite `^8.4.0` ([frontend/package.json](frontend/package.json))
- **Routing & Smooth Scroll:** `react-router-dom` `^7.18.7`, `lenis` `^1.3.30`
- **Styling & Icons:** Tailwind CSS `^4.3.5` (`@tailwindcss/vite`), `lucide-react` `^1.91.0`, custom CSS tokens ([frontend/src/styles/tokens.css](frontend/src/styles/tokens.css))
- **Data Visualization:** Recharts `^3.11.3`
- **State & Auth/Realtime SDKs:** React Context (`ThemeContext`, `WorkspaceContext`), `@neon/auth` `^0.8.2`, `@neon/realtime` `^0.2.3`, `@neon/realtime-react` `^0.2.0`
- **Testing & Linting:** Vitest `^5.1.2`, `@testing-library/react` `^16.3.3`, `jsdom` `^31.3.0`, `oxlint` `^1.94.0`

### Artificial Intelligence & Machine Learning
- **Language:** Python `3.14` (notebook `.venv`) / `3.12` (CI & backend `requirements.txt` target for `numpy==2.5.3`)
- **Modeling:** `xgboost==3.4.1`, `scikit-learn==1.9.0` (`MinMaxScaler`, `StratifiedKFold`, `RandomizedSearchCV`)
- **Data Processing:** `pandas==3.0.5`, `numpy==2.5.3`, `scipy==1.18.1`, `joblib==1.6.0`
- **Research Environment:** `jupyter==1.1.1`, `matplotlib==3.11.1`, `seaborn==0.13.2` ([requirements.txt](requirements.txt))
- **Ad-Hoc Notebook Experiments (not in `requirements.txt`):** `imbalanced-learn==0.14.2`, `lightgbm==4.7.0`, `torch==2.14.0+cpu`

### Explainable AI
- **Attribution Engine:** `shap==0.52.0` (`shap.TreeExplainer`)
- **Visualizations:** `shap.summary_plot` and `shap.force_plot` in [01_explore_data.ipynb](notebooks/01_explore_data.ipynb); Recharts `ReferenceArea` anomaly highlighting and plain-language factor cards in [frontend/src/components/results/](frontend/src/components/results).

### Backend, Database & Infrastructure
- **API Framework:** FastAPI `0.168.0`, Starlette `1.10.0`, Uvicorn `0.56.0`, Pydantic `2.14.4`, `pydantic-settings==2.16.4` ([backend/requirements.txt](backend/requirements.txt))
- **Database:** PostgreSQL (`psycopg[binary]==3.3.10`, `psycopg-pool==3.3.4`, `pg ^8.23.1`) — optional in stateless MVP mode ([backend/app/db/postgres.py](backend/app/db/postgres.py))
- **Edge/Serverless Functions:** Hono `^4.13.26`, `jose` `^6.3.1`, `@neon/functions` `^0.11.0` ([functions/damini.ts](functions/damini.ts))
- **Testing & CI/CD:** `pytest==9.2.0`, `httpx==0.29.0`, GitHub Actions ([.github/workflows/ci-cd.yml](.github/workflows/ci-cd.yml)), Vercel ([frontend/vercel.json](frontend/vercel.json)), Render ([render.yaml](render.yaml))

---

## System Architecture

```mermaid
flowchart TB
    subgraph Presentation["Presentation Layer (frontend/) — Implemented"]
        Consumer["Household Consumer (Browser)"]
        UI["React 19 + TypeScript + Recharts<br/>(/, /analyze, /dashboard/*)"]
    end

    subgraph Application["Application Layer (backend/ & functions/) — Implemented"]
        API["FastAPI /api/v1<br/>(CORS, RequestLogging, RateLimit)"]
        CSV["CSV Validator<br/>(Schema, ISO Dates, null vs 0.0)"]
        Mapper["Explanation Mapper<br/>(Context + Verification Checklist)"]
        Bridge["AI Bridge<br/>(12-Month Live + Daily Router)"]
        Edge["Hono Workspace API<br/>(functions/damini.ts)"]
    end

    subgraph AIML["AI / ML Layer (notebooks/, models/, backend/app/ml/)"]
        LiveBill["Live 12-Month XGBoost + SHAP<br/>(bill_inference.py + model_service.py)"]
        Infer["Live Daily Inference [PLANNED]<br/>(src/inference.py)"]
        Worker["10-Min Simulation Worker<br/>(simulation_worker.py)"]
    end

    subgraph Data["Data Layer — Optional Postgres / Artifacts"]
        PG[("Neon PostgreSQL<br/>(10 damini_* tables)")]
        BillArt["Tracked Bill Artifacts<br/>(models/bill_anomaly/)"]
        Artifacts["Local Daily Artifacts [gitignored]<br/>(models/*.json, *.pkl)"]
    end

    Consumer --> UI
    UI -->|REST JSON / Multipart| API
    UI -->|Workspace CRUD| Edge
    API --> CSV --> Bridge
    API -->|POST /analyze-bills| LiveBill
    LiveBill --> BillArt
    Worker -->|10-Min Ticks & Aggregates| PG
    Worker -->|Auto Inference| LiveBill
    Bridge -.->|Daily Live Mode| Infer
    Infer -.-> Artifacts
    Bridge --> Mapper --> API
    API -.->|Optional Pool / Simulation| PG
    Edge --> PG
```

Damini separates HTTP validation, AI inference, and UI rendering behind the shared contract in [docs/02-architecture/api-contract.md](docs/02-architecture/api-contract.md). The FastAPI backend runs statelessly by default (`DATABASE_URL` optional), serves live 12-month XGBoost + SHAP inference via `model_service.py`, and bridges daily analysis through `ai_bridge.py` while `src/inference.py` is being finalized.

---

## AI/ML and Explainable AI Pipeline

### Dataset Overview (`VERIFIED` from [notebooks/01_explore_data.ipynb](notebooks/01_explore_data.ipynb))
- **Source File:** `data/raw/data set.csv` (gitignored, local-only)
- **Dimensions:** `42,372` customers (`CONS_NO`) × `1,036` columns (`CONS_NO`, `FLAG`, plus `1,034` daily kWh columns from `1/1/2014` to `10/25/2016`)
- **Class Distribution:** `8.53%` positive (`FLAG=1`), `91.47%` negative (`FLAG=0`)
- **Missing Data:** `11,233,528` missing (`NaN`) cells across all 42,372 customers

### Feature Engineering & Preprocessing
1. **Cleaning (`Cell 27` / `Cell 54`):** Per-day column mode imputation (`fillna(mode)`) followed by outlier capping at the 99.5th percentile (`usage_clean.clip(upper=cap_value)`). *(Note: capping on the full matrix before CV is a known leakage item to fix in `src/train.py`.)*
2. **Global Features (15):** `mean_usage`, `std_usage`, `min_usage`, `max_usage`, `zero_days`, `peak_to_avg`, `total_usage`, `trend` (last 30d − first 30d), `cv_usage`, `pct_drop` (clipped `[-5, 5]`), `max_zero_streak`, `median_usage`, `skew_usage`, `low_usage_days` (<10% of customer mean), `month_to_month_std`.
3. **Weekly Windowed Features (588):** `1034 // 7 = 147` weekly chunks (`w0..w146`) × 4 statistics (`mean_w{w}`, `std_w{w}`, `zero_days_w{w}`, `max_w{w}`), forming `features_v2` (`(42372, 603)`).

### Model Architecture & Tuning
- **Classifier:** `XGBClassifier` (`xgboost==3.4.1`) with `MinMaxScaler` fit inside each training fold and `scale_pos_weight ≈ 10.72` (`n_neg / n_pos`).
- **Best Hyperparameters (`RandomizedSearchCV`, 30 iterations, `scoring="average_precision"`):** `n_estimators=500`, `max_depth=6`, `learning_rate=0.03`, `subsample=0.9`, `colsample_bytree=0.7`, `min_child_weight=7`, `gamma=0.3`, `eval_metric="logloss"`.

### Model Evaluation (`VERIFIED` Notebook Measurements)

| Experiment | Accuracy | Precision | Recall | F1-Score | ROC-AUC |
|---|---|---|---|---|---|
| **Tuned XGBoost (5-Fold Stratified CV, `Cell 44`, `t=0.50`)** | *Not printed* | `0.4085 ± 0.0157` | `0.5308 ± 0.0172` | *Not printed* | `0.8485 ± 0.0029` |
| **Tuned XGBoost (80/20 Split, `Cell 43`, `t=0.55`)** | *Not printed* | `0.475` | `0.480` | `0.477` | `0.8485` |
| **Baseline XGBoost (5-Fold CV, `Cell 33`, `t=0.50`)** | `0.8958 ± 0.0022` | `0.4105 ± 0.0073` | `0.5059 ± 0.0146` | `0.4531 ± 0.0053` | `0.8375 ± 0.0048` |
| **Stacking Ensemble (`XGB+LGBM+RF`, `Cell 29`, 15 feats)** | `0.7154 ± 0.0025` | `0.1792 ± 0.0015` | `0.6523 ± 0.0017` | `0.2812 ± 0.0018` | `0.7582 ± 0.0062` |

*Confusion matrix, FPR, FNR, PR-AUC, and probability calibration metrics are planned for `src/evaluate.py` (only early 8/15-feature cells printed full confusion matrices in the notebook).*

### Explainable AI & Pipeline Diagram
`shap.TreeExplainer(final_model)` computes exact Shapley values across all 603 features (`(500, 603)` test sample in `Cell 56`) plus individual `force_plot` attributions for TP, FP, and FN cases (`Cells 58–60`). For consumers, SHAP explains **which weeks and statistical shifts drove the model's score**, but cannot prove physical tampering or motive.

```mermaid
flowchart LR
    Raw["Raw Daily kWh<br/>(42,372 x 1,034)"] --> Clean["Mode Imputation +<br/>99.5th Pct Clipping"]
    Clean --> Feat["Feature Engineering<br/>(15 Global + 588 Weekly = 603)"]
    Feat --> Scale["MinMaxScaler<br/>(Fit on Train Fold)"]
    Scale --> XGB["XGBClassifier<br/>(scale_pos_weight ~ 10.72)"]
    XGB --> SHAP["SHAP TreeExplainer<br/>(Local Attributions)"]
    SHAP --> UI["Consumer Report<br/>(Highlighted Weeks + Alternatives)"]
```

### Related Research & Repository

- **Upstream ML & Prototype Repository:** [`xerinz/xai-electricity-theft` (`bill-anomaly-prototype`)](https://github.com/xerinz/xai-electricity-theft/tree/bill-anomaly-prototype)
- **Research Objectives:** Investigate how household-level anomaly detection can be strengthened through **cross-household peer analysis**—specifically reducing false positives during shared feeder outages and detecting false negatives caused by substituted or injected consumption profiles ([cross-household-analysis.md](docs/02-architecture/cross-household-analysis.md)).
- **Methodology:** Combines exploratory `XGBClassifier` + `SHAP TreeExplainer` modeling on the SGCC smart-meter dataset (including the 12-month bill-anomaly prototype and quantile peer-reference extraction) with planned post-MVP research into opt-in peer-group normalization, pseudonymized `1D-CNN` time-series embeddings, and Approximate Nearest Neighbor (ANN) cosine similarity search.
- **Relationship to Damini (`Implemented` vs. `Research-Stage`):**
  - **Implemented in Damini:** The productionized 12-month `damini-bill-xgb-v1` artifacts (`models/bill_anomaly/`) and static 11-band SGCC peer reference endpoints (`/api/v1/peer-benchmarks`, `/api/v1/peer-benchmarks/compare`) originate from this upstream research.
  - **Research-Stage / Post-MVP (`OUT OF SCOPE` for MVP):** Live multi-household opt-in data sharing, `1D-CNN` embedding similarity search, and automated feeder-level outage correlation remain documented research directions and are **not** active in the current application.

---

## Database Schema & ER Diagram

PostgreSQL persistence is **optional** for stateless `/api/v1/analyze` and `/api/v1/analyze-bills` requests (`backend/app/db/postgres.py` checks `DATABASE_URL` lazily) and is provisioned for workspace persistence, 10-minute simulated telemetry, and ML analysis history via [scripts/migrate.mjs](scripts/migrate.mjs) (`10` `damini_*` tables).

```mermaid
erDiagram
    DAMINI_PROFILES ||--o{ DAMINI_METERS : owns
    DAMINI_PROFILES ||--o{ DAMINI_CONTEXT_INTERVALS : defines
    DAMINI_PROFILES ||--o{ DAMINI_REPORTS : saves
    DAMINI_PROFILES ||--o{ DAMINI_NOTIFICATIONS : receives
    DAMINI_PROFILES ||--|| DAMINI_PREFERENCES : configures
    DAMINI_METERS ||--o{ DAMINI_METER_READINGS : records
    DAMINI_METERS ||--o{ DAMINI_MONTHLY_AGGREGATES : summarizes
    DAMINI_METERS ||--o{ DAMINI_ANALYSES : produces

    DAMINI_PROFILES {
        text user_id PK
        text name
        text email
        text city
        text utility
        text meter_number
        text updated_at
    }

    DAMINI_METERS {
        text id PK
        text user_id FK
        text label
        text meter_type
        text utility
        boolean is_simulated
        text simulation_scenario
    }

    DAMINI_CONTEXT_INTERVALS {
        text id PK
        text user_id FK
        text meter_id FK
        text interval_type
        text start_date
        text end_date
    }

    DAMINI_REPORTS {
        text id PK
        text user_id FK
        text meter_id FK
        text title
        text risk_category
        jsonb scenario_json
    }

    DAMINI_METER_READINGS {
        text id PK
        text user_id FK
        text meter_id FK
        timestamptz timestamp_utc
        double interval_kwh
        text data_source
    }

    DAMINI_MONTHLY_AGGREGATES {
        text id PK
        text meter_id FK
        date period_start
        double total_kwh
        double completeness_percentage
        boolean is_projected
    }

    DAMINI_ANALYSES {
        text id PK
        text meter_id FK
        text model_version
        text risk_band
        text classification
        text inference_status
    }
```

*Also includes `damini_notifications`, `damini_preferences`, and `damini_worker_status` (worker heartbeat & tick counters).*

---

## Security & Role-Based Access Control

- **Authentication & RBAC:** Core `/api/v1/analyze` operates statelessly for anonymous `consumer` sessions without requiring utility portal credentials. Workspace routes (`/dashboard/*`) use `@neon/auth` (`frontend/src/lib/neonAuth.ts`) and JWT verification (`jose`) in `functions/damini.ts` to scope `damini_*` records strictly by `user_id` (no admin or utility-operator roles exist).
- **File Upload & Input Validation:** [csv_validator.py](backend/app/services/csv_validator.py) restricts uploads to `.csv`, `text/csv` / `text/plain`, `≤ 5 MB`, valid UTF-8, ISO-8601 dates, and finite non-negative kWh values.
- **Rate Limiting & Safe Logging:** [rate_limit.py](backend/app/middleware/rate_limit.py) enforces `10 requests/minute/IP` on `POST /api/v1/analyze` (`429 RATE_LIMIT_EXCEEDED` with `Retry-After`). [logging.py](backend/app/middleware/logging.py) logs request IDs and latency without logging raw CSV rows or vacation dates.
- **Secrets & Responsible AI:** `.env` / `.env.local`, `data/raw/`, and `models/` are gitignored. Outputs are strictly framed as statistical anomalies requiring independent verification.

---

## Project Structure

```text
Damini/
├── .github/workflows/
│   └── ci-cd.yml                      # CI/CD workflow configuration
├── backend/                           # FastAPI REST API & validation (Turja)
│   ├── app/
│   │   ├── config.py                  # Pydantic settings (.env / .env.local)
│   │   ├── main.py                    # FastAPI app, CORS, global error handlers
│   │   ├── db/postgres.py             # Lazy psycopg connection pool & health check
│   │   ├── middleware/                # RequestLoggingMiddleware & RateLimitMiddleware
│   │   ├── ml/                        # Artifact SHA-256 verifier & canonical 12-month ML service
│   │   ├── routes/api_v1.py           # /health, /ml/status, /analyze, /analyze-bills, /simulation/*
│   │   ├── schemas/analysis.py        # Pydantic v2 contracts
│   │   ├── services/                  # csv_validator, ai_bridge, bill_inference, explanation_mapper
│   │   └── workers/                   # 10-min meter data generator, monthly aggregator, simulation worker
│   ├── tests/                         # pytest suite (34 passing tests)
│   ├── .env.example                   # Safe backend env template
│   └── requirements.txt               # Backend Python dependencies
├── frontend/                          # React + TypeScript + Vite app (Shehab)
│   ├── public/assets/                 # Local editorial images (9 assets)
│   ├── src/
│   │   ├── components/                # landing/, upload/, results/, workspace/, analyze/, common/
│   │   ├── context/                   # ThemeContext & WorkspaceContext
│   │   ├── lib/                       # dailyAnalytics, neonApi, neonAuth, neonRealtime
│   │   ├── pages/                     # Landing, Analyze, Guide, Auth, Dashboard (Overview, Meters, Notifications, etc.)
│   │   ├── services/api.ts            # Typed REST client
│   │   ├── types/analysis.ts          # TypeScript contracts
│   │   ├── utils/billToScenario.ts    # Converts bill analysis responses to workspace reports
│   │   └── __tests__/                 # Vitest suite (7 files, 32 passing tests)
│   ├── .env.example                   # Safe frontend env template
│   ├── package.json                   # Frontend dependencies & scripts
│   └── vercel.json                    # Vercel deployment config
├── functions/
│   └── damini.ts                      # Hono serverless workspace & DB endpoints
├── notebooks/
│   └── 01_explore_data.ipynb          # 65-cell ML & SHAP research notebook
├── scripts/
│   ├── migrate.mjs                    # Postgres schema migration (damini_* tables)
│   ├── setup-vite-env.mjs             # Vite env helper
│   └── verify-neon-e2e.mjs            # End-to-end Neon verification script
├── src/                               # [PLACEHOLDER] Modular AI package (0-byte files)
│   ├── __init__.py
│   ├── data_loader.py
│   ├── evaluate.py
│   ├── features.py
│   └── train.py
├── docs/                              # Engineering, architecture, and QA reports (docs/qa/)
├── data/                              # [GITIGNORED] Local raw/processed datasets
├── models/
│   └── bill_anomaly/                  # Tracked 12-month XGBoost+SHAP artifacts & SHA-256 manifest.json
├── output.png                         # Feature importance plot (notebook)
├── outputafterfeatures.png            # Feature importance plot (notebook)
├── package.json                       # Root workspace scripts & Neon dependencies
├── render.yaml                        # Render deployment blueprint
├── requirements.txt                   # Root ML/notebook Python dependencies
├── story.md                           # Project narrative & user journey notes
├── AGENTS.md                          # Mandatory AI coding agent rules
└── README.md                          # Project overview & developer guide
```

---

## Getting Started & Setup

### Prerequisites
- **Python:** `3.12+` (required by `numpy==2.5.3` in `backend/requirements.txt`; `3.14` used in ML notebook)
- **Node.js:** `22.16+` and `npm` `10.9+`
- **Database:** Optional (Neon PostgreSQL only required for workspace persistence; stateless analysis runs without a DB)

### Step 1: Clone the Repository
```bash
git clone https://github.com/saidulislamshehab/Damini.git
cd Damini
```

### Step 2: Configure the Python Environment (AI Research)
```bash
python -m venv .venv
# Windows PowerShell:
.venv\Scripts\Activate.ps1
# macOS / Linux:
source .venv/bin/activate

pip install -r requirements.txt
```

### Step 3: Prepare Dataset and Model Artifacts (Research Only)
- Tracked 12-month bill anomaly artifacts (`models/bill_anomaly/`) are included in the repository and verified via SHA-256 `manifest.json`.
- Raw daily dataset (`data/raw/data set.csv`) and 1,034-day artifacts (`models/final_xgboost_windowed_model.json`, `scaler.pkl`, `feature_columns.pkl`, `shap_explainer.pkl`) are **gitignored** and must be obtained from the AI team (`Fahmid` / `Erin`) for notebook research.

### Step 4: Configure Environment Variables
Copy the example files (never commit `.env` or `.env.local`):
- **Backend (`backend/.env`):** See [backend/.env.example](backend/.env.example) (`CORS_ORIGINS=http://localhost:5173,http://127.0.0.1:5173`, `MAX_CSV_BYTES=5242880`, `RATE_LIMIT_ANALYZE_PER_MINUTE=10`, optional `DATABASE_URL`).
- **Frontend (`frontend/.env`):** See [frontend/.env.example](frontend/.env.example) (`VITE_API_BASE_URL=http://127.0.0.1:8000/api/v1`).

### Step 5: Start the Backend
```bash
cd backend
python -m venv .venv
# Windows: .\.venv\Scripts\pip install -r requirements.txt
# Windows: .\.venv\Scripts\uvicorn app.main:app --reload --port 8000
# macOS/Linux: ./.venv/bin/pip install -r requirements.txt && ./.venv/bin/uvicorn app.main:app --reload --port 8000
```

### Step 6: Start the Frontend
```bash
cd frontend
npm install
npm run dev
```
Open `http://localhost:5173/` (or `http://127.0.0.1:5173/`).

### Step 7: Run the AI/ML Pipeline
Open [notebooks/01_explore_data.ipynb](notebooks/01_explore_data.ipynb) in Jupyter (`jupyter notebook`) using the root `.venv` when `data/raw/data set.csv` is present locally. *(Modular `src/` scripts are currently 0-byte placeholders.)*

### Step 8: Verify the Application
Verified passing in this repository:
```bash
# Backend tests (34/34 passed)
cd backend && .\.venv\Scripts\pytest -v

# Frontend production build & tests (build succeeded; 7 test files, 32/32 passed)
cd frontend && npm run build && npx vitest run

# Backend health check (while running)
curl http://127.0.0.1:8000/api/v1/health
```

---

## Sample Consumption Data & Demo Scenarios

Damini's core analysis workflow is stateless-first (authentication is only used for optional `/dashboard/*` workspace features). Pre-configured sample scenarios are exposed via `GET /api/v1/bill-samples` and `GET /api/v1/samples`:

| Scenario ID | Condition | Purpose |
|---|---|---|
| `suspicious_drop` | Unusual multi-day drop (`MTR-DEMO-DROP-02`) | Demonstrates flagged interval highlighting & SHAP drivers. |
| `normal_household` | Steady daily baseline (`MTR-DHK-4092`) | Demonstrates normal classification & low risk band. |
| `vacation_context` / `vacation_fp` | Drop overlapping user-marked absence dates | Demonstrates false-positive contextualization. |

### Valid Sample CSV (`synthetic_sample.csv`)
```csv
date,kwh
2026-11-01,10.8
2026-11-02,11.2
2026-11-03,10.5
2026-11-04,
2026-11-05,0.0
2026-11-06,2.1
2026-11-07,1.9
```
*(Blank `kwh` = missing telemetry `null`; `0.0` = valid zero recorded usage such as an outage or absence.)*

---

## Electricity Consumption Analysis & Business Logic Rules

1. **Consumption Data Validation ([csv_validator.py](backend/app/services/csv_validator.py)):** Requires UTF-8 `.csv` (`≤ 5 MB`), `date` (`YYYY-MM-DD`) and `kwh` (`>= 0.0`, finite) headers, no duplicate dates, and at least 1 data row. Missing cells (`""`, `NaN`, `null`) remain `None` rather than `0.0`.
2. **Model Input Requirements:** The trained notebook model requires `1,034` daily readings (`603` features in `features_v2`). Bridging shorter 30–90 day CSVs is an open AI research task.
3. **Classification & Thresholds:** Notebook CV evaluated `t=0.50` and `t=0.55`; `explanation_mapper.py` maps raw probability to `low` (`< 0.4`), `moderate` (`0.4–0.69`), and `high` (`>= 0.7`), flagging `is_calibrated: false` because `scale_pos_weight ≈ 10.72` shifts raw probabilities.
4. **Four Anomaly Categories ([ai-evaluation.md](docs/04-development/ai-evaluation.md)):** (1) *Consumption Underreporting* (`VERIFIED` primary model target), (2) *Missing/Interrupted Readings* (load shedding vs. tampering), (3) *Substituted Patterns* (`RESEARCH REQUIRED` FN risk), and (4) *Artificially Generated Patterns* (`RESEARCH REQUIRED`).
5. **False Positive & Negative Handling:** User-entered `vacation` and `outage` intervals (`context_intervals`) are treated as **contextual evidence**, never blind overrides. Upward consumption spikes (high-bill complaints) cannot yet be attributed to downstream tapping by the drop-trained XGBoost model.
6. **XAI Interpretation Rules:** Outputs must never accuse a consumer of theft; every suspicious result pairs SHAP drivers with legitimate alternative explanations and safe verification steps.
7. **Meter Data Acquisition Rules:** Manual CSV upload and 12-month bill entry are the primary MVP paths; Automatic Meter Fetch currently serves deterministic simulated feeds due to the lack of official public utility APIs.

---

## The 2-Minute Exhibition Demo Script

- **0:00–0:20 | Problem Introduction:** Explain how household consumers face unexpected electricity bills and load shedding, and why black-box "theft" flags without evidence or context are unusable.
- **0:20–0:45 | Consumer Data Acquisition:** Open `/analyze`, show the non-accusatory disclaimer banner, and load a 12-month bill profile (or upload a CSV).
- **0:45–1:10 | AI Consumption Analysis:** Trigger `POST /api/v1/analyze-bills`, noting schema validation, `model_version` (`damini-bill-xgb-v1`), and peer benchmark comparison.
- **1:10–1:40 | Explainable AI Visualization:** Point to the Recharts consumption graph against the SGCC peer reference band and the SHAP `TreeExplainer` factor breakdown.
- **1:40–2:00 | Consumer Interpretation & Verification:** Add a vacation/outage date range in the Context Calendar to show false-positive contextualization, then review alternative legitimate causes and the safe utility verification checklist.

---

## Development & Git Workflow

- **Branching Strategy (GitHub Flow):** `main` + short-lived feature branches (`feature/frontend-*`, `feature/backend-*`, `feature/ai-*`, `docs/*`, `fix/*`). See [git-workflow.md](docs/04-development/git-workflow.md).
- **Conventional Commits:** `feat:`, `fix:`, `docs:`, `refactor:`, `test:`, `chore:`.
- **Parallel Development:** [api-contract.md](docs/02-architecture/api-contract.md) is the shared contract so frontend, backend, and AI (`src/`) teams can develop independently against agreed schemas.
- **Clean Repository Rules:** Never commit `.env*`, `data/raw/`, or `models/*.pkl`; respect module ownership; coordinate shared contract edits with Tanjim; run `pytest` / `vitest` before merging.

---

## Troubleshooting

1. **Python dependency install fails (`requirements.txt` vs `backend/requirements.txt`):** Use `backend/requirements.txt` inside a **Python 3.12+** `backend/.venv` for running the FastAPI server; root `requirements.txt` is for the full ML/Jupyter environment.
2. **Missing `data/raw/data set.csv` or `models/*.pkl`:** Daily 1,034-day raw data and notebook artifacts are gitignored. Tracked 12-month bill artifacts live in `models/bill_anomaly/`.
3. **Artifact verification error (`/api/v1/ml/status`):** Verify all 4 files in `models/bill_anomaly/` match the SHA-256 checksums in `models/bill_anomaly/manifest.json`.
4. **Invalid CSV format (`422 INVALID_CSV_SCHEMA` / `INVALID_DATE_FORMAT`):** Ensure UTF-8 encoding, exact `date,kwh` headers, `YYYY-MM-DD` dates, no duplicate dates, and non-negative numbers.
5. **Frontend cannot reach backend (`CORS` / network error):** Confirm FastAPI is running on `http://127.0.0.1:8000` and `frontend/.env` has `VITE_API_BASE_URL=http://127.0.0.1:8000/api/v1`.
6. **Rate limit exceeded (`429 RATE_LIMIT_EXCEEDED`):** Default limit is `10` requests/minute/IP on `POST /api/v1/analyze` and `/api/v1/analyze-bills`; wait for `Retry-After` or set `RATE_LIMIT_ENABLED=false` locally.
7. **Database connection errors (`postgres_connected: false`):** Expected when `DATABASE_URL` is unset; core `/api/v1/analyze` and `/api/v1/analyze-bills` remain functional in stateless mode.

---

## Current Status & Development Roadmap

- [x] **Phase 0 & 1:** Repository audit, utility data acquisition feasibility study, and 25+ Markdown docs.
- [x] **Phase 2 & 3 (Research):** Exploratory ML pipeline (`features_v2`, tuned XGBoost) and SHAP `TreeExplainer` in [01_explore_data.ipynb](notebooks/01_explore_data.ipynb).
- [x] **Phase 4:** Shared architecture and API contract ([api-contract.md](docs/02-architecture/api-contract.md)).
- [x] **Phase 5 & 6 (Application MVP):** React + Vite frontend (`32/32` Vitest passing) and FastAPI backend (`34/34` pytest passing) with live 12-month XGBoost+SHAP bill analysis and 10-minute simulation worker.
- [ ] **Phase 7:** Modularize `src/` (`features.py`, `train.py`, `evaluate.py`, `inference.py`), adapt daily model for 30–90 day windows, and calibrate probabilities.
- [ ] **Phase 8 & 9:** End-to-end live-model evaluation, security review, deployment, and final exhibition.

**Post-MVP Future Research (`OUT OF SCOPE` for MVP):** Shorter consumption-window adaptation, opt-in cross-household intelligence, 1D-CNN embedding similarity search ([cross-household-analysis.md](docs/02-architecture/cross-household-analysis.md)), authorized utility API partnerships, and non-invasive ESP32 optical pulse monitoring.

---

## Documentation Index

- **Foundation:** [Project Overview](docs/01-foundation/project-overview.md) · [Requirements](docs/01-foundation/requirements.md) · [PRD](docs/01-foundation/prd.md) · [Tech Stack](docs/01-foundation/tech-stack.md) · [Feasibility Study](docs/01-foundation/feasibility-study.md)
- **Architecture:** [Architecture](docs/02-architecture/architecture.md) · [Folder Structure](docs/02-architecture/folder-structure.md) · [API Contract](docs/02-architecture/api-contract.md) · [AI Architecture](docs/02-architecture/ai-architecture.md) · [Data Acquisition](docs/02-architecture/data-acquisition.md) · [Cross-Household Research](docs/02-architecture/cross-household-analysis.md) · [Frontend](docs/02-architecture/frontend-architecture.md) · [Backend](docs/02-architecture/backend-architecture.md) · [Database Schema](docs/02-architecture/database-schema.md) · [Authentication](docs/02-architecture/authentication.md) · [Authorization](docs/02-architecture/authorization.md)
- **Design:** [Theme](docs/03-design/theme.md) · [Responsive Design](docs/03-design/responsive-design.md)
- **Development:** [Team Responsibilities](docs/04-development/team-responsibilities.md) · [Git Workflow](docs/04-development/git-workflow.md) · [Development Roadmap](docs/04-development/development-roadmap.md) · [Testing](docs/04-development/testing.md) · [AI Evaluation](docs/04-development/ai-evaluation.md)
- **Security & Deployment:** [Security & Responsible AI](docs/05-security-deployment/security.md) · [Deployment](docs/05-security-deployment/deployment.md)
- **QA & Audits:** [Complete System QA Report](docs/qa/complete-system-qa-report.md) · [Responsive Design Audit](docs/qa/responsive-design-audit.md)
- **AI Agent Guidelines:** [AGENTS.md](AGENTS.md)

---

## Known Limitations & Responsible AI

- **Input Window Mismatch:** The trained XGBoost model expects `1,034` daily readings, whereas consumers typically export 30–90 days.
- **Daily Pipeline Modularization:** Live 12-month XGBoost + SHAP inference is active on `/api/v1/analyze-bills`, while 1,034-day `src/inference.py` modularization remains in progress.
- **Dataset & Generalization:** Training data (`1/1/2014`–`10/25/2016`) is derived from an external SGCC smart-meter dataset (unvalidated on local residential tariffs), and 99.5th-percentile clipping in the notebook was applied before splitting.
- **High-Bill vs. Underreporting:** The current classifier is trained primarily on consumption drop/underreporting patterns, not upward downstream tapping.
- **Uncalibrated Scores & FP/FN Risks:** `scale_pos_weight ≈ 10.72` yields uncalibrated probabilities (`Precision ≈ 0.4085` at `t=0.50`). Vacations, load shedding, and realistic substituted data remain challenging without independent verification.

> **Responsible AI Disclaimer:** Damini identifies statistically suspicious electricity consumption patterns. It does not establish legal, physical, or forensic proof of electricity theft. All suspicious predictions require appropriate independent verification.

---

## Team

**Team: Damini** — Explainable AI-Based Electricity Theft Detection System

| Member | Role | Primary Module / Ownership | Key Responsibilities |
|---|---|---|---|
| **Fahmid** | AI/ML & Research Lead (Project Initiator) | `notebooks/`, `src/` | Problem framing, dataset & acquisition feasibility research, model evaluation strategy, FP/FN mitigation, and AI pipeline coordination. |
| **Erin** ([xerinz](https://github.com/xerinz)) | AI/ML Engineer | `notebooks/`, `src/` | Exploratory modeling (`01_explore_data.ipynb`), `features_v2` engineering, XGBoost tuning, SHAP `TreeExplainer` integration, and `src/` modularization. |
| **Shehab** ([saidulislamshehab](https://github.com/saidulislamshehab)) | Frontend Developer | `frontend/` | React + TypeScript UI architecture, responsive design, CSV upload & context forms, Recharts visualizations, XAI cards, and Vitest suite. |
| **Turja** | Backend Developer | `backend/` | FastAPI `/api/v1` endpoints, CSV/input validation, `ai_bridge` & `bill_inference`, rate-limiting/logging middleware, Postgres pool, and Pytest suite. |
| **Md Tanjimul Islam (Tanjim)** | Documentation & Integration Coordinator | `docs/`, `AGENTS.md`, `README.md` | Documentation system, shared API contract governance ([api-contract.md](docs/02-architecture/api-contract.md)), Git workflow, conflict prevention, and E2E integration. |

*Built with a commitment to transparent, non-accusatory, and scientifically defensible AI for household electricity consumers.*
