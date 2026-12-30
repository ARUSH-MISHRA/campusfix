"""Registration, login and current-user endpoints."""
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import select
from sqlalchemy.orm import Session

from ..database import get_db
from ..models import User
from ..schemas import LoginIn, RegisterIn
from ..security import create_access_token, get_current_user, hash_password, verify_password
from ..services import iso

router = APIRouter(prefix="/api/auth", tags=["Auth"])


def user_dict(u: User) -> dict:
    return {"id": u.id, "name": u.name, "email": u.email, "role": u.role,
            "student_id": u.student_id, "created_at": iso(u.created_at)}


@router.post("/register", status_code=201)
def register(body: RegisterIn, db: Session = Depends(get_db)):
    """Students create their own account. Admin accounts are created by seeding only."""
    if db.scalar(select(User).where(User.email == body.email)):
        raise HTTPException(400, "An account with this email already exists")
    user = User(name=body.name, email=body.email, password_hash=hash_password(body.password),
                role="student", student_id=(body.student_id or "").strip() or None)
    db.add(user)
    db.commit()
    db.refresh(user)
    return {"access_token": create_access_token(user), "token_type": "bearer",
            "user": user_dict(user)}


@router.post("/login")
def login(body: LoginIn, db: Session = Depends(get_db)):
    user = db.scalar(select(User).where(User.email == body.email))
    if not user or not verify_password(body.password, user.password_hash):
        raise HTTPException(401, "Incorrect email or password")
    if not user.is_active:
        raise HTTPException(403, "This account is disabled")
    return {"access_token": create_access_token(user), "token_type": "bearer",
            "user": user_dict(user)}


@router.get("/me")
def me(user: User = Depends(get_current_user)):
    return user_dict(user)
