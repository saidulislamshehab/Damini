# Security, Privacy & Responsible AI

**Document Status:** `PROPOSED`  
**Last Updated:** 2026-12-11

---

## 1. Threat Model & Privacy Principles

- **Sensitive Assets:** Consumer consumption histories, optional vacation/absence dates (reveals when a home is unoccupied!), and model artifacts.
- **No Utility Credentials:** The MVP never collects or stores DESCO/DPDC/BPDB/NESCO/BREB/WZPDCL usernames or passwords.
- **No Accusatory Output (Responsible AI):** Unverified AI scores must never be presented as legal or forensic proof of theft. Every suspicious result must state alternative legitimate explanations.

---

## 2. Application Security Controls

| Area | Control |
|---|---|
| **File Upload** | Enforce `.csv` extension, `text/csv` or `text/plain` MIME check, `<= 5 MB` max size, and safe CSV parsing (no `eval`/pickle on user input). |
| **Input Validation** | Strict Pydantic v2 schemas; sanitize strings before rendering or logging. |
| **Rate Limiting** | Limit `POST /api/v1/analyze` (e.g., `10 requests/minute/IP`) to prevent SHAP CPU exhaustion. |
| **Secrets & Data** | Store secrets in `.env` (gitignored). Never commit `data/raw/`, `models/*.pkl`, or real consumer CSVs to Git. |
| **Transport & CORS** | HTTPS in deployment; restrict CORS `allow_origins` to the known frontend domain. |
| **Logging** | Log request IDs, latency, and error codes—never log raw CSV rows or vacation dates. |
| **Hardware Safety** | Future IoT hardware (`OUT OF SCOPE` for MVP) must use non-invasive optical LED sensing only; never break utility seals or tap live AC wiring without a licensed electrician. |
| **Cross-Household Privacy** | Future opt-in peer analysis ([cross-household-analysis.md](file:///I:/Damini/xai-electricity-theft/docs/02-architecture/cross-household-analysis.md)) requires explicit consent, irreversible pseudonymization, and strict isolation so consumers never see other households' data. |
