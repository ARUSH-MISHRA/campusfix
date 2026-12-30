"""Student-facing complaint endpoints."""
from typing import List, Optional

from fastapi import APIRouter, Depends, File, Form, HTTPException, UploadFile
from sqlalchemy import select
from sqlalchemy.orm import Session

from ..ai.engine import engine
from ..config import settings
from ..constants import CATEGORIES, LOCATION_BY_NAME, OPEN_STATUSES, URGENCY_LEVELS
from ..database import get_db
from ..models import Complaint, ComplaintImage, ComplaintUpvote, User, utcnow
from ..schemas import FeedbackIn
from ..security import get_current_user, require_student
from ..services import (add_history, complaint_brief, complaint_detail, compute_due,
                        duplicate_candidates, make_tracking_id, notify, notify_admins, save_image)

router = APIRouter(prefix="/api/complaints", tags=["Complaints"])


def get_complaint_or_404(db: Session, complaint_id: int) -> Complaint:
    c = db.get(Complaint, complaint_id)
    if not c:
        raise HTTPException(404, "Complaint not found")
    return c


@router.post("", status_code=201)
def create_complaint(
    title: str = Form(...),
    description: str = Form(...),
    location_name: str = Form(...),
    latitude: Optional[float] = Form(None),
    longitude: Optional[float] = Form(None),
    category: Optional[str] = Form(None),
    urgency: str = Form("normal"),
    images: Optional[List[UploadFile]] = File(None),
    db: Session = Depends(get_db),
    user: User = Depends(require_student),
):
    """Creates a complaint, runs all AI models on it and stores predictions separately."""
    title, description, location_name = title.strip(), description.strip(), location_name.strip()
    if not 5 <= len(title) <= 150:
        raise HTTPException(400, "Title must be between 5 and 150 characters")
    if not 15 <= len(description) <= 3000:
        raise HTTPException(400, "Description must be between 15 and 3000 characters")
    if not 2 <= len(location_name) <= 120:
        raise HTTPException(400, "Please select a location")
    if category and category not in CATEGORIES:
        raise HTTPException(400, "Invalid category")
    if urgency not in URGENCY_LEVELS:
        urgency = "normal"
    images = [f for f in (images or []) if f and f.filename]
    if len(images) > settings.MAX_IMAGES_PER_COMPLAINT:
        raise HTTPException(400, f"You can upload up to {settings.MAX_IMAGES_PER_COMPLAINT} images")

    # Use known coordinates for predefined campus locations when none were picked on the map
    if (latitude is None or longitude is None) and location_name in LOCATION_BY_NAME:
        latitude = LOCATION_BY_NAME[location_name]["lat"]
        longitude = LOCATION_BY_NAME[location_name]["lng"]

    # Save images first so an invalid image stops the request before anything is stored
    saved = [save_image(f) for f in images]

    candidates = duplicate_candidates(db)
    ai = engine.analyze(title, description, location_name, urgency, candidates)
    ai_cat = ai["category"]
    final_category = category or ai_cat["category"]
    # If the student changed the category, re-run priority with their category
    pri = ai["priority"] if final_category == ai_cat["category"] else \
        engine.priority.predict(f"{title}. {description}", final_category, urgency)

    now = utcnow()
    c = Complaint(
        title=title, description=description, location_name=location_name,
        latitude=latitude, longitude=longitude, urgency=urgency,
        category=final_category, priority=pri["priority"], status="Submitted",
        ai_category=ai_cat["category"], ai_confidence=ai_cat["confidence"],
        ai_priority=pri["priority"], ai_priority_score=pri["score"], ai_summary=ai["summary"],
        ai_details={
            "category_top": ai_cat["top"], "keywords": ai_cat["keywords"],
            "low_confidence": ai_cat["low_confidence"],
            "student_changed_category": final_category != ai_cat["category"],
            "priority_factors": pri["factors"], "priority_probabilities": pri["probabilities"],
            "possible_duplicates": [{"id": d["id"], "tracking_id": d["tracking_id"],
                                     "similarity": d["similarity"], "label": d["label"]}
                                    for d in ai["duplicates"]],
        },
        reporter_id=user.id, created_at=now, updated_at=now, due_at=compute_due(pri["priority"], now),
    )
    db.add(c)
    db.flush()  # gets c.id
    c.tracking_id = make_tracking_id(c)
    for name, original in saved:
        db.add(ComplaintImage(complaint_id=c.id, file_name=name, original_name=original,
                              kind="evidence", uploaded_by=user.id))
    add_history(db, c, None, "Submitted", user, "Complaint submitted by student", when=now)

    notify(db, user.id, "Complaint submitted",
           f"Your complaint {c.tracking_id} was received. AI suggested priority: {c.priority}.",
           c.id, "success")
    level = "warning" if c.priority in ("High", "Critical") else "info"
    notify_admins(db, f"New {c.priority} complaint",
                  f"{c.tracking_id}: {c.title} at {c.location_name}", c.id, level)
    if ai["duplicates"]:
        top = ai["duplicates"][0]
        notify_admins(db, "Possible duplicate detected",
                      f"{c.tracking_id} looks similar to {top['tracking_id']} "
                      f"({round(top['similarity'] * 100)}% match)", c.id, "warning")
    db.commit()
    db.refresh(c)
    return complaint_detail(c, user)


@router.get("/mine")
def my_complaints(status: Optional[str] = None, db: Session = Depends(get_db),
                  user: User = Depends(get_current_user)):
    q = select(Complaint).where(Complaint.reporter_id == user.id)
    if status:
        q = q.where(Complaint.status == status)
    rows = db.scalars(q.order_by(Complaint.created_at.desc())).all()
    return [complaint_brief(c, user) for c in rows]


@router.get("/feed")
def campus_feed(category: Optional[str] = None, db: Session = Depends(get_db),
                user: User = Depends(get_current_user)):
    """Open campus issues so students can say 'Me too' instead of filing duplicates."""
    q = select(Complaint).where(Complaint.status.in_(OPEN_STATUSES),
                                Complaint.duplicate_of_id.is_(None))
    if category:
        q = q.where(Complaint.category == category)
    rows = db.scalars(q.order_by(Complaint.created_at.desc()).limit(100)).all()
    items = [complaint_brief(c, user) for c in rows]
    items.sort(key=lambda x: x["upvotes"], reverse=True)
    return items


@router.get("/track/{tracking_id}")
def track(tracking_id: str, db: Session = Depends(get_db),
          user: User = Depends(get_current_user)):
    c = db.scalar(select(Complaint).where(Complaint.tracking_id == tracking_id.strip().upper()))
    if not c:
        raise HTTPException(404, "No complaint found with this tracking ID")
    return complaint_detail(c, user)


@router.get("/{complaint_id}")
def get_complaint(complaint_id: int, db: Session = Depends(get_db),
                  user: User = Depends(get_current_user)):
    return complaint_detail(get_complaint_or_404(db, complaint_id), user)


@router.post("/{complaint_id}/upvote")
def toggle_upvote(complaint_id: int, db: Session = Depends(get_db),
                  user: User = Depends(require_student)):
    """'Me too' toggle. Students cannot upvote their own complaint."""
    c = get_complaint_or_404(db, complaint_id)
    if c.reporter_id == user.id:
        raise HTTPException(400, "You reported this issue yourself")
    existing = db.scalar(select(ComplaintUpvote).where(
        ComplaintUpvote.complaint_id == c.id, ComplaintUpvote.user_id == user.id))
    if existing:
        db.delete(existing)
        upvoted = False
    else:
        db.add(ComplaintUpvote(complaint_id=c.id, user_id=user.id))
        upvoted = True
    db.commit()
    db.refresh(c)
    count = len(c.upvotes)
    if upvoted and count in (5, 10, 25):
        notify_admins(db, "Issue gaining support",
                      f"{c.tracking_id} now has {count} 'Me too' votes from students", c.id,
                      "warning")
        db.commit()
    return {"upvoted": upvoted, "upvotes": count}


@router.post("/{complaint_id}/feedback")
def give_feedback(complaint_id: int, body: FeedbackIn, db: Session = Depends(get_db),
                  user: User = Depends(require_student)):
    c = get_complaint_or_404(db, complaint_id)
    if c.reporter_id != user.id:
        raise HTTPException(403, "Only the person who reported this can rate it")
    if c.status != "Resolved":
        raise HTTPException(400, "You can rate only after the complaint is resolved")
    c.rating = body.rating
    c.feedback = (body.feedback or "").strip() or None
    notify_admins(db, "New feedback received",
                  f"{c.tracking_id} was rated {body.rating}/5 by the student", c.id,
                  "success" if body.rating >= 4 else "warning")
    db.commit()
    db.refresh(c)
    return complaint_detail(c, user)
