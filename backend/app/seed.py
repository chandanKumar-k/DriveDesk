"""Populate an empty local demonstration database in one transaction."""

from datetime import timedelta
from secrets import token_urlsafe

from sqlalchemy import select

from .auth import passwords
from .database import SessionLocal, settings
from .models import (
    Application,
    Audit,
    Branch,
    Company,
    Drive,
    History,
    Interview,
    Notice,
    Rule,
    Saved,
    Skill,
    Student,
    User,
    now,
)
from .rules import INTERVIEW_ROUNDS, STAGES

COMPANIES = [
    ("Orbitline", "Fintech"),
    ("Pinebyte", "Cloud computing"),
    ("Kiteworks Labs", "Design tools"),
    ("Vela Systems", "Enterprise software"),
    ("Brimstone Data", "Analytics"),
    ("Marigold Tech", "Consumer products"),
    ("Tessara", "Robotics"),
    ("Cobalt Ridge", "Infrastructure"),
    ("Moonbay", "Healthcare"),
    ("Coralstack", "Data platforms"),
    ("Helio Grove", "Energy"),
    ("Fernly", "E-commerce"),
    ("Westfold", "Consulting"),
    ("Mosaicwave", "Semiconductors"),
    ("Northspark", "Education"),
]
JOBS = [
    "Backend Engineer",
    "Cloud Engineer",
    "Product Designer",
    "Software Engineer",
    "Data Analyst",
    "Product Engineer",
    "Robotics Engineer",
    "Platform Engineer",
    "Full Stack Developer",
    "Data Engineer",
    "Embedded Engineer",
    "Frontend Developer",
    "Technology Analyst",
    "Hardware Engineer",
    "ML Engineer",
    "Software Intern",
    "DevOps Engineer",
    "UX Researcher",
    "QA Engineer",
    "Business Analyst",
    "Mobile Engineer",
    "Research Engineer",
    "Systems Engineer",
    "Associate Developer",
]
BRANCHES = ["CSE", "ISE", "AIML", "ECE", "EEE", "ME"]
NAMES = [
    "Aarav",
    "Diya",
    "Rohan",
    "Isha",
    "Kabir",
    "Zara",
    "Ananya",
    "Veer",
    "Neha",
    "Arjun",
]
LAST = ["Rao", "Shah", "Mehta", "Das", "Singh", "Nair"]


def seed(s):
    if s.scalar(select(User.id).limit(1)):
        print("Database already populated. No records changed.")
        return
    at = now()
    year = at.year + 2
    admin = User(
        email="officer@demo.example",
        name="Mira Sen",
        officer=True,
        password_hash=passwords.hash("OfficerDemo!26"),
    )
    s.add(admin)
    fake_hash = passwords.hash(token_urlsafe(32))
    users = []
    for i in range(60):
        u = User(
            name=NAMES[i % 10] + " " + LAST[i // 10],
            email=f"learner{i}@demo.example" if i else "student@demo.example",
            password_hash=fake_hash if i else passwords.hash("StudentDemo!26"),
        )
        s.add(u)
        users.append(u)
    s.flush()
    profiles = []
    for i, u in enumerate(users):
        profile = Student(
            id=u.id,
            university="Cedar Valley University",
            degree="B.Tech",
            branch=BRANCHES[i % 6],
            cgpa=round(6.5 + (i * 17 % 340) / 100, 2) if i else 8.62,
            grad_year=year,
            backlogs=int(i % 13 == 7),
            verified=i < 56,
        )
        profiles.append(profile)
        s.add(profile)
    s.flush()
    for name in ["Python", "SQL", "React", "C++"]:
        s.add(Skill(student_id=users[0].id, name=name))
    companies = [Company(name=n, sector=sector) for n, sector in COMPANIES]
    s.add_all(companies)
    s.flush()
    for j, title in enumerate(JOBS):
        c = companies[j % 15]
        deadline = at + timedelta(
            days=[2, 4, 5, 8, 10, 11, 14, 15, 18, 19, 20, 21, 23, 24, 26, 30][j]
            if j < 16
            else -15 * (j - 15)
        )
        d = Drive(
            company_id=c.id,
            title=title,
            location=["Bengaluru", "Hyderabad", "Remote", "Pune"][j % 4],
            package=[18, 14, 12, 16.5, 10, 24, 9, 20, 12.5, 15, 8, 11, 7.5, 16, 22][
                j % 15
            ],
            deadline=deadline,
            description=f"Join the {c.name} team as a {title.lower()}. Work on {c.sector.lower()} projects with a dedicated mentor. The selection process includes an assessment and two interviews.",
        )
        s.add(d)
        s.flush()
        branches = (
            BRANCHES[3:]
            if j in (6, 10, 13)
            else BRANCHES[:4]
            if j % 3 == 0
            else BRANCHES
        )
        grad = year - 1 if j == 12 else year
        gpa = 9 if j == 5 else [7, 6.5, 7.5, 8][j % 4]
        s.add(Rule(drive_id=d.id, min_cgpa=gpa, max_backlogs=j % 2, grad_year=grad))
        s.add_all(Branch(drive_id=d.id, branch=b) for b in branches)
        if j in [1, 2, 8, 9]:
            s.add(Saved(student_id=users[0].id, drive_id=d.id))
        for i, st in enumerate(profiles[:56]):
            mine = {3: 1, 7: 2, 16: 4, 17: 5, 18: 7, 19: 6}
            if i == 0:
                if j not in mine:
                    continue
                stage = mine[j]
            else:
                if (
                    st.branch not in branches
                    or st.cgpa < gpa
                    or grad != year
                    or st.backlogs > j % 2
                    or (i * 7 + j * 3) % 11 > 3 + j % 5
                ):
                    continue
                stage = (i + j) % 4 if j < 16 else [4, 5, 6, 7, 6, 7][(i * 3 + j) % 6]
            start = min(at, deadline) - timedelta(days=(i + j) % 9 + 2)
            end = stage if stage < 7 else 2 + (i + j) % 4
            path = STAGES[: end + 1] + (["Rejected"] if stage == 7 else [])
            app = Application(
                student_id=st.id,
                drive_id=d.id,
                status=STAGES[stage],
                applied_at=start,
                published_at=start + timedelta(hours=24) if stage >= 6 else None,
            )
            s.add(app)
            s.flush()
            for step, status in enumerate(path):
                s.add(
                    History(
                        application_id=app.id,
                        status=status,
                        at=start + timedelta(hours=3 * step),
                    )
                )
            if app.status in INTERVIEW_ROUNDS:
                starts = (at + timedelta(days=1 + (i + j) % 8)).replace(
                    hour=5 + i % 6, minute=0, second=0, microsecond=0
                )
                s.add(
                    Interview(
                        application_id=app.id,
                        round=app.status,
                        starts=starts,
                        venue=f"Career centre · Room {101 + j}",
                    )
                )
    s.add_all(
        [
            Notice(
                user_id=users[0].id,
                message="Your technical interview is scheduled. Open Interviews for directions.",
            ),
            Notice(
                user_id=users[0].id,
                message="Applications are open for Backend Engineer at Orbitline.",
            ),
            Notice(
                user_id=admin.id,
                message="Four academic profiles are waiting for verification.",
            ),
            Audit(officer_id=admin.id, action="Initialized fictional campus data"),
        ]
    )
    s.commit()
    print("Seeded 60 students, 15 companies and 24 drives.")


if __name__ == "__main__":
    if not settings.demo_mode:
        raise SystemExit("Enable DEMO_MODE only in a local demo database.")
    with SessionLocal() as session:
        seed(session)
