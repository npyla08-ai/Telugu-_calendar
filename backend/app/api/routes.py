"""Versioned API v1 Routes for తెలుగు కాలమానం."""

from __future__ import annotations

import datetime as dt
from zoneinfo import ZoneInfo, ZoneInfoNotFoundError

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy.orm import Session

from app.astronomy.engine import (
    ensure_supported_year,
    find_current_tithi_interval,
    moon_illumination_and_phase,
)
from app.astronomy.telugu_calendar import lunar_month_for_utc
from app.birthdays.service import (
    calculate_birth_panchangam,
    calculate_upcoming_birthdays,
    convert_gregorian_to_telugu,
    convert_telugu_to_gregorian,
)
from app.calendar.service import (
    build_gregorian_month,
    build_gregorian_year,
    build_telugu_lunar_month,
)
from app.core.config import settings
from app.core.database import UserModel, get_db
from app.core.security import (
    create_access_token,
    get_current_user,
    get_family_owner,
    hash_password,
    verify_password,
)
from app.family.service import (
    create_family_member,
    delete_family_member,
    list_family_members,
    update_family_member,
)
from app.festivals.engine import get_festivals_for_year
from app.locations.service import search_locations
from app.panchangam.service import get_daily_panchangam
from app.schemas.models import (
    ApiMeta,
    AuthLoginRequest,
    AuthRegisterRequest,
    BilingualLabel,
    BirthdayCalculationResponse,
    BirthdayRequest,
    ConverterGregorianResponse,
    ConverterTeluguResponse,
    ConvertGregorianRequest,
    ConvertTeluguRequest,
    FamilyMemberCreate,
    FamilyMemberOut,
    FamilyMemberUpdate,
    FestivalsResponse,
    GregorianCalendarResponse,
    GregorianYearCalendarResponse,
    LocationInput,
    LunarClockResponse,
    MoonPhaseInfo,
    PanchangamResponse,
    SupportedDateRange,
    TeluguCalendarResponse,
    UpcomingBirthdayRequest,
    UpcomingBirthdayResponse,
)

router = APIRouter(prefix="/api/v1")


def _loc_from_query(
    location_id: str = Query("visakhapatnam-in"),
    city: str = Query("Visakhapatnam"),
    country: str = Query("India"),
    lat: float = Query(17.6868, ge=-90.0, le=90.0),
    lon: float = Query(83.2185, ge=-180.0, le=180.0),
    tz: str = Query("Asia/Kolkata"),
) -> LocationInput:
    try:
        ZoneInfo(tz)
    except ZoneInfoNotFoundError:
        raise HTTPException(status_code=422, detail=f"Invalid IANA timezone: {tz}")
    return LocationInput(
        id=location_id,
        city=city,
        country=country,
        latitude=lat,
        longitude=lon,
        timezone=tz,
    )


def _validate_location(loc: LocationInput) -> LocationInput:
    try:
        ZoneInfo(loc.timezone)
    except ZoneInfoNotFoundError:
        raise HTTPException(status_code=422, detail=f"Invalid IANA timezone: {loc.timezone}")
    return loc


def _build_meta(location: LocationInput, warnings: list[str] | None = None) -> ApiMeta:
    return ApiMeta(
        engine_version=settings.engine_version,
        convention=settings.convention_id,
        location=location,
        generated_at_utc=dt.datetime.now(dt.timezone.utc).isoformat(),
        data_status="VERIFIED",
        warnings=warnings or [],
        supported_date_range=SupportedDateRange(
            min_year=settings.supported_min_year,
            max_year=settings.supported_max_year,
        ),
    )


@router.get("/health")
def health():
    return {
        "status": "ok",
        "engine_version": settings.engine_version,
        "convention": settings.convention_id,
        "supported_date_range": {
            "min_year": settings.supported_min_year,
            "max_year": settings.supported_max_year,
        },
    }


@router.get("/locations/search")
def locations_search(q: str = Query("", max_length=100)):
    return {"locations": search_locations(q)}


_tithi_interval_cache: dict | None = None


def _get_active_tithi_and_lunation(now_utc: dt.datetime) -> tuple[dict, dict]:
    global _tithi_interval_cache
    cached = _tithi_interval_cache
    if cached is not None:
        interval = cached["interval"]
        if interval["tithi_start_utc"] <= now_utc < interval["tithi_end_utc"]:
            return interval, cached["linfo"]
    interval = find_current_tithi_interval(now_utc)
    linfo = lunar_month_for_utc(now_utc)
    _tithi_interval_cache = {"interval": interval, "linfo": linfo}
    return interval, linfo


@router.get("/lunar-clock", response_model=LunarClockResponse)
def lunar_clock(location: LocationInput = Depends(_loc_from_query)):
    now_utc = dt.datetime.now(dt.timezone.utc)
    tz = ZoneInfo(location.timezone)
    interval, linfo = _get_active_tithi_and_lunation(now_utc)
    phase = moon_illumination_and_phase(now_utc)

    now_local_date = now_utc.astimezone(tz).date()
    start_local_dt = interval["tithi_start_utc"].astimezone(tz)
    end_local_dt = interval["tithi_end_utc"].astimezone(tz)

    def fmt_clk(d: dt.datetime) -> str:
        delta = (d.date() - now_local_date).days
        if delta == 0:
            return d.strftime("%H:%M")
        return f"{d.strftime('%b %d %H:%M')}"

    return LunarClockResponse(
        meta=_build_meta(location),
        server_time_utc=now_utc.isoformat(),
        current_tithi=BilingualLabel(**interval["current_tithi"]),
        next_tithi=BilingualLabel(**interval["next_tithi"]),
        paksham=BilingualLabel(**interval["paksham"]),
        masam=BilingualLabel(**linfo["masam"]),
        is_adhika_masam=linfo["is_adhika_masam"],
        tithi_start_utc=interval["tithi_start_utc"].isoformat(),
        tithi_end_utc=interval["tithi_end_utc"].isoformat(),
        tithi_start_local=fmt_clk(start_local_dt),
        tithi_end_local=fmt_clk(end_local_dt),
        moon_phase=MoonPhaseInfo(
            illumination_pct=phase["illumination_pct"],
            phase_angle_deg=phase["phase_angle_deg"],
            waxing=phase["waxing"],
            label=BilingualLabel(**phase["label"]),
        ),
    )


@router.get("/panchangam", response_model=PanchangamResponse)
def panchangam(
    date: str = Query(..., description="ISO YYYY-MM-DD"),
    location: LocationInput = Depends(_loc_from_query),
):
    try:
        parsed_date = dt.date.fromisoformat(date)
        ensure_supported_year(parsed_date.year)
    except ValueError as exc:
        raise HTTPException(status_code=422, detail=str(exc))

    data = get_daily_panchangam(parsed_date, location, include_current=True)
    warnings = []
    if data.special_sun_condition:
        warnings.append(f"Special solar condition: {data.special_sun_condition}")
    return PanchangamResponse(meta=_build_meta(location, warnings), panchangam=data)


@router.get("/calendar/gregorian", response_model=GregorianCalendarResponse)
def calendar_gregorian(
    year: int = Query(..., ge=1850, le=2150),
    month: int = Query(..., ge=1, le=12),
    location: LocationInput = Depends(_loc_from_query),
):
    ensure_supported_year(year)
    payload = build_gregorian_month(year, month, location)
    return GregorianCalendarResponse(meta=_build_meta(location), **payload)


@router.get("/calendar/gregorian-year", response_model=GregorianYearCalendarResponse)
def calendar_gregorian_year(
    year: int = Query(..., ge=1850, le=2150),
    location: LocationInput = Depends(_loc_from_query),
):
    ensure_supported_year(year)
    meta = _build_meta(location)
    months_raw = build_gregorian_year(year, location)
    months = [GregorianCalendarResponse(meta=meta, **m) for m in months_raw]
    return GregorianYearCalendarResponse(meta=meta, year=year, months=months)


@router.get("/calendar/telugu", response_model=TeluguCalendarResponse)
def calendar_telugu(
    year: int = Query(..., ge=1850, le=2150),
    masam: str = Query("CHAITRAM"),
    adhika: bool = Query(False),
    location: LocationInput = Depends(_loc_from_query),
):
    ensure_supported_year(year)
    meta = _build_meta(location)
    try:
        return build_telugu_lunar_month(year, masam, adhika, location, meta)
    except ValueError as exc:
        raise HTTPException(status_code=422, detail=str(exc))


@router.post("/convert/gregorian", response_model=ConverterGregorianResponse)
def convert_gregorian(req: ConvertGregorianRequest):
    loc = _validate_location(req.location)
    try:
        parsed = dt.date.fromisoformat(req.date)
        ensure_supported_year(parsed.year)
        return convert_gregorian_to_telugu(req.date, req.time, loc, _build_meta(loc))
    except ValueError as exc:
        raise HTTPException(status_code=422, detail=str(exc))


@router.post("/convert/telugu", response_model=ConverterTeluguResponse)
def convert_telugu(req: ConvertTeluguRequest):
    loc = _validate_location(req.location)
    ensure_supported_year(req.gregorian_year)
    return convert_telugu_to_gregorian(
        req.samvatsaram_id,
        req.gregorian_year,
        req.masam_id,
        req.paksham_id,
        req.tithi_number,
        req.is_adhika_masam,
        loc,
        _build_meta(loc),
    )


@router.post("/birthday/calculate", response_model=BirthdayCalculationResponse)
def birthday_calculate(req: BirthdayRequest):
    loc = _validate_location(req.location)
    try:
        parsed = dt.date.fromisoformat(req.birth_date)
        ensure_supported_year(parsed.year)
        return calculate_birth_panchangam(
            req.birth_date, req.birth_time, loc, _build_meta(loc)
        )
    except ValueError as exc:
        raise HTTPException(status_code=422, detail=str(exc))


@router.post("/birthday/upcoming", response_model=UpcomingBirthdayResponse)
def birthday_upcoming(req: UpcomingBirthdayRequest):
    loc = _validate_location(req.location)
    try:
        parsed = dt.date.fromisoformat(req.birth_date)
        ensure_supported_year(parsed.year)
        return calculate_upcoming_birthdays(
            req.birth_date,
            req.birth_time,
            loc,
            req.observance_method,
            req.years_ahead,
            _build_meta(loc),
        )
    except ValueError as exc:
        raise HTTPException(status_code=422, detail=str(exc))


@router.get("/festivals", response_model=FestivalsResponse)
def festivals(
    year: int = Query(..., ge=1850, le=2150),
    category: str | None = Query(None),
    location: LocationInput = Depends(_loc_from_query),
):
    ensure_supported_year(year)
    items = get_festivals_for_year(year, location, category)
    return FestivalsResponse(meta=_build_meta(location), year=year, festivals=items)


@router.post("/auth/register")
def register(req: AuthRegisterRequest, db: Session = Depends(get_db)):
    email = req.email.strip().lower()
    if "@" not in email or "." not in email.split("@")[-1]:
        raise HTTPException(status_code=422, detail="Invalid email address")
    if db.query(UserModel).filter(UserModel.email == email).first():
        raise HTTPException(status_code=409, detail="Email already registered")
    user = UserModel(
        email=email,
        password_hash=hash_password(req.password),
        preferred_language=req.preferred_language,
    )
    db.add(user)
    db.commit()
    db.refresh(user)
    return {
        "access_token": create_access_token(user.id),
        "user": {"id": user.id, "email": user.email},
    }


@router.post("/auth/login")
def login(req: AuthLoginRequest, db: Session = Depends(get_db)):
    email = req.email.strip().lower()
    user = db.query(UserModel).filter(UserModel.email == email).first()
    if not user or not verify_password(req.password, user.password_hash):
        raise HTTPException(status_code=401, detail="Invalid credentials")
    return {
        "access_token": create_access_token(user.id),
        "user": {"id": user.id, "email": user.email},
    }


@router.delete("/auth/account")
def delete_account(
    current_user: UserModel = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    db.delete(current_user)
    db.commit()
    return {"deleted": True}


@router.get("/family")
def family_list(
    current_user: UserModel = Depends(get_family_owner),
    db: Session = Depends(get_db),
):
    return {"members": list_family_members(db, current_user.id)}


@router.get("/family/events")
def family_upcoming_events(
    year: int | None = Query(None, ge=1850, le=2150),
    location: LocationInput = Depends(_loc_from_query),
    current_user: UserModel = Depends(get_family_owner),
    db: Session = Depends(get_db),
):
    members = list_family_members(db, current_user.id)
    tz = ZoneInfo(location.timezone)
    today_local = dt.datetime.now(dt.timezone.utc).astimezone(tz).date()
    events: list[dict] = []

    for m in members:
        try:
            up = calculate_upcoming_birthdays(
                m.birth_date,
                m.birth_time,
                location,
                m.birthday_observance_method,
                1,
                _build_meta(location),
                start_year_override=year,
                include_past_in_year=year is not None,
            )
            for nxt in up.upcoming if year is not None else up.upcoming[:1]:
                events.append(
                    {
                        "member_id": m.id,
                        "member_name": m.name,
                        "relationship": m.relationship,
                        "photo_data_url": m.photo_data_url,
                        "event_type": "TELUGU_BIRTHDAY",
                        "gregorian_date": nxt.gregorian_date,
                        "days_remaining": nxt.days_remaining,
                        "telugu_info_te": f"{nxt.masam.te} · {nxt.tithi.te}",
                        "telugu_info_en": f"{nxt.masam.en} · {nxt.tithi.en}",
                        "label_te": f"{m.name} తెలుగు జన్మదినం ({nxt.masam.te} {nxt.tithi.te})",
                        "label_en": f"{m.name} Telugu Birthday ({nxt.masam.en} {nxt.tithi.en})",
                    }
                )
        except ValueError:
            pass

        # Gregorian Birthday for target year (or next occurrence)
        try:
            bdate = dt.date.fromisoformat(m.birth_date)
            target_yr = year if year is not None else today_local.year
            try:
                g_bday = bdate.replace(year=target_yr)
            except ValueError:
                g_bday = dt.date(target_yr, 2, 28)
            if year is None and g_bday < today_local:
                nxt_yr = today_local.year + 1
                try:
                    g_bday = bdate.replace(year=nxt_yr)
                except ValueError:
                    g_bday = dt.date(nxt_yr, 2, 28)
            events.append(
                {
                    "member_id": m.id,
                    "member_name": m.name,
                    "relationship": m.relationship,
                    "photo_data_url": m.photo_data_url,
                    "event_type": "GREGORIAN_BIRTHDAY",
                    "gregorian_date": g_bday.isoformat(),
                    "days_remaining": (g_bday - today_local).days,
                    "telugu_info_te": f"జన్మ తేదీ {m.birth_date}",
                    "telugu_info_en": f"Born {m.birth_date}",
                    "label_te": f"{m.name} జన్మదినం (ఆంగ్ల తేదీ)",
                    "label_en": f"{m.name} Birthday (Gregorian)",
                }
            )
        except ValueError:
            pass

        if m.anniversary_date:
            try:
                anniv = dt.date.fromisoformat(m.anniversary_date)
                target_yr = year if year is not None else today_local.year
                try:
                    next_anniv = anniv.replace(year=target_yr)
                except ValueError:
                    next_anniv = dt.date(target_yr, 2, 28)
                if year is None and next_anniv < today_local:
                    next_anniv = anniv.replace(year=today_local.year + 1)
                events.append(
                    {
                        "member_id": m.id,
                        "member_name": m.name,
                        "relationship": m.relationship,
                        "photo_data_url": m.photo_data_url,
                        "event_type": "ANNIVERSARY",
                        "gregorian_date": next_anniv.isoformat(),
                        "days_remaining": (next_anniv - today_local).days,
                        "telugu_info_te": f"వివాహ వార్షికోత్సవం ({m.anniversary_date})",
                        "telugu_info_en": f"Anniversary ({m.anniversary_date})",
                        "label_te": f"{m.name} వార్షికోత్సవం",
                        "label_en": f"{m.name} Anniversary",
                    }
                )
            except ValueError:
                pass

    events.sort(key=lambda e: (e["gregorian_date"], e["event_type"]))
    return {"events": events}


@router.post("/family", response_model=FamilyMemberOut, status_code=status.HTTP_201_CREATED)
def family_create(
    payload: FamilyMemberCreate,
    current_user: UserModel = Depends(get_family_owner),
    db: Session = Depends(get_db),
):
    try:
        return create_family_member(db, current_user.id, payload)
    except ValueError as exc:
        raise HTTPException(status_code=422, detail=str(exc))


@router.patch("/family/{member_id}", response_model=FamilyMemberOut)
def family_update(
    member_id: str,
    payload: FamilyMemberUpdate,
    current_user: UserModel = Depends(get_family_owner),
    db: Session = Depends(get_db),
):
    try:
        return update_family_member(db, current_user.id, member_id, payload)
    except ValueError as exc:
        raise HTTPException(status_code=422, detail=str(exc))


@router.delete("/family/{member_id}")
def family_delete(
    member_id: str,
    current_user: UserModel = Depends(get_family_owner),
    db: Session = Depends(get_db),
):
    delete_family_member(db, current_user.id, member_id)
    return {"deleted": True}
