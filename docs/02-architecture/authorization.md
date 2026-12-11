# Authorization & Access Control

**Document Status:** `PROPOSED`  
**Owner:** Turja  
**Last Updated:** 2026-12-11

---

## 1. Roles & Scope

- **MVP (Stateless Mode):** All users have the single `consumer` (anonymous session) role. There are **no** utility administrator or super-admin roles in the MVP, as utility dashboards are `OUT OF SCOPE`.
- **Household Data Isolation:** Each analysis request is isolated to its own request lifecycle (or random UUID `session_id` if optional persistence is enabled). One consumer can never query or list another consumer's uploaded CSV or analysis report.

---

## 2. Access Control Matrix

| Resource / Endpoint | Anonymous Consumer (MVP) | Authenticated Consumer (Future) |
|---|---|---|
| `GET /api/v1/health` | Allow | Allow |
| `GET /api/v1/samples` | Allow | Allow |
| `POST /api/v1/analyze` | Allow (rate-limited) | Allow (rate-limited) |
| `GET /api/v1/analysis/{id}` | Allow only with unguessable UUID (if enabled) | Allow only if `owner_id == current_user.id` |
| Admin / Cross-Household Queries | **Denied (`OUT OF SCOPE`)** | **Denied (`OUT OF SCOPE`)** |

---

## 3. Unauthorized Access Handling

- Missing/invalid resource ownership returns `403 Forbidden` or `404 Not Found` (prefer `404` for unowned UUIDs to avoid resource enumeration) using the standard `ErrorResponse` schema in [api-contract.md](file:///I:/Damini/xai-electricity-theft/docs/02-architecture/api-contract.md).
