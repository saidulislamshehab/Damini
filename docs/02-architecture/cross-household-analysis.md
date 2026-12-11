# Cross-Household Intelligence and Network-Based Anomaly Detection

**Document Status:** `PROPOSED` / `RESEARCH REQUIRED` (`OUT OF SCOPE` for initial MVP, active future research direction)  
**Owners:** Erin & Project Initiator (AI Research), Tanjim (Architecture & Privacy Coordination)  
**Last Updated:** 2026-12-11

---

## 1. Overview & Status Boundary

This document evaluates a proposed future capability in which multiple participating households voluntarily contribute electricity consumption time series to improve anomaly detection beyond single-household baselines.

- **Existing Repository Status (`VERIFIED`):** Not implemented. The current model in [notebooks/01_explore_data.ipynb](file:///I:/Damini/xai-electricity-theft/notebooks/01_explore_data.ipynb) is a single-household `XGBClassifier` (`final_xgboost_windowed_model.json`) operating on 603 per-customer features.
- **MVP Boundary:** Cross-household analysis is **not** required for the initial MVP (see [prd.md](file:///I:/Damini/xai-electricity-theft/docs/01-foundation/prd.md)), because it introduces substantial privacy, consent, peer-normalization, and infrastructure requirements. It remains a primary post-MVP research direction.

---

## 2. Research Objectives (`PROPOSED`)

Cross-household peer analysis aims to address limitations of single-household modeling:

- **Improve Anomaly Detection:** Detect subtle deviations that remain within a single household's historical min/max range but diverge sharply from comparable peers.
- **Reduce False Positives:** Distinguish household-specific drops from **shared outage or load-shedding events** when multiple comparable households experience simultaneous zero/low consumption.
- **Reduce False Negatives:** Flag **substituted or injected consumption patterns** (Scenario C in [ai-evaluation.md](file:///I:/Damini/xai-electricity-theft/docs/04-development/ai-evaluation.md)) where one household's profile exhibits suspiciously high temporal correlation or near-identical sequences with an unrelated household.
- **Detect Behavioral Inconsistencies:** Identify divergence between a household's trajectory and seasonal shifts observed across its peer group (e.g., summer cooling spikes across similar Dhaka apartments).

---

## 3. Peer-Group Comparability

Comparing raw consumption across unrelated households without normalization will produce misleading anomaly flags. Valid peer groups must account for:

- **Household & Tariff Factors:** Household size/occupancy, tariff category (residential vs. commercial), meter type (prepaid smart vs. postpaid), and baseline historical consumption tier.
- **Appliance & Temporal Factors:** Major appliance presence (AC, water pump, refrigerator), time of day (if sub-daily data exists), day of week (weekend vs. weekday patterns), and seasonal weather conditions.
- **Geographic & Infrastructure Context:** Geographic region alone does **not** establish that two households share the same electrical feeder, transformer, or load-shedding schedule. Adjacent buildings in Bangladesh may be served by different feeders or backup generators (IPS/diesel). Shared outage inference therefore requires verified feeder/substation metadata or strong statistical consensus across many local households—never an assumption from city or neighborhood alone.

---

## 4. Privacy, Consent, and Data Protection

Cross-household analysis carries elevated privacy risks because daily/sub-daily electricity curves can reveal household occupancy, sleep schedules, and appliance usage:

- **Explicit Opt-In Consent:** Participation in any shared network must be strictly opt-in and separate from single-household MVP analysis.
- **Data Minimization & Pseudonymization:** Strip consumer names, utility account/meter numbers, exact street addresses, and phone numbers; replace identifiers with salted, irreversible pseudonyms before feature extraction.
- **No Peer Data Exposure:** Individual consumers must **never** be able to view, query, or reconstruct identifiable consumption records belonging to other households. Outputs may only surface aggregated, anonymized peer-group statistics (e.g., "compared with normalized peer baseline").
- **Retention & Consent Withdrawal:** Support full deletion of a household's contributed time series and derived embeddings upon consent withdrawal, with a defined maximum retention period.

---

## 5. CNN-Based Feature Extraction (`RESEARCH REQUIRED`)

> **Verification Note:** No CNN, PyTorch CNN, or neural embedding pipeline is currently implemented in the repository (`VERIFIED` via audit of [ai-architecture.md](file:///I:/Damini/xai-electricity-theft/docs/02-architecture/ai-architecture.md)). All CNN concepts below are `PROPOSED` research directions.

- **1D-CNN for Time Series:** A one-dimensional Convolutional Neural Network (`1D-CNN`) trained on normalized daily/weekly consumption windows can learn local temporal motifs (e.g., step drops, flatlines, periodic cycles) and project each household window into a fixed-length **consumption pattern embedding** vector.
- **Precomputed Embeddings & Similarity Search:** Rather than running pairwise dynamic time warping or full neural forward passes across all households at query time, embeddings for enrolled households can be precomputed offline/on-ingestion and stored in a vector index.
- **Distance Metrics & Indexing:** Query-time peer comparison uses **cosine similarity** (shape-focused, scale-invariant) or **Euclidean distance** (magnitude-sensitive) via Approximate Nearest Neighbor (ANN) indexing (e.g., FAISS/HNSW) to retrieve top-$k$ peer profiles or detect near-duplicate sequences.

---

## 6. Computational Complexity and Performance Trade-offs

> **Important Correction:** Using a CNN does **not** eliminate computational work or guarantee instant evaluation. Precomputed embeddings and indexed similarity search reduce *repeated* pairwise computation at query time, but training, embedding generation, index maintenance, preprocessing, storage, and network latency remain non-trivial—especially on CPU-only university hosting.

| Approach | Computational Cost | Scalability | Advantages | Limitations |
|---|---|---|---|---|
| **Direct time-series comparison** (e.g., pairwise correlation / DTW) | $O(N \cdot T)$ to $O(N \cdot T^2)$ per query across $N$ households | Poor for large $N$ | Zero training required; directly interpretable | Prohibitive latency at scale; sensitive to alignment & noise |
| **Statistical feature comparison** (e.g., 603 `features_v2` distance) | Low training; $O(N \cdot D)$ linear scan without index | Moderate | Reuses existing `features_v2` pipeline; interpretable features | Misses fine-grained temporal shape alignment |
| **CNN-based feature embeddings** (raw pairwise scan) | High training (GPU preferred); moderate per-query inference | Moderate without indexing | Captures local temporal motifs & shift-invariant shapes | Requires labeled/self-supervised training; opaque embeddings without XAI |
| **Indexed embedding similarity search** (Precomputed CNN + ANN) | High upfront training + periodic re-indexing; sub-linear query search | **High** | Fast query-time peer lookup; avoids recomputing peer embeddings | Index memory/storage overhead; stale embeddings if model updates; still has network & preprocessing latency |

*(No numerical latency or throughput benchmarks are claimed here, as no cross-household pipeline has been implemented or benchmarked.)*

---

## 7. Proposed Future Architecture

```mermaid
flowchart LR
    A["Household Consumption Data (Opt-In)"] --> B["Consent & Validation [PROPOSED]"]
    B --> C["Preprocessing & Normalization [PROPOSED]"]
    C --> D["1D-CNN / Feature Extraction [PROPOSED]"]
    D --> E[("Anonymized Embedding Storage & ANN Index [PROPOSED]")]
    E --> F["Peer-Group Similarity & Outage Analysis [PROPOSED]"]
    F --> G["Combined Anomaly Evaluation [PROPOSED]"]
    G --> H["Consumer XAI Explanation [PROPOSED]"]
```

---

## 8. Research Validation Plan (`RESEARCH REQUIRED`)

Before adopting cross-household analysis, Erin & the AI Team must run controlled experiments comparing **Household-Only Detection** vs. **Household + Peer-Group Detection**:

1. **Strict Household-Separated Splits:** Ensure no household's windows appear in both training/reference index and test folds (zero household-level leakage).
2. **Metrics to Compare:** Precision, Recall, F1-score, PR-AUC, False Positive Rate (especially on outage/vacation subsets), False Negative Rate (on substituted-profile tests), end-to-end inference latency, and explanation clarity.

---

## 9. MVP Decision & Adoption Criteria

- **Why Excluded from MVP:** Requires multi-household opt-in data, feeder/peer metadata not available in CSV uploads, vector infrastructure, and privacy engineering—all of which would jeopardize MVP quality and schedule.
- **Criteria to Introduce Post-MVP:**
  1. Single-household MVP achieves validated, leakage-free performance on shorter consumer windows (30–90 days).
  2. At least a sufficient cohort of anonymized, consented households with comparable meter/region metadata is available.
  3. Controlled ablation proves peer-group features measurably improve PR-AUC or reduce false positives over household-only baselines without violating privacy rules in [security.md](file:///I:/Damini/xai-electricity-theft/docs/05-security-deployment/security.md).
