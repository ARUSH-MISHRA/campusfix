"""
Application settings.

Values are read from environment variables, or from the file backend/.env
(copy .env.example to .env). Secrets are never hard-coded for production:
the default SECRET_KEY below is only for local demos.
"""
import os
from pathlib import Path

BASE_DIR = Path(__file__).resolve().parent.parent  # .../backend


def _load_dotenv(path: Path) -> None:
    """Tiny .env loader (KEY=VALUE per line) so we don't need an extra package."""
    if not path.exists():
        return
    for line in path.read_text(encoding="utf-8").splitlines():
        line = line.strip()
        if not line or line.startswith("#") or "=" not in line:
            continue
        key, value = line.split("=", 1)
        os.environ.setdefault(key.strip(), value.strip().strip('"').strip("'"))


_load_dotenv(BASE_DIR / ".env")


def _bool(name: str, default: bool) -> bool:
    return os.getenv(name, str(default)).lower() in {"1", "true", "yes", "on"}


class Settings:
    APP_NAME = "CampusFix AI"
    SECRET_KEY = os.getenv("SECRET_KEY", "dev-only-change-this-secret-key-campusfix")
    ALGORITHM = "HS256"
    ACCESS_TOKEN_EXPIRE_MINUTES = int(os.getenv("ACCESS_TOKEN_EXPIRE_MINUTES", "1440"))

    # SQLite by default. For PostgreSQL use e.g.
    # DATABASE_URL=postgresql+psycopg2://user:password@localhost:5432/campusfix
    DATABASE_URL = os.getenv("DATABASE_URL", f"sqlite:///{(BASE_DIR / 'campusfix.db').as_posix()}")

    UPLOAD_DIR = Path(os.getenv("UPLOAD_DIR", str(BASE_DIR / "uploads")))
    MAX_UPLOAD_MB = int(os.getenv("MAX_UPLOAD_MB", "5"))
    MAX_IMAGES_PER_COMPLAINT = 3

    CORS_ORIGINS = [o.strip() for o in os.getenv(
        "CORS_ORIGINS", "http://localhost:5173,http://127.0.0.1:5173").split(",") if o.strip()]

    # Centre of your campus map. Change these to your college's coordinates.
    CAMPUS_LAT = float(os.getenv("CAMPUS_LAT", "23.0775"))
    CAMPUS_LNG = float(os.getenv("CAMPUS_LNG", "76.8513"))
    CAMPUS_NAME = os.getenv("CAMPUS_NAME", "Demo Engineering College")

    # Fill the database with demo users and complaints on first start.
    AUTO_SEED = _bool("AUTO_SEED", True)


settings = Settings()
settings.UPLOAD_DIR.mkdir(parents=True, exist_ok=True)
