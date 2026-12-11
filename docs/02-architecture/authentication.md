# Authentication Strategy

**Document Status:** `DECISION PENDING` / `PROPOSED`  
**Owner:** Turja  
**Last Updated:** 2026-12-11

---

## 1. Is Authentication Necessary for MVP?

**Recommendation: No authentication for the core MVP.**

Our primary MVP workflow is a consumer uploading a daily consumption CSV (or selecting a demo profile) and immediately receiving an XAI analysis report. Requiring account registration, email verification, and password recovery adds friction for non-technical household consumers and increases security liability without improving anomaly detection quality.

---

## 2. Optional Future Authentication Flow (`OUT OF SCOPE` for MVP)

If the team later decides to add persistent multi-user analysis history:
- **Method:** Email + password with `argon2` hashing (note: `argon2-cffi==25.1.0` is already present in `requirements.txt`) and short-lived HTTP-only JWT cookies.
- **No Utility Credentials:** The system must **never** ask for or store a consumer's DESCO, DPDC, NESCO, or BPDB portal password.
- **Security Controls (if enabled):** Rate-limited login attempts, CSRF protection, and generic authentication error messages ("Invalid email or password") to prevent account enumeration.
