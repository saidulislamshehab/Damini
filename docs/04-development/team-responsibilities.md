# Team Responsibilities & Work Distribution

**Document Status:** `PROPOSED`  
**Coordinator:** Md Tanjimul Islam (Tanjim)  
**Last Updated:** 2026-12-11

---

## 1. Team Roster (5 Members)

1. **Erin** — AI/ML Engineer (AI Team)
2. **[Project Initiator — Name TBD]** — AI/ML & Research Lead (AI Team)
3. **Shehab** — Frontend Developer
4. **Turja** — Backend Developer
5. **Md Tanjimul Islam (Tanjim)** — Documentation & Integration Coordinator

---

## 2. Responsibility Matrix

| Task / Workstream | Primary Owner | Supporting | Dependencies | Deliverables | Acceptance Criteria | Parallel? |
|---|---|---|---|---|---|---|
| AI Model Audit, Window Adaptation & Calibration | Erin & `[Project Initiator]` | Tanjim (review) | Existing notebook & local `models/` | `src/features.py`, `src/train.py`, `src/evaluate.py`, `src/inference.py` | Leakage-free CV metrics + `AIInferenceOutput` matching contract | **Yes** |
| XAI (`TreeExplainer`) & FP/FN Mitigation | Erin & `[Project Initiator]` | Turja (mapping) | Trained model | SHAP attribution extractor + context overlap logic | Faithful per-sample SHAP attributions | **Yes** |
| Frontend UI, Charts & Mock Mode | Shehab | Tanjim (UX review) | `api-contract.md`, `theme.md` | `frontend/` React + Recharts app with `mocks/` | Responsive UI passing Vitest + mock E2E | **Yes** |
| Backend API, CSV Validation & Mock AI | Turja | Tanjim (contract) | `api-contract.md` | `backend/` FastAPI app + `mock_ai.py` + `pytest` | All `/api/v1/*` endpoints pass contract tests | **Yes** |
| Docs, API Contract & Integration Coordination | Tanjim | All members | Repo audit | `docs/`, `AGENTS.md`, `README.md`, integration tests | Zero broken contracts; clean E2E integration | **Yes** |

---

## 3. Definition of Done (DoD)

1. Code adheres to [api-contract.md](file:///I:/Damini/xai-electricity-theft/docs/02-architecture/api-contract.md) and module ownership in [folder-structure.md](file:///I:/Damini/xai-electricity-theft/docs/02-architecture/folder-structure.md).
2. Relevant unit/integration tests pass locally.
3. No secrets, raw datasets, or model binaries are committed to Git.
4. PR reviewed by at least 1 other member (Tanjim reviews cross-layer/contract PRs).
