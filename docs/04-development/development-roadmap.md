# Development Roadmap

**Document Status:** `PROPOSED`  
**Last Updated:** 2026-12-11

---

## 1. Dependency-Aware Phases (Relative Milestones)

| Phase | Name | Primary Owners | Dependencies | Key Deliverables & Exit Criteria |
|---|---|---|---|---|
| **Phase 0** | Repository Audit & Documentation | Tanjim | None | All 26 Markdown docs in `docs/`, `AGENTS.md`, `README.md` (`DONE`). |
| **Phase 1** | Data Acquisition Feasibility Validation | Erin, `[Initiator]`, Tanjim | Phase 0 | Confirm CSV export format from at least 1 BD utility portal; finalize MVP window length (30–90d vs. 1,034d). |
| **Phase 2** | Shared Architecture & API Contract Sign-off | Tanjim, Shehab, Turja, Erin | Phase 1 | Signed-off `api-contract.md` and FastAPI vs. Node.js decision. |
| **Phase 3** | Parallel Development (FE / BE / AI) | Shehab, Turja, Erin, `[Initiator]` | Phase 2 | FE working with `mocks/`; BE working with `mock_ai.py`; AI `src/inference.py` working with `pytest`. |
| **Phase 4** | AI & Application Integration | Turja, Erin, Shehab, Tanjim | Phase 3 | `USE_MOCK_AI=false` and `VITE_USE_MOCK_API=false` passing E2E smoke tests. |
| **Phase 5** | Testing & Model Evaluation | All Members | Phase 4 | Full confusion matrix, PR-AUC, calibration, and TC-01..TC-06 passing. |
| **Phase 6** | Deployment & Final Demonstration | Tanjim, Turja, Shehab | Phase 5 | Live demo environment + final university evaluation report. |
| **Post-MVP** | Cross-Household & CNN Research | Erin, `[Initiator]`, Tanjim | Phase 6 | Controlled ablation per [cross-household-analysis.md](file:///I:/Damini/xai-electricity-theft/docs/02-architecture/cross-household-analysis.md) (`OUT OF SCOPE` for MVP). |

---

## 2. Parallel Dependency Diagram

```mermaid
flowchart TD
    P0[Phase 0: Audit & Docs] --> P1[Phase 1: Data & Window Decision]
    P1 --> P2[Phase 2: Lock API Contract]
    P2 --> P3A[Phase 3: Frontend with Mocks]
    P2 --> P3B[Phase 3: Backend with Mock AI]
    P2 --> P3C[Phase 3: AI src/ Modularization]
    P3A --> P4[Phase 4: Live Integration]
    P3B --> P4
    P3C --> P4
    P4 --> P5[Phase 5: Testing & AI Evaluation]
    P5 --> P6[Phase 6: Deployment & Demo]
```
