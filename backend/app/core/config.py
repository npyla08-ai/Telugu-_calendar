from pathlib import Path
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", extra="ignore")

    app_name: str = "Telugu Kaalamaanam API"
    engine_version: str = "0.2.0"
    convention_id: str = "DRIK_GANITHA_AMANTA_LAHIRI"
    ayanamsa_name: str = "LAHIRI"
    supported_min_year: int = 1850
    supported_max_year: int = 2150

    app_env: str = "development"
    database_url: str = "sqlite:///./data/telugu_kaalamaanam.db"
    jwt_secret_key: str = "dev-secret-change-in-production-32-bytes-minimum"
    jwt_algorithm: str = "HS256"
    jwt_expire_minutes: int = 10080
    cors_origins: str = "http://localhost:3000,http://127.0.0.1:3000"
    cors_origin_regex: str = ""
    ephemeris_dir: str = str(
        Path(__file__).resolve().parents[2] / "data" / "ephemeris"
    )
    ephemeris_filename: str = "de440s.bsp"
    rate_limit_per_minute: int = 120


settings = Settings()
