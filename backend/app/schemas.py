from decimal import Decimal

from pydantic import (
    AwareDatetime,
    BaseModel,
    ConfigDict,
    EmailStr,
    Field,
    field_validator,
)

from .rules import BRANCHES, STAGES


class Input(BaseModel):
    model_config = ConfigDict(extra="forbid")

    @field_validator("*", mode="before")
    @classmethod
    def trim(cls, v, info):
        if isinstance(v, str) and info.field_name != "password":
            return v.strip()
        return v


def branches(values):
    if not set(values).issubset(BRANCHES):
        raise ValueError("Choose a branch from the list.")
    return list(dict.fromkeys(values))


class Login(Input):
    email: EmailStr
    password: str = Field(min_length=1, max_length=128)


class Profile(Input):
    name: str = Field(min_length=2, max_length=80)
    university: str = Field(min_length=2, max_length=120)
    degree: str = Field(min_length=2, max_length=50)
    branch: str
    grad_year: int = Field(ge=2000, le=2100)
    cgpa: Decimal = Field(ge=0, le=10, decimal_places=2)
    backlogs: int = Field(ge=0, le=99)
    skills: list[str] = Field(default_factory=list, max_length=25)

    @field_validator("branch")
    @classmethod
    def valid_branch(cls, v):
        return branches([v])[0]

    @field_validator("skills")
    @classmethod
    def valid_skills(cls, v):
        if any(not 1 <= len(x.strip()) <= 48 for x in v):
            raise ValueError("Use skills with 1 to 48 characters.")
        return list(dict.fromkeys(s.strip() for s in v))


class NewAccount(Login):
    @field_validator("password")
    @classmethod
    def strong(cls, v):
        if (
            len(v) < 12
            or not any(c.isalpha() for c in v)
            or not any(c.isdigit() for c in v)
        ):
            raise ValueError(
                "Use at least 12 characters including a letter and a number."
            )
        return v


class Register(Profile, NewAccount):
    """Only public profile and account fields can be submitted."""


class CompanyInput(Input):
    name: str = Field(min_length=2, max_length=80)
    sector: str = Field(min_length=2, max_length=80)


class Opening(Input):
    company_id: int = Field(gt=0)
    title: str = Field(min_length=2, max_length=110)
    location: str = Field(min_length=2, max_length=80)
    description: str = Field(min_length=10, max_length=4000)
    package: Decimal = Field(gt=0, le=99999, decimal_places=2)
    deadline: AwareDatetime
    min_cgpa: Decimal = Field(ge=0, le=10, decimal_places=2)
    max_backlogs: int = Field(ge=0, le=99)
    grad_year: int = Field(ge=2000, le=2100)
    branches: list[str] = Field(min_length=1, max_length=32)

    @field_validator("branches")
    @classmethod
    def valid(cls, v):
        return branches(v)


class Move(Input):
    status: str

    @field_validator("status")
    @classmethod
    def valid(cls, v):
        if v not in STAGES:
            raise ValueError("Unknown stage.")
        return v


class AcademicReview(Input):
    university: str
    degree: str
    branch: str
    cgpa: Decimal
    grad_year: int
    backlogs: int


class Slot(Input):
    expected_round: str | None = None
    previous_start: AwareDatetime | None = None
    previous_venue: str | None = None
    starts: AwareDatetime
    venue: str = Field(min_length=2, max_length=160)
