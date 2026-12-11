# Data Acquisition & Ingestion Pipeline

**Document Status:** `DECISION PENDING` (MVP method) / `PROPOSED` (schema)  
**Last Updated:** 2026-12-11

---

## 1. Acquisition Approaches Evaluated

See [feasibility-study.md](file:///I:/Damini/xai-electricity-theft/docs/01-foundation/feasibility-study.md) for the full Bangladesh utility analysis (DESCO, DPDC, BPDB, BREB, NESCO, WZPDCL):
- **Approach A (Meter Number / Portal API):** No official public APIs exist; unofficial scraping requires consumer utility credentials and risks breakage/account lockout. **Not recommended for MVP.**
- **Approach B (Electricity Bill Upload):** Monthly totals only—incompatible with daily/weekly time-series AI model. **Not suitable for AI model.**
- **Approach C (ESP32 Optical Pulse Hardware):** Non-invasive LED pulse counting works technically, but hardware cost, metal meter-box Wi-Fi issues, and cold-start history make it **unsuitable for MVP**.
- **Recommended MVP Method:** **Manual Daily kWh CSV Upload** (with downloadable template + utility portal export guide + demo profiles).

---

## 2. Standardized Input Schema (`PROPOSED`)

| Column | Type | Format / Constraints | Required |
|---|---|---|---|
| `date` | String | ISO-8601 `YYYY-MM-DD`, unique, chronological | Yes |
| `kwh` | Float | Non-negative (`>= 0.0`), empty/NaN allowed for missing days | Yes |

---

## 3. Data Normalization & Quality Rules

1. **Timezone:** Interpret dates in `Asia/Dhaka` (`UTC+6`) calendar days.
2. **Duplicates:** Reject duplicate `date` rows with HTTP `422` and list conflicting dates.
3. **Missing vs. Zero:** Preserve `null`/`NaN` as missing telemetry (compute `data_completeness_pct`); treat `0.0` as zero recorded usage (possible outage or absence).
4. **Consumer Consent:** Display a clear notice that uploaded CSV data is processed solely for the requested anomaly analysis.

---

## 4. Data Ingestion Flow

```mermaid
flowchart LR
    CSV["Consumer CSV (date, kwh)"] --> Parse["Parse & Validate Schema"]
    Parse -->|Errors| Reject["Return 422 ErrorResponse"]
    Parse -->|Valid| Align["Sort Dates & Flag Missing Days"]
    Align --> Context["Attach Optional Vacation/Outage Ranges"]
    Context --> AI["Pass to AI Inference Contract"]
```
