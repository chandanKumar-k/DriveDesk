"""Provision a new placement officer locally. This command is never exposed via HTTP."""

from getpass import getpass

from app.auth import passwords
from app.database import SessionLocal
from app.models import User
from app.schemas import NewAccount
from pydantic import Field, ValidationError
from sqlalchemy.exc import IntegrityError


class OfficerInput(NewAccount):
    name: str = Field(min_length=2, max_length=80)


def create(data):
    with SessionLocal() as s:
        user = User(
            name=data.name,
            email=data.email.lower(),
            officer=True,
            password_hash=passwords.hash(data.password),
        )
        s.add(user)
        s.commit()


if __name__ == "__main__":
    try:
        data = OfficerInput(
            name=input("Officer name "),
            email=input("Officer email "),
            password=getpass(
                "Password (at least 12 characters with a letter and number) "
            ),
        )
        if getpass("Confirm password ") != data.password:
            raise SystemExit("Passwords did not match.")
        create(data)
    except IntegrityError:
        raise SystemExit(
            "Cannot create officer. Check whether that email is already registered."
        ) from None
    except ValidationError:
        raise SystemExit("Check your name, email and password length.") from None
    except ValueError as exc:
        raise SystemExit(str(exc)) from None
    print("Officer account created.")
