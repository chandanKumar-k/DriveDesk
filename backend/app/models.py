"""Relational model. All times are timezone-aware UTC instants."""

from datetime import datetime, timezone
from decimal import Decimal

from sqlalchemy import (
    CheckConstraint,
    DateTime,
    ForeignKey,
    Index,
    LargeBinary,
    Numeric,
    String,
    Text,
    UniqueConstraint,
)
from sqlalchemy.orm import DeclarativeBase, Mapped
from sqlalchemy.orm import mapped_column as col


def now():
    return datetime.now(timezone.utc)


class Base(DeclarativeBase):
    type_annotation_map = {datetime: DateTime(timezone=True)}


class User(Base):
    __tablename__ = "users"
    id: Mapped[int] = col(primary_key=True)
    email: Mapped[str] = col(String(254), unique=True)
    name: Mapped[str] = col(String(80))
    password_hash: Mapped[str]
    officer: Mapped[bool] = col(default=False)


class LoginSession(Base):
    __tablename__ = "login_sessions"
    id: Mapped[str] = col(String(64), primary_key=True)
    user_id: Mapped[int] = col(ForeignKey("users.id", ondelete="CASCADE"), index=True)
    expires: Mapped[datetime] = col(index=True)


class Failure(Base):
    __tablename__ = "login_failures"
    id: Mapped[int] = col(primary_key=True)
    ip: Mapped[str] = col(String(80))
    email: Mapped[str] = col(String(254))
    at: Mapped[datetime] = col(default=now)
    __table_args__ = (
        Index("ix_failure_ip_time", "ip", "at"),
        Index("ix_failure_email_time", "email", "at"),
    )


class Student(Base):
    __tablename__ = "students"
    id: Mapped[int] = col(ForeignKey("users.id", ondelete="CASCADE"), primary_key=True)
    university: Mapped[str] = col(String(120))
    degree: Mapped[str] = col(String(50))
    branch: Mapped[str] = col(String(32))
    cgpa: Mapped[Decimal] = col(Numeric(4, 2))
    grad_year: Mapped[int]
    backlogs: Mapped[int]
    verified: Mapped[bool] = col(default=False)
    __table_args__ = (CheckConstraint("cgpa between 0 and 10 and backlogs >= 0"),)


class Skill(Base):
    __tablename__ = "student_skills"
    student_id: Mapped[int] = col(
        ForeignKey("students.id", ondelete="CASCADE"), primary_key=True
    )
    name: Mapped[str] = col(String(48), primary_key=True)


class Resume(Base):
    __tablename__ = "resumes"
    student_id: Mapped[int] = col(
        ForeignKey("students.id", ondelete="CASCADE"), primary_key=True
    )
    pdf: Mapped[bytes] = col(LargeBinary, deferred=True)
    uploaded_at: Mapped[datetime] = col(default=now)


class Company(Base):
    __tablename__ = "companies"
    id: Mapped[int] = col(primary_key=True)
    name: Mapped[str] = col(String(80), unique=True)
    sector: Mapped[str] = col(String(80))


class Drive(Base):
    __tablename__ = "drives"
    id: Mapped[int] = col(primary_key=True)
    company_id: Mapped[int] = col(ForeignKey("companies.id"), index=True)
    title: Mapped[str] = col(String(110))
    location: Mapped[str] = col(String(80))
    description: Mapped[str] = col(Text)
    package: Mapped[Decimal] = col(Numeric(7, 2))
    deadline: Mapped[datetime] = col(index=True)
    __table_args__ = (CheckConstraint("package > 0"),)


class Rule(Base):
    __tablename__ = "eligibility_rules"
    drive_id: Mapped[int] = col(
        ForeignKey("drives.id", ondelete="CASCADE"), primary_key=True
    )
    min_cgpa: Mapped[Decimal] = col(Numeric(4, 2))
    max_backlogs: Mapped[int]
    grad_year: Mapped[int]
    __table_args__ = (
        CheckConstraint("min_cgpa between 0 and 10 and max_backlogs >= 0"),
    )


class Branch(Base):
    __tablename__ = "eligible_branches"
    drive_id: Mapped[int] = col(
        ForeignKey("drives.id", ondelete="CASCADE"), primary_key=True
    )
    branch: Mapped[str] = col(String(32), primary_key=True)


class Saved(Base):
    __tablename__ = "saved_drives"
    student_id: Mapped[int] = col(
        ForeignKey("students.id", ondelete="CASCADE"), primary_key=True
    )
    drive_id: Mapped[int] = col(
        ForeignKey("drives.id", ondelete="CASCADE"), primary_key=True
    )


class Application(Base):
    __tablename__ = "applications"
    id: Mapped[int] = col(primary_key=True)
    student_id: Mapped[int] = col(ForeignKey("students.id"))
    drive_id: Mapped[int] = col(ForeignKey("drives.id"), index=True)
    status: Mapped[str] = col(String(32), default="Applied")
    applied_at: Mapped[datetime] = col(default=now, index=True)
    published_at: Mapped[datetime | None]
    __table_args__ = (
        UniqueConstraint("student_id", "drive_id", name="one_application_per_drive"),
    )


class History(Base):
    __tablename__ = "application_history"
    id: Mapped[int] = col(primary_key=True)
    application_id: Mapped[int] = col(
        ForeignKey("applications.id", ondelete="CASCADE"), index=True
    )
    status: Mapped[str] = col(String(32))
    at: Mapped[datetime] = col(default=now)


class Interview(Base):
    __tablename__ = "interviews"
    id: Mapped[int] = col(primary_key=True)
    application_id: Mapped[int] = col(
        ForeignKey("applications.id", ondelete="CASCADE"), index=True
    )
    starts: Mapped[datetime] = col(index=True)
    venue: Mapped[str] = col(String(160))
    round: Mapped[str] = col(String(32))
    __table_args__ = (
        UniqueConstraint("application_id", "round", name="one_slot_per_round"),
    )


class Notice(Base):
    __tablename__ = "notifications"
    id: Mapped[int] = col(primary_key=True)
    user_id: Mapped[int] = col(ForeignKey("users.id", ondelete="CASCADE"), index=True)
    message: Mapped[str]
    seen: Mapped[bool] = col(default=False)
    at: Mapped[datetime] = col(default=now)


class Audit(Base):
    __tablename__ = "audit_logs"
    id: Mapped[int] = col(primary_key=True)
    officer_id: Mapped[int] = col(ForeignKey("users.id"))
    action: Mapped[str]
    at: Mapped[datetime] = col(default=now, index=True)
