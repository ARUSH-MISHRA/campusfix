"""Statistics for the admin dashboard, analytics page and monthly reports."""
from __future__ import annotations

from collections import Counter, defaultdict
from datetime import datetime
from statistics import mean
from typing import Optional

from sqlalchemy import select
from sqlalchemy.orm import Session

from .constants import CATEGORIES, PRIORITIES, STATUSES
from .models import Complaint, Department, utcnow
from .services import complaint_brief, is_overdue

MONTH_NAMES = ["Jan", "Feb", "Mar", "Apr", "May", "Jun",
               "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"]


def _hours(c: Complaint) -> Optional[float]:
    if c.resolved_at and c.created_at:
        return (c.resolved_at - c.created_at).total_seconds() / 3600
    return None


def _avg(values: list) -> Optional[float]:
    values = [v for v in values if v is not None]
    return round(mean(values), 1) if values else None


def _last_months(n: int) -> list[tuple[int, int]]:
    now = utcnow()
    y, m = now.year, now.month
    out = []
    for _ in range(n):
        out.append((y, m))
        m -= 1
        if m == 0:
            y, m = y - 1, 12
    return list(reversed(out))


def department_stats(complaints: list[Complaint], departments: list[Department]) -> list[dict]:
    by_dept: dict[int, list[Complaint]] = defaultdict(list)
    for c in complaints:
        if c.department_id:
            by_dept[c.department_id].append(c)
    rows = []
    for d in departments:
        items = by_dept.get(d.id, [])
        resolved = [c for c in items if c.status == "Resolved"]
        rows.append({
            "id": d.id, "name": d.name, "head_name": d.head_name,
            "contact_email": d.contact_email, "description": d.description,
            "categories": [x for x in d.categories.split(",") if x],
            "total": len(items), "resolved": len(resolved),
            "pending": len(items) - len(resolved),
            "overdue": sum(1 for c in items if is_overdue(c)),
            "avg_resolution_hours": _avg([_hours(c) for c in resolved]),
            "avg_rating": _avg([c.rating for c in resolved if c.rating]),
            "resolution_rate": round(len(resolved) / len(items) * 100) if items else 0,
        })
    return rows


def overview(db: Session) -> dict:
    complaints = db.scalars(select(Complaint).order_by(Complaint.created_at.desc())).all()
    departments = db.scalars(select(Department).order_by(Department.name)).all()
    open_c = [c for c in complaints if c.status != "Resolved"]
    resolved = [c for c in complaints if c.status == "Resolved"]

    monthly = []
    for y, m in _last_months(6):
        monthly.append({
            "month": f"{MONTH_NAMES[m - 1]} {str(y)[2:]}",
            "submitted": sum(1 for c in complaints
                             if c.created_at.year == y and c.created_at.month == m),
            "resolved": sum(1 for c in resolved
                            if c.resolved_at and c.resolved_at.year == y
                            and c.resolved_at.month == m),
        })

    hotspots = Counter(c.location_name for c in open_c).most_common(6)
    ai_checked = [c for c in complaints if c.category_verified and c.ai_category]
    ai_agree = sum(1 for c in ai_checked if c.ai_category == c.category)

    return {
        "kpis": {
            "total": len(complaints),
            "pending": len(open_c),
            "resolved": len(resolved),
            "high_priority": sum(1 for c in open_c if c.priority in ("High", "Critical")),
            "critical_open": sum(1 for c in open_c if c.priority == "Critical"),
            "overdue": sum(1 for c in open_c if is_overdue(c)),
            "avg_resolution_hours": _avg([_hours(c) for c in resolved]),
            "avg_rating": _avg([c.rating for c in resolved if c.rating]),
            "duplicates_flagged": sum(1 for c in open_c
                                      if (c.ai_details or {}).get("possible_duplicates")),
            "resolution_rate": round(len(resolved) / len(complaints) * 100) if complaints else 0,
            "ai_verified_accuracy": round(ai_agree / len(ai_checked) * 100) if ai_checked else None,
            "ai_verified_count": len(ai_checked),
        },
        "by_category": [{"name": cat, "count": sum(1 for c in complaints if c.category == cat)}
                        for cat in CATEGORIES],
        "by_status": [{"name": s, "count": sum(1 for c in complaints if c.status == s)}
                      for s in STATUSES],
        "by_priority": [{"name": p, "count": sum(1 for c in open_c if c.priority == p)}
                        for p in PRIORITIES],
        "monthly": monthly,
        "hotspots": [{"location": loc, "count": n} for loc, n in hotspots],
        "departments": department_stats(complaints, departments),
        "recent": [complaint_brief(c) for c in complaints[:6]],
        "urgent": [complaint_brief(c) for c in open_c
                   if c.priority == "Critical" or is_overdue(c)][:6],
    }


def monthly_report(db: Session, year: int, month: int) -> dict:
    """All complaints created in a given month with summary statistics."""
    start = datetime(year, month, 1)
    end = datetime(year + (month == 12), (month % 12) + 1, 1)
    complaints = db.scalars(select(Complaint).where(
        Complaint.created_at >= start, Complaint.created_at < end)
        .order_by(Complaint.created_at)).all()
    departments = db.scalars(select(Department).order_by(Department.name)).all()
    resolved = [c for c in complaints if c.status == "Resolved"]
    return {
        "year": year, "month": month, "label": f"{MONTH_NAMES[month - 1]} {year}",
        "summary": {
            "total": len(complaints), "resolved": len(resolved),
            "pending": len(complaints) - len(resolved),
            "critical": sum(1 for c in complaints if c.priority == "Critical"),
            "avg_resolution_hours": _avg([_hours(c) for c in resolved]),
            "avg_rating": _avg([c.rating for c in resolved if c.rating]),
        },
        "by_category": [{"name": cat, "count": n} for cat in CATEGORIES
                        if (n := sum(1 for c in complaints if c.category == cat))],
        "by_priority": [{"name": p, "count": sum(1 for c in complaints if c.priority == p)}
                        for p in PRIORITIES],
        "departments": department_stats(complaints, departments),
        "complaints": [complaint_brief(c) for c in complaints],
    }


def available_months(db: Session) -> list[dict]:
    dates = db.scalars(select(Complaint.created_at)).all()
    months = sorted({(d.year, d.month) for d in dates}, reverse=True)
    return [{"year": y, "month": m, "label": f"{MONTH_NAMES[m - 1]} {y}"} for y, m in months]
