"""
CampusFix AI - FastAPI application entry point.

Run from the backend folder:
    uvicorn app.main:app --reload
API docs (Swagger UI): http://localhost:8000/docs
"""
import logging
from contextlib import asynccontextmanager

from fastapi import FastAPI, Request
from fastapi.exceptions import RequestValidationError
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from fastapi.staticfiles import StaticFiles

from .config import settings
from .database import Base, SessionLocal, engine as db_engine
from .routers import admin, ai, auth, complaints, meta, notifications
from .routers.ai import train_engine
from .seed_data import seed_database

logging.basicConfig(level=logging.INFO, format="%(levelname)s: %(message)s")
log = logging.getLogger("campusfix")


@asynccontextmanager
async def lifespan(app: FastAPI):
    """On startup: create tables, add demo data (first run only) and train the AI models."""
    Base.metadata.create_all(bind=db_engine)
    db = SessionLocal()
    try:
        if settings.AUTO_SEED and seed_database(db):
            log.info("Demo data created (admin@campusfix.edu / student@campusfix.edu)")
        info = train_engine(db)
        acc = info.get("cv_accuracy")
        log.info("AI models trained on %s samples (cross-validated accuracy: %s)",
                 info.get("n_samples"), f"{acc:.0%}" if acc else "n/a")
    finally:
        db.close()
    if settings.SECRET_KEY.startswith("dev-only"):
        log.warning("Using the default SECRET_KEY. Set SECRET_KEY in backend/.env for real use.")
    yield


app = FastAPI(title="CampusFix AI API", version="1.0.0",
              description="Smart Campus Issue Reporting and Management System",
              lifespan=lifespan)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.CORS_ORIGINS,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.exception_handler(RequestValidationError)
async def validation_handler(request: Request, exc: RequestValidationError):
    """Turns Pydantic validation errors into one readable message for the UI."""
    messages = []
    for err in exc.errors():
        field = ".".join(str(p) for p in err.get("loc", []) if p not in ("body", "query", "form"))
        msg = str(err.get("msg", "Invalid value")).replace("Value error, ", "")
        messages.append(f"{field}: {msg}" if field else msg)
    return JSONResponse(status_code=422, content={"detail": "; ".join(messages)})


# Uploaded images are stored with random file names (see services.save_image)
app.mount("/uploads", StaticFiles(directory=str(settings.UPLOAD_DIR)), name="uploads")

for r in (auth.router, meta.router, ai.router, complaints.router, notifications.router,
          admin.router):
    app.include_router(r)


@app.get("/")
def root():
    return {"name": "CampusFix AI API", "docs": "/docs", "health": "/api/health"}
