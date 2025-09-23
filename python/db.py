"""
Database utilities for connecting to the local Postgres (docker-compose) using SQLAlchemy 2.0.

- Uses DATABASE_URL env var if provided, e.g.:
  postgresql+psycopg://postgres:postgres@localhost:5432/postgres_graph
- Falls back to docker-compose defaults if not set.
"""
from __future__ import annotations

import os
from contextlib import contextmanager
from typing import Iterator

from sqlalchemy import create_engine
from sqlalchemy.engine import Engine
from sqlalchemy.orm import Session, sessionmaker


DEFAULT_URL = "postgresql+psycopg://postgres:postgres@localhost:5432/postgres_graph"


def make_engine(url: str | None = None, echo: bool | str = False) -> Engine:
    dsn = url or os.getenv("DATABASE_URL", DEFAULT_URL)
    engine = create_engine(dsn, echo=echo, future=True)
    return engine


def make_session_factory(engine: Engine | None = None) -> sessionmaker[Session]:
    engine = engine or make_engine()
    return sessionmaker(bind=engine, autoflush=False, expire_on_commit=False, future=True)


@contextmanager
def session_scope(engine: Engine | None = None) -> Iterator[Session]:
    """Provide a transactional scope around a series of operations."""
    factory = make_session_factory(engine)
    session = factory()
    try:
        yield session
        session.commit()
    except Exception:
        session.rollback()
        raise
    finally:
        session.close()
