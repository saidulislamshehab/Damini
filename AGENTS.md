# AI Coding Agent Instructions (`AGENTS.md`)

This file governs all AI coding agents working in `xai-electricity-theft`.

---

## 1. Project Purpose & MVP Boundaries

- **Project:** Explainable AI-Based Electricity Theft Detection System for Household Consumers in Bangladesh.
- **MVP Scope:** A narrowly scoped web app where a consumer provides daily electricity consumption (`date, kwh`) via **manual CSV upload** or **automatic meter telemetry fetch** (authorized/demo feed in MVP) + optional vacation/outage dates and receives an XGBoost + SHAP `TreeExplainer` anomaly report with plain-language explanations, chart highlighting, legitimate alternative causes, and safe verification steps.
- **Out of Scope for MVP:** Utility portal scraping, ESP32 hardware, cross-household peer networks, AI chatbots, mobile apps, and utility admin dashboards.

---

## 2. Team & Module Ownership

| Member | Role | Owned Paths |
|---|---|---|
| **Erin & Fahmid** | AI/ML & Research | `notebooks/`, `src/` (`data_loader.py`, `features.py`, `train.py`, `evaluate.py`, `inference.py`) |
| **Shehab** | Frontend Developer | `frontend/` |
| **Turja** | Backend Developer | `backend/` |
| **Md Tanjimul Islam (Tanjim)** | Documentation & Integration Coordinator | `docs/`, `AGENTS.md`, `README.md`, integration tests |

---

## 3. Mandatory AI Agent Rules

1. **Read relevant documentation before implementing any feature.**
2. **Inspect existing code before proposing architectural changes.**
3. **Do not modify unrelated modules.**
4. **Do not overwrite another team member's work.**
5. **Do not modify shared API contracts (`docs/02-architecture/api-contract.md`) without coordination.**
6. **Do not change the trained AI model without explicit approval.**
7. **Do not invent API endpoints or model performance results.**
8. **Do not add unnecessary dependencies.**
9. **Preserve existing functionality.**
10. **Keep the MVP scope narrow.**
11. **Follow documented security and privacy requirements (`docs/05-security-deployment/security.md`).**
12. **Update relevant documentation when approved architectural changes occur.**
13. **Do not commit credentials, secrets, private household data, or sensitive datasets.**
14. **Do not automatically commit, push, merge, or change branches without explicit approval.**
15. **Do not introduce features outside the approved product scope.**

---

## 4. Recommended Documentation Reading Order

1. [Project Overview](docs/01-foundation/project-overview.md) & [PRD](docs/01-foundation/prd.md)
2. [Feasibility Study](docs/01-foundation/feasibility-study.md) & [Tech Stack](docs/01-foundation/tech-stack.md)
3. [System Architecture](docs/02-architecture/architecture.md) & [Folder Structure](docs/02-architecture/folder-structure.md)
4. [Shared API & AI Contract](docs/02-architecture/api-contract.md) *(Critical before coding)*
5. Your module doc: [AI Architecture](docs/02-architecture/ai-architecture.md) / [Backend](docs/02-architecture/backend-architecture.md) / [Frontend](docs/02-architecture/frontend-architecture.md) *(and [Cross-Household Research](docs/02-architecture/cross-household-analysis.md) for post-MVP AI context)*
6. [Team Responsibilities](docs/04-development/team-responsibilities.md) & [Git Workflow](docs/04-development/git-workflow.md)
7. [Security](docs/05-security-deployment/security.md) & [Testing](docs/04-development/testing.md)
