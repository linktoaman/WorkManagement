"""Environment configuration for the web application and migrations."""

from functools import cached_property
from typing import Literal, Self
from urllib.parse import urlsplit
from zoneinfo import ZoneInfo, ZoneInfoNotFoundError

from pydantic import Field, SecretStr, field_validator, model_validator
from pydantic_settings import BaseSettings, SettingsConfigDict
from sqlalchemy.engine import URL, make_url
from sqlalchemy.exc import ArgumentError

PROVISIONAL_TIME_ZONE = "Australia/Sydney"


class Settings(BaseSettings):
    """Portable settings with explicit values required in hosted mode."""

    model_config = SettingsConfigDict(hide_input_in_errors=True)

    app_environment: Literal["local", "hosted"] = "local"
    database_url: SecretStr | None = None
    db_pool_size: int = Field(default=5, ge=1)
    db_max_overflow: int = Field(default=5, ge=0)
    db_timeout_seconds: int = Field(default=3, ge=1)
    public_origin: str | None = None
    pilot_time_zone: str | None = None
    enable_api_docs: bool = False

    @field_validator("database_url")
    @classmethod
    def validate_database_url(
        cls, value: SecretStr | None,
    ) -> SecretStr | None:
        """Accept only PostgreSQL URLs without exposing the supplied value."""
        if value is None:
            return None
        try:
            url = make_url(value.get_secret_value())
        except (ArgumentError, ValueError):
            raise ValueError("A valid PostgreSQL URL is required.") from None
        if url.drivername not in {"postgresql", "postgresql+psycopg"}:
            raise ValueError("A PostgreSQL URL is required.")
        return value

    @field_validator("public_origin")
    @classmethod
    def validate_public_origin(cls, value: str | None) -> str | None:
        """Require a bare HTTP(S) origin and normalize a trailing slash."""
        if value is None:
            return None
        try:
            origin = urlsplit(value)
            port = origin.port
        except ValueError:
            raise ValueError(
                "PUBLIC_ORIGIN must be an HTTP(S) origin."
            ) from None
        if (
            origin.scheme not in {"http", "https"}
            or not origin.hostname
            or (port is not None and port < 1)
            or origin.username is not None
            or origin.path not in {"", "/"}
            or any(char.isspace() or char in "?#\\" for char in value)
        ):
            raise ValueError("PUBLIC_ORIGIN must be an HTTP(S) origin.")
        return f"{origin.scheme}://{origin.netloc}"

    @field_validator("pilot_time_zone")
    @classmethod
    def validate_pilot_time_zone(cls, value: str | None) -> str | None:
        """Reject unrecognized IANA time zone names."""
        if value is not None:
            try:
                ZoneInfo(value)
            except (ValueError, ZoneInfoNotFoundError):
                raise ValueError("An IANA time zone is required.") from None
        return value

    @model_validator(mode="after")
    def require_hosted_settings(self) -> Self:
        """Disallow provisional defaults in hosted deployments."""
        if self.app_environment == "hosted" and (
            self.database_url is None
            or self.pilot_time_zone is None
            or self.public_origin is None
            or not self.public_origin.startswith("https://")
        ):
            raise ValueError(
                "Hosted mode requires DATABASE_URL, an HTTPS PUBLIC_ORIGIN "
                "and the approved PILOT_TIME_ZONE."
            )
        return self

    @cached_property
    def time_zone(self) -> ZoneInfo:
        """Return the configured zone, or the provisional local default."""
        return ZoneInfo(self.pilot_time_zone or PROVISIONAL_TIME_ZONE)

    def sqlalchemy_url(self) -> URL | None:
        """Select the psycopg driver without logging database credentials."""
        if self.database_url is None:
            return None
        return make_url(self.database_url.get_secret_value()).set(
            drivername="postgresql+psycopg",
        )
