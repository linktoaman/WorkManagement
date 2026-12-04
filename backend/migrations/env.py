"""Run PostgreSQL schema migrations with the application's settings."""

from alembic import context
from sqlalchemy import create_engine, pool

from api.config import Settings
from api.db import metadata


def run_migrations() -> None:
    """Render SQL offline or apply it with a dedicated connection."""
    settings = Settings()
    if context.is_offline_mode():
        context.configure(
            dialect_name="postgresql",
            target_metadata=metadata,
            literal_binds=True,
        )
        with context.begin_transaction():
            context.run_migrations()
        return

    url = settings.sqlalchemy_url()
    if url is None:
        raise RuntimeError("Set DATABASE_URL to apply migrations.")
    engine = create_engine(
        url,
        poolclass=pool.NullPool,
        hide_parameters=True,
        connect_args={"connect_timeout": settings.db_timeout_seconds},
    )
    try:
        with engine.connect() as connection:
            context.configure(connection=connection, target_metadata=metadata)
            with context.begin_transaction():
                context.run_migrations()
    finally:
        engine.dispose()


run_migrations()
