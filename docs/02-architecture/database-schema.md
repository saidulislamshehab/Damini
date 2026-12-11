# Database Schema

**Document Status:** `PROPOSED` / `DECISION PENDING` (Persistence is optional for MVP)  
**Owner:** Turja  
**Last Updated:** 2026-12-11

---

## 1. Database Selection & MVP Scope

- **Recommendation:** Start MVP as **stateless** (upload → analyze → return JSON) to minimize scope and privacy risk.
- **If Persistence Is Enabled:** Use **SQLite** for local development and **PostgreSQL** for deployment. Only store anonymized analysis metadata and results—never store utility portal passwords or unmasked consumer identities.

---

## 2. Proposed Entity-Relationship Diagram

```mermaid
erDiagram
    ANALYSIS_SESSION ||--o{ CONSUMPTION_POINT : contains
    MODEL_VERSION ||--o{ ANALYSIS_SESSION : evaluated_by

    ANALYSIS_SESSION {
        string id PK
        string model_version FK
        float anomaly_score
        string status
        float completeness_pct
        json top_shap_factors
        json suspicious_intervals
        json context_intervals
        datetime created_at
    }

    CONSUMPTION_POINT {
        int id PK
        string session_id FK
        date reading_date
        float kwh
        boolean is_missing
    }

    MODEL_VERSION {
        string version PK
        string model_type
        int feature_count
        float threshold_default
        datetime trained_at
    }
```

---

## 3. Retention & Privacy Rules

- Do **not** store raw uploaded CSV files on disk after request completion unless explicit user consent is implemented.
- If `ANALYSIS_SESSION` records are stored, enforce a short retention window (e.g., 30 days) and index `session_id` + `reading_date` for fast retrieval.
