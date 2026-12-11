# AI & XAI Evaluation Framework

**Document Status:** `VERIFIED` (notebook measurements) / `RESEARCH REQUIRED` (planned rigor)  
**Owners:** Erin & Project Initiator  
**Last Updated:** 2026-12-11

---

## 1. Confusion Matrix Definitions

- **True Positive (TP):** Actual theft/manipulation occurred (`FLAG=1`) and was flagged as suspicious.
- **True Negative (TN):** Normal household consumption (`FLAG=0`) and was classified as normal.
- **False Positive (FP):** Legitimate household consumption (`FLAG=0`) incorrectly flagged as suspicious (e.g., vacation, outage, new appliance).
- **False Negative (FN):** Actual theft/manipulation (`FLAG=1`) missed by the model (e.g., subtle tapping resembling normal load).

**Why Accuracy Alone Is Insufficient:** With `8.53%` positive class prevalence in the dataset, a naive model predicting `0` for every customer achieves `91.47%` accuracy while detecting `0%` of theft (`Recall = 0`). Therefore, **PR-AUC**, **Precision**, **Recall**, **F1-score**, **Specificity**, and **ROC-AUC** are mandatory.

---

## 2. Verified Baseline Results (`VERIFIED` from `01_explore_data.ipynb`)

Measured on `features_v2` (`42,372` customers, `603` features, `MinMaxScaler`, tuned `XGBClassifier`, `scale_pos_weight ≈ 10.72`, threshold `0.5`):

| Experiment | ROC-AUC | Precision | Recall | F1-Score | Notes |
|---|---|---|---|---|---|
| Tuned XGBoost (5-Fold Stratified CV, `Cell 44`) | `0.8485 ± 0.0029` | `0.4085 ± 0.0157` | `0.5308 ± 0.0172` | *Not printed in Cell 44* | Threshold `0.50` |
| Tuned XGBoost Single 80/20 Split (`Cell 43`, `t=0.55`) | `0.8485` | `0.475` | `0.480` | `0.477` | Best F1 in threshold sweep |
| Stacking Ensemble (`XGB+LGBM+RF`, `Cell 29`, 15 feats) | `0.7582 ± 0.0062` | `0.1792 ± 0.0015` | `0.6523 ± 0.0017` | `0.2812 ± 0.0018` | 5-Fold CV |
| Weekly PyTorch LSTM (`Cell 41`, 148 weeks) | `0.7487` (val) | *Truncated in output* | *Truncated* | *Truncated* | Accuracy `0.6506` |

---

## 3. Planned Evaluation Improvements (`RESEARCH REQUIRED`)

1. **Leakage-Free Preprocessing:** Compute outlier caps (99.5th percentile) and mode imputation values *strictly* on training folds, not the full dataset.
2. **Additional Metrics:** Add `PR-AUC` (`average_precision_score`), `Specificity` (`TN / (TN + FP)`), `FPR`, `FNR`, and **Brier Score / Calibration Curve** in `src/evaluate.py`.
3. **False Positive & Negative Mitigation:** Evaluate vacation/outage masking, threshold selection (`0.55–0.70` vs. `0.50`), and probability calibration.
4. **XAI Evaluation:** Verify SHAP `TreeExplainer` stability across perturbed inputs and check whether top SHAP weekly windows align with actual consumption drop intervals.
5. **Theft & Anomaly Categories (Defensive Scope):** Evaluate sensitivity across the four anomaly categories detailed in Section 4 below; for contextual motivations, see [Potential Motivations and Bangladesh Context](file:///I:/Damini/xai-electricity-theft/docs/01-foundation/project-overview.md#7a-potential-motivations-and-bangladesh-context).
6. **Cross-Household Network (`OUT OF SCOPE` for MVP):** Documented as a post-MVP research direction in [cross-household-analysis.md](file:///I:/Damini/xai-electricity-theft/docs/02-architecture/cross-household-analysis.md).

---

## 4. Electricity Consumption Anomaly and Manipulation Categories

All descriptions below are strictly defensive and detection-oriented. No operational instructions for meter tampering or unauthorized connections are included.

### Category 1: Consumption Underreporting

1. **Description:** A sustained or intermittent reduction in recorded kWh relative to a household's historical baseline, including compressed/squeezed usage magnitudes where the daily curve retains an apparently normal shape.
2. **Observable Characteristics:** Lowered weekly `mean_w*` and `max_w*` values, negative `trend` (`last_30 - first_30`), positive `pct_drop`, and increased `low_usage_days` (<10% of household mean) while diurnal/weekly shape may still fluctuate.
3. **Potential Detection Features:** `pct_drop`, `trend`, `month_to_month_std`, `low_usage_days`, `median_usage`, and weekly `mean_w*` / `max_w*` shifts in `features_v2`.
4. **Legitimate Alternative Explanations:** Family vacations, temporary absence, seasonal weather shifts (winter AC off), energy-efficient appliance replacement, or reduced household occupancy.
5. **False Positive Risks:** High if seasonal drops or vacations are not contextualized against multi-season history or user-provided absence dates.
6. **False Negative Risks:** High if underreporting is gradual, mild (e.g., 10–15% reduction), or begins before the earliest recorded baseline day.
7. **XAI Explanation Requirements:** Highlight exact weekly intervals (`mean_w*`, `max_w*`) driving the score, show historical baseline comparison, and list legitimate absence/seasonal explanations.
8. **Verification Limitations:** Consumption data alone cannot distinguish meter underreporting from genuine reduced occupancy without physical meter inspection.
9. **Proposed Evaluation Scenarios:** `AI-EVAL-002`, `AI-EVAL-007`, `AI-EVAL-010`.
10. **MVP Applicability:** **Directly Applicable (`VERIFIED`):** This is the primary pattern represented in the existing `features_v2` XGBoost model.

### Category 2: Missing or Interrupted Meter Readings

1. **Description:** Unexpected gaps (`NaN`/`null`), abrupt drops to `0.0` kWh, and sudden resumptions in recorded consumption time series.
2. **Observable Characteristics:** Contiguous `NaN` blocks or `zero_days_w*` spikes, elevated `max_zero_streak`, and sharp step-drops followed by step-recoveries.
3. **Potential Detection Features:** `zero_days`, `max_zero_streak`, `zero_days_w*`, `data_completeness_pct`, and gap-length distributions (distinguishing `null` telemetry gaps from explicit `0.0` readings).
4. **Legitimate Alternative Explanations:** **Bangladesh load shedding**, scheduled feeder maintenance, localized power outages, meter/gateway communication failures, or breaker trips during travel.
5. **False Positive Risks:** Very high in Bangladesh if prolonged load shedding or communication drops are conflated with meter tampering.
6. **False Negative Risks:** Moderate if the existing notebook's mode-imputation (`fillna(mode)`) masks `NaN` gaps before feature extraction, erasing missingness signals.
7. **XAI Explanation Requirements:** Explicitly separate missing telemetry (`null`) from `0.0` kWh days, display `data_completeness_pct`, highlight the exact gap dates, and state uncertainty when outage logs are unavailable.
8. **Verification Limitations:** Without utility feeder outage logs or meter health diagnostics, consumption data cannot separate tampering from load shedding or communication faults.
9. **Proposed Evaluation Scenarios:** `AI-EVAL-003`, `AI-EVAL-004`, `AI-EVAL-005`, `AI-EVAL-006`.
10. **MVP Applicability:** **Partially Applicable (`RESEARCH REQUIRED`):** MVP validates and reports `data_completeness_pct`, but distinguishing outages from tampering requires user context or future feeder data.

### Category 3: Substituted or Injected Consumption Patterns

1. **Description:** Recorded consumption sequences that appear numerically normal in isolation but do not reflect the household's actual usage—for example, readings substituted from another profile or inconsistent with the household's own history.
2. **Observable Characteristics:** Sudden shift in variance/skewness without a change in mean, temporal misalignment with local weather/weekends, or suspiciously high sequence similarity with an unrelated household.
3. **Potential Detection Features:** Rolling distribution shifts (`cv_usage`, `skew_usage`, `month_to_month_std`), week-over-week transition anomalies, and (post-MVP) cross-household embedding similarity.
4. **Legitimate Alternative Explanations:** Two comparable households with similar occupancy/appliances, or a household adopting a consistent daily work-from-home routine.
5. **False Positive Risks:** Moderate if lifestyle shifts alter variance/skewness, or if unrelated peers happen to share similar schedules.
6. **False Negative Risks:** **Severe:** Realistic substituted data that matches the household's normal magnitude and variance can closely resemble legitimate baseline usage and pass single-household detectors undetected.
7. **XAI Explanation Requirements:** Highlight which statistical/temporal features shifted relative to the household's prior baseline, and (in future peer systems) report anonymized similarity flags without exposing other households.
8. **Verification Limitations:** Impossible to confirm definitively from single-household kWh data alone without independent trusted measurements or utility verification.
9. **Proposed Evaluation Scenarios:** `AI-EVAL-008`, `AI-EVAL-012`.
10. **MVP Applicability:** **Limited (`RESEARCH REQUIRED`):** Single-household `features_v2` has weak sensitivity to realistic substitution; cross-household comparison is post-MVP ([cross-household-analysis.md](file:///I:/Damini/xai-electricity-theft/docs/02-architecture/cross-household-analysis.md)).

### Category 4: Artificially Generated Consumption Patterns

1. **Description:** Synthetic or algorithmically generated consumption sequences exhibiting unnatural smoothness, excessive periodicity (e.g., sine-like waves), exact repetition, or artificial noise statistics.
2. **Observable Characteristics:** Unusually low `std_w*` / `cv_usage`, repeating identical multi-day blocks, overly regular sinusoidal periodicity, or abrupt changes in day-to-day autocorrelation.
3. **Potential Detection Features:** `std_w*`, `cv_usage`, `skew_usage`, lag-1/lag-7 autocorrelation, spectral/entropy regularity measures, and exact-repeat substring checks (`RESEARCH REQUIRED`).
4. **Legitimate Alternative Explanations:** Thermostatically controlled appliances (refrigerators, inverter ACs, water heaters) running on regular duty cycles, or automated timers/UPS charging.
5. **False Positive Risks:** Moderate if steady baseload appliances (e.g., refrigerator + router during absence) create smooth, periodic daily totals.
6. **False Negative Risks:** High if synthetic sequences are generated with realistic stochastic noise calibrated to the household's historical distribution.
7. **XAI Explanation Requirements:** Point to abnormal regularity/low-variance windows (`std_w*`) and explain that automated appliances can also produce steady periodic loads.
8. **Verification Limitations:** Cannot distinguish well-calibrated synthetic profiles from genuine steady-state appliance loads without independent meter verification.
9. **Proposed Evaluation Scenarios:** `AI-EVAL-009`.
10. **MVP Applicability:** **Limited (`RESEARCH REQUIRED`):** `std_w*` is in `features_v2`, but dedicated periodicity/entropy features are not yet trained.

### Comparative Summary of Anomaly Categories

| Category | Primary Signal in kWh | Key FP Risk | Key FN Risk | MVP Status |
|---|---|---|---|---|
| **1. Underreporting** | Magnitude drop / squeeze | Vacations, seasonal shift | Gradual/mild reduction | `VERIFIED` (primary model target) |
| **2. Missing / Interrupted** | `NaN` gaps, `0.0` streaks | Bangladesh load shedding, outages | Mode imputation masking `NaN` | `PROPOSED` (completeness + context) |
| **3. Substituted / Injected** | Distribution/peer mismatch | Routine change, similar peers | Realistic baseline-matched data | `RESEARCH REQUIRED` (post-MVP peer) |
| **4. Artificially Generated** | Unnatural smoothness/periodicity | Steady inverter AC / fridge | Realistic noise calibration | `RESEARCH REQUIRED` |

---

## 5. Scenario-Based Evaluation (False Positives and False Negatives)

### Scenario A: Household Vacation — False Positive
- **Context:** A family leaves home for 3+ days, causing a sharp drop to near-zero or baseload-only kWh.
- **Why Flagged:** Weekly `mean_w*` drops and `zero_days_w*` / `low_usage_days` rise sharply relative to the household's own baseline.
- **Mitigation:** Compare against multi-month baselines, inspect residual baseload (e.g., refrigerator drawing 1–2 kWh/day vs. total zero), apply persistent-anomaly checks and higher confidence thresholds, and accept optional consumer-entered vacation dates (`context_intervals`).
- **Design Rule:** Consumer-provided vacation dates must serve as **contextual evidence** in the explanation—never an automatic hard override that suppresses genuine multi-week anomalies outside those dates.
- **Proposed Test Case:** 90-day normal profile (8–12 kWh/day) with a 3-day drop to 1.5 kWh/day marked as vacation → expected `normal` or low-risk contextualized notice (`TC-03` in [testing.md](file:///I:/Damini/xai-electricity-theft/docs/04-development/testing.md)).

### Scenario B: Load Shedding or Power Outage — False Positive
- **Context:** Frequent load shedding or a multi-day feeder outage in Bangladesh causes `0.0` kWh or missing (`NaN`) readings.
- **Why Flagged:** Resembles Category 2 interruptions (`zero_days_w*`, `max_zero_streak`).
- **Distinction & Uncertainty:** Valid `0.0` kWh (no power consumed) differs from `NaN` (missing telemetry). When trusted utility outage logs are unavailable, the UI must explicitly communicate uncertainty. Neighboring households may be on different feeders or IPS backup, so proximity alone cannot prove a shared outage without feeder verification ([cross-household-analysis.md](file:///I:/Damini/xai-electricity-theft/docs/02-architecture/cross-household-analysis.md)).
- **Proposed Test Case:** Profile with 10% `NaN` gaps vs. explicit `0.0` outage days → `data_completeness_pct = 90.0`, outage uncertainty banner displayed (`TC-04`).

### Scenario C: Realistic Substituted Household Data — False Negative
- **Context:** Manipulated records remain within the household's normal min/max and mean range.
- **Why Missed:** Single-household statistical features (`mean_usage`, `std_usage`, `mean_w*`) look normal; matching magnitude alone is insufficient. Even XAI (`TreeExplainer`) cannot surface an anomaly that the underlying classifier scored as normal.
- **Mitigation Path:** Temporal consistency checks, distribution-shift features, and future opt-in cross-household similarity analysis—recognizing that realistic substitution may remain undetectable without independent physical measurements.

### Scenario D: Artificially Generated Consumption Patterns
- **Context:** Smooth, sine-like, or repetitive consumption sequences.
- **Evaluation:** Test sensitivity of `std_w*` and `cv_usage` against synthetic flat/sinusoidal curves while verifying that legitimate constant-load appliances (refrigerator/AC) do not trigger excessive false positives.

### Scenario E: Unauthorized Consumption Causing High Bills (`CRITICAL` Compatibility Risk)
- **Context:** A household in Bangladesh experiences **unexpectedly high** recorded kWh/bills, potentially caused by downstream unauthorized tapping billed to their meter, or by legitimate factors (new AC/appliance, summer heat, tariff slab jump, billing adjustment).
- **Critical Product-Model Mismatch (`RESEARCH REQUIRED`):**
  - Unauthorized consumption billed through a victim's meter **increases** recorded kWh, whereas meter underreporting **decreases** recorded kWh.
  - The existing trained `XGBClassifier` (`final_xgboost_windowed_model.json`) was trained on a dataset (`data/raw/data set.csv`) where standard theft patterns predominantly reflect underreporting/drops (`pct_drop`, `zero_days`, `low_usage_days`).
  - **We must NOT claim** that the existing model reliably detects unauthorized downstream consumption causing high bills unless validated on labeled high-consumption theft data. For MVP, unexpected upward spikes should be surfaced via descriptive household-baseline comparison ("consumption rose X% above your historical average") rather than claiming the theft classifier detects downstream tapping.

---

## 6. Evaluation Scenario Matrix (`PROPOSED`)

*Note: Expected behaviors below are `PROPOSED` evaluation targets unless marked with `VERIFIED` notebook metrics in Section 2.*

| Scenario ID | Scenario Description | Actual Condition | Expected Model Behavior | Potential FP / FN | Required Input Data | Potential Detection Features | Expected XAI Explanation | Alternative Legitimate Explanations | Verification Requirements | Status |
|---|---|---|---|---|---|---|---|---|---|---|
| `AI-EVAL-001` | Normal household consumption | Normal (`FLAG=0`) | Classify `normal`; low score | Low FP risk | Daily kWh time series | `mean_w*`, `cv_usage`, `trend` | Usage consistent with historical baseline | N/A | None | **MVP** |
| `AI-EVAL-002` | Household vacation (3–10 days) | Normal (`FLAG=0`) | Contextualize drop; avoid strong flag | **FP risk** | Daily kWh + optional vacation dates | `mean_w*`, `zero_days_w*`, `low_usage_days` | Highlight drop dates; note user-marked vacation overlap | Travel, temporary absence | Confirm household was away | **MVP** |
| `AI-EVAL-003` | Bangladesh load shedding | Normal (`FLAG=0`) | Report normal or uncertain low-usage | **FP risk** | Daily kWh + optional outage dates | `zero_days_w*`, `max_zero_streak` | Note intermittent zero/low days; cite grid interruptions | Feeder load shedding, voltage cuts | Check utility outage schedule | **MVP** |
| `AI-EVAL-004` | Prolonged power outage | Normal (`FLAG=0`) | Flag uncertainty, not theft | **FP risk** | Daily kWh + outage context | `max_zero_streak`, `zero_days_w*` | Highlight exact outage window; state uncertainty | Transformer fault, storm outage | Confirm with neighbors/utility | **MVP** |
| `AI-EVAL-005` | Missing meter readings (`NaN`) | Data gap | Report reduced `completeness_pct` | **FN/FP risk** if imputed silently | Daily kWh with `null`/`NaN` | `data_completeness_pct`, gap count | Warn that missing days limit confidence | Portal export gap, meter sync lag | Re-export complete history | **MVP** |
| `AI-EVAL-006` | Communication / gateway failure | Hardware/portal fault | Flag incomplete telemetry | **FP risk** | Daily kWh with `null` blocks | `data_completeness_pct`, `max_zero_streak` | Highlight missing telemetry interval | Wi-Fi/GSM outage, meter fault | Inspect meter LCD directly | **MVP** |
| `AI-EVAL-007` | Consumption underreporting | Manipulation (`FLAG=1`) | Classify `suspicious`; localize weeks | **FN risk** if mild/gradual | Daily kWh (sufficient baseline) | `pct_drop`, `trend`, `mean_w*`, `low_usage_days` | Highlight compressed/dropped weeks vs. baseline | Vacation, occupancy drop, new efficient AC | Physical meter & seal check by utility | **MVP** |
| `AI-EVAL-008` | Substituted consumption pattern | Manipulation (`FLAG=1`) | Flag distribution/peer inconsistency | **Severe FN risk** | Daily kWh (+ future peer cohort) | `cv_usage`, `skew_usage`, peer embeddings | Explain behavioral inconsistency vs. history | Routine change, work-from-home | Independent utility audit | **Future Research** |
| `AI-EVAL-009` | Artificially generated pattern | Manipulation (`FLAG=1`) | Flag abnormal smoothness/regularity | **FP** (fridge/AC) / **FN** (noisy synth) | Daily kWh | `std_w*`, `cv_usage`, autocorrelation | Highlight unnaturally low variance/periodicity | Inverter AC, fridge, timer loads | Physical meter verification | **Future Research** |
| `AI-EVAL-010` | Legitimate appliance change | Normal (`FLAG=0`) | Classify `normal` or low-risk shift | **FP risk** (sharp step change) | Daily kWh | `trend`, `month_to_month_std` | Note sustained shift; suggest appliance change | New AC, heater, family size change | Review household appliance changes | **MVP** |
| `AI-EVAL-011` | Unexpectedly high consumption / high bill | Normal or downstream tap | Baseline spike alert (model compatibility `RESEARCH REQUIRED`) | **FN risk** (model trained on drops) | Daily kWh + historical baseline | `mean_w*` upward ratio vs. baseline | Show % increase over baseline; state model limitation | Summer AC, faulty appliance, tariff slab jump | Utility meter test & downstream line check | **MVP (baseline) / Research (model)** |
| `AI-EVAL-012` | Suspicious cross-household similarity | Manipulation (`FLAG=1`) | Flag peer similarity anomaly | **FP risk** (similar lifestyles) | Opt-in anonymized peer cohort | CNN embeddings + cosine similarity | Report anonymized peer inconsistency | Comparable apartment schedules | Independent utility investigation | **Future Research** |
