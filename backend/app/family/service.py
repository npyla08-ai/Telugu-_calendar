"""Private Family Profiles CRUD service with strict user ownership isolation."""

from __future__ import annotations

import datetime as dt

from fastapi import HTTPException, status
from sqlalchemy.orm import Session

from app.core.database import FamilyMemberModel
from app.schemas.models import FamilyMemberCreate, FamilyMemberOut, FamilyMemberUpdate


def _to_out(m: FamilyMemberModel) -> FamilyMemberOut:
    return FamilyMemberOut(
        id=m.id,
        name=m.name,
        relationship=m.relationship_label,
        birth_date=m.birth_date,
        birth_time=m.birth_time,
        birth_location_id=m.birth_location_id,
        birth_city=m.birth_city,
        birthday_observance_method=m.birthday_observance_method,
        anniversary_date=m.anniversary_date,
        reminders_enabled=m.reminders_enabled,
        photo_data_url=m.photo_data_url,
    )


def list_family_members(db: Session, user_id: str) -> list[FamilyMemberOut]:
    rows = (
        db.query(FamilyMemberModel)
        .filter(FamilyMemberModel.user_id == user_id)
        .order_by(FamilyMemberModel.created_at.asc())
        .all()
    )
    return [_to_out(r) for r in rows]


def create_family_member(
    db: Session, user_id: str, payload: FamilyMemberCreate
) -> FamilyMemberOut:
    # Validate ISO dates
    dt.date.fromisoformat(payload.birth_date)
    if payload.anniversary_date:
        dt.date.fromisoformat(payload.anniversary_date)

    row = FamilyMemberModel(
        user_id=user_id,
        name=payload.name.strip(),
        relationship_label=payload.relationship.strip(),
        birth_date=payload.birth_date,
        birth_time=payload.birth_time,
        birth_location_id=payload.birth_location_id,
        birth_city=payload.birth_city,
        birthday_observance_method=payload.birthday_observance_method,
        anniversary_date=payload.anniversary_date,
        reminders_enabled=payload.reminders_enabled,
        photo_data_url=payload.photo_data_url,
    )
    db.add(row)
    db.commit()
    db.refresh(row)
    return _to_out(row)


def update_family_member(
    db: Session, user_id: str, member_id: str, payload: FamilyMemberUpdate
) -> FamilyMemberOut:
    row = (
        db.query(FamilyMemberModel)
        .filter(FamilyMemberModel.id == member_id, FamilyMemberModel.user_id == user_id)
        .first()
    )
    if not row:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Family member not found")

    if payload.name is not None:
        row.name = payload.name.strip()
    if payload.relationship is not None:
        row.relationship_label = payload.relationship.strip()
    if payload.birth_date is not None:
        dt.date.fromisoformat(payload.birth_date)
        row.birth_date = payload.birth_date
    if payload.birth_time is not None:
        row.birth_time = payload.birth_time
    if payload.birth_location_id is not None:
        row.birth_location_id = payload.birth_location_id
    if payload.birth_city is not None:
        row.birth_city = payload.birth_city
    if payload.birthday_observance_method is not None:
        row.birthday_observance_method = payload.birthday_observance_method
    if payload.anniversary_date is not None:
        if payload.anniversary_date:
            dt.date.fromisoformat(payload.anniversary_date)
        row.anniversary_date = payload.anniversary_date
    if payload.reminders_enabled is not None:
        row.reminders_enabled = payload.reminders_enabled
    if "photo_data_url" in payload.model_fields_set:
        row.photo_data_url = payload.photo_data_url

    row.updated_at = dt.datetime.now(dt.timezone.utc)
    db.commit()
    db.refresh(row)
    return _to_out(row)


def delete_family_member(db: Session, user_id: str, member_id: str) -> bool:
    row = (
        db.query(FamilyMemberModel)
        .filter(FamilyMemberModel.id == member_id, FamilyMemberModel.user_id == user_id)
        .first()
    )
    if not row:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Family member not found")
    db.delete(row)
    db.commit()
    return True
