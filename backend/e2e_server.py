"""Launch a disposable, seeded PG schema for Playwright against the production bundle."""

import os
from pathlib import Path
from uuid import uuid4

import uvicorn
from alembic import command
from alembic.config import Config
from dotenv import load_dotenv
from sqlalchemy import create_engine, text
from sqlalchemy.engine import make_url


def main():
    load_dotenv()
    if not Path("../frontend/dist/index.html").exists():
        raise RuntimeError("Run npm run build in frontend first")
    url = make_url(os.environ["TEST_DATABASE_URL"])
    if (
        not url.database.endswith("_test")
        or url.database == make_url(os.environ["DATABASE_URL"]).database
    ):
        raise RuntimeError("Use a separate test database ending with _test")
    schema = "e2e_" + uuid4().hex
    os.environ.update(
        DATABASE_URL=url.update_query_dict(
            {"options": f"-csearch_path={schema}"}
        ).render_as_string(hide_password=False),
        DEMO_MODE="true",
        COOKIE_SECURE="false",
    )
    from app.database import SessionLocal, engine
    from app.seed import seed

    root = create_engine(url)
    with root.begin() as c:
        c.execute(text(f"CREATE SCHEMA {schema}"))
    try:
        command.upgrade(Config("alembic.ini"), "head")
        with SessionLocal() as s:
            seed(s)
        uvicorn.run(
            "app.main:app",
            host="127.0.0.1",
            port=8765,
            access_log=False,
            log_level="warning",
        )
    finally:
        engine.dispose()
        with root.begin() as c:
            c.execute(text(f"DROP SCHEMA {schema} CASCADE"))
        root.dispose()


if __name__ == "__main__":
    main()
