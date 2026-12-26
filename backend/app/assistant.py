"""Optional free-form writing. This adapter has no database tools or write capability."""

import httpx
from fastapi import APIRouter, Depends, HTTPException
from pydantic import Field

from .auth import officer
from .database import settings
from .schemas import Input

router = APIRouter(prefix="/api/assistant", tags=["Officer assistant"])


class Question(Input):
    text: str = Field(min_length=1, max_length=1200)


@router.post("/draft", dependencies=[Depends(officer)])
def draft(question: Question):
    if not settings.ollama_model:
        raise HTTPException(
            503,
            "Local writing is disabled. Set OLLAMA_MODEL to an installed model and restart DriveDesk.",
        )
    prompt = (
        "You are Pia, a campus placement office writing assistant. Write a concise draft or explanation. "
        "You cannot see records, run commands, contact anyone or update the database. Never claim to have "
        "done so. Leave missing facts in brackets. Do not rank or make decisions about candidates."
    )
    try:
        with httpx.Client(
            timeout=55, trust_env=False, follow_redirects=False
        ) as client:
            response = client.post(
                "http://127.0.0.1:11434/api/chat",
                json={
                    "model": settings.ollama_model,
                    "stream": False,
                    "messages": [
                        {"role": "system", "content": prompt},
                        {"role": "user", "content": question.text},
                    ],
                    "options": {"temperature": 0.3, "num_predict": 400},
                },
            )
            response.raise_for_status()
            reply = response.json()["message"]["content"]
            if not isinstance(reply, str) or not reply.strip():
                raise ValueError("No text")
            return {"text": reply.strip()[:4000]}
    except (httpx.HTTPError, KeyError, ValueError, TypeError):
        raise HTTPException(
            503,
            "Pia could not reach the local model. Start Ollama and check the model name. Placement tools are still available.",
        ) from None
