"""
Shared business logic: notifications, status history, SLA, file uploads,
serialising complaints to JSON and gathering duplicate-check candidates.
"""
from __future__ import annotations

import io
import uuid
from datetime import datetime, timedelta
from typing import Optional

from fastapi import HTTPException, UploadFile
from PIL import Image, UnidentifiedImageError
from sqlalchemy import select
from sqlalchemy.orm import Session

from .ai.engine import build_text
from .config import settings
from .constants import OPEN_STATUSES, SLA_HOURS
from .models import (Complaint, ComplaintImage, Notification, StatusHistory, User, utcnow)

ALLOWED_IMAGE_FORMATS = {"JPEG": ".jpg", "PNG": ".png", "WEBP": ".webp"}


# ---------------------------------------------------------------- helpers
def iso(dt: Optional[datetime]) -> Optional[str]:
    """Datetimes are stored as naive UTC; send them with a 'Z' so browsers convert to local time."""
    return dt.replace(microsecond=0).isoformat() + "Z" if dt else None


def compute_due(priority: str, start: datetime) -> datetime:
    return start + timedelta(hours=SLA_HOURS.get(priority, 168))


def is_overdue(c: Complaint) -> bool:
    return c.status != "Resolved" and c.due_at is not None and c.due_at < utcnow()


def make_tracking_id(c: Complaint) -> str:
    return f"CFX-{c.created_at.year}-{c.id:04d}"


# ---------------------------------------------------------------- notifications
def notify(db: Session, user_id: int, title: str, message: str,
           complaint_id: Optional[int] = None, type_: str = "info") -> None:
    db.add(Notification(user_id=user_id, title=title, message=message,
                        complaint_id=complaint_id, type=type_))


def notify_admins(db: Session, title: str, message: str,
                  complaint_id: Optional[int] = None, type_: str = "info") -> None:
    admins = db.scalars(select(User).where(User.role == "admin")).all()
    for admin in admins:
        notify(db, admin.id, title, message, complaint_id, type_)


def add_history(db: Session, c: Complaint, old_status: Optional[str], new_status: str,
                user: Optional[User], note: Optional[str] = None,
                when: Optional[datetime] = None) -> None:
    """Records one step in the complaint timeline."""
    db.add(StatusHistory(complaint_id=c.id, old_status=old_status, new_status=new_status,
                         changed_by=user.id if user else None, note=note,
                         created_at=when or utcnow()))


# ---------------------------------------------------------------- uploads
def save_image(file: UploadFile) -> tuple[str, str]:
    """
    Validates and stores an uploaded image securely:
      * size limit, real image check with Pillow (not just the file extension)
      * only JPEG / PNG / WEBP
      * stored under a random name, so users cannot overwrite files or guess paths
    Returns (stored_file_name, original_name).
    """
    data = file.file.read(settings.MAX_UPLOAD_MB * 1024 * 1024 + 1)
    if len(data) > settings.MAX_UPLOAD_MB * 1024 * 1024:
        raise HTTPException(400, f"Image too large. Maximum size is {settings.MAX_UPLOAD_MB} MB")
    if not data:
        raise HTTPException(400, "Uploaded image is empty")
    try:
        with Image.open(io.BytesIO(data)) as img:
            fmt = img.format
            img.verify()
    except (UnidentifiedImageError, OSError, SyntaxError):
        raise HTTPException(400, "File is not a valid image")
    if fmt not in ALLOWED_IMAGE_FORMATS:
        raise HTTPException(400, "Only JPG, PNG or WEBP images are allowed")

    name = f"{uuid.uuid4().hex}{ALLOWED_IMAGE_FORMATS[fmt]}"
    (settings.UPLOAD_DIR / name).write_bytes(data)
    original = (file.filename or "image")[:200]
    return name, original


# ---------------------------------------------------------------- duplicates
def duplicate_candidates(db: Session, exclude_id: Optional[int] = None) -> list[dict]:
    """Open complaints (plus ones resolved in the last 14 days) to compare against."""
    recent = utcnow() - timedelta(days=14)
    rows = db.scalars(select(Complaint).where(Complaint.duplicate_of_id.is_(None))).all()
    out = []
    for c in rows:
        if exclude_id and c.id == exclude_id:
            continue
        if c.status in OPEN_STATUSES or (c.resolved_at and c.resolved_at >= recent):
            out.append({"id": c.id, "tracking_id": c.tracking_id, "title": c.title,
                        "text": build_text(c.title, c.description), "location": c.location_name,
                        "category": c.category, "status": c.status})
    return out


# ---------------------------------------------------------------- serialisation
def image_dict(img: ComplaintImage) -> dict:
    return {"id": img.id, "url": f"/uploads/{img.file_name}", "kind": img.kind,
            "original_name": img.original_name, "created_at": iso(img.created_at)}


def complaint_brief(c: Complaint, viewer: Optional[User] = None) -> dict:
    """Small version used in lists and tables."""
    return {
        "id": c.id,
        "tracking_id": c.tracking_id,
        "title": c.title,
        "location_name": c.location_name,
        "latitude": c.latitude,
        "longitude": c.longitude,
        "category": c.category,
        "priority": c.priority,
        "status": c.status,
        "category_verified": c.category_verified,
        "priority_verified": c.priority_verified,
        "ai_summary": c.ai_summary,
        "department": c.department.name if c.department else None,
        "upvotes": len(c.upvotes),
        "has_upvoted": bool(viewer and any(u.user_id == viewer.id for u in c.upvotes)),
        "is_mine": bool(viewer and c.reporter_id == viewer.id),
        "is_duplicate": c.duplicate_of_id is not None,
        "overdue": is_overdue(c),
        "due_at": iso(c.due_at),
        "rating": c.rating,
        "image_count": len([i for i in c.images if i.kind == "evidence"]),
        "created_at": iso(c.created_at),
        "updated_at": iso(c.updated_at),
        "resolved_at": iso(c.resolved_at),
    }


def complaint_detail(c: Complaint, viewer: User) -> dict:
    """Full version for the detail page. Reporter identity is only shown to owner/admin."""
    data = complaint_brief(c, viewer)
    can_see_reporter = viewer.role == "admin" or c.reporter_id == viewer.id
    data.update({
        "description": c.description,
        "urgency": c.urgency,
        "admin_remarks": c.admin_remarks,
        "feedback": c.feedback,
        "reporter": ({"id": c.reporter.id, "name": c.reporter.name, "email": c.reporter.email,
                      "student_id": c.reporter.student_id} if can_see_reporter else None),
        "duplicate_of": ({"id": c.duplicate_of.id, "tracking_id": c.duplicate_of.tracking_id}
                         if c.duplicate_of else None),
        "ai": {
            "category": c.ai_category,
            "confidence": c.ai_confidence,
            "priority": c.ai_priority,
            "priority_score": c.ai_priority_score,
            "summary": c.ai_summary,
            "details": c.ai_details or {},
        },
        "images": [image_dict(i) for i in c.images],
        "history": [{"id": h.id, "old_status": h.old_status, "new_status": h.new_status,
                     "note": h.note, "created_at": iso(h.created_at),
                     "by": (h.changed_by_user.name if h.changed_by_user else "System")}
                    for h in c.history],
        "assignments": [{"id": a.id, "department": a.department.name, "note": a.note,
                         "assigned_at": iso(a.assigned_at)} for a in c.assignments],
    })
    return data
