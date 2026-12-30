"""AI endpoints: live analysis while typing, model information and retraining."""
from fastapi import APIRouter, Depends
from sqlalchemy import select
from sqlalchemy.orm import Session

from ..ai.engine import build_text, engine
from ..database import get_db
from ..models import Complaint, User
from ..schemas import AnalyzeIn
from ..security import get_current_user, require_admin
from ..services import duplicate_candidates

router = APIRouter(prefix="/api/ai", tags=["AI"])


@router.post("/analyze")
def analyze(body: AnalyzeIn, db: Session = Depends(get_db),
            user: User = Depends(get_current_user)):
    """Category, priority, summary and similar complaints for a draft complaint."""
    return engine.analyze(body.title, body.description, body.location_name, body.urgency,
                          duplicate_candidates(db))


def verified_examples(db: Session) -> tuple[list, list]:
    """Admin-verified complaints become new training data."""
    rows = db.scalars(select(Complaint).where(
        (Complaint.category_verified.is_(True)) | (Complaint.priority_verified.is_(True)))).all()
    cats = [(build_text(c.title, c.description), c.category) for c in rows if c.category_verified]
    pris = [(build_text(c.title, c.description), c.priority) for c in rows if c.priority_verified]
    return cats, pris


def train_engine(db: Session) -> dict:
    cats, pris = verified_examples(db)
    return engine.train(cats, pris)


@router.get("/model-info")
def model_info(admin: User = Depends(require_admin)):
    return {"ready": engine.ready, **engine.info}


@router.post("/retrain")
def retrain(db: Session = Depends(get_db), admin: User = Depends(require_admin)):
    return {"ready": engine.ready, **train_engine(db)}
