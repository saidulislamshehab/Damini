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

---

## 4. Authenticated Workspace Schema (Neon PostgreSQL — `VERIFIED`)

Managed via [scripts/migrate.mjs](../../scripts/migrate.mjs) and accessed through JWT-protected routes in [functions/damini.ts](../../functions/damini.ts). All queries are scoped strictly to the verified JWT `sub` (`user_id`).

| Table | Purpose | Key Columns |
|---|---|---|
| `damini_profiles` | Household profile (email preserved from JWT) | `user_id` (PK), `name`, `email`, `city`, `utility`, `meter_number`, `updated_at` |
| `damini_meters` | Registered household meters | `id` (PK), `user_id`, `label`, `meter_type`, `utility`, `appliances`, `meter_number`, `is_primary`, `created_at`, `updated_at` |
| `damini_context_intervals` | Vacation, absence, load-shedding, outage, maintenance & other events | `id` (PK), `user_id`, `interval_type`, `start_date`, `end_date`, `note`, `meter_id`, `created_at`, `updated_at` |
| `damini_reports` | Saved AI analyses & historical report metadata | `id` (PK), `user_id`, `title`, `created_at`, `source_name`, `scenario_json` (JSONB), `meter_id`, `analysis_source`, `risk_category`, `model_version`, `status`, `updated_at` |
| `damini_notifications` | In-app notifications for report/review/meter events | `id` (PK), `user_id`, `type`, `title`, `message`, `link`, `is_read`, `created_at` |
| `damini_preferences` | Per-user dashboard preferences & alert toggles | `user_id` (PK), `date_format`, `default_date_range`, `email_notifications`, `review_alerts`, `report_alerts`, `meter_alerts`, `updated_at` |

### Indexes
- `idx_damini_meters_user_id`
- `idx_damini_context_intervals_user_id`, `idx_damini_intervals_meter_id`
- `idx_damini_reports_user_id`, `idx_damini_reports_user_created`, `idx_damini_reports_meter_id`
- `idx_damini_notifications_user_created`, `idx_damini_notifications_user_read`

### Deletion Safety
Deleting a meter sets `meter_id = NULL` on related `damini_reports` and `damini_context_intervals` inside a transaction so historical analysis records are preserved.
