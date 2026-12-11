# System Requirements Specification

**Document Status:** `PROPOSED` (with `VERIFIED` constraints from existing model)  
**Last Updated:** 2026-12-11

---

## 1. Functional Requirements

| ID | Requirement | Priority | Status |
|---|---|---|---|
| FR-001 | The system shall allow a household consumer to upload daily electricity consumption data in standardized CSV format (or select a pre-loaded sample profile). | Must-Have | `PROPOSED` |
| FR-002 | The system shall validate uploaded consumption data for schema compliance, numeric kWh values, valid dates, duplicate timestamps, and minimum/maximum length. | Must-Have | `PROPOSED` |
| FR-003 | The system shall allow consumers to optionally specify known context intervals (e.g., vacation/absence dates, known prolonged power outages) to contextualize anomalies. | Should-Have | `PROPOSED` |
| FR-004 | The system shall preprocess validated consumption data and compute the feature vector required by the trained anomaly detection model. | Must-Have | `PROPOSED` |
| FR-005 | The system shall execute inference using the trained XGBoost model and return a classification (`normal` or `suspicious`) and score. | Must-Have | `PROPOSED` |
| FR-006 | The system shall compute SHAP feature attributions (`TreeExplainer`) for each prediction and map top contributors to human-readable time windows and consumption behaviors. | Must-Have | `PROPOSED` |
| FR-007 | The system shall display an interactive time-series consumption chart highlighting suspicious time intervals and baseline averages. | Must-Have | `PROPOSED` |
| FR-008 | The system shall display plain-language explanations, alternative legitimate causes, data completeness metrics, and safe verification steps. | Must-Have | `PROPOSED` |
| FR-009 | The system shall never display accusatory language ("theft confirmed" or "illegal user"); it must frame outputs as statistical consumption anomalies. | Must-Have | `PROPOSED` |

---

## 2. Non-Functional Requirements

| ID | Requirement | Target / Constraint | Status |
|---|---|---|---|
| NFR-001 | Usability | Non-technical household consumers must understand the explanation summary without AI/ML terminology. | `PROPOSED` |
| NFR-002 | Reliability | Invalid or malformed uploads must fail gracefully with actionable validation messages (HTTP 400/422). | `PROPOSED` |
| NFR-003 | Maintainability | Frontend, backend, and AI inference modules must communicate strictly via [api-contract.md](file:///I:/Damini/xai-electricity-theft/docs/02-architecture/api-contract.md). | `PROPOSED` |
| NFR-004 | Portability | Application must run locally via documented commands on Windows, macOS, and Linux. | `PROPOSED` |

---

## 3. AI & XAI Requirements

| ID | Requirement | Details | Status |
|---|---|---|---|
| AI-001 | Model Preservation | Existing trained model (`final_xgboost_windowed_model.json`) must not be altered or replaced without team approval. | `VERIFIED` |
| AI-002 | Window Compatibility | Address the mismatch between the existing model's 1,034-day (147-week) input requirement and shorter real-world consumer histories (e.g., 30–90 days). | `RESEARCH REQUIRED` |
| AI-003 | Probability Calibration | Raw `XGBClassifier` probabilities trained with `scale_pos_weight ≈ 10.72` are uncalibrated; apply calibration or clearly label risk bands before presenting confidence percentages. | `RESEARCH REQUIRED` |
| AI-004 | XAI Faithfulness | Explanations must be derived directly from `shap.TreeExplainer` values for the evaluated sample, not hardcoded templates disconnected from model attributions. | `PROPOSED` |
| AI-005 | Evaluation Rigor | Model evaluation must report ROC-AUC, PR-AUC, Precision, Recall, F1-score, Specificity, and Confusion Matrix on leakage-free splits. | `PROPOSED` |

---

## 4. Data Requirements

| ID | Requirement | Details | Status |
|---|---|---|---|
| DATA-001 | Granularity | Daily kWh consumption (`VERIFIED` compatibility with existing model) with ISO-8601 dates (`YYYY-MM-DD`). | `VERIFIED` |
| DATA-002 | Missing Data Handling | Distinguish explicit `0.0` kWh (valid zero or outage) from `NaN`/missing readings; report data completeness percentage to the user. | `PROPOSED` |
| DATA-003 | Outlier Guarding | Flag extreme sensor/entry spikes (e.g., > 99.5th percentile in training distribution `121.21` kWh/day) without silently corrupting raw display data. | `VERIFIED` / `PROPOSED` |
| DATA-004 | Privacy | No personally identifiable utility account numbers or raw household datasets may be committed to Git. | `PROPOSED` |

---

## 5. Security, Performance & Accessibility Requirements

| ID | Category | Requirement | Status |
|---|---|---|---|
| SEC-001 | Security | Validate uploaded file MIME type, extension (`.csv`), and size limit (e.g., ≤ 5 MB) to prevent parser abuse. | `PROPOSED` |
| SEC-002 | Security | Sanitize all user-supplied text and CSV fields before rendering in the UI or logging. | `PROPOSED` |
| PERF-001 | Performance | Single-household inference + SHAP `TreeExplainer` explanation should complete within ≤ 3 seconds for typical upload sizes. | `PROPOSED` |
| A11Y-001 | Accessibility | UI must meet WCAG 2.1 AA contrast ratios, support keyboard navigation, and avoid color-only status encoding (pair color with icons/labels). | `PROPOSED` |

---

## 6. Acceptance Criteria Summary

1. Every `FR-*`, `AI-*`, and `DATA-*` requirement maps to at least one test case in [testing.md](file:///I:/Damini/xai-electricity-theft/docs/04-development/testing.md).
2. Existing notebook artifacts and `src/` boundaries remain intact until Phase 3 implementation begins.
