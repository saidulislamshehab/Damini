# AI & Explainable AI (XAI) Architecture

**Document Status:** `VERIFIED` (existing notebook) / `PROPOSED` (production inference & improvements)  
**Owners:** Erin & Project Initiator  
**Last Updated:** 2026-12-11

---

## 1. Existing Model Architecture (`VERIFIED`)

Inspected directly from [notebooks/01_explore_data.ipynb](file:///I:/Damini/xai-electricity-theft/notebooks/01_explore_data.ipynb):

- **Algorithm:** `XGBClassifier` (`xgboost==3.4.1`)
- **Saved Artifacts (local `models/`, gitignored):**
  - `final_xgboost_windowed_model.json`
  - `scaler.pkl` (`MinMaxScaler`)
  - `feature_columns.pkl` (list of 603 column names)
  - `best_params.pkl`
  - `shap_explainer.pkl` (`shap.TreeExplainer`)
- **Hyperparameters (`best_params` from 30-iter `RandomizedSearchCV`, `scoring="average_precision"`):**
  - `n_estimators=500`, `max_depth=6`, `learning_rate=0.03`, `subsample=0.9`, `colsample_bytree=0.7`, `min_child_weight=7`, `gamma=0.3`, `scale_pos_weight ≈ 10.72` (`n_neg / n_pos`), `eval_metric="logloss"`.

---

## 2. Dataset & Feature Engineering (`VERIFIED`)

- **Training Dataset:** `data/raw/data set.csv` (`42,372` customers × `1,036` columns: `CONS_NO`, `FLAG`, and `1,034` daily columns from `1/1/2014` to `10/25/2016`).
- **Class Distribution:** `8.53%` positive (`FLAG=1`), `91.47%` negative (`FLAG=0`).
- **Preprocessing (`Cell 54`):**
  1. Per-day column **mode imputation** (`fillna(mode)`) for `11,233,528` missing values.
  2. Outlier capping at the **99.5th percentile** (`usage_clean.clip(upper=cap_value)`).
- **Feature Vector (`features_v2`, 603 features):**
  - **15 Global Features:** `mean_usage`, `std_usage`, `min_usage`, `max_usage`, `zero_days`, `peak_to_avg`, `total_usage`, `trend` (last 30d − first 30d), `cv_usage`, `pct_drop` (clipped `[-5, 5]`), `max_zero_streak`, `median_usage`, `skew_usage`, `low_usage_days` (<10% of customer mean), `month_to_month_std` (30-day chunks).
  - **588 Weekly Windowed Features (`w0..w146`):** `1034 // 7 = 147` weeks × 4 stats (`mean_w{w}`, `std_w{w}`, `zero_days_w{w}`, `max_w{w}`).

---

## 3. Existing XAI Pipeline (`VERIFIED`)

- **Method:** `shap.TreeExplainer(final_model)` (`shap==0.52.0`).
- **Outputs in Notebook:** Global summary plot (500 test samples, top 20 features) and per-customer `shap.force_plot` for TP, FP, and FN examples.
- **Note:** CNN, LIME, and Grad-CAM are **not** implemented in the repository. For future CNN-based peer embedding research, see [cross-household-analysis.md](file:///I:/Damini/xai-electricity-theft/docs/02-architecture/cross-household-analysis.md).

---

## 4. Known Limitations & Required Research (`RESEARCH REQUIRED`)

1. **Fixed 1,034-Day Window (`CRITICAL`):** A real consumer uploading 30–90 days of data cannot fill 147 weekly windows (`w0..w146`) without padding or retraining a shorter-window model.
2. **Uncalibrated Probabilities:** `scale_pos_weight ≈ 10.72` shifts `predict_proba()` upward; apply Platt scaling or isotonic regression before displaying confidence percentages.
3. **Domain Shift:** Training data is 2014–2016 daily smart meter data (SGCC-style format), not Bangladesh residential load profiles.
4. **Preprocessing Leakage in Notebook:** The 99.5th percentile cap was computed on full `usage_clean` before train/test split; `src/train.py` must fit all scalers and caps strictly on training folds.
