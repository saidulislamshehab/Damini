# Damini FastAPI Backend

FastAPI backend for Damini (`api/v1`), implementing schema validation, dual ingestion (**Manual CSV Upload** and **Automatic Meter Fetch**), and mock/live AI inference bridging per `docs/02-architecture/backend-architecture.md` and `docs/02-architecture/api-contract.md`.

## Setup & Run Locally

```powershell
cd backend
.\.venv\Scripts\uvicorn app.main:app --reload --port 8000
```

## Run Tests

```powershell
cd backend
.\.venv\Scripts\pytest -v
```
