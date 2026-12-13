# Project Overview

**Document Status:** `VERIFIED` (existing repo audit) / `PROPOSED` (product plan)  
**Last Updated:** 2026-12-11

---

## 1. Project Title

**Explainable AI-Based Electricity Theft Detection System for Household Consumers in Bangladesh**

---

## 2. Project Background & Bangladesh Context

Residential electricity consumers in Bangladesh frequently encounter unexpected spikes in monthly bills, unscheduled load shedding, and billing disputes across distribution utilities including **DESCO**, **DPDC**, **BPDB**, **BREB (Palli Bidyut)**, **NESCO**, and **WZPDCL**. While non-technical distribution losses and unauthorized electricity usage (such as meter tampering, illegal line tapping, or unauthorized commercial/EV-charging loads) are recognized challenges in power distribution, electricity theft must **not** be presented as the sole or proven cause of load shedding or high household bills.

Traditional machine learning systems can classify consumption time series as "normal" or "suspicious," but they operate as black boxes. An ordinary household consumer cannot act on an unexplained binary label. To be useful, trustworthy, and fair, an AI system must explain **why** a meter was flagged, **when** the anomaly occurred, **which** consumption pattern drove the score, **how confident** the model is, and **what legitimate household behaviors** (such as vacations, power outages, or seasonal appliance changes) could explain the pattern.

---

## 3. Problem Statement

Ordinary household electricity consumers in Bangladesh lack accessible, transparent tools to investigate abnormal electricity consumption patterns or unexpectedly high bills. Existing utility portals (where available) display raw balances or monthly/daily totals without anomaly analysis, and existing AI theft-detection models rarely provide consumer-understandable explanations or account for legitimate consumption shifts.

---

## 4. Proposed Solution

A narrowly scoped, consumer-facing web application backed by an **Explainable AI (XAI)** anomaly detection pipeline. Consumers provide their historical electricity consumption data via either **Manual CSV Upload** (standardized daily `date, kwh` CSV) or **Automatic Meter Data Fetch** (selecting their distribution context and meter ID via an authorized/simulated telemetry feed in MVP—never collecting utility portal passwords; see [Data Acquisition](file:///e:/Github%20Projects/Damini/docs/02-architecture/data-acquisition.md)), along with optional household context (e.g., vacation or outage dates). The system runs the trained **XGBoost** model and **SHAP (`TreeExplainer`)** attribution pipeline to produce:

1. A clear anomaly status (**Normal** vs. **Suspicious Pattern Detected** — never a legal accusation of theft).
2. Calibrated confidence (once probability calibration is completed; `RESEARCH REQUIRED`).
3. Highlighted suspicious time intervals on an interactive consumption chart.
4. Plain-language explanations of the top contributing patterns.
5. Legitimate alternative explanations and actionable, safe verification steps.

---

## 5. Project Objectives

| ID | Objective | Status |
|---|---|---|
| OBJ-1 | Audit and modularize the existing XGBoost + SHAP notebook prototype into maintainable Python modules. | `PROPOSED` |
| OBJ-2 | Validate a realistic, legally compliant household data acquisition path for Bangladesh consumers. | `DECISION PENDING` |
| OBJ-3 | Build a responsive, accessible web interface for uploading consumption data and viewing XAI explanations. | `PROPOSED` |
| OBJ-4 | Mitigate false positives (vacations, outages) and document false negative limitations. | `RESEARCH REQUIRED` |
| OBJ-5 | Enable 5 team members to develop frontend, backend, AI, and integration workstreams in parallel. | `PROPOSED` |

---

## 6. Target Audience

- **Primary MVP Audience:** Ordinary household electricity consumers in Bangladesh who experience unexpected bills, suspect unauthorized usage on their meter/line, or want to understand abnormal consumption without needing AI expertise.
- **Future Stakeholders (`OUT OF SCOPE` for MVP):** Electricity distribution utilities (DESCO, DPDC, BPDB, BREB, NESCO, WZPDCL) and commercial building managers.

---

## 7. Important Product Principle & Limitations

> **Critical Disclaimer:** This system identifies **statistically suspicious electricity consumption patterns**. It does **not** establish legal, physical, or forensic proof of electricity theft.

The system must clearly distinguish among:
- Unauthorized consumption billed to a household (e.g., downstream tapping).
- Meter tampering that causes underreported consumption.
- Abnormal but legitimate household consumption (e.g., guests, AC/heater seasonal shift, home renovation).
- Meter malfunction or calibration drift.
- Missing or corrupted readings (e.g., communication drops, load shedding).
- Billing or tariff slab discrepancies.

Consumption data alone cannot definitively separate all of these scenarios without physical inspection or utility verification.

---

## 7A. Potential Motivations and Bangladesh Context

In Bangladesh, unauthorized electricity usage and meter manipulation are discussed across several contextual scenarios (*labeled below as contextual hypotheses requiring independent utility or physical verification—not verified facts about any individual consumer*):

- **Unauthorized Cryptocurrency Mining (`RESEARCH REQUIRED` / contextual hypothesis):** High-draw, continuous 24/7 compute loads that someone may attempt to run without paying full residential/commercial tariffs.
- **Unauthorized Auto-Rickshaw (Easy-Bike) Charging (`RESEARCH REQUIRED` / contextual hypothesis):** Battery-operated three-wheelers in Bangladesh are widely reported in local discourse as drawing high overnight charging loads, sometimes via unauthorized pole or shared-line connections.
- **Unauthorized Connections Involving Neighboring Households (`RESEARCH REQUIRED` / contextual hypothesis):** Informal or unauthorized tapping from an adjacent household's downstream line or shared distribution board.
- **Avoidance or Reduction of Electricity Bills (`RESEARCH REQUIRED` / contextual hypothesis):** Attempts to reduce billed kWh on a consumer's own meter, especially across progressive residential tariff slabs.
- **Unauthorized Operation of Household Appliances (`RESEARCH REQUIRED` / contextual hypothesis):** Running heavy or continuous appliances (e.g., air conditioners, refrigerators, water heaters, pumps) on an unmetered bypass or an unbilled neighbor's circuit.
- **Unauthorized Commercial Electricity Consumption (`RESEARCH REQUIRED` / contextual hypothesis):** Operating small workshops, shops, or commercial equipment on residential connections or bypassed lines.

### Critical Analytical Distinctions

1. **Motivations Cannot Be Inferred by AI:** These are possible contextual motivations, **not** conclusions that an AI model can infer from kWh time-series data alone. The system must never accuse a person or claim a specific motive without independent evidence.
2. **Unauthorized Consumption vs. Meter Underreporting:**
   - **Unauthorized consumption billed through a victim's meter** (e.g., an external party tapping downstream of the household meter) **increases** recorded kWh and causes unexpectedly high bills for the victim.
   - **Meter underreporting / bypassing** (e.g., tampering before or at the meter) **decreases** recorded kWh relative to actual household demand.
   - Because these two phenomena move recorded kWh in *opposite directions*, they require different detection logic and baselines (see Scenario E in [ai-evaluation.md](file:///I:/Damini/xai-electricity-theft/docs/04-development/ai-evaluation.md)).
3. **Non-Discrimination & Grid Context:** Financial circumstances or household income must **never** be treated as evidence of electricity theft. Likewise, while unauthorized usage may contribute to utility distribution losses, it must **not** be presented as the sole cause of load shedding or high household electricity bills.

---

## 8. Scope & Success Criteria

- **In Scope (MVP):** Web UI, dual consumption ingestion (**manual daily CSV upload** + **automatic meter telemetry fetch** via authorized/demo feed), data validation, XGBoost inference, SHAP-based plain-language explanations, consumption chart with suspicious interval highlighting, and verification guidance. See [PRD](file:///e:/Github%20Projects/Damini/docs/01-foundation/prd.md) for full MoSCoW boundaries.
- **Out of Scope (MVP):** Direct utility API integration, custom IoT hardware manufacturing, cross-household peer network, AI chatbot, mobile apps, and utility admin dashboards.
- **Success Criteria:**
  - End-to-end analysis from CSV upload to XAI explanation completes cleanly with clear error handling.
  - Explanations accurately reflect SHAP attributions and include alternative legitimate explanations.
  - Model evaluation reports PR-AUC, ROC-AUC, Precision, Recall, F1, and Specificity without data leakage.

---

## 9. Current Project Status (`VERIFIED`)

| Component | Current State in Repository | Status |
|---|---|---|
| Exploratory ML & XAI Notebook | [notebooks/01_explore_data.ipynb](file:///I:/Damini/xai-electricity-theft/notebooks/01_explore_data.ipynb) (65 cells: EDA, feature engineering `features_v2` with 603 features, XGBoost tuning, LSTM/Stacking experiments, SHAP `TreeExplainer`). | `IMPLEMENTED` |
| Trained Model & Artifacts | Saved locally in `models/` (`final_xgboost_windowed_model.json`, `scaler.pkl`, `shap_explainer.pkl`, `feature_columns.pkl`, `best_params.pkl`) — **gitignored, not in remote repo**. | `IMPLEMENTED` (local only) |
| Modular Python Source (`src/`) | `__init__.py`, `data_loader.py`, `features.py`, `train.py`, `evaluate.py` exist as 0-byte placeholders. | `PROPOSED` |
| Backend API & Database | Not yet implemented. | `PROPOSED` |
| Frontend Web Application | Not yet implemented. | `PROPOSED` |
| Documentation System | Comprehensive Markdown documentation in `docs/`, `AGENTS.md`, and `README.md`. | `IMPLEMENTED` |
