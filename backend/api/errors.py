"""Safe API error responses and request correlation."""

import json
import logging
from collections.abc import Awaitable, Callable
from datetime import UTC, datetime
from typing import Any
from uuid import uuid4

from fastapi import FastAPI, Request, Response
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse
from pydantic import BaseModel, Field
from starlette.exceptions import HTTPException

from api.db import DatabaseUnavailable

REQUEST_ID_HEADER = "X-Request-ID"

_ERRORS = {
    400: ("bad_request", "The request could not be processed."),
    401: ("unauthenticated", "Sign in to continue."),
    403: ("forbidden", "You do not have access to this resource."),
    404: ("not_found", "The requested resource was not found."),
    405: ("method_not_allowed", "This request method is not allowed."),
    409: ("conflict", "The request conflicts with the current state."),
    422: ("validation_error", "The request contains invalid data."),
    500: ("internal_error", "An unexpected error occurred."),
    503: ("service_unavailable", "The service is temporarily unavailable."),
}
_SAFE_ERROR_HEADERS = {"allow", "retry-after", "www-authenticate"}
_logger = logging.getLogger("uvicorn.error.pilot.requests")


class ErrorResponse(BaseModel):
    """Public error contract; field errors are optional."""

    code: str
    message: str
    request_id: str = Field(serialization_alias="requestId")
    field_errors: dict[str, str] | None = Field(
        default=None, serialization_alias="fieldErrors",
    )


def error_responses(*statuses: int) -> dict[int, dict]:
    """Declare normalized error models for an OpenAPI operation."""
    return {
        status: {
            "model": ErrorResponse,
            "description": _ERRORS[status][1],
            "headers": {
                REQUEST_ID_HEADER: {"schema": {"type": "string"}},
            },
        }
        for status in statuses
    }


def _error_response(
    request: Request,
    status: int,
    headers: dict[str, str] | None = None,
) -> JSONResponse:
    if status in _ERRORS:
        code, message = _ERRORS[status]
    else:
        code, message = "request_failed", "The request failed."
    request.state.error_code = code
    envelope = ErrorResponse(
        code=code,
        message=message,
        request_id=request.state.request_id,
    )
    return JSONResponse(
        envelope.model_dump(by_alias=True, exclude_none=True),
        status_code=status,
        headers={"Cache-Control": "no-store", **(headers or {})},
    )


def _register_validation_schema(app: FastAPI) -> None:
    default_openapi = app.openapi

    def openapi() -> dict[str, Any]:
        schema = default_openapi()
        for path_item in schema["paths"].values():
            for operation in path_item.values():
                if not isinstance(operation, dict):
                    continue
                responses = operation.get("responses", {})
                response = responses.get("422", {})
                body = response.get("content", {}).get("application/json", {})
                if body.get("schema", {}).get("$ref") != (
                    "#/components/schemas/HTTPValidationError"
                ):
                    continue
                components = schema["components"]["schemas"]
                if "ErrorResponse" not in components:
                    components["ErrorResponse"] = (
                        ErrorResponse.model_json_schema(mode="serialization")
                    )
                contract = error_responses(422)[422]
                responses["422"] = {
                    "description": contract["description"],
                    "headers": contract["headers"],
                    "content": {
                        "application/json": {
                            "schema": {
                                "$ref": "#/components/schemas/ErrorResponse",
                            },
                        },
                    },
                }
        return schema

    app.openapi = openapi


def register_error_handling(app: FastAPI) -> None:
    """Normalize failures and log correlation without raw request data."""
    _register_validation_schema(app)

    @app.exception_handler(HTTPException)
    async def handle_http_error(
        request: Request, exc: HTTPException,
    ) -> JSONResponse:
        headers = {
            name: value for name, value in (exc.headers or {}).items()
            if name.lower() in _SAFE_ERROR_HEADERS
        }
        return _error_response(request, exc.status_code, headers)

    @app.exception_handler(RequestValidationError)
    async def handle_validation_error(
        request: Request, _exc: RequestValidationError,
    ) -> JSONResponse:
        return _error_response(request, 422)

    @app.exception_handler(DatabaseUnavailable)
    async def handle_database_unavailable(
        request: Request, _exc: DatabaseUnavailable,
    ) -> JSONResponse:
        return _error_response(request, 503)

    @app.middleware("http")
    async def correlate_request(
        request: Request,
        call_next: Callable[[Request], Awaitable[Response]],
    ) -> Response:
        request_id = str(uuid4())
        request.state.request_id = request_id
        try:
            response = await call_next(request)
        except Exception:
            response = _error_response(request, 500)
        response.headers[REQUEST_ID_HEADER] = request_id
        _logger.log(
            logging.WARNING if response.status_code >= 500 else logging.INFO,
            json.dumps({
                "timestamp": datetime.now(UTC).isoformat(),
                "event": "request_completed",
                "requestId": request_id,
                "status": response.status_code,
                "code": getattr(request.state, "error_code", None),
            }),
        )
        return response
