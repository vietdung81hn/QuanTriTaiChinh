from collections.abc import Generator

from functools import lru_cache

from sqlalchemy import create_engine
from sqlalchemy.orm import Session, sessionmaker

from app.core.config import get_settings



@lru_cache
def get_engine():
    return create_engine(get_settings().database_url, pool_pre_ping=True)


def create_session() -> Session:
    session_factory = sessionmaker(bind=get_engine(), expire_on_commit=False, class_=Session)
    return session_factory()


def get_db() -> Generator[Session, None, None]:
    db = create_session()
    try:
        yield db
    finally:
        db.close()
