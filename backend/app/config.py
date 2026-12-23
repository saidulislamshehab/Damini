from pathlib import Path
from pydantic_settings import BaseSettings, SettingsConfigDict

BACKEND_DIR = Path(__file__).resolve().parent.parent
PROJECT_ROOT = BACKEND_DIR.parent
ROOT_ENV_LOCAL = PROJECT_ROOT / ".env.local"
BACKEND_ENV = BACKEND_DIR / ".env"


class Settings(BaseSettings):
    """Application settings loaded from project root .env.local or backend .env."""

    use_mock_ai: bool = True
    cors_origins: str = "http://localhost:5173,http://127.0.0.1:5173"
    cors_origin_regex: str | None = r"^https://.*\.vercel\.app$"
    max_csv_bytes: int = 5 * 1024 * 1024
    model_version: str = "xgb-windowed-v1"
    expected_window_days: int = 1034
    rate_limit_analyze_per_minute: int = 10
    rate_limit_enabled: bool = True
    bill_model_dir: str = "../models/bill_anomaly"
    ml_model_version: str = "damini-bill-xgb-v1"
    ml_feature_version: str = "sgcc-12m-16f-v1"
    ml_minimum_data_completeness: float = 50.0
    ml_min_projection_days: int = 3

    # Automated 10-minute synthetic meter simulation settings
    simulation_enabled: bool = True
    simulation_interval_minutes: int = 10
    simulation_timezone: str = "Asia/Dhaka"
    simulation_seed: int = 42

    # Neon provisioned environment variables
    database_url: str | None = None
    database_url_unpooled: str | None = None
    neon_auth_base_url: str | None = None
    neon_auth_jwks_url: str | None = None
    neon_realtime_url: str | None = None
    neon_ai_gateway_base_url: str | None = None
    neon_ai_gateway_token: str | None = None

    model_config = SettingsConfigDict(
        env_file=(str(BACKEND_ENV), str(ROOT_ENV_LOCAL)),
        extra="ignore",
    )

    @property
    def allowed_origins(self) -> list[str]:
        return [o.strip() for o in self.cors_origins.split(",") if o.strip()]

    @property
    def resolved_bill_model_dir(self) -> Path:
        model_path = Path(self.bill_model_dir)
        if model_path.is_absolute():
            return model_path
        return (BACKEND_DIR / model_path).resolve()


settings = Settings()
