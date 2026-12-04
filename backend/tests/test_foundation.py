"""Exercise the public readiness contract and calendar rules."""

import json
import logging
from datetime import UTC, date, datetime
from pathlib import Path
from typing import Annotated
from unittest import TestCase
from uuid import UUID

import pytest
from fastapi import Depends, HTTPException
from httpx import ASGITransport, AsyncClient
from pydantic import BaseModel, ValidationError

from api.config import Settings
from api.db import Database, get_database
from api.main import create_app
from api.progress import Quarter, is_overdue, local_today, summarize

check = TestCase()


# Run e8c1b0c64cc147a8afe264d4a00a53d3 / TASK-001 / AC-001:
# Check readiness with and without PostgreSQL and correlate safe errors.
@pytest.mark.asyncio
async def test_health_contract(caplog: pytest.LogCaptureFixture) -> None:
    application = create_app(
        Settings(app_environment="local", database_url=None),
    )

    class ReadyDatabase:
        async def ready(self) -> bool:
            return True

    async def ready_database() -> ReadyDatabase:
        return ReadyDatabase()

    async with (
        application.router.lifespan_context(application),
        AsyncClient(
            transport=ASGITransport(app=application), base_url="http://test",
        ) as client,
    ):
        degraded = await client.get("/api/health")
        check.assertEqual(degraded.status_code, 503)
        check.assertEqual(degraded.json(), {
            "code": "service_unavailable",
            "message": "The service is temporarily unavailable.",
            "requestId": degraded.headers["X-Request-ID"],
        })
        check.assertEqual(UUID(degraded.headers["X-Request-ID"]).version, 4)
        request_id = degraded.json()["requestId"]
        check.assertTrue(any(
            json.loads(record.message)["requestId"] == request_id
            for record in caplog.records
            if record.name == "uvicorn.error.pilot.requests"
        ))

        application.dependency_overrides[get_database] = ready_database
        try:
            healthy = await client.get("/api/health")
        finally:
            application.dependency_overrides.clear()
        check.assertEqual(healthy.status_code, 200)
        check.assertEqual(healthy.json(), {"status": "ok"})
        check.assertNotEqual(healthy.headers["X-Request-ID"], request_id)


# Run e8c1b0c64cc147a8afe264d4a00a53d3 / TASK-001 / AC-001:
# Check SPA navigation, static assets, and reserved route isolation.
@pytest.mark.asyncio
async def test_spa_fallback(tmp_path: Path) -> None:
    index = "<main>SPA shell</main>"
    (tmp_path / "index.html").write_text(index, encoding="utf-8")
    (tmp_path / "assets").mkdir()
    (tmp_path / "assets" / "app.js").write_text("void 0;", encoding="utf-8")
    (tmp_path / "api").mkdir()
    (tmp_path / "api" / "secret.html").write_text(index, encoding="utf-8")
    application = create_app(
        Settings(app_environment="local", enable_api_docs=False), tmp_path,
    )

    async with AsyncClient(
        transport=ASGITransport(app=application), base_url="http://test",
        headers={"Accept": "text/html"},
    ) as client:
        check.assertEqual((await client.get("/")).text, index)
        check.assertEqual((await client.get("/work/quarter")).text, index)
        check.assertEqual((await client.get("/assets/app.js")).text, "void 0;")
        for accept, status_code in (
            ("text/html;q=0, text/*;q=1, */*;q=1", 404),
            ("text/*;q=0, */*;q=1", 404),
            ("application/x-text/html", 404),
            ("text/html; charset=utf-8; q=0, text/html;q=1", 404),
            ("text/html; charset=iso-8859-1", 404),
            ("TEXT/HTML;q=0.2, */*;q=0", 200),
            ("application/json, text/*;q=0.5", 200),
        ):
            response = await client.get(
                "/work/quarter", headers={"Accept": accept},
            )
            check.assertEqual(response.status_code, status_code, accept)
        for path in (
            "/api", "/api/unknown", "/api/secret.html", "/api%2Funknown",
            "/auth", "/auth/unknown", "/assets/missing.js", "/docs",
            "/openapi.json",
        ):
            response = await client.get(path)
            check.assertEqual(response.status_code, 404)
            check.assertEqual(response.json()["code"], "not_found")
            check.assertEqual(
                response.json()["requestId"], response.headers["X-Request-ID"],
            )
        response = await client.post("/work/quarter")
        check.assertEqual(response.status_code, 404)


# Run e8c1b0c64cc147a8afe264d4a00a53d3 / TASK-003 / AC-005:
# Verify same-origin UI/API delivery and redaction in collected logs.
@pytest.mark.asyncio
async def test_delivery_keeps_request_data_private(
    tmp_path: Path, caplog: pytest.LogCaptureFixture,
) -> None:
    shell = '<main id="root">Synthetic UI shell</main>'
    (tmp_path / "index.html").write_text(shell, encoding="utf-8")
    application = create_app(
        Settings(app_environment="local", database_url=None), tmp_path,
    )
    marker = "synthetic-private-request-marker"
    logger = "uvicorn.error.pilot.requests"

    with caplog.at_level(logging.INFO, logger=logger):
        async with (
            application.router.lifespan_context(application),
            AsyncClient(
                transport=ASGITransport(app=application),
                base_url="http://test",
                headers={"Authorization": f"Bearer {marker}"},
            ) as client,
        ):
            ui = await client.get("/", params={"value": marker})
            api = await client.get("/api/health", params={"value": marker})

    check.assertEqual(ui.status_code, 200)
    check.assertEqual(ui.text, shell)
    check.assertEqual(api.status_code, 503)
    check.assertEqual(api.json()["code"], "service_unavailable")
    check.assertEqual(api.json()["requestId"], api.headers["X-Request-ID"])
    check.assertNotIn(marker, api.text)
    check.assertNotIn(marker, caplog.text)
    check.assertEqual(
        [
            (event["requestId"], event["status"])
            for event in (
                json.loads(record.getMessage())
                for record in caplog.records if record.name == logger
            )
        ],
        [(ui.headers["X-Request-ID"], 200), (api.headers["X-Request-ID"], 503)],
    )


@pytest.mark.asyncio
async def test_errors_hide_payload_and_exception_details() -> None:
    application = create_app(
        Settings(app_environment="local", enable_api_docs=True),
    )

    class Payload(BaseModel):
        count: int

    @application.post("/api/example")
    async def example(payload: Payload) -> None:
        raise HTTPException(
            status_code=409, detail=f"Private: {payload.count}",
        )

    async with AsyncClient(
        transport=ASGITransport(app=application), base_url="http://test",
    ) as client:
        schema = (await client.get("/openapi.json")).json()
        responses = schema["paths"]["/api/example"]["post"]["responses"]
        validation_schema = responses["422"]["content"]["application/json"]
        check.assertEqual(validation_schema["schema"], {
            "$ref": "#/components/schemas/ErrorResponse",
        })
        error_schema = schema["components"]["schemas"]["ErrorResponse"]
        check.assertIn("requestId", error_schema["required"])
        invalid = await client.post(
            "/api/example", json={"count": "private"},
        )
        check.assertEqual(invalid.status_code, 422)
        check.assertEqual(invalid.json()["code"], "validation_error")
        check.assertEqual(
            invalid.json()["requestId"], invalid.headers["X-Request-ID"],
        )
        check.assertNotIn("private", invalid.text)

        conflict = await client.post("/api/example", json={"count": 123456})
        check.assertEqual(conflict.status_code, 409)
        check.assertEqual(conflict.json()["code"], "conflict")
        check.assertNotIn("123456", conflict.text)


@pytest.mark.asyncio
async def test_transaction_route_returns_shared_unavailable_error() -> None:
    application = create_app(
        Settings(database_url=None, app_environment="local"),
    )

    @application.get("/api/transaction")
    async def transaction_route(
        database: Annotated[Database, Depends(get_database)],
    ) -> None:
        async with database.transaction():
            return None

    async with (
        application.router.lifespan_context(application),
        AsyncClient(
            transport=ASGITransport(app=application), base_url="http://test",
        ) as client,
    ):
        response = await client.get("/api/transaction")
        check.assertEqual(response.status_code, 503)
        check.assertEqual(response.json(), {
            "code": "service_unavailable",
            "message": "The service is temporarily unavailable.",
            "requestId": response.headers["X-Request-ID"],
        })


@pytest.mark.asyncio
async def test_openapi_local_opt_in_and_hosted_restriction() -> None:
    local_app = create_app(
        Settings(enable_api_docs=True, app_environment="local"),
    )
    async with AsyncClient(
        transport=ASGITransport(app=local_app), base_url="http://test",
    ) as client:
        schema = (await client.get("/openapi.json")).json()
        health_responses = schema["paths"]["/api/health"]["get"]["responses"]
        check.assertEqual(set(health_responses), {"200", "503"})
        check.assertIn("ErrorResponse", schema["components"]["schemas"])

    hosted_settings = {
        "app_environment": "hosted",
        "public_origin": "https://pilot.example.test",
        "database_url": "postgresql://localhost/pilot",
        "enable_api_docs": True,
    }
    with pytest.raises(ValidationError, match="approved PILOT_TIME_ZONE"):
        Settings(**hosted_settings, pilot_time_zone=None)
    hosted_app = create_app(Settings(**hosted_settings, pilot_time_zone="UTC"))
    async with AsyncClient(
        transport=ASGITransport(app=hosted_app), base_url="http://test",
    ) as client:
        check.assertEqual((await client.get("/openapi.json")).status_code, 404)
        check.assertEqual((await client.get("/docs")).status_code, 404)


# Run e8c1b0c64cc147a8afe264d4a00a53d3 / TASK-001 / AC-002:
# Check that quarter ordering compares year before quarter number.
def test_quarter_ordering_crosses_calendar_years() -> None:
    check.assertLess(Quarter(2025, 4), Quarter(2026, 1))
    check.assertLess(Quarter(2026, 1), Quarter(2026, 2))
    check.assertFalse(Quarter(2026, 1) < Quarter(2026, 1))


# Run e8c1b0c64cc147a8afe264d4a00a53d3 / TASK-001 / AC-002:
# Check resolution, empty progress, and a reopened item.
def test_progress_empty_resolved_and_reopened() -> None:
    check.assertFalse(summarize([]).complete)

    resolved = summarize(["Complete", "Not Applicable"])
    check.assertEqual(resolved.total, 2)
    check.assertEqual(resolved.resolved, 2)
    check.assertEqual(resolved.outstanding, 0)
    check.assertTrue(resolved.complete)

    reopened = summarize(["In Progress", "Not Applicable"])
    check.assertEqual(reopened.total, 2)
    check.assertEqual(reopened.resolved, 1)
    check.assertEqual(reopened.outstanding, 1)
    check.assertFalse(reopened.complete)


# Run e8c1b0c64cc147a8afe264d4a00a53d3 / TASK-001 / AC-002:
# Check overdue eligibility as the date rolls over in the configured zone.
def test_overdue_starts_at_local_midnight() -> None:
    zone = Settings(pilot_time_zone="Australia/Sydney").time_zone
    instant = datetime(2026, 1, 1, 12, 59, 59, tzinfo=UTC)

    def clock() -> datetime:
        return instant

    due = date(2026, 1, 1)
    today = local_today(zone, clock)
    check.assertEqual(today, due)
    check.assertFalse(is_overdue("In Progress", due, today))

    instant = datetime(2026, 1, 1, 13, tzinfo=UTC)
    today = local_today(zone, clock)
    check.assertEqual(today, date(2026, 1, 2))
    check.assertTrue(is_overdue("In Progress", due, today))
    check.assertFalse(is_overdue("Complete", due, today))
    check.assertFalse(is_overdue("Not Applicable", due, today))
    check.assertFalse(is_overdue("In Progress", None, today))
