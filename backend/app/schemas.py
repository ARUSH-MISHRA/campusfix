"""Request validation models (Pydantic v2)."""
import re
from typing import Optional

from pydantic import BaseModel, Field, field_validator

from .constants import CATEGORIES, PRIORITIES, STATUSES, URGENCY_LEVELS

EMAIL_RE = re.compile(r"^[^@\s]+@[^@\s]+\.[^@\s]+$")


class RegisterIn(BaseModel):
    name: str = Field(min_length=2, max_length=100)
    email: str = Field(max_length=150)
    password: str = Field(min_length=6, max_length=72)
    student_id: Optional[str] = Field(default=None, max_length=30)

    @field_validator("email")
    @classmethod
    def valid_email(cls, v: str) -> str:
        v = v.strip().lower()
        if not EMAIL_RE.match(v):
            raise ValueError("Enter a valid email address")
        return v

    @field_validator("name")
    @classmethod
    def clean_name(cls, v: str) -> str:
        return v.strip()


class LoginIn(BaseModel):
    email: str
    password: str

    @field_validator("email")
    @classmethod
    def lower(cls, v: str) -> str:
        return v.strip().lower()


class AnalyzeIn(BaseModel):
    title: str = Field(default="", max_length=150)
    description: str = Field(min_length=5, max_length=3000)
    location_name: Optional[str] = None
    urgency: str = "normal"

    @field_validator("urgency")
    @classmethod
    def valid_urgency(cls, v: str) -> str:
        return v if v in URGENCY_LEVELS else "normal"


class FeedbackIn(BaseModel):
    rating: int = Field(ge=1, le=5)
    feedback: Optional[str] = Field(default=None, max_length=1000)


class AdminUpdateIn(BaseModel):
    status: Optional[str] = None
    category: Optional[str] = None
    priority: Optional[str] = None
    admin_remarks: Optional[str] = Field(default=None, max_length=2000)
    note: Optional[str] = Field(default=None, max_length=500)
    verify_category: bool = False
    verify_priority: bool = False

    @field_validator("status")
    @classmethod
    def valid_status(cls, v):
        if v is not None and v not in STATUSES:
            raise ValueError(f"Status must be one of {STATUSES}")
        return v

    @field_validator("category")
    @classmethod
    def valid_category(cls, v):
        if v is not None and v not in CATEGORIES:
            raise ValueError(f"Category must be one of {CATEGORIES}")
        return v

    @field_validator("priority")
    @classmethod
    def valid_priority(cls, v):
        if v is not None and v not in PRIORITIES:
            raise ValueError(f"Priority must be one of {PRIORITIES}")
        return v


class AssignIn(BaseModel):
    department_id: int
    note: Optional[str] = Field(default=None, max_length=500)


class DuplicateIn(BaseModel):
    duplicate_of_id: int
