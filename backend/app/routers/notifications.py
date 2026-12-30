"""In-app notifications for students and admins."""
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import func, select, update
from sqlalchemy.orm import Session

from ..database import get_db
from ..models import Notification, User
from ..security import get_current_user
from ..services import iso

router = APIRouter(prefix="/api/notifications", tags=["Notifications"])


@router.get("")
def list_notifications(limit: int = 50, db: Session = Depends(get_db),
                       user: User = Depends(get_current_user)):
    limit = max(1, min(limit, 200))
    rows = db.scalars(select(Notification).where(Notification.user_id == user.id)
                      .order_by(Notification.created_at.desc()).limit(limit)).all()
    unread = db.scalar(select(func.count(Notification.id)).where(
        Notification.user_id == user.id, Notification.is_read.is_(False)))
    return {
        "unread": unread or 0,
        "items": [{"id": n.id, "title": n.title, "message": n.message, "type": n.type,
                   "is_read": n.is_read, "complaint_id": n.complaint_id,
                   "created_at": iso(n.created_at)} for n in rows],
    }


@router.post("/read-all")
def read_all(db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    db.execute(update(Notification).where(Notification.user_id == user.id)
               .values(is_read=True))
    db.commit()
    return {"ok": True}


@router.post("/{notification_id}/read")
def read_one(notification_id: int, db: Session = Depends(get_db),
             user: User = Depends(get_current_user)):
    n = db.get(Notification, notification_id)
    if not n or n.user_id != user.id:
        raise HTTPException(404, "Notification not found")
    n.is_read = True
    db.commit()
    return {"ok": True}
