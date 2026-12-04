"""PostgreSQL pooling, transaction scopes, and readiness."""

import asyncio
from collections.abc import AsyncIterator
from contextlib import asynccontextmanager

from fastapi import Request
from psycopg import OperationalError as PsycopgOperationalError
from sqlalchemy import MetaData, text
from sqlalchemy.exc import DBAPIError
from sqlalchemy.exc import TimeoutError as PoolTimeoutError
from sqlalchemy.ext.asyncio import (
    AsyncSession,
    async_sessionmaker,
    create_async_engine,
)

from api.config import Settings

metadata = MetaData(
    naming_convention={
        "ix": "ix_%(table_name)s_%(column_0_N_name)s",
        "uq": "uq_%(table_name)s_%(column_0_N_name)s",
        "ck": "ck_%(table_name)s_%(constraint_name)s",
        "fk": "fk_%(table_name)s_%(column_0_N_name)s_%(referred_table_name)s",
        "pk": "pk_%(table_name)s",
    },
)


class DatabaseUnavailable(Exception):
    """Signal that a database connection cannot be obtained or used."""


def _is_connection_failure(exc: DBAPIError) -> bool:
    if exc.connection_invalidated:
        return True
    if not isinstance(exc.orig, PsycopgOperationalError):
        return False
    sqlstate = exc.orig.sqlstate
    if sqlstate is None:
        return exc.statement is None
    return sqlstate.startswith("08") or sqlstate in {
        "53300", "57P01", "57P02", "57P03",
    }


class Database:
    """Own an instance's async connection pool and session factory."""

    def __init__(self, settings: Settings) -> None:
        """Configure the pool without connecting during startup."""
        url = settings.sqlalchemy_url()
        self._timeout = settings.db_timeout_seconds
        self._engine = (
            create_async_engine(
                url,
                pool_size=settings.db_pool_size,
                max_overflow=settings.db_max_overflow,
                pool_timeout=self._timeout,
                pool_pre_ping=True,
                hide_parameters=True,
                connect_args={"connect_timeout": self._timeout},
            )
            if url is not None
            else None
        )
        self._sessions = (
            async_sessionmaker(self._engine, expire_on_commit=False)
            if self._engine is not None
            else None
        )

    @asynccontextmanager
    async def transaction(self) -> AsyncIterator[AsyncSession]:
        """Commit on success; roll back on error and return the connection."""
        if self._sessions is None:
            raise DatabaseUnavailable
        try:
            async with self._sessions.begin() as session:
                yield session
        except PoolTimeoutError as exc:
            raise DatabaseUnavailable from exc
        except DBAPIError as exc:
            if _is_connection_failure(exc):
                raise DatabaseUnavailable from exc
            raise

    async def ready(self) -> bool:
        """Run a bounded probe without exposing a database exception."""
        try:
            async with asyncio.timeout(self._timeout):
                async with self.transaction() as session:
                    await session.execute(text("SELECT 1"))
        except (DatabaseUnavailable, TimeoutError):
            return False
        return True

    async def close(self) -> None:
        """Release the pool on application shutdown."""
        if self._engine is not None:
            await self._engine.dispose()


async def get_database(request: Request) -> Database:
    """Return the instance database for request-scoped dependency injection."""
    return request.app.state.database
