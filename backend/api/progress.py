"""Shared progress rules for Python and filtered PostgreSQL queries."""

from collections.abc import Callable, Iterable
from dataclasses import dataclass
from datetime import UTC, date, datetime
from zoneinfo import ZoneInfo

from sqlalchemy import ColumnElement, SQLColumnExpression, and_, func, tuple_

RESOLVED_STATUSES = ("Complete", "Not Applicable")
Clock = Callable[[], datetime]


@dataclass(frozen=True, order=True)
class Quarter:
    """A calendar period ordered by year first, then quarter."""

    year: int
    quarter: int

    def __post_init__(self) -> None:
        """Reject values outside the four calendar quarters."""
        if not 1 <= self.quarter <= 4:
            raise ValueError("Quarter must be between 1 and 4.")


@dataclass(frozen=True)
class Progress:
    """Computed counts for a collection of work items."""

    total: int
    outstanding: int

    @property
    def resolved(self) -> int:
        """Return the number of resolved work items."""
        return self.total - self.outstanding

    @property
    def complete(self) -> bool:
        """Return whether a nonempty collection is fully resolved."""
        return self.total > 0 and self.outstanding == 0


def is_outstanding(status: str | None) -> bool:
    """Return whether a status is not one of the resolved statuses."""
    return status not in RESOLVED_STATUSES


def summarize(statuses: Iterable[str | None]) -> Progress:
    """Count all work items, including those with unknown statuses."""
    total = outstanding = 0
    for status in statuses:
        total += 1
        outstanding += is_outstanding(status)
    return Progress(total=total, outstanding=outstanding)


def utc_now() -> datetime:
    """Return the current time as an aware UTC timestamp."""
    return datetime.now(UTC)


def local_today(zone: ZoneInfo, clock: Clock = utc_now) -> date:
    """Project the injected instant onto the configured local calendar."""
    instant = clock()
    if instant.utcoffset() is None:
        raise ValueError("Clock must return an aware timestamp.")
    return instant.astimezone(zone).date()


def is_overdue(status: str | None, due_date: date | None, today: date) -> bool:
    """Return whether outstanding work is due before the local date."""
    return is_outstanding(status) and due_date is not None and due_date < today


def outstanding_sql(status: SQLColumnExpression[str]) -> ColumnElement[bool]:
    """Use the same resolved statuses in PostgreSQL filters and counts."""
    return func.coalesce(status.not_in(RESOLVED_STATUSES), True)


def overdue_sql(
    status: SQLColumnExpression[str],
    due_date: SQLColumnExpression[date],
    today: date,
) -> ColumnElement[bool]:
    """Use the shared local date instead of the database session's date."""
    return and_(
        outstanding_sql(status), due_date.is_not(None), due_date < today,
    )


def earlier_quarter_sql(
    year: SQLColumnExpression[int],
    quarter: SQLColumnExpression[int],
    target: Quarter,
) -> ColumnElement[bool]:
    """Compare year and quarter in the same order as Quarter."""
    return tuple_(year, quarter) < tuple_(target.year, target.quarter)
