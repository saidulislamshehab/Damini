# Data Acquisition & Ingestion Pipeline

**Document Status:** `PROPOSED` (Dual Ingestion: Manual CSV + Automatic Meter Fetch)  
**Last Updated:** 2026-12-13

---

## 1. Acquisition Modes Supported

See [feasibility-study.md](file:///e:/Github%20Projects/Damini/docs/01-foundation/feasibility-study.md) for the full Bangladesh utility analysis (DESCO, DPDC, BPDB, BREB, NESCO, WZPDCL):

1. **Mode A — Manual Daily kWh CSV Upload (Primary Offline/Universal Path):**
   - Consumer uploads a standardized `date, kwh` CSV file (exported from a utility portal or logged manually) with downloadable template and schema validation.
2. **Mode B — Automatic Meter Data Fetch (`PROPOSED` Authorized / Simulated Feed in MVP):**
   - Consumer selects their distribution context (e.g., DESCO, DPDC, BPDB, BREB, NESCO, WZPDCL) and enters a Meter / Consumer Reference ID to automatically retrieve standardized daily `date, kwh` telemetry without manual CSV formatting.
   - **MVP Security Boundary:** Because Bangladesh utilities do not expose official public consumer APIs, MVP Automatic Fetch uses an **authorized telemetry connector / simulated meter feed** (`demo`/`mock` mode in frontend & backend) and **never** collects or stores consumer utility portal passwords or performs unauthorized portal scraping.
3. **Out-of-Scope for MVP:** Monthly bill PDF/image OCR (lacks daily granularity) and custom ESP32 optical pulse hardware.

---

## 2. Standardized Input Schema (`PROPOSED`)

Both Manual CSV Upload and Automatic Meter Data Fetch normalize into the exact same daily series schema before entering validation and AI inference:

| Column | Type | Format / Constraints | Required |
|---|---|---|---|
| `date` | String | ISO-8601 `YYYY-MM-DD`, unique, chronological | Yes |
| `kwh` | Float | Non-negative (`>= 0.0`), empty/`null`/`NaN` allowed for missing days | Yes |

---

## 3. Data Normalization & Quality Rules

1. **Timezone:** Interpret dates in `Asia/Dhaka` (`UTC+6`) calendar days.
2. **Duplicates:** Reject duplicate `date` rows with HTTP `422` and list conflicting dates.
3. **Missing vs. Zero:** Preserve `null`/`NaN` as missing telemetry (compute `data_completeness_pct`); treat `0.0` as zero recorded usage (possible Bangladesh load shedding, outage, or absence).
4. **Consumer Consent:** Display a clear notice that uploaded CSV data or fetched meter telemetry is processed solely for the requested anomaly analysis.

---

## 4. Dual-Mode Data Ingestion Flow

```mermaid
flowchart LR
    CSV["Manual CSV Upload (date, kwh)"] --> Norm["Normalize Daily Series"]
    AUTO["Automatic Meter Fetch (Meter ID + Provider)"] --> Norm
    Norm --> Parse["Validate Schema & Completeness"]
    Parse -->|Errors| Reject["Return 422 ErrorResponse"]
    Parse -->|Valid| Align["Sort Dates & Separate null vs 0.0 kWh"]
    Align --> Context["Attach Optional Vacation/Outage Ranges"]
    Context --> AI["Pass to AI Inference Contract"]
```
