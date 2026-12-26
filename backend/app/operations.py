import csv
import io

from fastapi import APIRouter, Depends, HTTPException, Request, Response
from pypdf import PdfReader
from sqlalchemy import delete, select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from .auth import current, officer, student
from .database import db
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
    Student,
    User,
    now,
)
from .rules import FINAL, INTERVIEW_ROUNDS, allowed_next, reasons
from .schemas import AcademicReview, CompanyInput, Move, Opening, Slot

router = APIRouter(prefix="/api", tags=["Placement operations"])


def locked(s, model, key):
    row = s.get(model, key, with_for_update=True)
    if row is None:
        raise HTTPException(404, "Record not found. Refresh the page.")
    return row


def finish(s, u, action):
    s.add(Audit(officer_id=u.id, action=action))
    s.commit()
    return {"ok": True}


def tell(s, user_id, message):
    s.add(Notice(user_id=user_id, message=message))


@router.post("/drives/{key}/save")
def toggle_save(key: int, u: User = Depends(student), s: Session = Depends(db)):
    locked(s, Drive, key)
    entry = s.get(Saved, (u.id, key))
    if entry:
        s.delete(entry)
    else:
        s.add(Saved(student_id=u.id, drive_id=key))
    s.commit()
    return {"saved": entry is None}


@router.post("/drives/{key}/apply", status_code=201)
def apply(key: int, u: User = Depends(student), s: Session = Depends(db)):
    # Shared row locks block edits/deletions while still admitting concurrent readers.
    d = s.get(Drive, key, with_for_update={"read": True})
    if not d:
        raise HTTPException(404, "Drive not found.")
    profile = s.get(Student, u.id, with_for_update={"read": True})
    rule = s.get(Rule, key)
    choices = list(s.scalars(select(Branch.branch).where(Branch.drive_id == key)))
    at = now()
    failures = reasons(profile, d, rule, choices, at)
    if failures:
        raise HTTPException(422, " ".join(failures))
    a = Application(student_id=u.id, drive_id=d.id, applied_at=at)
    s.add(a)
    try:
        s.flush()
    except IntegrityError as e:
        if getattr(e.orig.diag, "constraint_name", None) == "one_application_per_drive":
            raise HTTPException(409, "You already applied for this drive.")
        raise
    s.add(History(application_id=a.id, status=a.status, at=at))
    tell(
        s,
        u.id,
        f"Application received for {d.title} at {s.get(Company, d.company_id).name}.",
    )
    s.commit()
    return {"id": a.id}


@router.post("/companies", status_code=201)
def company(data: CompanyInput, u: User = Depends(officer), s: Session = Depends(db)):
    c = Company(**data.model_dump())
    s.add(c)
    s.flush()
    finish(s, u, f"Created company {c.name}")
    return {"id": c.id}


@router.put("/companies/{key}")
def update_company(
    key: int, data: CompanyInput, u: User = Depends(officer), s: Session = Depends(db)
):
    c = locked(s, Company, key)
    c.name, c.sector = data.name, data.sector
    return finish(s, u, f"Updated company #{key} to {c.name}")


@router.delete("/companies/{key}")
def delete_company(key: int, u: User = Depends(officer), s: Session = Depends(db)):
    c = locked(s, Company, key)
    if s.scalar(select(Drive.id).where(Drive.company_id == key)):
        raise HTTPException(409, "This company still has drives.")
    s.delete(c)
    return finish(s, u, f"Deleted company {c.name}")


def write_drive(s, u, data, key=None):
    if not s.get(Company, data.company_id):
        raise HTTPException(404, "Choose an existing company.")
    d = locked(s, Drive, key) if key else Drive()
    if (
        key
        and d.company_id != data.company_id
        and s.scalar(select(Application.id).where(Application.drive_id == key))
    ):
        raise HTTPException(409, "A drive with applicants cannot change companies.")
    for name in [
        "company_id",
        "title",
        "location",
        "description",
        "package",
        "deadline",
    ]:
        setattr(d, name, getattr(data, name))
    s.add(d)
    s.flush()
    rule = s.get(Rule, d.id) or Rule(drive_id=d.id)
    rule.min_cgpa, rule.max_backlogs, rule.grad_year = (
        data.min_cgpa,
        data.max_backlogs,
        data.grad_year,
    )
    s.add(rule)
    s.execute(delete(Branch).where(Branch.drive_id == d.id))
    s.add_all(Branch(drive_id=d.id, branch=b) for b in data.branches)
    finish(s, u, f"{'Updated' if key else 'Created'} drive #{d.id} · {d.title}")
    return {"id": d.id}


@router.post("/drives", status_code=201)
def create_drive(data: Opening, u: User = Depends(officer), s: Session = Depends(db)):
    return write_drive(s, u, data)


@router.put("/drives/{key}")
def update_drive(
    key: int, data: Opening, u: User = Depends(officer), s: Session = Depends(db)
):
    return write_drive(s, u, data, key)


@router.delete("/drives/{key}")
def delete_drive(key: int, u: User = Depends(officer), s: Session = Depends(db)):
    d = locked(s, Drive, key)
    if s.scalar(select(Application.id).where(Application.drive_id == key)):
        raise HTTPException(
            409,
            "This drive has applications. Close it by setting a past deadline to preserve its history.",
        )
    s.delete(d)
    return finish(s, u, f"Deleted drive #{key} · {d.title}")


@router.post("/students/{key}/verify")
def verify(
    key: int,
    reviewed: AcademicReview | None = None,
    u: User = Depends(officer),
    s: Session = Depends(db),
):
    profile = locked(s, Student, key)
    if reviewed and any(
        getattr(profile, k) != v for k, v in reviewed.model_dump().items()
    ):
        raise HTTPException(
            409,
            "Academic details changed. Refresh and check the latest profile before verifying.",
        )
    if profile.verified:
        raise HTTPException(409, "Already verified.")
    profile.verified = True
    tell(
        s, key, "An officer verified your academic profile. Check your eligible drives."
    )
    return finish(s, u, f"Verified academic profile for student #{key}")


def role_name(s, a):
    d = s.get(Drive, a.drive_id)
    return f"{s.get(Company, d.company_id).name} · {d.title}"


@router.post("/applications/{key}/stage")
def change(key: int, data: Move, u: User = Depends(officer), s: Session = Depends(db)):
    a = locked(s, Application, key)
    if data.status not in allowed_next(a.status):
        raise HTTPException(409, f"Cannot move from {a.status} to {data.status}.")
    a.status = data.status
    s.add(History(application_id=a.id, status=a.status))
    if a.status not in FINAL:
        tell(s, a.student_id, f"{role_name(s, a)} · {a.status}")
    return finish(s, u, f"Moved application #{key} to {a.status}")


@router.post("/applications/{key}/publish")
def publish(key: int, u: User = Depends(officer), s: Session = Depends(db)):
    a = locked(s, Application, key)
    if a.status not in FINAL or a.published_at:
        raise HTTPException(409, "Choose an unpublished final decision.")
    a.published_at = now()
    tell(s, a.student_id, f"Result published for {role_name(s, a)} · {a.status}")
    return finish(s, u, f"Published result for application #{key} · {a.status}")


@router.put("/applications/{key}/interview")
def schedule(
    key: int, data: Slot, u: User = Depends(officer), s: Session = Depends(db)
):
    a = locked(s, Application, key)
    if a.status not in INTERVIEW_ROUNDS:
        raise HTTPException(409, "Advance to an interview round before scheduling.")
    if data.starts <= now():
        raise HTTPException(422, "Choose a future time.")
    slot = s.scalar(select(Interview).filter_by(application_id=key, round=a.status))
    if data.expected_round is not None and (
        a.status != data.expected_round
        or (slot.starts if slot else None) != data.previous_start
        or (slot.venue if slot else None) != data.previous_venue
    ):
        raise HTTPException(
            409, "Interview details changed. Refresh before scheduling."
        )
    if not slot:
        slot = Interview(application_id=key, round=a.status)
    slot.starts, slot.venue = data.starts, data.venue
    s.add(slot)
    tell(
        s,
        a.student_id,
        f"{a.status} scheduled for {role_name(s, a)}. Check Interviews for the time and venue.",
    )
    return finish(s, u, f"Scheduled {a.status} for application #{key}")


def safe_cell(v):
    return (
        "'" + v
        if isinstance(v, str) and v.lstrip().startswith(("=", "+", "-", "@"))
        else v
    )


@router.get("/drives/{key}/export")
def export(key: int, u: User = Depends(officer), s: Session = Depends(db)):
    locked(s, Drive, key)
    rows = s.execute(
        select(
            User.name,
            User.email,
            Student.branch,
            Student.cgpa,
            Application.status,
            Application.applied_at,
        )
        .select_from(Application)
        .join(Student)
        .join(User)
        .where(Application.drive_id == key)
        .order_by(User.name)
    )
    buf = io.StringIO(newline="")
    writer = csv.writer(buf, quoting=csv.QUOTE_ALL)
    writer.writerow(["Name", "Email", "Branch", "CGPA", "Status", "Applied at"])
    writer.writerows([safe_cell(x) for x in row] for row in rows)
    finish(s, u, f"Exported applicants for drive #{key}")
    return Response(
        buf.getvalue(),
        media_type="text/csv",
        headers={"Content-Disposition": f'attachment; filename="drive-{key}.csv"'},
    )


MAX_PDF = 2 * 1024 * 1024


def validate_pdf(data):
    if not data.startswith(b"%PDF-") or not data.rstrip().endswith(b"%%EOF"):
        raise HTTPException(422, "Choose a valid PDF file.")
    try:
        doc = PdfReader(io.BytesIO(data), strict=True)
        if doc.is_encrypted or not 1 <= len(doc.pages) <= 10:
            raise ValueError()
        if any(
            t in data
            for t in (
                b"/JavaScript",
                b"/JS ",
                b"/EmbeddedFile",
                b"/Launch",
                b"/OpenAction",
                b"/XFA",
            )
        ):
            raise ValueError()
    except Exception:
        raise HTTPException(
            422,
            "Upload a readable, unencrypted PDF with 1–10 pages and no active content.",
        )


@router.put(
    "/resume",
    openapi_extra={
        "requestBody": {
            "required": True,
            "content": {
                "application/pdf": {"schema": {"type": "string", "format": "binary"}}
            },
        }
    },
)
async def resume(
    request: Request, u: User = Depends(student), s: Session = Depends(db)
):
    from starlette.concurrency import run_in_threadpool

    if request.headers.get("content-type") != "application/pdf":
        raise HTTPException(415, "Upload a PDF file.")
    data = bytearray()
    async for chunk in request.stream():
        if len(data) + len(chunk) > MAX_PDF:
            raise HTTPException(413, "PDF must be at most 2 MB.")
        data.extend(chunk)

    def store():
        validate_pdf(data)
        s.merge(Resume(student_id=u.id, pdf=bytes(data), uploaded_at=now()))
        s.commit()

    await run_in_threadpool(store)
    return {"ok": True}


@router.get("/students/{key}/resume")
def download(key: int, u: User = Depends(current), s: Session = Depends(db)):
    if u.id != key and not u.officer:
        raise HTTPException(403, "Access denied.")
    doc = s.get(Resume, key)
    if not doc:
        raise HTTPException(404, "No resume uploaded.")
    if u.officer:
        finish(s, u, f"Downloaded resume for student #{key}")
    return Response(
        doc.pdf,
        media_type="application/pdf",
        headers={"Content-Disposition": f'attachment; filename="resume-{key}.pdf"'},
    )
