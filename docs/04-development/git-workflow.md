# Git Workflow & Merge Conflict Prevention

**Document Status:** `PROPOSED`  
**Last Updated:** 2026-12-11

---

## 1. Branching Strategy (Practical 5-Member Workflow)

**Recommendation:** Use **GitHub Flow** (`main` + short-lived feature branches) rather than a separate `develop` branch. For a 5-person university team, an extra `develop` branch adds merge overhead and stale-branch conflicts. Protect `main` and merge tested PRs directly into `main`.

- **Branch Naming:**
  - `feature/frontend-<topic>` (Shehab)
  - `feature/backend-<topic>` (Turja)
  - `feature/ai-<topic>` (Erin & Project Initiator)
  - `docs/<topic>` (Tanjim)
  - `fix/<topic>` (Any member)

---

## 2. Parallel Workstreams & Convergence Diagram

```mermaid
flowchart LR
    C["Phase 2: Lock api-contract.md (Tanjim)"] --> FE["Shehab: feature/frontend-* (Mock API)"]
    C --> BE["Turja: feature/backend-* (Mock AI)"]
    C --> AI["Erin & Initiator: feature/ai-* (src/inference.py)"]
    FE --> INT["Phase 4: Integration Branch / main"]
    BE --> INT
    AI --> INT
```

---

## 3. Commit, PR & Conflict Rules

- **Commits:** Conventional style (`feat(frontend): add csv dropzone`, `fix(backend): handle empty kwh`, `docs: update api contract`).
- **Pull Requests:** Require 1 reviewer approval before merging to `main`. Cross-module PRs require Tanjim's review.
- **Shared Files:** `docs/02-architecture/api-contract.md`, `requirements.txt`, `.gitignore`, and `README.md` must **never** be edited silently inside a feature PR—coordinate first.
- **Environment Variables:** Commit `.env.example` only; never commit `.env` or `.env.local`.
