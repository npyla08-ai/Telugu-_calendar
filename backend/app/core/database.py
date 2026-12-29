"""SQLAlchemy database setup and ORM models."""

from __future__ import annotations

import datetime as dt
import uuid
from pathlib import Path

from sqlalchemy import Boolean, Column, DateTime, ForeignKey, String, Text, create_engine, inspect, text
from sqlalchemy.orm import declarative_base, relationship, sessionmaker

from app.core.config import settings

Base = declarative_base()


def _normalize_db_url(url: str) -> str:
    if url.startswith("postgres://"):
        return url.replace("postgres://", "postgresql+psycopg2://", 1)
    if url.startswith("postgresql://") and "+psycopg2" not in url:
        return url.replace("postgresql://", "postgresql+psycopg2://", 1)
    return url


def _ensure_sqlite_dir(url: str) -> None:
    if url.startswith("sqlite:///"):
        db_path = Path(url.replace("sqlite:///", "", 1))
        db_path.parent.mkdir(parents=True, exist_ok=True)


_db_url = _normalize_db_url(settings.database_url)
_ensure_sqlite_dir(_db_url)
_is_sqlite = _db_url.startswith("sqlite")
connect_args = {"check_same_thread": False} if _is_sqlite else {}
engine_kwargs = {"connect_args": connect_args, "pool_pre_ping": True, "future": True}
if not _is_sqlite:
    engine_kwargs.update({"pool_size": 5, "max_overflow": 10, "pool_recycle": 300})
engine = create_engine(_db_url, **engine_kwargs)
SessionLocal = sessionmaker(bind=engine, autoflush=False, autocommit=False, future=True)


class UserModel(Base):
    __tablename__ = "users"

    id = Column(String, primary_key=True, default=lambda: str(uuid.uuid4()))
    email = Column(String, unique=True, nullable=False, index=True)
    password_hash = Column(String, nullable=False)
    preferred_language = Column(String, nullable=False, default="te")
    preferred_theme = Column(String, nullable=False, default="dark")
    preferred_location_id = Column(String, nullable=True)
    created_at = Column(DateTime, nullable=False, default=lambda: dt.datetime.now(dt.timezone.utc))

    family_members = relationship(
        "FamilyMemberModel", back_populates="user", cascade="all, delete-orphan"
    )


class FamilyMemberModel(Base):
    __tablename__ = "family_members"

    id = Column(String, primary_key=True, default=lambda: str(uuid.uuid4()))
    user_id = Column(String, ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)
    name = Column(String(80), nullable=False)
    relationship_label = Column("relationship", String(40), nullable=False)
    birth_date = Column(String(10), nullable=False)
    birth_time = Column(String(8), nullable=True)
    birth_location_id = Column(String, nullable=True)
    birth_city = Column(String(100), nullable=True)
    birthday_observance_method = Column(String(24), nullable=False, default="JANMA_TITHI")
    anniversary_date = Column(String(10), nullable=True)
    reminders_enabled = Column(Boolean, nullable=False, default=False)
    photo_data_url = Column(Text, nullable=True)
    created_at = Column(DateTime, nullable=False, default=lambda: dt.datetime.now(dt.timezone.utc))
    updated_at = Column(DateTime, nullable=False, default=lambda: dt.datetime.now(dt.timezone.utc))

    user = relationship("UserModel", back_populates="family_members")


class CalculationCacheModel(Base):
    __tablename__ = "calculation_cache"

    cache_key = Column(String(255), primary_key=True)
    calculation_type = Column(String(48), nullable=False, index=True)
    engine_version = Column(String(24), nullable=False)
    convention_version = Column(String(48), nullable=False)
    calculated_data = Column(Text, nullable=False)
    created_at = Column(DateTime, nullable=False, default=lambda: dt.datetime.now(dt.timezone.utc))
    expires_at = Column(DateTime, nullable=True, index=True)


def init_db() -> None:
    Base.metadata.create_all(bind=engine)
    # Lightweight column migration for existing SQLite or PostgreSQL databases
    inspector = inspect(engine)
    if "family_members" in inspector.get_table_names():
        cols = {col["name"] for col in inspector.get_columns("family_members")}
        if "photo_data_url" not in cols:
            with engine.begin() as conn:
                conn.execute(
                    text("ALTER TABLE family_members ADD COLUMN photo_data_url TEXT")
                )


def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()
