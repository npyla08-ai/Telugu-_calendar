"""Gregorian and Telugu Amanta Lunar Calendar grid builders."""

from __future__ import annotations

import calendar
import datetime as dt
from zoneinfo import ZoneInfo

from app.astronomy.engine import (
    find_transitions_in_window,
    snapshots_at_many,
    sunrises_and_sunsets_for_date_range,
    sunrises_for_date_range,
)
from app.astronomy.telugu_calendar import (
    all_lunations_for_year,
    find_lunation_for_masam,
    lunar_month_for_utc,
)
from app.core.cache import cached_compute, put_cached
from app.festivals.engine import festivals_for_year_by_date
from app.panchangam.service import compute_compact_day_timings, format_local_dt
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


def _build_lunation_lookup(year: int) -> list[dict]:
    lunations: list[dict] = []
    seen_starts: set[str] = set()
    for yr in (year - 1, year, year + 1):
        try:
            for linfo in all_lunations_for_year(yr):
                key = linfo["nm_prev_utc"].isoformat()
                if key not in seen_starts:
                    seen_starts.add(key)
                    lunations.append(linfo)
        except Exception:
            pass
    lunations.sort(key=lambda x: x["nm_prev_utc"])
    return lunations


def _find_lunation_for_instant(
    ref_utc: dt.datetime, lunations: list[dict]
) -> dict:
    for linfo in lunations:
        if linfo["nm_prev_utc"] <= ref_utc < linfo["nm_next_utc"]:
            return linfo
    return lunar_month_for_utc(ref_utc)


def _assemble_gregorian_month(
    year: int,
    month: int,
    snaps_by_date: dict[dt.date, dict],
    sr_ss_map: dict[dt.date, tuple[dt.datetime | None, dt.datetime | None, dt.datetime, dt.datetime]],
    tithi_windows: list[dict],
    nak_windows: list[dict],
    tz: ZoneInfo,
    lunations: list[dict],
    fest_by_date: dict[str, list],
) -> dict:
    _, num_days = calendar.monthrange(year, month)
    first_dow = (dt.date(year, month, 1).weekday() + 1) % 7  # Sunday=0..Saturday=6

    cells: list[dict] = [
        CalendarCell(gregorian_date="", day=0, in_current_month=False).model_dump()
        for _ in range(first_dow)
    ]

    prev_tithi_num = None
    seen_masams: list[str] = []
    samv_summary = None
    cached_linfo = None
    win_idx = 0

    for day in range(1, num_days + 1):
        d = dt.date(year, month, day)
        d_iso = d.isoformat()
        snap = snaps_by_date[d]
        ref_utc = snap["utc"]
        sr_utc, ss_utc, day_start_utc, day_end_utc = sr_ss_map[d]
        if (
            cached_linfo is None
            or not (cached_linfo["nm_prev_utc"] <= ref_utc < cached_linfo["nm_next_utc"])
        ):
            cached_linfo = _find_lunation_for_instant(ref_utc, lunations)
        linfo = cached_linfo

        while win_idx < len(tithi_windows) and tithi_windows[win_idx]["end_utc"] <= ref_utc:
            win_idx += 1
        tithi_end_local = None
        if win_idx < len(tithi_windows):
            w = tithi_windows[win_idx]
            if w["start_utc"] <= ref_utc < w["end_utc"]:
                tithi_end_local, _ = format_local_dt(w["end_utc"], tz, d)

        compact_timings = compute_compact_day_timings(
            d, sr_utc, ss_utc, nak_windows, day_start_utc, day_end_utc, tz
        )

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
                tithi_end_local=tithi_end_local,
                sunrise_nakshatra=BilingualLabel(**snap["nakshatra"]),
                sunrise_local=sr_utc.astimezone(tz).strftime("%H:%M") if sr_utc else None,
                abhijit_local=compact_timings["abhijit_local"],
                amrita_local=compact_timings["amrita_local"],
                rahu_kalam_local=compact_timings["rahu_kalam_local"],
                durmuhurtham_local=compact_timings["durmuhurtham_local"],
                varjyam_local=compact_timings["varjyam_local"],
                tithi_status=t_status,
                paksham=BilingualLabel(**snap["paksham"]),
                masam=BilingualLabel(**linfo["masam"]),
                is_adhika_masam=linfo["is_adhika_masam"],
                lunar_phase_marker=marker,
                festivals=day_fests,
                has_vratham=has_vratham,
            ).model_dump()
        )

    month_name = BilingualLabel(
        id=f"MONTH_{month}",
        te=_GREG_MONTHS_TE[month - 1],
        en=calendar.month_name[month],
    )
    return {
        "year": year,
        "month": month,
        "month_name": month_name.model_dump(),
        "samvatsaram_summary": BilingualLabel(**samv_summary).model_dump(),
        "masam_summary": " / ".join(seen_masams),
        "cells": cells,
    }


def _compute_gregorian_month_raw(
    year: int, month: int, lat_r: float, lon_r: float, timezone_name: str
) -> dict:
    _, num_days = calendar.monthrange(year, month)
    start_d = dt.date(year, month, 1)
    end_d = dt.date(year, month, num_days)
    loc = LocationInput(
        id="calc",
        city="Calc",
        country="Calc",
        latitude=lat_r,
        longitude=lon_r,
        timezone=timezone_name,
    )
    tz = ZoneInfo(timezone_name)
    sr_ss_map = sunrises_and_sunsets_for_date_range(start_d, end_d, lat_r, lon_r, timezone_name)
    dates = [dt.date(year, month, day) for day in range(1, num_days + 1)]
    refs = [
        (sr_ss_map[d][0] or (sr_ss_map[d][2] + dt.timedelta(hours=12))) for d in dates
    ]
    snaps = snapshots_at_many(refs)
    snaps_by_date = {d: s for d, s in zip(dates, snaps)}
    tithi_wins = find_transitions_in_window(refs[0], refs[-1] + dt.timedelta(hours=6), "tithi")
    nak_wins = find_transitions_in_window(
        sr_ss_map[dates[0]][2] - dt.timedelta(hours=12),
        sr_ss_map[dates[-1]][3] + dt.timedelta(hours=12),
        "nakshatra",
    )
    lunations = _build_lunation_lookup(year)
    fest_by_date = festivals_for_year_by_date(year, loc)
    return _assemble_gregorian_month(
        year, month, snaps_by_date, sr_ss_map, tithi_wins, nak_wins, tz, lunations, fest_by_date
    )


def build_gregorian_month(
    year: int, month: int, location: LocationInput
) -> dict:
    lat_r = round(location.latitude, 4)
    lon_r = round(location.longitude, 4)
    return cached_compute(
        "gregorian_month",
        (year, month, lat_r, lon_r, location.timezone),
        lambda: _compute_gregorian_month_raw(
            year, month, lat_r, lon_r, location.timezone
        ),
    )


def _compute_gregorian_year_raw(
    year: int, lat_r: float, lon_r: float, timezone_name: str
) -> list[dict]:
    start_d = dt.date(year, 1, 1)
    end_d = dt.date(year, 12, 31)
    loc = LocationInput(
        id="calc",
        city="Calc",
        country="Calc",
        latitude=lat_r,
        longitude=lon_r,
        timezone=timezone_name,
    )
    tz = ZoneInfo(timezone_name)
    sr_ss_map = sunrises_and_sunsets_for_date_range(start_d, end_d, lat_r, lon_r, timezone_name)
    all_dates = sorted(sr_ss_map.keys())
    refs = [
        (sr_ss_map[d][0] or (sr_ss_map[d][2] + dt.timedelta(hours=12))) for d in all_dates
    ]
    snaps = snapshots_at_many(refs)
    snaps_by_date = {d: s for d, s in zip(all_dates, snaps)}
    tithi_wins = find_transitions_in_window(refs[0], refs[-1] + dt.timedelta(hours=6), "tithi")
    nak_wins = find_transitions_in_window(
        sr_ss_map[all_dates[0]][2] - dt.timedelta(hours=12),
        sr_ss_map[all_dates[-1]][3] + dt.timedelta(hours=12),
        "nakshatra",
    )
    lunations = _build_lunation_lookup(year)
    fest_by_date = festivals_for_year_by_date(year, loc)

    months: list[dict] = []
    for month in range(1, 13):
        m_payload = _assemble_gregorian_month(
            year, month, snaps_by_date, sr_ss_map, tithi_wins, nak_wins, tz, lunations, fest_by_date
        )
        put_cached(
            "gregorian_month",
            (year, month, lat_r, lon_r, timezone_name),
            m_payload,
        )
        months.append(m_payload)
    return months


def build_gregorian_year(year: int, location: LocationInput) -> list[dict]:
    lat_r = round(location.latitude, 4)
    lon_r = round(location.longitude, 4)
    return cached_compute(
        "gregorian_year",
        (year, lat_r, lon_r, location.timezone),
        lambda: _compute_gregorian_year_raw(year, lat_r, lon_r, location.timezone),
    )


def build_telugu_lunar_month(
    gregorian_year: int, masam_id: str, is_adhika: bool, location: LocationInput, meta
) -> TeluguCalendarResponse:
    lat_r = round(location.latitude, 4)
    lon_r = round(location.longitude, 4)

    def _compute() -> dict:
        warnings: list[str] = []
        matches = find_lunation_for_masam(gregorian_year, masam_id, is_adhika)
        if not matches and is_adhika:
            matches = find_lunation_for_masam(gregorian_year, masam_id, False)
            if matches:
                warnings.append(
                    f"Adhika {masam_id} does not occur in {gregorian_year}; displaying Nija {masam_id}."
                )
        if not matches:
            raise ValueError(f"Lunar month {masam_id} not found for year {gregorian_year}")

        linfo = matches[0]
        tz = ZoneInfo(location.timezone)
        nm_prev_local = linfo["nm_prev_utc"].astimezone(tz).date()
        nm_next_local = linfo["nm_next_utc"].astimezone(tz).date()

        start_d = nm_prev_local - dt.timedelta(days=1)
        end_d = nm_next_local + dt.timedelta(days=1)
        sr_map = sunrises_for_date_range(start_d, end_d, lat_r, lon_r, location.timezone)

        cand_dates: list[dt.date] = []
        cand_refs: list[dt.datetime] = []
        cand_srs: list[dt.datetime | None] = []
        cur_d = start_d
        while cur_d <= end_d:
            sr_utc, day_start_utc, _ = sr_map[cur_d]
            ref_utc = sr_utc or (day_start_utc + dt.timedelta(hours=12))
            if linfo["nm_prev_utc"] <= ref_utc < linfo["nm_next_utc"]:
                cand_dates.append(cur_d)
                cand_refs.append(ref_utc)
                cand_srs.append(sr_utc)
            cur_d += dt.timedelta(days=1)

        snaps = snapshots_at_many(cand_refs)
        days: list[dict] = []
        fest_cache: dict[int, dict] = {}
        prev_t_num = None

        for d, sr_utc, snap in zip(cand_dates, cand_srs, snaps):
            t_num = snap["tithi_number"]
            is_rep = prev_t_num == t_num
            has_skip = prev_t_num is not None and ((t_num - prev_t_num) % 30) > 1
            prev_t_num = t_num

            if d.year not in fest_cache:
                fest_cache[d.year] = festivals_for_year_by_date(d.year, location)
            day_fests = [
                FestivalBadge(id=f.id, te=f.te, en=f.en, category=f.category)
                for f in fest_cache[d.year].get(d.isoformat(), [])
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
                    gregorian_date=d.isoformat(),
                    tithi=BilingualLabel(**snap["tithi"]),
                    paksham=BilingualLabel(**snap["paksham"]),
                    tithi_number=t_num,
                    is_repeated=is_rep,
                    has_skipped_before=has_skip,
                    sunrise_local=sr_utc.astimezone(tz).strftime("%H:%M") if sr_utc else None,
                    festivals=day_fests,
                    lunar_phase_marker=marker,
                ).model_dump()
            )

        return {
            "warnings": warnings,
            "samvatsaram": linfo["samvatsaram"],
            "shaka_year": linfo["shaka_year"],
            "masam": linfo["masam"],
            "is_adhika_masam": linfo["is_adhika_masam"],
            "gregorian_start": days[0]["gregorian_date"] if days else nm_prev_local.isoformat(),
            "gregorian_end": days[-1]["gregorian_date"] if days else nm_next_local.isoformat(),
            "days": days,
        }

    raw = cached_compute(
        "telugu_month",
        (gregorian_year, masam_id, int(bool(is_adhika)), lat_r, lon_r, location.timezone),
        _compute,
    )
    for w in raw.get("warnings", []):
        meta.warnings.append(w)

    return TeluguCalendarResponse(
        meta=meta,
        samvatsaram=BilingualLabel(**raw["samvatsaram"]),
        shaka_year=raw["shaka_year"],
        masam=BilingualLabel(**raw["masam"]),
        is_adhika_masam=raw["is_adhika_masam"],
        gregorian_start=raw["gregorian_start"],
        gregorian_end=raw["gregorian_end"],
        days=[TeluguCalendarDay(**d) for d in raw["days"]],
    )
