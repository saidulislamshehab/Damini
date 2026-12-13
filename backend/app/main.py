from contextlib import asynccontextmanager
from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse

from app.config import settings
from app.db.postgres import close_postgres_pool
from app.routes.api_v1 import router as api_v1_router
from app.schemas.analysis import ErrorDetail, ErrorResponse
from app.services.csv_validator import CsvValidationError


@asynccontextmanager
async def lifespan(_app: FastAPI):
    yield
    close_postgres_pool()


app = FastAPI(
    title="Damini XAI Electricity Analysis API",
    version="0.1.0",
    description="Explainable AI-based household electricity consumption analysis API.",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.allowed_origins,
    allow_credentials=True,
    allow_methods=["GET", "POST", "OPTIONS"],
    allow_headers=["*"],
)


@app.exception_handler(CsvValidationError)
async def handle_csv_validation_error(_: Request, exc: CsvValidationError) -> JSONResponse:
    payload = ErrorResponse(
        error=ErrorDetail(code=exc.code, message=exc.message, details=exc.details)
    )
    return JSONResponse(status_code=exc.status_code, content=payload.model_dump())


@app.exception_handler(Exception)
async def handle_unexpected_error(_: Request, __: Exception) -> JSONResponse:
    payload = ErrorResponse(
        error=ErrorDetail(
            code="INTERNAL_SERVER_ERROR",
            message="An unexpected error occurred while processing the request.",
        )
    )
    return JSONResponse(status_code=500, content=payload.model_dump())


app.include_router(api_v1_router)
