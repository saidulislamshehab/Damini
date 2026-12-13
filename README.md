# Explainable AI-Based Electricity Theft Detection System

> **Status:** `IMPLEMENTED` (ML/XAI research notebook) | `PROPOSED` (Web application & API)  
> **Target Audience:** Household electricity consumers in Bangladesh

---

## Overview

An Explainable AI (XAI) system designed to help household electricity consumers in Bangladesh investigate unexpected electricity bills and abnormal consumption patterns. Instead of outputting an opaque "theft" label, the system pairs **XGBoost** anomaly detection with **SHAP (`TreeExplainer`)** attributions to highlight *when* an anomaly occurred, *which* patterns drove the score, *what legitimate causes* (vacations, outages, appliance changes) could explain it, and *what safe verification steps* the consumer should take. Consumers can either **upload a daily `date, kwh` CSV manually** or use the **automatic meter telemetry fetch** option (simulated/authorized feed in MVP without storing utility passwords).

> **Responsible AI Disclaimer:** This system identifies statistically suspicious electricity consumption patterns. It does **not** establish legal, physical, or forensic proof of electricity theft and must never be used to make unverified accusations.

---

## Current Repository Status (`VERIFIED`)

- **Implemented:** [notebooks/01_explore_data.ipynb](notebooks/01_explore_data.ipynb) — 65-cell ML & XAI pipeline trained on 42,372 customers (1,034 daily readings, 603 engineered features in `features_v2`, tuned `XGBClassifier` achieving `0.8485 ± 0.0029` 5-fold ROC-AUC, and `shap.TreeExplainer`).
- **Placeholder Modules:** `src/` (`__init__.py`, `data_loader.py`, `features.py`, `train.py`, `evaluate.py`) currently contain 0-byte placeholders awaiting Phase 3 modularization.
- **Local-Only Artifacts:** `data/raw/`, `data/processed/`, and `models/` are gitignored and not stored in the remote repository.
- **Proposed Application:** React + TypeScript frontend (`frontend/`) and FastAPI backend (`backend/`) documented in `docs/`.

---

## Verified Python Environment Setup

```bash
python -m venv .venv
# Windows: .venv\Scripts\activate
# macOS/Linux: source .venv/bin/activate
pip install -r requirements.txt
```

*Application frontend/backend run commands are not yet active; see [deployment.md](docs/05-security-deployment/deployment.md) for the planned setup.*

---

## Documentation Index

| Section | Key Documents |
|---|---|
| **01 — Foundation** | [Project Overview](docs/01-foundation/project-overview.md) · [Requirements](docs/01-foundation/requirements.md) · [PRD](docs/01-foundation/prd.md) · [Tech Stack](docs/01-foundation/tech-stack.md) · [Feasibility Study](docs/01-foundation/feasibility-study.md) |
| **02 — Architecture** | [Architecture](docs/02-architecture/architecture.md) · [Folder Structure](docs/02-architecture/folder-structure.md) · [API Contract](docs/02-architecture/api-contract.md) · [AI Architecture](docs/02-architecture/ai-architecture.md) · [Data Acquisition](docs/02-architecture/data-acquisition.md) · [Cross-Household Research](docs/02-architecture/cross-household-analysis.md) · [Frontend](docs/02-architecture/frontend-architecture.md) · [Backend](docs/02-architecture/backend-architecture.md) · [Database](docs/02-architecture/database-schema.md) · [Auth](docs/02-architecture/authentication.md) · [Authorization](docs/02-architecture/authorization.md) |
| **03 — Design** | [Theme](docs/03-design/theme.md) · [Responsive Design](docs/03-design/responsive-design.md) |
| **04 — Development** | [Team Responsibilities](docs/04-development/team-responsibilities.md) · [Git Workflow](docs/04-development/git-workflow.md) · [Roadmap](docs/04-development/development-roadmap.md) · [Testing](docs/04-development/testing.md) · [AI Evaluation](docs/04-development/ai-evaluation.md) |
| **05 — Security & Ops** | [Security & Responsible AI](docs/05-security-deployment/security.md) · [Deployment](docs/05-security-deployment/deployment.md) |
| **AI Agents** | [AGENTS.md](AGENTS.md) |

---

## Team Members

- **Erin** — AI/ML Engineer
- **Fahmid** — AI/ML & Research Lead (Project Initiator)
- **Shehab** — Frontend Developer
- **Turja** — Backend Developer
- **Md Tanjimul Islam (Tanjim)** — Documentation & Integration Coordinator

---

## Known Limitations

- The existing model expects a fixed 1,034-day (147-week) daily window; adapting it to 30–90 day consumer CSVs is an open Phase 1 research task.
- Bangladesh utilities (DESCO, DPDC, BPDB, BREB, NESCO, WZPDCL) do not provide official public third-party APIs; the MVP supports manual daily CSV uploads alongside a simulated/authorized automatic meter fetch mode (without requesting utility portal passwords).
