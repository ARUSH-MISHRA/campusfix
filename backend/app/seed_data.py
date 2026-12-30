"""
Demo data for the exhibition.

Creates departments, a demo admin, demo students and ~28 realistic complaints
spread over the last 6 months, with different categories, priorities, statuses,
assignments, status history, notifications, ratings, 'Me too' votes, sample
evidence photos and one deliberate duplicate.

The AI fields are produced by actually running the AI engine on each complaint,
so the demo data shows real model output (nothing random or hard-coded).
"""
from __future__ import annotations

import random
import uuid
from datetime import timedelta

from PIL import Image, ImageDraw, ImageFont
from sqlalchemy import select
from sqlalchemy.orm import Session

from .ai.engine import build_text, engine
from .config import settings
from .constants import CATEGORY_TO_DEPARTMENT, DEPARTMENTS, LOCATION_BY_NAME
from .models import (Complaint, ComplaintAssignment, ComplaintImage, ComplaintUpvote, Department,
                     User, utcnow)
from .security import hash_password
from .services import add_history, compute_due, notify

DEMO_ADMIN = {"name": "Dr. Kavita Rao", "email": "admin@campusfix.edu", "password": "Admin@123"}
DEMO_STUDENTS = [
    {"name": "Aarav Mehta", "email": "student@campusfix.edu", "password": "Student@123",
     "student_id": "23BCE10001"},
    {"name": "Priya Nair", "email": "priya@campusfix.edu", "password": "Student@123",
     "student_id": "23BCE10042"},
    {"name": "Rahul Verma", "email": "rahul@campusfix.edu", "password": "Student@123",
     "student_id": "23BCE10077"},
    {"name": "Sneha Kapoor", "email": "sneha@campusfix.edu", "password": "Student@123",
     "student_id": "23BCE10105"},
]

# (title, description, location, reporter index, days ago, final status, urgency, rating)
DEMO_COMPLAINTS = [
    ("Sparks from switch board in Lab 3",
     "There are sparks coming from the main switch board in Lab 3 whenever the lights are turned on. "
     "There is also a burning smell. Students are scared to use the lab.",
     "Lab Complex", 0, 1, "In Progress", "urgent", None),
    ("Streetlights off near Girls Hostel road",
     "The streetlights on the road from the library to the girls hostel have not been working for "
     "four days. It is completely dark after 7 pm and students feel unsafe walking back.",
     "Girls Hostel", 1, 2, "Assigned", "urgent", None),
    ("Water leaking from library ceiling",
     "Water is dripping from the ceiling in the reading area of the central library. "
     "Some books on the shelf below are getting wet. It gets worse when the tank is filled.",
     "Central Library", 2, 3, "Under Review", "normal", None),
    ("Library roof leakage near book shelves",
     "Ceiling of the library is leaking water near the book shelves in the reading hall. "
     "Books are getting damaged, please fix the leakage soon.",
     "Central Library", 3, 0, "Submitted", "normal", None),
    ("Overflowing dustbin near cafeteria",
     "Cafeteria ke paas wala dustbin teen din se bhara hua hai. Kachra bahar gir raha hai aur "
     "stray dogs use faila dete hain. Bahut badbu aa rahi hai.",
     "Cafeteria", 0, 4, "Submitted", "normal", None),
    ("Open manhole on pathway near Academic Block B",
     "The manhole cover on the pathway between Academic Block B and the library is missing. "
     "Someone could fall in, especially at night.",
     "Academic Block B", 1, 1, "Assigned", "urgent", None),
    ("Washroom flush not working, bad smell",
     "The flush in the first floor boys washroom of Academic Block A is not working and the "
     "toilet is blocked. The smell is spreading into the corridor.",
     "Academic Block A", 2, 6, "In Progress", "normal", None),
    ("Projector not working in room 301",
     "The projector in classroom 301 does not turn on. Faculty are unable to show slides and "
     "lectures are getting delayed.",
     "Academic Block A", 3, 9, "Assigned", "normal", None),
    ("Pothole on main road near gate",
     "There is a big pothole on the main road right after the main gate. Two-wheelers are "
     "slipping, and it fills with water when it rains.",
     "Main Gate", 0, 12, "In Progress", "normal", None),
    ("WiFi not working in Boys Hostel",
     "The hostel WiFi has been disconnecting every few minutes for the past week. Many students "
     "are unable to attend online sessions or submit assignments.",
     "Boys Hostel", 2, 5, "Under Review", "normal", None),
    ("Broken benches in Academic Block A room 104",
     "Three benches in room 104 are broken and students have to stand during lectures.",
     "Academic Block A", 1, 20, "Assigned", "low", None),
    ("Drinking water cooler leaking",
     "The water cooler near the cafeteria is leaking and the floor around it is always wet "
     "and slippery.",
     "Cafeteria", 3, 2, "Submitted", "normal", None),
    # ---- resolved complaints spread over previous months (for charts & reports)
    ("Ceiling fan not working in room 204",
     "The ceiling fan in classroom 204 stopped working. It is very hot during afternoon lectures.",
     "Academic Block B", 0, 16, "Resolved", "normal", 5),
    ("Tap continuously dripping in staff room",
     "Small leakage from the tap in the staff room, water keeps dripping all day.",
     "Admin Block", 1, 28, "Resolved", "low", 4),
    ("Garbage not collected from Boys Hostel",
     "Garbage has not been collected from the boys hostel for three days. Mosquitoes and flies "
     "are everywhere.",
     "Boys Hostel", 2, 35, "Resolved", "normal", 4),
    ("Parking lot light broken",
     "The lamp in the parking area is broken. It is very dark at night and vehicles got scratched.",
     "Parking Area", 3, 44, "Resolved", "normal", 3),
    ("Exposed wires near auditorium stairs",
     "Live electrical wires are hanging near the staircase of the auditorium. This is very "
     "dangerous for students during events.",
     "Auditorium", 0, 52, "Resolved", "urgent", 5),
    ("Washroom door lock broken in Girls Hostel",
     "The door lock of the second floor washroom in the girls hostel is broken.",
     "Girls Hostel", 1, 60, "Resolved", "urgent", 5),
    ("Speed breaker broken near Academic Block A",
     "The speed breaker near Academic Block A is broken and has sharp edges.",
     "Academic Block A", 2, 71, "Resolved", "normal", 4),
    ("No water supply in Girls Hostel",
     "There has been no water supply in the girls hostel since morning. Students cannot use the "
     "washrooms.",
     "Girls Hostel", 1, 80, "Resolved", "urgent", 5),
    ("Whiteboard damaged in seminar room",
     "The whiteboard surface is damaged and markers do not write properly.",
     "Lab Complex", 3, 95, "Resolved", "low", 3),
    ("Broken tiles on library pathway",
     "Broken tiles on the pathway to the library. A student tripped yesterday.",
     "Central Library", 0, 110, "Resolved", "normal", 4),
    ("Power cuts in Boys Hostel block C",
     "Frequent power cuts in boys hostel block C for the last three days, at least five times "
     "a day.",
     "Boys Hostel", 2, 125, "Resolved", "normal", 2),
    ("Overflowing dustbins near sports ground",
     "Dustbins near the sports ground are overflowing after the tournament.",
     "Sports Ground", 3, 140, "Resolved", "normal", 4),
    ("Stray dogs near hostel at night",
     "A group of stray dogs chase students near the hostel gate every night.",
     "Boys Hostel", 1, 150, "Resolved", "normal", 3),
    ("Street lamp flickering on sports ground road",
     "The street lamp on the road to the sports ground keeps flickering every night.",
     "Sports Ground", 0, 165, "Resolved", "low", 4),
    ("Pipe burst near cafeteria",
     "A water pipe burst near the cafeteria and water is flooding the corridor.",
     "Cafeteria", 2, 172, "Resolved", "urgent", 5),
    ("Classroom window glass broken",
     "Window glass in room 110 is broken and pieces are lying on the floor.",
     "Academic Block B", 3, 33, "Resolved", "normal", None),
]

STEP_HOURS = {"Under Review": 2, "Assigned": 6, "In Progress": 20}
RESOLVE_HOURS = {"Critical": 18, "High": 50, "Medium": 120, "Low": 200}
FLOW = ["Submitted", "Under Review", "Assigned", "In Progress", "Resolved"]
COLORS = {"Electrical": (234, 179, 8), "Streetlights": (99, 102, 241),
          "Water Leakage": (14, 165, 233), "Washroom": (20, 184, 166),
          "Waste & Dustbins": (132, 204, 22), "Roads & Pathways": (249, 115, 22),
          "Classroom Maintenance": (168, 85, 247), "Other": (100, 116, 139)}


def _font(size: int):
    try:
        return ImageFont.load_default(size=size)
    except TypeError:  # very old Pillow
        return ImageFont.load_default()


def make_sample_image(title: str, category: str, kind: str) -> str:
    """Creates a simple illustrative image file so the demo has photos to show."""
    base = COLORS.get(category, (59, 130, 246)) if kind == "evidence" else (34, 197, 94)
    img = Image.new("RGB", (800, 520), (11, 23, 54))
    draw = ImageDraw.Draw(img)
    for y in range(520):  # vertical gradient
        t = y / 520
        draw.line([(0, y), (800, y)], fill=tuple(int(11 + (c - 11) * t * 0.55) for c in base))
    label = "EVIDENCE PHOTO (DEMO)" if kind == "evidence" else "AFTER FIX PHOTO (DEMO)"
    draw.rounded_rectangle([40, 40, 420, 90], radius=14, fill=(255, 255, 255))
    draw.text((60, 52), label, fill=(11, 23, 54), font=_font(24))
    draw.text((40, 380), category, fill=(255, 255, 255), font=_font(30))
    draw.text((40, 425), title[:48], fill=(226, 232, 240), font=_font(26))
    name = f"demo_{uuid.uuid4().hex[:12]}.png"
    img.save(settings.UPLOAD_DIR / name)
    return name


def seed_database(db: Session) -> bool:
    """Seeds only when the database has no users. Returns True if data was created."""
    if db.scalar(select(User.id).limit(1)):
        return False
    rng = random.Random(7)
    if not engine.ready:
        engine.train()

    departments = {}
    for d in DEPARTMENTS:
        dept = Department(name=d["name"], description=d["description"], head_name=d["head_name"],
                          contact_email=d["contact_email"], categories=",".join(d["categories"]))
        db.add(dept)
        departments[d["name"]] = dept

    admin = User(name=DEMO_ADMIN["name"], email=DEMO_ADMIN["email"],
                 password_hash=hash_password(DEMO_ADMIN["password"]), role="admin")
    db.add(admin)
    students = []
    for s in DEMO_STUDENTS:
        u = User(name=s["name"], email=s["email"], password_hash=hash_password(s["password"]),
                 role="student", student_id=s["student_id"])
        db.add(u)
        students.append(u)
    db.flush()

    now = utcnow()
    candidates: list[dict] = []
    # Oldest first so duplicates are detected against earlier complaints
    for (title, desc, loc, who, days, final, urgency, rating) in sorted(
            DEMO_COMPLAINTS, key=lambda x: -x[4]):
        reporter = students[who]
        created = now - timedelta(days=days, hours=rng.randint(1, 9))
        ai = engine.analyze(title, desc, loc, urgency, candidates)
        cat, pri = ai["category"], ai["priority"]
        location = LOCATION_BY_NAME[loc]
        c = Complaint(
            title=title, description=desc, location_name=loc,
            latitude=location["lat"] + rng.uniform(-0.00025, 0.00025),
            longitude=location["lng"] + rng.uniform(-0.00025, 0.00025),
            urgency=urgency, category=cat["category"], priority=pri["priority"], status="Submitted",
            ai_category=cat["category"], ai_confidence=cat["confidence"],
            ai_priority=pri["priority"], ai_priority_score=pri["score"], ai_summary=ai["summary"],
            ai_details={
                "category_top": cat["top"], "keywords": cat["keywords"],
                "low_confidence": cat["low_confidence"], "student_changed_category": False,
                "priority_factors": pri["factors"], "priority_probabilities": pri["probabilities"],
                "possible_duplicates": [{"id": d["id"], "tracking_id": d["tracking_id"],
                                         "similarity": d["similarity"], "label": d["label"]}
                                        for d in ai["duplicates"]],
            },
            reporter_id=reporter.id, created_at=created, updated_at=created,
            due_at=compute_due(pri["priority"], created),
        )
        db.add(c)
        db.flush()
        c.tracking_id = f"CFX-{created.year}-{c.id:04d}"
        db.add(ComplaintImage(complaint_id=c.id, file_name=make_sample_image(title, c.category,
                                                                             "evidence"),
                              original_name="evidence.png", kind="evidence",
                              uploaded_by=reporter.id))
        add_history(db, c, None, "Submitted", reporter, "Complaint submitted by student",
                    when=created)
        notify(db, reporter.id, "Complaint submitted",
               f"Your complaint {c.tracking_id} was received.", c.id, "success")

        # Walk the complaint through the workflow up to its final status
        dept = departments[CATEGORY_TO_DEPARTMENT[c.category]]
        t = created
        for step in FLOW[1:FLOW.index(final) + 1]:
            hours = RESOLVE_HOURS[c.priority] if step == "Resolved" else STEP_HOURS[step]
            t = min(t + timedelta(hours=hours * rng.uniform(0.6, 1.3)), now - timedelta(minutes=30))
            note = None
            if step == "Under Review":
                c.category_verified = True
                c.priority_verified = days > 10
                note = "Verified by admin"
            if step == "Assigned":
                c.department_id = dept.id
                db.add(ComplaintAssignment(complaint_id=c.id, department_id=dept.id,
                                           assigned_by=admin.id, assigned_at=t,
                                           note=f"Please inspect at {loc}"))
                note = f"Assigned to {dept.name}"
            if step == "In Progress":
                note = "Maintenance team is working on it"
            if step == "Resolved":
                c.resolved_at = t
                note = "Issue fixed and verified"
                c.admin_remarks = "Work completed by the maintenance team. Thank you for reporting."
                c.rating = rating
                if rating:
                    c.feedback = {5: "Fixed very quickly, great work!", 4: "Good, fixed properly.",
                                  3: "Fixed, but took some time.", 2: "Took too long."}[rating]
                db.add(ComplaintImage(complaint_id=c.id,
                                      file_name=make_sample_image(title, c.category, "resolution"),
                                      original_name="after_fix.png", kind="resolution",
                                      uploaded_by=admin.id, created_at=t))
            add_history(db, c, c.status, step, admin, note, when=t)
            c.status = step
            c.updated_at = t
            notify(db, reporter.id, "Status updated",
                   f"Your complaint {c.tracking_id} is now '{step}'.", c.id,
                   "success" if step == "Resolved" else "info")

        # "Me too" votes from other students on open issues
        if final != "Resolved":
            for other in students:
                if other.id != reporter.id and rng.random() < 0.6:
                    db.add(ComplaintUpvote(complaint_id=c.id, user_id=other.id))

        if c.priority in ("High", "Critical") and final != "Resolved":
            notify(db, admin.id, f"New {c.priority} complaint",
                   f"{c.tracking_id}: {c.title} at {loc}", c.id, "warning")
        if ai["duplicates"]:
            top = ai["duplicates"][0]
            notify(db, admin.id, "Possible duplicate detected",
                   f"{c.tracking_id} looks similar to {top['tracking_id']} "
                   f"({round(top['similarity'] * 100)}% match)", c.id, "warning")

        if final != "Resolved":
            candidates.append({"id": c.id, "tracking_id": c.tracking_id, "title": c.title,
                               "text": build_text(title, desc), "location": loc,
                               "category": c.category, "status": c.status})

    db.commit()
    return True
