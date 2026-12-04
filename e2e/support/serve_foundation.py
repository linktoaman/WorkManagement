from pathlib import Path

from api.main import create_app


def create():
    return create_app(
        frontend_dist=Path(__file__).resolve().parents[1] / ".tmp/frontend/dist",
    )
