"""Administrator endpoints. Every route here requires an admin JWT (require_admin)."""
from typing import Optional

from fastapi import APIRouter, Depends, File, HTTPException, UploadFile
from fastapi.responses import Response
from sqlalchemy import or_, select
from sqlalchemy.orm import Session

from .. import analytics
from ..ai.duplicates import find_similar
from ..ai.engine import build_text
from ..config import settings
from ..database import get_db
from ..models import Complaint, ComplaintAssignment, ComplaintImage, Department, User, utcnow
from ..reports import build_csv, build_pdf
from ..schemas import AdminUpdateIn, AssignIn, DuplicateIn
from ..security import require_admin
from ..services import (add_history, complaint_brief, complaint_detail, compute_due,
                        duplicate_candidates, notify, save_image)

router = APIRouter(prefix="/api/admin", tags=["Admin"])


def _get(db: Session, complaint_id: int) -> Complaint:
    c = db.get(Complaint, complaint_id)
    if not c:
        raise HTTPException(404, "Complaint not found")
    return c


@router.get("/overview")
def overview(db: Session = Depends(get_db), admin: User = Depends(require_admin)):
    return analytics.overview(db)


@router.get("/complaints")
def list_complaints(
    status: Optional[str] = None, category: Optional[str] = None,
    priority: Optional[str] = None, department_id: Optional[int] = None,
    q: Optional[str] = None, overdue: bool = False, duplicates: bool = False,
    db: Session = Depends(get_db), admin: User = Depends(require_admin),
):
    query = select(Complaint)
    if status == "Open":
        query = query.where(Complaint.status != "Resolved")
    elif status:
        query = query.where(Complaint.status == status)
    if category:
        query = query.where(Complaint.category == category)
    if priority:
        query = query.where(Complaint.priority == priority)
    if department_id:
        query = query.where(Complaint.department_id == department_id)
    if q:
        like = f"%{q.strip()}%"
        query = query.where(or_(Complaint.title.ilike(like), Complaint.tracking_id.ilike(like),
                                Complaint.location_name.ilike(like),
                                Complaint.description.ilike(like)))
    rows = db.scalars(query.order_by(Complaint.created_at.desc())).all()
    items = [complaint_brief(c, admin) for c in rows]
    if overdue:
        items = [i for i in items if i["overdue"]]
    if duplicates:
        flagged = {c.id for c in rows if (c.ai_details or {}).get("possible_duplicates")}
        items = [i for i in items if i["id"] in flagged]
    return items


@router.get("/complaints/{complaint_id}")
def complaint_for_admin(complaint_id: int, db: Session = Depends(get_db),
                        admin: User = Depends(require_admin)):
    """Detail + live duplicate check against all other open complaints."""
    c = _get(db, complaint_id)
    data = complaint_detail(c, admin)
    data["similar"] = find_similar(
        {"text": build_text(c.title, c.description), "location": c.location_name,
         "category": c.category},
        duplicate_candidates(db, exclude_id=c.id),
    )
    data["suggested_department"] = next(
        (d.name for d in db.scalars(select(Department)).all()
         if c.category in d.categories.split(",")), None)
    return data


@router.patch("/complaints/{complaint_id}")
def update_complaint(complaint_id: int, body: AdminUpdateIn, db: Session = Depends(get_db),
                     admin: User = Depends(require_admin)):
    c = _get(db, complaint_id)
    changes = []

    if body.category and body.category != c.category:
        changes.append(f"category changed to {body.category}")
        c.category = body.category
        c.category_verified = True
    elif body.verify_category or body.category:
        c.category_verified = True

    if body.priority and body.priority != c.priority:
        changes.append(f"priority changed to {body.priority}")
        c.priority = body.priority
        c.priority_verified = True
        c.due_at = compute_due(c.priority, c.created_at)  # new SLA deadline
    elif body.verify_priority or body.priority:
        c.priority_verified = True

    if body.admin_remarks is not None and body.admin_remarks.strip() != (c.admin_remarks or ""):
        c.admin_remarks = body.admin_remarks.strip() or None
        if c.admin_remarks:
            notify(db, c.reporter_id, "Admin added a remark",
                   f"{c.tracking_id}: {c.admin_remarks[:120]}", c.id)

    if body.status and body.status != c.status:
        if body.status in ("Assigned", "In Progress") and not c.department_id:
            raise HTTPException(400, "Assign a department before moving to this status")
        old = c.status
        add_history(db, c, old, body.status, admin, body.note)
        c.status = body.status
        c.resolved_at = utcnow() if body.status == "Resolved" else None
        msg = f"Your complaint {c.tracking_id} is now '{body.status}'."
        if body.status == "Resolved":
            msg += " Please rate how well it was fixed."
        notify(db, c.reporter_id, "Status updated", msg, c.id,
               "success" if body.status == "Resolved" else "info")
        for up in c.upvotes:  # students who said "Me too" also get updates
            notify(db, up.user_id, "Issue you supported was updated",
                   f"{c.tracking_id} is now '{body.status}'.", c.id)

    if changes:
        notify(db, c.reporter_id, "Complaint reviewed by admin",
               f"{c.tracking_id}: " + ", ".join(changes) + ".", c.id)
    c.updated_at = utcnow()
    db.commit()
    db.refresh(c)
    return complaint_detail(c, admin)


@router.post("/complaints/{complaint_id}/assign")
def assign(complaint_id: int, body: AssignIn, db: Session = Depends(get_db),
           admin: User = Depends(require_admin)):
    c = _get(db, complaint_id)
    dept = db.get(Department, body.department_id)
    if not dept:
        raise HTTPException(404, "Department not found")
    c.department_id = dept.id
    db.add(ComplaintAssignment(complaint_id=c.id, department_id=dept.id,
                               assigned_by=admin.id, note=body.note))
    if c.status in ("Submitted", "Under Review"):
        add_history(db, c, c.status, "Assigned", admin, f"Assigned to {dept.name}")
        c.status = "Assigned"
    notify(db, c.reporter_id, "Complaint assigned",
           f"{c.tracking_id} has been assigned to {dept.name}.", c.id)
    c.updated_at = utcnow()
    db.commit()
    db.refresh(c)
    return complaint_detail(c, admin)


@router.post("/complaints/{complaint_id}/mark-duplicate")
def mark_duplicate(complaint_id: int, body: DuplicateIn, db: Session = Depends(get_db),
                   admin: User = Depends(require_admin)):
    """Merges a complaint into an original one and closes it."""
    c = _get(db, complaint_id)
    original = _get(db, body.duplicate_of_id)
    if original.id == c.id:
        raise HTTPException(400, "A complaint cannot be a duplicate of itself")
    if original.duplicate_of_id:
        original = _get(db, original.duplicate_of_id)
    c.duplicate_of_id = original.id
    add_history(db, c, c.status, "Resolved", admin, f"Merged as duplicate of {original.tracking_id}")
    c.status = "Resolved"
    c.resolved_at = utcnow()
    c.admin_remarks = f"Same issue as {original.tracking_id}. Track that complaint for updates."
    notify(db, c.reporter_id, "Merged with an existing complaint",
           f"{c.tracking_id} is the same issue as {original.tracking_id}. "
           f"We will fix it there; follow {original.tracking_id} for updates.", original.id)
    db.commit()
    db.refresh(c)
    return complaint_detail(c, admin)


@router.post("/complaints/{complaint_id}/resolution-image")
def upload_resolution_image(complaint_id: int, image: UploadFile = File(...),
                            db: Session = Depends(get_db), admin: User = Depends(require_admin)):
    """'After' photo proving the problem was fixed."""
    c = _get(db, complaint_id)
    name, original = save_image(image)
    db.add(ComplaintImage(complaint_id=c.id, file_name=name, original_name=original,
                          kind="resolution", uploaded_by=admin.id))
    notify(db, c.reporter_id, "Fix photo uploaded",
           f"Maintenance uploaded an 'after' photo for {c.tracking_id}.", c.id, "success")
    db.commit()
    db.refresh(c)
    return complaint_detail(c, admin)


@router.get("/map")
def map_data(include_resolved: bool = False, db: Session = Depends(get_db),
             admin: User = Depends(require_admin)):
    query = select(Complaint).where(Complaint.latitude.is_not(None))
    if not include_resolved:
        query = query.where(Complaint.status != "Resolved")
    return [complaint_brief(c) for c in db.scalars(query).all()]


@router.get("/departments")
def departments(db: Session = Depends(get_db), admin: User = Depends(require_admin)):
    complaints = db.scalars(select(Complaint)).all()
    depts = db.scalars(select(Department).order_by(Department.name)).all()
    return analytics.department_stats(complaints, depts)


@router.get("/reports/months")
def report_months(db: Session = Depends(get_db), admin: User = Depends(require_admin)):
    return analytics.available_months(db)


def _check_month(year: int, month: int):
    if not (1 <= month <= 12 and 2000 <= year <= 2100):
        raise HTTPException(400, "Invalid year or month")


@router.get("/reports/monthly")
def monthly(year: int, month: int, db: Session = Depends(get_db),
            admin: User = Depends(require_admin)):
    _check_month(year, month)
    return analytics.monthly_report(db, year, month)


@router.get("/reports/monthly/pdf")
def monthly_pdf(year: int, month: int, db: Session = Depends(get_db),
                admin: User = Depends(require_admin)):
    _check_month(year, month)
    pdf = build_pdf(analytics.monthly_report(db, year, month), settings.CAMPUS_NAME)
    return Response(pdf, media_type="application/pdf", headers={
        "Content-Disposition": f'attachment; filename="campusfix-report-{year}-{month:02d}.pdf"'})


@router.get("/reports/monthly/csv")
def monthly_csv(year: int, month: int, db: Session = Depends(get_db),
                admin: User = Depends(require_admin)):
    _check_month(year, month)
    data = build_csv(analytics.monthly_report(db, year, month))
    return Response(data, media_type="text/csv", headers={
        "Content-Disposition": f'attachment; filename="campusfix-report-{year}-{month:02d}.csv"'})
