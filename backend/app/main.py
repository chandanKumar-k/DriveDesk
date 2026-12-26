from pathlib import Path

from fastapi import FastAPI, Request
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse
from fastapi.staticfiles import StaticFiles
from sqlalchemy import text
from sqlalchemy.exc import IntegrityError

from . import assistant, auth, operations, workspace
from .database import engine

app = FastAPI(
    title="DriveDesk",
    version="1.0.0",
    description="Same-origin API. Include X-DriveDesk: 1 on writes and retain the session cookie.",
)


@app.middleware("http")
async def protect(request: Request, call_next):
    if request.method not in {"GET", "HEAD", "OPTIONS"} and (
        request.headers.get("x-drivedesk") != "1"
        or request.headers.get("sec-fetch-site") == "cross-site"
    ):
        return JSONResponse({"detail": "Missing same-origin request header."}, 403)
    response = await call_next(request)
    response.headers["X-Content-Type-Options"] = "nosniff"
    response.headers["X-Frame-Options"] = "DENY"
    response.headers["Referrer-Policy"] = "same-origin"
    if request.url.path.startswith("/api"):
        response.headers["Cache-Control"] = "no-store"
    return response


@app.exception_handler(RequestValidationError)
async def validation(request, exc):
    error = exc.errors()[0]
    field = str(error["loc"][-1]).replace("_", " ").capitalize()
    return JSONResponse({"detail": field + " · " + error["msg"]}, 422)


@app.exception_handler(IntegrityError)
async def conflict(request, exc):
    return JSONResponse(
        {"detail": "Duplicate or referenced record. Review your changes."}, 409
    )


@app.get("/api/health")
def health():
    with engine.connect() as c:
        c.execute(text("select 1 from users limit 1"))
    return {"status": "ok"}


app.include_router(auth.router)
app.include_router(assistant.router)
app.include_router(workspace.router)
app.include_router(operations.router)
dist = Path(__file__).resolve().parents[2] / "frontend" / "dist"
if dist.is_dir():
    app.mount("/", StaticFiles(directory=dist, html=True), name="web")


def contract():
    """Document the same-origin guard and the HttpOnly cookie in the interactive API."""
    from fastapi.openapi.utils import get_openapi

    if app.openapi_schema:
        return app.openapi_schema
    schema = get_openapi(
        title=app.title,
        description=app.description,
        version=app.version,
        routes=app.routes,
    )
    schema["components"]["securitySchemes"] = {
        "session": {
            "type": "apiKey",
            "in": "cookie",
            "name": auth.COOKIE,
            "description": "Sign in via /api/login. The same-origin browser sends this HttpOnly cookie.",
        }
    }
    public = {"/api/register", "/api/login", "/api/health", "/api/config"}
    for path, methods in schema["paths"].items():
        for method, operation in methods.items():
            if path not in public:
                operation["security"] = [{"session": []}]
            if method in ("post", "put", "delete"):
                operation.setdefault("parameters", []).append(
                    {
                        "in": "header",
                        "name": "X-DriveDesk",
                        "required": True,
                        "schema": {"type": "string", "default": "1", "enum": ["1"]},
                    }
                )
    app.openapi_schema = schema
    return schema


app.openapi = contract
