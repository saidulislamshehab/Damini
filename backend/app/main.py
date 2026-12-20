from contextlib import asynccontextmanager

from fastapi import FastAPI, Request
from fastapi.exceptions import RequestValidationError
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from starlette.exceptions import HTTPException as StarletteHTTPException

from app.config import settings
from app.db.postgres import close_postgres_pool
from app.middleware import RateLimitMiddleware, RequestLoggingMiddleware
from app.routes.api_v1 import router as api_v1_router
from app.schemas.analysis import ErrorDetail, ErrorResponse
from app.services.csv_validator import CsvValidationError

_HTTP_ERROR_CODES = {
    400: "BAD_REQUEST",
    401: "UNAUTHORIZED",
    403: "FORBIDDEN",
    404: "NOT_FOUND",
    405: "METHOD_NOT_ALLOWED",
    413: "PAYLOAD_TOO_LARGE",
    415: "UNSUPPORTED_MEDIA_TYPE",
    422: "UNPROCESSABLE_ENTITY",
    429: "RATE_LIMIT_EXCEEDED",
    503: "SERVICE_UNAVAILABLE",
}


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

# Middleware executes in reverse registration order on incoming requests:
# CORSMiddleware (outermost) -> RequestLoggingMiddleware -> RateLimitMiddleware (innermost)
app.add_middleware(RateLimitMiddleware)
app.add_middleware(RequestLoggingMiddleware)
app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.allowed_origins,
    allow_origin_regex=settings.cors_origin_regex,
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


@app.exception_handler(RequestValidationError)
async def handle_request_validation_error(
    _: Request, exc: RequestValidationError
) -> JSONResponse:
    sanitized_errors = [
        {
            "loc": [str(part) for part in err.get("loc", ())],
            "msg": str(err.get("msg", "Invalid value")),
            "type": str(err.get("type", "value_error")),
        }
        for err in exc.errors()
    ]
    payload = ErrorResponse(
        error=ErrorDetail(
            code="VALIDATION_ERROR",
            message="Request validation failed.",
            details={"errors": sanitized_errors},
        )
    )
    return JSONResponse(status_code=422, content=payload.model_dump())


@app.exception_handler(StarletteHTTPException)
async def handle_http_exception(_: Request, exc: StarletteHTTPException) -> JSONResponse:
    code = _HTTP_ERROR_CODES.get(exc.status_code, "HTTP_ERROR")
    message = str(exc.detail) if exc.detail else "HTTP request error."
    payload = ErrorResponse(error=ErrorDetail(code=code, message=message))
    return JSONResponse(
        status_code=exc.status_code,
        content=payload.model_dump(),
        headers=exc.headers,
    )


@app.exception_handler(Exception)
async def handle_unexpected_error(_: Request, __: Exception) -> JSONResponse:
    payload = ErrorResponse(
        error=ErrorDetail(
            code="INTERNAL_SERVER_ERROR",
            message="An unexpected error occurred while processing the request.",
        )
    )
    return JSONResponse(status_code=500, content=payload.model_dump())


@app.get("/", tags=["meta"])
def root_info() -> dict[str, str]:
    """Root endpoint for Render liveness probes and API discovery."""
    return {
        "status": "ok",
        "service": "damini-api",
        "health": "/api/v1/health",
        "docs": "/docs",
    }


@app.get("/healthz", tags=["meta"])
def healthz() -> dict[str, str]:
    """Lightweight Render liveness endpoint."""
    return {"status": "ok"}


app.include_router(api_v1_router)
