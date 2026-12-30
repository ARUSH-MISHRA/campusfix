"""Public reference data used by the frontend forms and map."""
from fastapi import APIRouter, Depends
from sqlalchemy import select
from sqlalchemy.orm import Session

from ..ai.engine import engine
from ..config import settings
from ..constants import CATEGORIES, CATEGORY_TO_DEPARTMENT, LOCATIONS, PRIORITIES, SLA_HOURS, STATUSES
from ..database import get_db
from ..models import Department

router = APIRouter(prefix="/api", tags=["Meta"])


@router.get("/health")
def health():
    return {"status": "ok", "ai_ready": engine.ready}


@router.get("/meta")
def meta(db: Session = Depends(get_db)):
    departments = db.scalars(select(Department).order_by(Department.name)).all()
    return {
        "app_name": settings.APP_NAME,
        "campus": {"name": settings.CAMPUS_NAME, "lat": settings.CAMPUS_LAT,
                   "lng": settings.CAMPUS_LNG},
        "categories": CATEGORIES,
        "statuses": STATUSES,
        "priorities": PRIORITIES,
        "sla_hours": SLA_HOURS,
        "locations": LOCATIONS,
        "category_department": CATEGORY_TO_DEPARTMENT,
        "departments": [{"id": d.id, "name": d.name} for d in departments],
        "max_upload_mb": settings.MAX_UPLOAD_MB,
    }
