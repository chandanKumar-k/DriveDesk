"""Create an isolated local demo on first use. Never reset existing databases."""

import os
import secrets
from getpass import getpass
from pathlib import Path

import psycopg
from alembic import command
from alembic.config import Config
from psycopg import sql


def provision(connection, path, port):
    # A private random suffix avoids collisions with previous copies of this project.
    role = "drivedesk_" + secrets.token_hex(4)
    password = secrets.token_urlsafe(32)
    connection.execute(
        sql.SQL(
            "CREATE ROLE {} LOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE PASSWORD {}"
        ).format(sql.Identifier(role), sql.Literal(password))
    )
    for db in [role, role + "_test"]:
        connection.execute(
            sql.SQL("CREATE DATABASE {} OWNER {}").format(
                sql.Identifier(db), sql.Identifier(role)
            )
        )
    url = f"postgresql+psycopg://{role}:{password}@127.0.0.1:{port}/{role}"
    fd = os.open(path, os.O_CREAT | os.O_EXCL | os.O_WRONLY, 0o600)
    with os.fdopen(fd, "w", encoding="utf-8") as f:
        f.write(
            f"DATABASE_URL={url}\nTEST_DATABASE_URL={url}_test\nJWT_SECRET={secrets.token_urlsafe(48)}\nCOOKIE_SECURE=false\nDEMO_MODE=true\n"
        )
    print(
        f"Created {role} and {role}_test. Connection details are private in backend/.env."
    )


def main():
    if any(
        os.getenv(k)
        for k in ("DATABASE_URL", "JWT_SECRET", "DEMO_MODE", "COOKIE_SECURE")
    ):
        raise SystemExit(
            "Environment settings would override backend/.env. Use a fresh terminal or the manual setup in README.md."
        )
    path = Path(".env")
    if not path.exists():
        print(
            "First run creates two new databases and a restricted login in your local PostgreSQL server."
        )
        port = int(input("Local PostgreSQL port [5432] ").strip() or "5432")
        admin = input("Local administrator name [postgres] ").strip() or "postgres"
        try:
            with psycopg.connect(
                host="127.0.0.1",
                port=port,
                dbname="postgres",
                user=admin,
                password=getpass(
                    "PostgreSQL administrator password (hidden, never saved) "
                ),
                autocommit=True,
                connect_timeout=5,
            ) as conn:
                provision(conn, path, port)
        except psycopg.Error as e:
            raise SystemExit(
                f"Could not prepare PostgreSQL. Check the service, port, administrator and permissions. {e}"
            ) from None
    from app.database import SessionLocal, settings
    from sqlalchemy.engine import make_url

    if make_url(settings.database_url).host not in ("127.0.0.1", "localhost", "::1"):
        raise SystemExit("This helper supports local databases only.")
    command.upgrade(Config("alembic.ini"), "head")
    if settings.demo_mode:
        from app.seed import seed

        with SessionLocal() as s:
            seed(s)


if __name__ == "__main__":
    main()
