# Testing Strategy & Acceptance Test Cases

**Document Status:** `PROPOSED`  
**Last Updated:** 2026-12-11

---

## 1. Test Ownership

| Layer | Tools | Owner |
|---|---|---|
| AI Feature Engineering & Inference | `pytest` | Erin & Project Initiator |
| Backend API & CSV Validation | `pytest` + FastAPI `TestClient` | Turja |
| Frontend UI & Mock Integration | `Vitest` + React Testing Library | Shehab |
| End-to-End Integration & Regression | Manual E2E + smoke tests | Tanjim + Full Team |

---

## 2. Realistic Test Scenarios (Mandatory)

| ID | Scenario | Expected Behavior |
|---|---|---|
| TC-01 | **Normal Household** (steady daily usage 6–12 kWh) | `classification: "normal"`, low anomaly score, baseline summary shown. |
| TC-02 | **Suspicious Sustained Drop** (e.g., 70% drop for 3 weeks without vacation) | `classification: "suspicious"`, shaded interval matches drop weeks, SHAP factors reference affected `mean_w*` / `zero_days_w*`. |
| TC-03 | **Family Vacation (False Positive Mitigation)** (7-day zero usage + vacation dates entered) | Context banner notes overlap with user-marked vacation; alternative explanation prioritized. |
| TC-04 | **Outages & Missing Data** (10% `NaN` gaps vs. explicit `0.0` outage days) | `data_completeness_pct = 90.0`; missing days not silently treated as zero; warning shown if completeness is low. |
| TC-05 | **Malformed CSV** (missing `kwh` column, negative values, or duplicate dates) | HTTP `422` with structured `ErrorResponse` and clear UI message. |
| TC-06 | **Oversized / Wrong File Type** (`> 5 MB` or `.pdf`/`.exe`) | Rejected before parsing with HTTP `400`/`413` or client-side validation error. |

---

## 3. Acceptance Criteria

- All unit and API contract tests pass in CI/local before merging PRs.
- AI inference tests verify deterministic output shapes matching `AIInferenceOutput` in [api-contract.md](file:///I:/Damini/xai-electricity-theft/docs/02-architecture/api-contract.md).
