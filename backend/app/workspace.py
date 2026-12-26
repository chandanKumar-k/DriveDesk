"""Role-scoped projections for this single-campus application."""

from collections import defaultdict

from fastapi import APIRouter, Depends
from sqlalchemy import select
from sqlalchemy.orm import Session

from .auth import current, public
from .database import db, settings
from .models import (
    Application,
    Audit,
    Branch,
    Company,
    Drive,
    History,
    Interview,
    Notice,
    Resume,
    Rule,
    Saved,
    Skill,
    Student,
    User,
    now,
)
from .rules import FINAL, allowed_next, reasons

router = APIRouter(prefix="/api", tags=["Workspace"])


def columns(row):
    return {c.name: getattr(row, c.name) for c in row.__table__.columns}


@router.get("/desk")
def desk(u: User = Depends(current), s: Session = Depends(db)):
    at = now()
    staff = u.officer

    def scoped(q, key):
        return q if staff else q.where(key == u.id)

    skills = defaultdict(list)
    for skill in s.scalars(scoped(select(Skill), Skill.student_id)):
        skills[skill.student_id].append(skill.name)
    resumes = dict(
        s.execute(
            scoped(select(Resume.student_id, Resume.uploaded_at), Resume.student_id)
        ).all()
    )
    students = []
    rows = s.execute(
        scoped(
            select(User, Student).join(Student).order_by(Student.verified, User.name),
            Student.id,
        )
    )
    for user, profile in rows:
        students.append(
            {
                **public(user),
                **columns(profile),
                "skills": sorted(skills[user.id]),
                "resume": resumes.get(user.id),
            }
        )
    me = None if staff else s.get(Student, u.id)
    branches = defaultdict(list)
    for b in s.scalars(select(Branch).order_by(Branch.branch)):
        branches[b.drive_id].append(b.branch)
    saved = set(s.scalars(select(Saved.drive_id).where(Saved.student_id == u.id)))
    drives = []
    for d, r in s.execute(select(Drive, Rule).join(Rule).order_by(Drive.deadline)):
        choices = branches[d.id]
        drives.append(
            {
                **columns(d),
                **columns(r),
                "package": float(d.package),
                "min_cgpa": float(r.min_cgpa),
                "branches": choices,
                "saved": d.id in saved,
                "reasons": [] if staff else reasons(me, d, r, choices, at),
            }
        )
    apps = s.scalars(
        scoped(
            select(Application).order_by(Application.applied_at.desc()),
            Application.student_id,
        )
    ).all()
    ids = [a.id for a in apps]
    histories = defaultdict(list)
    for h in s.scalars(
        select(History)
        .where(History.application_id.in_(ids))
        .order_by(History.at, History.id)
    ):
        histories[h.application_id].append(columns(h))
    applications = []
    for a in apps:
        visible = histories[a.id]
        if not staff and a.status in FINAL and not a.published_at:
            visible = [h for h in visible if h["status"] not in FINAL]
        applications.append(
            {
                **columns(a),
                "status": visible[-1]["status"],
                "history": visible,
                "next": allowed_next(a.status) if staff else [],
            }
        )
    interviews = [
        columns(i)
        for i in s.scalars(
            select(Interview)
            .where(Interview.application_id.in_(ids))
            .order_by(Interview.starts)
        )
    ]
    notes = [
        columns(n)
        for n in s.scalars(
            select(Notice)
            .where(Notice.user_id == u.id)
            .order_by(Notice.at.desc())
            .limit(100)
        )
    ]
    logs = (
        [
            dict(**columns(a), by=name)
            for a, name in s.execute(
                select(Audit, User.name).join(User).order_by(Audit.id.desc()).limit(250)
            )
        ]
        if staff
        else []
    )
    return dict(
        user=public(u),
        writing_enabled=bool(staff and settings.ollama_model),
        students=students,
        companies=[
            columns(c) for c in s.scalars(select(Company).order_by(Company.name))
        ],
        drives=drives,
        applications=applications,
        interviews=interviews,
        notices=notes,
        logs=logs,
    )


@router.post("/notifications/read")
def read_all(u: User = Depends(current), s: Session = Depends(db)):
    s.query(Notice).filter_by(user_id=u.id, seen=False).update({"seen": True})
    s.commit()
    return {"ok": True}
