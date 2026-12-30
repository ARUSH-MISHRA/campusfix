"""
Database utility.

    python seed.py          -> create tables and demo data (if the database is empty)
    python seed.py --reset  -> DELETE everything and recreate fresh demo data
"""
import sys

from app.config import settings
from app.database import Base, SessionLocal, engine
from app.seed_data import DEMO_ADMIN, DEMO_STUDENTS, seed_database


def main() -> None:
    if "--reset" in sys.argv:
        print("Resetting database...")
        Base.metadata.drop_all(bind=engine)
        for f in settings.UPLOAD_DIR.glob("*"):
            if f.is_file() and f.name != ".gitkeep":
                f.unlink()
    Base.metadata.create_all(bind=engine)
    db = SessionLocal()
    try:
        created = seed_database(db)
    finally:
        db.close()
    if created:
        print("Demo data created.")
    else:
        print("Database already has data. Use 'python seed.py --reset' to start fresh.")
    print("\nDemo logins:")
    print(f"  Admin  : {DEMO_ADMIN['email']} / {DEMO_ADMIN['password']}")
    for s in DEMO_STUDENTS:
        print(f"  Student: {s['email']} / {s['password']}")


if __name__ == "__main__":
    main()
