"""The same eligibility decision powers the dashboard and the write endpoint."""

STAGES = [
    "Applied",
    "Under review",
    "Shortlisted",
    "Online assessment",
    "Technical interview",
    "HR interview",
    "Selected",
    "Rejected",
]
FINAL = set(STAGES[-2:])
INTERVIEW_ROUNDS = set(STAGES[4:6])
BRANCHES = [
    "CSE",
    "ECE",
    "ISE",
    "AIML",
    "EEE",
    "ME",
    "CE",
    "IT",
    "DS",
    "BBA",
    "MBA",
    "MCA",
]


def allowed_next(stage):
    if stage in FINAL:
        return []
    return [STAGES[STAGES.index(stage) + 1], "Rejected"]


def reasons(student, drive, rule, branches, at):
    failures = []
    if not student.verified:
        failures.append("Your academic details need officer verification.")
    if student.cgpa < rule.min_cgpa:
        failures.append(
            f"Minimum CGPA is {rule.min_cgpa:.2f}. Your CGPA is {student.cgpa:.2f}."
        )
    if student.branch not in branches:
        failures.append(
            f"{student.branch} is outside the eligible branches ({', '.join(sorted(branches))})."
        )
    if student.grad_year != rule.grad_year:
        failures.append(
            f"Graduation year must be {rule.grad_year}. Your year is {student.grad_year}."
        )
    if student.backlogs > rule.max_backlogs:
        failures.append(
            f"At most {rule.max_backlogs} active backlogs allowed. You have {student.backlogs}."
        )
    if at >= drive.deadline:
        failures.append("The application deadline has passed.")
    return failures
