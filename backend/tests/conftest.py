"""One unique PostgreSQL schema per run, on a separate test database only."""

import os
from pathlib import Path
from uuid import uuid4

import pytest
from alembic import command
from alembic.config import Config
from dotenv import load_dotenv
from sqlalchemy import create_engine, text
from sqlalchemy.engine import make_url

load_dotenv(Path(__file__).parents[1] / ".env")
url = make_url(os.environ["TEST_DATABASE_URL"])
if (
    not url.database.endswith("_test")
    or url.database == make_url(os.environ["DATABASE_URL"]).database
):
    raise RuntimeError("Use a separate disposable database ending in _test")
schema = "run_" + uuid4().hex
os.environ["DATABASE_URL"] = url.update_query_dict(
    {"options": f"-csearch_path={schema}"}
).render_as_string(hide_password=False)
os.environ["COOKIE_SECURE"] = "false"
os.environ["DEMO_MODE"] = "true"


@pytest.fixture(scope="session", autouse=True)
def install():
    from app.database import SessionLocal, engine
    from app.seed import seed

    root = create_engine(url)
    with root.begin() as c:
        c.execute(text(f"CREATE SCHEMA {schema}"))
    try:
        cfg = Config("alembic.ini")
        command.upgrade(cfg, "head")
        command.downgrade(cfg, "base")
        command.upgrade(cfg, "head")
        command.check(cfg)
        with SessionLocal() as s:
            seed(s)
        yield
    finally:
        engine.dispose()
        with root.begin() as c:
            c.execute(text(f"DROP SCHEMA {schema} CASCADE"))
        root.dispose()


@pytest.fixture
def client():
    from app.main import app
    from fastapi.testclient import TestClient

    with TestClient(app, headers={"X-DriveDesk": "1"}) as c:
        yield c


def login(c, role):
    r = c.post(
        "/api/login",
        json={"email": role + "@demo.example", "password": role.title() + "Demo!26"},
    )
    assert r.status_code == 200, r.text
    return c


@pytest.fixture
def student(client):
    return login(client, "student")


@pytest.fixture
def officer(client):
    return login(client, "officer")
