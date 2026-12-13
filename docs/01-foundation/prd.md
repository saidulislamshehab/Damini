# Product Requirements Document (PRD)

**Document Status:** `PROPOSED`  
**Last Updated:** 2026-12-11

---

## 1. Product Vision

Empower ordinary household electricity consumers in Bangladesh to investigate unexpected bills and abnormal electricity usage through transparent, non-accusatory, evidence-based Explainable AI (XAI) reports.

---

## 2. User Personas

### Persona 1: Rahim Uddin — Urban Apartment Consumer (Primary)
- **Context:** Lives in Dhaka (DESCO or DPDC prepaid smart meter). Received a much higher monthly deduction than usual.
- **Technical Skill:** Uses a smartphone and basic web forms; has zero knowledge of AI, SHAP, or statistics.
- **Goal:** Upload his daily consumption history exported from his utility portal or a CSV template, see which week(s) looked unusual, and understand whether it was likely appliance usage, an outage, or something worth reporting to the utility.

### Persona 2: Nusrat Jahan — Concerned Family Caretaker (Primary)
- **Context:** Manages household bills for her parents' home. They were away on vacation for 10 days, yet usage/billing seemed irregular.
- **Goal:** Provide the vacation dates alongside the consumption history and get a clear explanation that separates expected low usage during absence from genuine anomalies.

---

## 3. Core User Journey (MVP)

```mermaid
flowchart LR
    A[Open Web App] --> B[Choose: Manual Daily kWh CSV Upload or Automatic Meter Fetch]
    B --> C[Optional: Enter Vacation / Outage Dates]
    C --> D[Validate & Preview Time Series]
    D --> E[Run AI + SHAP Analysis]
    E --> F[View Plain-Language XAI Report & Highlighted Chart]
    F --> G[Review Legitimate Explanations & Verification Steps]
```

---

## 4. Feature Prioritization (MoSCoW)

| Priority | Feature | Rationale |
|---|---|---|
| **Must-Have** | Manual daily kWh CSV upload + Automatic meter fetch (authorized/demo telemetry feed) + sample profiles | Supports both consumer-exported CSVs and frictionless automatic meter lookup without utility password scraping. |
| **Must-Have** | Input validation & data completeness indicator | Prevents silent garbage-in/garbage-out predictions. |
| **Must-Have** | XGBoost anomaly detection + SHAP `TreeExplainer` integration | Core value proposition of the project. |
| **Must-Have** | Interactive consumption chart with suspicious interval highlighting | Visualizes *when* the anomaly occurred. |
| **Must-Have** | Plain-language XAI summary + alternative legitimate explanations + verification checklist | Ensures non-technical comprehension and prevents false accusations. |
| **Should-Have** | Optional user-entered vacation/outage date annotations | Directly mitigates common false-positive scenarios. |
| **Could-Have** | Exportable PDF/print summary report | Useful for consumers visiting a utility office, if time permits. |
| **Won't-Have (MVP)** | Direct DESCO/DPDC/BREB API scraping, ESP32 hardware kit, cross-household network, AI chatbot, mobile app, utility admin dashboard, user subscription billing | High external dependency, legal/safety risk, or unnecessary scope expansion. |

---

## 5. MVP Boundaries & Out-of-Scope Features

The MVP is **not** a complete electricity management platform, smart-home dashboard, or utility billing system. Authentication and persistent multi-user databases are **optional (`DECISION PENDING`)** for MVP: a stateless analysis session (upload → analyze → view/print) avoids unnecessary auth complexity while still satisfying the core consumer workflow. Post-MVP cross-household intelligence is evaluated separately in [cross-household-analysis.md](file:///I:/Damini/xai-electricity-theft/docs/02-architecture/cross-household-analysis.md).

---

## 6. Product Assumptions, Dependencies & Risks

- **Assumption:** Consumers can obtain or construct a daily kWh CSV (e.g., from DESCO/NESCO/DPDC portal history or a provided template).
- **Dependency:** Erin & Fahmid (AI Team) must resolve the 1,034-day fixed window constraint in `final_xgboost_windowed_model.json` or provide a documented window-adaptation/retraining strategy.
- **Risk:** High false positive rate on legitimate lifestyle changes (see `Precision = 0.4085` at threshold `0.5` in 5-fold CV). **Mitigation:** Clear non-accusatory wording, calibrated risk bands, and optional vacation/outage context.
