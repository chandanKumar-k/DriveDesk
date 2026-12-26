import io
from concurrent.futures import ThreadPoolExecutor
from datetime import timedelta
from threading import Barrier

from app.main import app
from app.models import now
from conftest import login
from fastapi.testclient import TestClient
from pypdf import PdfWriter


def desk(c):
    return c.get("/api/desk").json()


def sample():
    return dict(
        name="Test Student",
        university="Test College",
        degree="BTech",
        grad_year=now().year + 2,
        branch="CSE",
        cgpa=8.5,
        backlogs=0,
        skills=["SQL"],
    )


def test_signup_and_academic_changes(client):
    body = dict(**sample(), email="testuser@demo.example", password="LongPassword12!")
    assert (
        client.post("/api/register", json={**body, "officer": True}).status_code == 422
    )
    assert (
        client.post("/api/register", json={**body, "password": "weak"}).status_code
        == 422
    )
    r = client.post("/api/register", json=body)
    assert r.status_code == 201 and not r.json()["officer"]
    uid = r.json()["id"]
    assert "HttpOnly" in r.headers["set-cookie"]
    assert client.post("/api/register", json=body).status_code == 409
    assert client.post("/api/drives/1/apply").status_code == 422
    assert (
        client.put("/api/profile", json={**sample(), "verified": True}).status_code
        == 422
    )
    with TestClient(app, headers={"X-DriveDesk": "1"}) as admin:
        login(admin, "officer")
        assert admin.post(f"/api/students/{uid}/verify").is_success
    assert client.put("/api/profile", json={**sample(), "cgpa": 9}).json() == {
        "verified": False
    }


def test_visibility_and_permissions(student):
    data = desk(student)
    assert len(data["students"]) == 1 and not data["logs"]
    assert all(a["student_id"] == data["user"]["id"] for a in data["applications"])
    assert student.get("/api/students/3/resume").status_code == 403
    assert student.post("/api/students/3/verify").status_code == 403
    assert student.get("/api/drives/1/export").status_code == 403
    assert student.delete("/api/drives/1").status_code == 403
    assert (
        student.post(
            "/api/applications/1/stage", json={"status": "Rejected"}
        ).status_code
        == 403
    )


def test_unauthorized_and_logout(client):
    assert client.get("/api/desk").status_code == 401
    assert (
        client.post("/api/login", headers={"X-DriveDesk": "0"}, json={}).status_code
        == 403
    )
    login(client, "student")
    cookie = client.cookies.get("dd_session")
    assert client.post("/api/logout").is_success
    client.cookies.set("dd_session", cookie)
    assert client.get("/api/desk").status_code == 401
    client.cookies.set("dd_session", "invalid.jwt.test")
    assert client.get("/api/desk").status_code == 401


def test_rate_limit(client):
    payload = {"email": "nonexistent@demo.example", "password": "invalid"}
    for _ in range(6):
        assert client.post("/api/login", json=payload).status_code == 401
    assert client.post("/api/login", json=payload).status_code == 429


def test_concurrent_apply(student):
    barrier = Barrier(2)

    def send(_):
        with TestClient(app, headers={"X-DriveDesk": "1"}) as c:
            c.cookies.update(student.cookies)
            barrier.wait(timeout=10)
            return c.post("/api/drives/1/apply").status_code

    with ThreadPoolExecutor(max_workers=2) as pool:
        assert sorted(pool.map(send, [1, 2])) == [201, 409]
    assert sum(a["drive_id"] == 1 for a in desk(student)["applications"]) == 1


def test_cannot_bypass_rules(student):
    for i, word in [(6, "CGPA"), (7, "branches"), (13, "Graduation"), (17, "deadline")]:
        r = student.post(f"/api/drives/{i}/apply", json={"cgpa": 10, "verified": True})
        assert r.status_code == 422 and word in r.text


def test_resume(student):
    path = "/api/resume"
    header = {"content-type": "application/pdf"}
    assert student.put(path, content=b"fake", headers=header).status_code == 422
    assert student.put(path, content=b"X" * 2100000, headers=header).status_code == 413
    assert student.put(path, content=b"fake").status_code == 415
    doc = PdfWriter()
    doc.add_blank_page(width=100, height=100)
    out = io.BytesIO()
    doc.write(out)
    assert student.put(path, headers=header, content=out.getvalue()).is_success
    assert student.get("/api/students/2/resume").content == out.getvalue()


def test_decision_visibility_and_audit(officer):
    with TestClient(app, headers={"X-DriveDesk": "1"}) as c:
        login(c, "student")
        a = next(a for a in desk(c)["applications"] if a["drive_id"] == 4)
        url = "/api/applications/" + str(a["id"])
        assert (
            officer.post(url + "/stage", json={"status": "Selected"}).status_code == 409
        )
        assert officer.post(url + "/publish").status_code == 409
        assert officer.post(url + "/stage", json={"status": "Rejected"}).is_success

        def result():
            return next(
                item for item in desk(c)["applications"] if item["id"] == a["id"]
            )

        assert result()["status"] == result()["history"][-1]["status"] == "Under review"
        assert officer.post(url + "/publish").is_success
        assert result()["status"] == "Rejected"
        assert officer.post(url + "/publish").status_code == 409
        assert "Published result" in desk(officer)["logs"][0]["action"]


def test_interviews_and_exports(officer):
    a = next(
        x for x in desk(officer)["applications"] if x["status"] == "Technical interview"
    )
    url = f"/api/applications/{a['id']}/interview"
    for days, code in [(-1, 422), (2, 200)]:
        r = officer.put(
            url,
            json={
                "starts": (now() + timedelta(days=days)).isoformat(),
                "venue": "Library",
            },
        )
        assert r.status_code == code
    assert "CGPA" in officer.get("/api/drives/1/export").text
    assert officer.delete("/api/drives/4").status_code == 409


def test_operator_provisioning(client):
    import pytest
    from create_officer import OfficerInput, create
    from pydantic import ValidationError

    with pytest.raises(ValidationError):
        OfficerInput(name="Coordinator", email="staff@demo.example", password="bad")
    secret = "Example-password22"
    email = "staff@demo.example"
    create(OfficerInput(name="Coordinator", email=email, password=secret))
    r = client.post("/api/login", json={"email": email, "password": secret})
    assert r.status_code == 200 and r.json()["officer"]
    assert client.get("/api/drives/1/export").is_success
    assert client.post("/api/drives/1/apply").status_code == 403


def test_student_file_ownership(student):
    pdf = PdfWriter()
    pdf.add_blank_page(width=100, height=100)
    f = io.BytesIO()
    pdf.write(f)
    assert student.put(
        "/api/resume", headers={"Content-Type": "application/pdf"}, content=f.getvalue()
    ).is_success
    path = f"/api/students/{desk(student)['user']['id']}/resume"
    with TestClient(app, headers={"X-DriveDesk": "1"}) as other:
        assert other.get(path).status_code == 401
        assert other.post(
            "/api/register",
            json={
                **sample(),
                "email": "second@demo.example",
                "password": "Example-password22",
            },
        ).is_success
        assert other.get(path).status_code == 403
        assert len(desk(other)["students"]) == 1
        assert not desk(other)["applications"]
        login(other, "officer")
        resp = other.get(path)
        assert (
            resp.content == f.getvalue()
            and "attachment" in resp.headers["content-disposition"]
        )


def test_api_contract_and_origin_guard(client):
    routes = client.get("/openapi.json").json()["paths"]
    assert routes["/api/desk"]["get"]["security"] == [{"session": []}]
    assert routes["/api/login"]["post"]["parameters"][0]["name"] == "X-DriveDesk"
    assert (
        client.post(
            "/api/login", headers={"Sec-Fetch-Site": "cross-site"}, json={}
        ).status_code
        == 403
    )
    assert client.get("/api/health").json() == {"status": "ok"}
