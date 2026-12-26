from datetime import timedelta
from secrets import token_urlsafe

import jwt
from fastapi import APIRouter, Depends, HTTPException, Request, Response
from pwdlib import PasswordHash
from sqlalchemy import delete, func, select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from .database import db, settings
from .models import Failure, LoginSession, Notice, Skill, Student, User, now
from .rules import BRANCHES
from .schemas import Login, Profile, Register

router = APIRouter(prefix="/api", tags=["Identity"])
passwords = PasswordHash.recommended()
dummy = passwords.hash(token_urlsafe(32))
COOKIE = "dd_session"


def public(u):
    return {"id": u.id, "name": u.name, "email": u.email, "officer": u.officer}


def current(request: Request, s: Session = Depends(db)):
    invalid = HTTPException(401, "Please sign in again.")
    try:
        token = jwt.decode(
            request.cookies.get(COOKIE, ""),
            settings.jwt_secret.get_secret_value(),
            algorithms=["HS256"],
            issuer="drivedesk",
            options={"require": ["exp", "iat", "sub", "jti"]},
        )
    except jwt.InvalidTokenError:
        raise invalid
    session = s.get(LoginSession, token["jti"])
    if not session or session.expires <= now() or str(session.user_id) != token["sub"]:
        raise invalid
    request.state.session_id = session.id
    return s.get(User, session.user_id)


def officer(u: User = Depends(current)):
    if not u.officer:
        raise HTTPException(403, "Placement officer access required.")
    return u


def student(u: User = Depends(current)):
    if u.officer:
        raise HTTPException(403, "Student access required.")
    return u


def issue(s, u, response):
    issued = now()
    sid = token_urlsafe(32)
    expires = issued + timedelta(hours=2)
    s.execute(delete(LoginSession).where(LoginSession.expires <= issued))
    s.add(LoginSession(id=sid, user_id=u.id, expires=expires))
    token = jwt.encode(
        dict(sub=str(u.id), iss="drivedesk", exp=expires, iat=issued, jti=sid),
        settings.jwt_secret.get_secret_value(),
        algorithm="HS256",
    )
    s.commit()
    response.set_cookie(
        COOKIE,
        token,
        max_age=7200,
        httponly=True,
        secure=settings.cookie_secure,
        samesite="strict",
        path="/api",
    )
    return public(u)


def save_profile(s, u, data):
    academic = data.model_dump(
        include={"university", "degree", "branch", "grad_year", "cgpa", "backlogs"}
    )
    profile = s.get(Student, u.id, with_for_update=True)
    if profile is None:
        profile = Student(id=u.id, **academic)
        s.add(profile)
    elif any(getattr(profile, k) != v for k, v in academic.items()):
        profile.verified = False
        for key, value in academic.items():
            setattr(profile, key, value)
    u.name = data.name
    s.flush()
    s.execute(delete(Skill).where(Skill.student_id == u.id))
    s.add_all(Skill(student_id=u.id, name=name) for name in data.skills)
    return profile


@router.get("/config")
def config(s: Session = Depends(db)):
    from .models import Company, Drive

    rows = s.execute(
        select(Drive, Company.name)
        .join(Company)
        .where(Drive.deadline > now())
        .order_by(Drive.deadline)
    )
    listings = [
        dict(
            id=d.id,
            company_id=d.company_id,
            company=name,
            title=d.title,
            location=d.location,
            package=float(d.package),
            deadline=d.deadline,
        )
        for d, name in rows
    ]
    return {"demo": settings.demo_mode, "branches": BRANCHES, "listings": listings}


@router.post("/register", status_code=201)
def register(data: Register, response: Response, s: Session = Depends(db)):
    u = User(
        name=data.name,
        email=data.email.lower(),
        password_hash=passwords.hash(data.password),
        officer=False,
    )
    s.add(u)
    try:
        s.flush()
    except IntegrityError:
        raise HTTPException(409, "This email address is already registered.")
    save_profile(s, u, data)
    s.add(
        Notice(
            user_id=u.id,
            message="Welcome to DriveDesk. An officer will verify your academic profile before you can apply.",
        )
    )
    return issue(s, u, response)


@router.post("/login")
def login(data: Login, request: Request, response: Response, s: Session = Depends(db)):
    email = data.email.lower()
    ip = request.client.host if request.client else "unknown"
    # Transaction-scoped locks serialize concurrent attempts sharing a bucket.
    for key in ["ip/" + ip, "email/" + email]:
        s.execute(select(func.pg_advisory_xact_lock(func.hashtextextended(key, 0))))
    cutoff = now() - timedelta(minutes=10)
    s.execute(delete(Failure).where(Failure.at < cutoff))

    def count(condition):
        return s.scalar(select(func.count()).select_from(Failure).where(condition))

    if count(Failure.email == email) >= 6 or count(Failure.ip == ip) >= 30:
        raise HTTPException(
            429,
            "Too many unsuccessful attempts. Retry in 10 minutes.",
            headers={"Retry-After": "600"},
        )
    u = s.scalar(select(User).where(User.email == email))
    if (
        not passwords.verify(data.password, u.password_hash if u else dummy)
        or u is None
    ):
        s.add(Failure(ip=ip, email=email))
        s.commit()
        raise HTTPException(401, "Incorrect email or password.")
    s.execute(delete(Failure).where(Failure.email == email, Failure.ip == ip))
    return issue(s, u, response)


@router.post("/logout")
def logout(
    request: Request,
    response: Response,
    u: User = Depends(current),
    s: Session = Depends(db),
):
    s.execute(delete(LoginSession).where(LoginSession.id == request.state.session_id))
    s.commit()
    response.delete_cookie(
        COOKIE,
        path="/api",
        httponly=True,
        samesite="strict",
        secure=settings.cookie_secure,
    )
    return {"ok": True}


@router.put("/profile")
def profile(data: Profile, u: User = Depends(student), s: Session = Depends(db)):
    result = save_profile(s, u, data)
    s.commit()
    return {"verified": result.verified}
