"""FastAPI entry point for readiness and same-origin web delivery."""

import re
from collections.abc import AsyncIterator
from contextlib import asynccontextmanager
from email.message import Message
from pathlib import Path, PurePosixPath
from typing import Annotated, Literal
from urllib.request import parse_http_list

from fastapi import Depends, FastAPI, Request, Response
from fastapi.responses import FileResponse
from pydantic import BaseModel
from starlette.concurrency import run_in_threadpool
from starlette.types import Receive, Scope, Send

from api.config import Settings
from api.db import Database, DatabaseUnavailable, get_database
from api.errors import error_responses, register_error_handling

_FRONTEND_DIST = Path(__file__).resolve().parents[2] / "frontend" / "dist"
_RESERVED_PREFIXES = {"api", "auth", "docs", "redoc", "openapi.json"}
_HTML_RANGES = {"*/*": 0, "text/*": 1, "text/html": 2}
_QUALITY_VALUE = re.compile(r"(?:0(?:\.[0-9]{0,3})?|1(?:\.0{0,3})?)")


class HealthResponse(BaseModel):
    """Minimal public readiness information for platform monitors."""

    status: Literal["ok"]


def _accepts_html(accepts: str) -> bool:
    best_match = (-1, -1, 0.0)
    for media_range in parse_http_list(accepts):
        media_type = media_range.partition(";")[0].strip().lower()
        specificity = _HTML_RANGES.get(media_type)
        if specificity is None:
            continue
        header = Message()
        header["Content-Type"] = media_range
        parameters = header.get_params()[1:]
        quality = 1.0
        match_params = set()
        for name, value in parameters:
            if name == "q":
                quality = (
                    float(value)
                    if isinstance(value, str)
                    and _QUALITY_VALUE.fullmatch(value)
                    else 0.0
                )
                break
            if isinstance(value, str):
                value = value.lower()
            match_params.add((name, value))
        if match_params <= {("charset", "utf-8")}:
            best_match = max(
                best_match, (specificity, len(match_params), quality),
            )
    return best_match[2] > 0


def _ui_file(dist: Path, path: str, accepts: str) -> Path | None:
    parts = path.strip("/").split("/")
    if (
        parts[0].lower() in _RESERVED_PREFIXES
        or "\\" in path
        or "\x00" in path
        or any(part.startswith(".") for part in parts)
    ):
        return None
    candidate = dist.joinpath(*parts).resolve()
    if not candidate.is_relative_to(dist):
        return None
    if candidate.is_file():
        return candidate
    if (
        parts[0] == "assets"
        or PurePosixPath(path).suffix
        or not _accepts_html(accepts)
    ):
        return None
    index = (dist / "index.html").resolve()
    return index if index.is_relative_to(dist) and index.is_file() else None


def create_app(
    settings: Settings | None = None,
    frontend_dist: Path = _FRONTEND_DIST,
) -> FastAPI:
    """Build an application with an independent pool and UI directory."""
    settings = settings if settings is not None else Settings()
    dist = frontend_dist.resolve()
    docs_enabled = (
        settings.app_environment == "local" and settings.enable_api_docs
    )

    @asynccontextmanager
    async def lifespan(instance: FastAPI) -> AsyncIterator[None]:
        database = Database(settings)
        instance.state.database = database
        try:
            yield
        finally:
            await database.close()

    application = FastAPI(
        title="Work Management Pilot API",
        lifespan=lifespan,
        openapi_url="/openapi.json" if docs_enabled else None,
        docs_url="/docs" if docs_enabled else None,
        redoc_url=None,
        redirect_slashes=False,
    )
    application.state.settings = settings
    register_error_handling(application)

    @application.get(
        "/api/health",
        response_model=HealthResponse,
        status_code=200,
        summary="Check service readiness",
        description="Returns 503 when PostgreSQL is not ready.",
        tags=["Operations"],
        responses=error_responses(503),
    )
    async def health(
        database: Annotated[Database, Depends(get_database)],
        response: Response,
    ) -> HealthResponse:
        if not await database.ready():
            raise DatabaseUnavailable
        response.headers["Cache-Control"] = "no-store"
        return HealthResponse(status="ok")

    async def unmatched_route(
        scope: Scope, receive: Receive, send: Send,
    ) -> None:
        if scope["type"] == "http" and scope["method"] in {"GET", "HEAD"}:
            request = Request(scope)
            file = await run_in_threadpool(
                _ui_file,
                dist,
                scope["path"],
                ",".join(request.headers.getlist("accept") or ["*/*"]),
            )
            if file is not None:
                await FileResponse(file)(scope, receive, send)
                return
        await default_route(scope, receive, send)

    default_route = application.router.default
    application.router.default = unmatched_route
    return application


app = create_app()
