"""Fixed values shared by the backend: categories, statuses, SLA, departments, locations."""
import math

from .config import settings

CATEGORIES = [
    "Electrical", "Streetlights", "Water Leakage", "Washroom",
    "Waste & Dustbins", "Roads & Pathways", "Classroom Maintenance", "Other",
]
STATUSES = ["Submitted", "Under Review", "Assigned", "In Progress", "Resolved"]
OPEN_STATUSES = STATUSES[:-1]
PRIORITIES = ["Low", "Medium", "High", "Critical"]
URGENCY_LEVELS = ["low", "normal", "urgent"]

# Service Level Agreement: maximum hours to resolve, per priority
SLA_HOURS = {"Critical": 24, "High": 72, "Medium": 168, "Low": 336}

DEPARTMENTS = [
    {"name": "Electrical Maintenance", "categories": ["Electrical", "Streetlights"],
     "head_name": "Mr. Rajesh Sharma", "contact_email": "electrical@campusfix.edu",
     "description": "Wiring, power, fans, lights and streetlights"},
    {"name": "Plumbing & Water Supply", "categories": ["Water Leakage"],
     "head_name": "Mr. Suresh Patel", "contact_email": "plumbing@campusfix.edu",
     "description": "Pipelines, taps, tanks and drinking water"},
    {"name": "Housekeeping & Sanitation", "categories": ["Washroom", "Waste & Dustbins"],
     "head_name": "Mrs. Anita Verma", "contact_email": "housekeeping@campusfix.edu",
     "description": "Cleaning, washrooms and waste management"},
    {"name": "Civil & Infrastructure", "categories": ["Roads & Pathways", "Classroom Maintenance"],
     "head_name": "Mr. Vikram Singh", "contact_email": "civil@campusfix.edu",
     "description": "Roads, buildings, furniture and classrooms"},
    {"name": "General Administration", "categories": ["Other"],
     "head_name": "Dr. Meera Iyer", "contact_email": "admin-office@campusfix.edu",
     "description": "Everything else: security, network, canteen, transport"},
]
CATEGORY_TO_DEPARTMENT = {cat: d["name"] for d in DEPARTMENTS for cat in d["categories"]}

# Campus locations as offsets (in metres) from the campus centre in config.
# Change CAMPUS_LAT / CAMPUS_LNG in .env and all locations move with it.
_LOCATION_OFFSETS = [
    ("main-gate", "Main Gate", 0, -420),
    ("admin-block", "Admin Block", -60, -250),
    ("academic-a", "Academic Block A", -180, -80),
    ("academic-b", "Academic Block B", 160, -90),
    ("library", "Central Library", 0, 40),
    ("lab-complex", "Lab Complex", 260, 60),
    ("auditorium", "Auditorium", -260, 80),
    ("cafeteria", "Cafeteria", 90, 180),
    ("boys-hostel", "Boys Hostel", 330, 300),
    ("girls-hostel", "Girls Hostel", -320, 310),
    ("sports-ground", "Sports Ground", 40, 430),
    ("parking", "Parking Area", 230, -330),
]


def _offset(lat: float, lng: float, dx: float, dy: float) -> tuple[float, float]:
    new_lat = lat + dy / 111_320
    new_lng = lng + dx / (111_320 * math.cos(math.radians(lat)))
    return round(new_lat, 6), round(new_lng, 6)


LOCATIONS = []
for _id, _name, _dx, _dy in _LOCATION_OFFSETS:
    _lat, _lng = _offset(settings.CAMPUS_LAT, settings.CAMPUS_LNG, _dx, _dy)
    LOCATIONS.append({"id": _id, "name": _name, "lat": _lat, "lng": _lng})
LOCATION_BY_NAME = {loc["name"]: loc for loc in LOCATIONS}
