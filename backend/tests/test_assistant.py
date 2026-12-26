from datetime import timedelta

import httpx
from app.database import settings
from app.models import now


def test_draft_rejects_anonymous(client):
    response = client.post("/api/assistant/draft", json={"text": "Hello"})
    assert response.status_code == 401


def test_student_cannot_draft_or_verify(student):
    assert (
        student.post("/api/assistant/draft", json={"text": "Hello"}).status_code == 403
    )
    assert student.post("/api/students/58/verify").status_code == 403


def test_disabled_and_invalid_prompts(officer, monkeypatch):
    monkeypatch.setattr(settings, "ollama_model", "")
    assert (
        officer.post("/api/assistant/draft", json={"text": "Hello"}).status_code == 503
    )
    for data in (
        {"text": " "},
        {"text": "X" * 1201},
        {"text": "Hello", "tool": "verify"},
    ):
        assert officer.post("/api/assistant/draft", json=data).status_code == 422


def test_optional_local_writing_only(officer, monkeypatch):
    monkeypatch.setattr(settings, "ollama_model", "test-local")
    from app import assistant

    factory = httpx.Client
    replies = [{"message": {"content": " Hello [student]! "}}, {"error": "unavailable"}]

    def receive(request):
        import json

        assert str(request.url) == "http://127.0.0.1:11434/api/chat"
        body = json.loads(request.content)
        assert body["model"] == "test-local"
        assert len(body["messages"]) == 2
        assert "tools" not in body and "cookie" not in request.headers
        assert body["messages"][1] == {"role": "user", "content": "Draft a reminder"}
        return httpx.Response(200, json=replies.pop(0))

    monkeypatch.setattr(
        assistant.httpx,
        "Client",
        lambda **kw: factory(transport=httpx.MockTransport(receive), **kw),
    )
    prompt = {"text": "Draft a reminder"}
    assert officer.post("/api/assistant/draft", json=prompt).json() == {
        "text": "Hello [student]!"
    }
    assert officer.post("/api/assistant/draft", json=prompt).status_code == 503


def test_stale_profile_confirmation(officer):
    p = next(
        s for s in officer.get("/api/desk").json()["students"] if not s["verified"]
    )
    reviewed = {
        k: p[k]
        for k in ("degree", "cgpa", "branch", "university", "grad_year", "backlogs")
    }
    reviewed["cgpa"] = abs(p["cgpa"] - 1)
    r = officer.post(f"/api/students/{p['id']}/verify", json=reviewed)
    assert r.status_code == 409 and "details changed" in r.text
    assert not next(
        s for s in officer.get("/api/desk").json()["students"] if s["id"] == p["id"]
    )["verified"]


def test_stale_interview_confirmation(officer):
    d = officer.get("/api/desk").json()
    active = {e["id"]: e["status"] for e in d["applications"]}
    slot = next(s for s in d["interviews"] if active[s["application_id"]] == s["round"])
    key = slot["application_id"]
    data = {
        "starts": (now() + timedelta(days=2)).isoformat(),
        "venue": "Room A",
        "previous_venue": "Obsolete",
        "previous_start": slot["starts"],
        "expected_round": slot["round"],
    }
    r = officer.put(f"/api/applications/{key}/interview", json=data)
    assert r.status_code == 409 and "details changed" in r.text
