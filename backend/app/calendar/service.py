"""Gregorian and Telugu Amanta Lunar Calendar grid builders."""

from __future__ import annotations

import calendar
import datetime as dt
from zoneinfo import ZoneInfo

from app.astronomy.engine import snapshot_at, sunrise_for_local_date
from app.astronomy.telugu_calendar import find_lunation_for_masam, lunar_month_for_utc
from app.core.knowledge_base import MASAMS, TITHIS
from app.festivals.engine import festivals_for_year_by_date
from app.schemas.models import (
    BilingualLabel,
    CalendarCell,
    FestivalBadge,
    LocationInput,
    TeluguCalendarDay,
    TeluguCalendarResponse,
)

_GREG_MONTHS_TE = [
    "జనవరి", "ఫిబ్రవరి", "మార్చి", "ఏప్రిల్", "మే", "జూన్",
    "జూలై", "ఆగస్టు", "సెప్టెంబర్", "అక్టోబర్", "నవంబర్", "డిసెంబర్",
]


def build_gregorian_month(
    year: int, month: int, location: LocationInput
) -> dict:
    _, num_days = calendar.monthrange(year, month)
    first_dow = (dt.date(year, month, 1).weekday() + 1) % 7  # Sunday=0..Saturday=6

    cells: list[CalendarCell] = []
    for _ in range(first_dow):
        cells.append(
            CalendarCell(
                gregorian_date="",
                day=0,
                in_current_month=False,
            )
        )

    fest_by_date = festivals_for_year_by_date(year, location)
    prev_tithi_num = None
    seen_masams: list[str] = []
    samv_summary = None

    cached_linfo = None
    for day in range(1, num_days + 1):
        d = dt.date(year, month, day)
        d_iso = d.isoformat()
        sr_utc, day_start_utc, _ = sunrise_for_local_date(
            d, location.latitude, location.longitude, location.timezone
        )
        ref_utc = sr_utc or (day_start_utc + dt.timedelta(hours=12))
        snap = snapshot_at(ref_utc)
        if (
            cached_linfo is None
            or not (cached_linfo["nm_prev_utc"] <= ref_utc < cached_linfo["nm_next_utc"])
        ):
            cached_linfo = lunar_month_for_utc(ref_utc)
        linfo = cached_linfo

        t_num = snap["tithi_number"]
        t_status = "REGULAR"
        if prev_tithi_num is not None:
            diff = (t_num - prev_tithi_num) % 30
            if diff == 0:
                t_status = "REPEATED"
            elif diff > 1:
                t_status = "SKIPPED_AT_SUNRISE"
        prev_tithi_num = t_num

        if samv_summary is None:
            samv_summary = linfo["samvatsaram"]
        m_label = f"{'అధిక ' if linfo['is_adhika_masam'] else ''}{linfo['masam']['te']}"
        if m_label not in seen_masams:
            seen_masams.append(m_label)

        marker = None
        if t_num == 15:
            marker = "POURNAMI"
        elif t_num == 30:
            marker = "AMAVASYA"
        elif t_num in (11, 26):
            marker = "EKADASHI"

        day_fests = [
            FestivalBadge(id=f.id, te=f.te, en=f.en, category=f.category)
            for f in fest_by_date.get(d_iso, [])
        ]
        has_vratham = marker == "EKADASHI" or any(
            f.category in ("VRATHAM", "EKADASHI", "POURNAMI", "AMAVASYA")
            for f in day_fests
        )

        cells.append(
            CalendarCell(
                gregorian_date=d_iso,
                day=day,
                in_current_month=True,
                sunrise_tithi=BilingualLabel(**snap["tithi"]),
                tithi_status=t_status,
                paksham=BilingualLabel(**snap["paksham"]),
                masam=BilingualLabel(**linfo["masam"]),
                is_adhika_masam=linfo["is_adhika_masam"],
                lunar_phase_marker=marker,
                festivals=day_fests,
                has_vratham=has_vratham,
            )
        )

    month_name = BilingualLabel(
        id=f"MONTH_{month}",
        te=_GREG_MONTHS_TE[month - 1],
        en=calendar.month_name[month],
    )
    return {
        "year": year,
        "month": month,
        "month_name": month_name,
        "samvatsaram_summary": BilingualLabel(**samv_summary),
        "masam_summary": " / ".join(seen_masams),
        "cells": cells,
    }


def build_telugu_lunar_month(
    gregorian_year: int, masam_id: str, is_adhika: bool, location: LocationInput, meta
) -> TeluguCalendarResponse:
    matches = find_lunation_for_masam(gregorian_year, masam_id, is_adhika)
    if not matches and is_adhika:
        # Fallback cleanly to Nija month if user asks for Adhika in a year without that Adhika Masam
        matches = find_lunation_for_masam(gregorian_year, masam_id, False)
        if matches:
            meta.warnings.append(
                f"Adhika {masam_id} does not occur in {gregorian_year}; displaying Nija {masam_id}."
            )
    if not matches:
        raise ValueError(f"Lunar month {masam_id} not found for year {gregorian_year}")

    linfo = matches[0]
    tz = ZoneInfo(location.timezone)
    nm_prev_local = linfo["nm_prev_utc"].astimezone(tz).date()
    nm_next_local = linfo["nm_next_utc"].astimezone(tz).date()

    # Scan candidate local dates from nm_prev_local - 1 to nm_next_local + 1 whose sunrise falls in [nm_prev, nm_next]
    days: list[TeluguCalendarDay] = []
    fest_cache: dict[int, dict] = {}
    prev_t_num = None

    cur_d = nm_prev_local - dt.timedelta(days=1)
    end_d = nm_next_local + dt.timedelta(days=1)
    while cur_d <= end_d:
        sr_utc, day_start_utc, _ = sunrise_for_local_date(
            cur_d, location.latitude, location.longitude, location.timezone
        )
        ref_utc = sr_utc or (day_start_utc + dt.timedelta(hours=12))
        if linfo["nm_prev_utc"] <= ref_utc < linfo["nm_next_utc"]:
            snap = snapshot_at(ref_utc)
            t_num = snap["tithi_number"]
            is_rep = prev_t_num == t_num
            has_skip = prev_t_num is not None and ((t_num - prev_t_num) % 30) > 1
            prev_t_num = t_num

            if cur_d.year not in fest_cache:
                fest_cache[cur_d.year] = festivals_for_year_by_date(cur_d.year, location)
            day_fests = [
                FestivalBadge(id=f.id, te=f.te, en=f.en, category=f.category)
                for f in fest_cache[cur_d.year].get(cur_d.isoformat(), [])
            ]
            marker = None
            if t_num == 15:
                marker = "POURNAMI"
            elif t_num == 30:
                marker = "AMAVASYA"
            elif t_num in (11, 26):
                marker = "EKADASHI"

            days.append(
                TeluguCalendarDay(
                    gregorian_date=cur_d.isoformat(),
                    tithi=BilingualLabel(**snap["tithi"]),
                    paksham=BilingualLabel(**snap["paksham"]),
                    tithi_number=t_num,
                    is_repeated=is_rep,
                    has_skipped_before=has_skip,
                    sunrise_local=sr_utc.astimezone(tz).strftime("%H:%M") if sr_utc else None,
                    festivals=day_fests,
                    lunar_phase_marker=marker,
                )
            )
        cur_d += dt.timedelta(days=1)

    return TeluguCalendarResponse(
        meta=meta,
        samvatsaram=BilingualLabel(**linfo["samvatsaram"]),
        shaka_year=linfo["shaka_year"],
        masam=BilingualLabel(**linfo["masam"]),
        is_adhika_masam=linfo["is_adhika_masam"],
        gregorian_start=days[0].gregorian_date if days else nm_prev_local.isoformat(),
        gregorian_end=days[-1].gregorian_date if days else nm_next_local.isoformat(),
        days=days,
    )
