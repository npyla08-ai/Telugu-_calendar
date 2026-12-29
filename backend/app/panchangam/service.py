"""Daily Panchangam calculation service (5 limbs + traditional daily timings)."""

from __future__ import annotations

import datetime as dt
from functools import lru_cache
from typing import Optional
from zoneinfo import ZoneInfo

from app.astronomy.engine import (
    find_transitions_in_window,
    moon_illumination_and_phase,
    snapshot_at,
    sun_events_for_local_date,
)
from app.astronomy.telugu_calendar import ayanam_for_utc, lunar_month_for_utc
from app.core.cache import cached_compute
from app.core.knowledge_base import (
    GOWRI_DAY_BY_WEEKDAY,
    GOWRI_NIGHT_BY_WEEKDAY,
    GOWRI_SEGMENTS,
    HORA_PLANETS,
    HORA_WEEKDAY_START_IDX,
    RASHIS,
    WEEKDAYS,
)
from app.schemas.models import (
    BilingualLabel,
    DailyTimings,
    LocationInput,
    MoonPhaseInfo,
    PanchangamData,
    TimeWindow,
    TransitionWindow,
)

# Python weekday(): Monday=0 .. Sunday=6 -> convert to Sunday=0 .. Saturday=6
def _sun_weekday_idx(d: dt.date) -> int:
    return (d.weekday() + 1) % 7


# 1-indexed 8th-part slots for daytime [sunrise, sunset]
_RAHU_SLOT = {0: 8, 1: 2, 2: 7, 3: 5, 4: 6, 5: 4, 6: 3}
_YAMA_SLOT = {0: 5, 1: 4, 2: 3, 3: 2, 4: 1, 5: 7, 6: 6}
_GULIKA_SLOT = {0: 7, 1: 6, 2: 5, 3: 4, 4: 3, 5: 2, 6: 1}

# 1-indexed 15th-part daytime Durmuhurtham slots (Tuesday second slot is night 7th)
_DURMUHURTHAM_DAY_SLOTS = {
    0: [14],
    1: [9, 12],
    2: [4],
    3: [8],
    4: [6, 12],
    5: [4, 9],
    6: [1, 2],
}

# Varjyam & Amrita Ghadiyalu start offset (in Ghadiyalu out of 60) for each Nakshatra (1..27), duration 4 Ghadiyalu
_VARJYAM_START_GHADI = {
    1: 50, 2: 24, 3: 30, 4: 40, 5: 14, 6: 21, 7: 30, 8: 20, 9: 32,
    10: 30, 11: 20, 12: 18, 13: 21, 14: 20, 15: 14, 16: 14, 17: 10, 18: 14,
    19: 20, 20: 24, 21: 20, 22: 10, 23: 10, 24: 18, 25: 16, 26: 24, 27: 30,
}

_AMRITA_START_GHADI = {
    1: 42, 2: 48, 3: 54, 4: 52, 5: 38, 6: 35, 7: 54, 8: 44, 9: 56,
    10: 54, 11: 44, 12: 42, 13: 45, 14: 44, 15: 38, 16: 38, 17: 34, 18: 38,
    19: 44, 20: 48, 21: 44, 22: 34, 23: 34, 24: 42, 25: 40, 26: 48, 27: 54,
}


def format_local_dt(utc_dt: dt.datetime, tz: ZoneInfo, ref_date: dt.date) -> tuple[str, bool]:
    """Format UTC datetime in local timezone, annotating next/previous calendar dates explicitly."""
    local_dt = utc_dt.astimezone(tz)
    time_str = local_dt.strftime("%H:%M")
    delta_days = (local_dt.date() - ref_date).days
    if delta_days == 0:
        return time_str, False
    return f"{local_dt.strftime('%Y-%m-%d')} {time_str}", delta_days > 0


def _make_time_window(
    name_id: str,
    te: str,
    en: str,
    start_utc: dt.datetime,
    end_utc: dt.datetime,
    tz: ZoneInfo,
    ref_date: dt.date,
    is_auspicious: bool,
) -> TimeWindow:
    s_loc, _ = format_local_dt(start_utc, tz, ref_date)
    e_loc, _ = format_local_dt(end_utc, tz, ref_date)
    return TimeWindow(
        name=BilingualLabel(id=name_id, te=te, en=en),
        start_local=s_loc,
        end_local=e_loc,
        start_utc=start_utc.isoformat(),
        end_utc=end_utc.isoformat(),
        is_auspicious=is_auspicious,
    )


def _calculate_daily_timings(
    local_date: dt.date,
    sunrise_utc: Optional[dt.datetime],
    sunset_utc: Optional[dt.datetime],
    next_sunrise_utc: Optional[dt.datetime],
    nak_windows: list[dict],
    day_start_utc: dt.datetime,
    day_end_utc: dt.datetime,
    tz: ZoneInfo,
) -> DailyTimings:
    rahu = yama = gulika = abhijit = brahma = pradosha = nishita = None
    durmuhurthams: list[TimeWindow] = []
    wd = _sun_weekday_idx(local_date)

    if sunrise_utc and sunset_utc and sunset_utc > sunrise_utc:
        day_len = sunset_utc - sunrise_utc
        part8 = day_len / 8

        def slot8(slot: int, wid: str, te: str, en: str) -> TimeWindow:
            s = sunrise_utc + part8 * (slot - 1)
            e = sunrise_utc + part8 * slot
            return _make_time_window(wid, te, en, s, e, tz, local_date, False)

        rahu = slot8(_RAHU_SLOT[wd], "RAHU_KALAM", "రాహుకాలం", "Rahu Kalam")
        yama = slot8(_YAMA_SLOT[wd], "YAMAGANDAM", "యమగండం", "Yamagandam")
        gulika = slot8(_GULIKA_SLOT[wd], "GULIKA_KALAM", "గుళిక కాలం", "Gulika Kalam")

        brahma = _make_time_window(
            "BRAHMA_MUHURTHAM",
            "బ్రహ్మ ముహూర్తం",
            "Brahma Muhurtham",
            sunrise_utc - dt.timedelta(minutes=96),
            sunrise_utc - dt.timedelta(minutes=48),
            tz,
            local_date,
            True,
        )
        pradosha = _make_time_window(
            "PRADOSHA_KALAM",
            "ప్రదోష కాలం",
            "Pradosha Kalam",
            sunset_utc,
            sunset_utc + dt.timedelta(minutes=72),
            tz,
            local_date,
            True,
        )

        part15 = day_len / 15
        abhijit = _make_time_window(
            "ABHIJIT_MUHURTHAM",
            "అభిజిత్ ముహూర్తం",
            "Abhijit Muhurtham",
            sunrise_utc + part15 * 7,
            sunrise_utc + part15 * 8,
            tz,
            local_date,
            True,
        )

        for slot in _DURMUHURTHAM_DAY_SLOTS[wd]:
            durmuhurthams.append(
                _make_time_window(
                    "DURMUHURTHAM",
                    "దుర్ముహూర్తం",
                    "Durmuhurtham",
                    sunrise_utc + part15 * (slot - 1),
                    sunrise_utc + part15 * slot,
                    tz,
                    local_date,
                    False,
                )
            )
        if next_sunrise_utc and next_sunrise_utc > sunset_utc:
            night_part15 = (next_sunrise_utc - sunset_utc) / 15
            nishita = _make_time_window(
                "NISHITA_MUHURTHAM",
                "నిశీథ ముహూర్తం",
                "Nishita Muhurtham",
                sunset_utc + night_part15 * 7,
                sunset_utc + night_part15 * 8,
                tz,
                local_date,
                True,
            )
            if wd == 2:
                durmuhurthams.append(
                    _make_time_window(
                        "DURMUHURTHAM_NIGHT",
                        "దుర్ముహూర్తం (రాత్రి)",
                        "Durmuhurtham (Night)",
                        sunset_utc + night_part15 * 6,
                        sunset_utc + night_part15 * 7,
                        tz,
                        local_date,
                        False,
                    )
                )

    varjyam_list: list[TimeWindow] = []
    amrita_list: list[TimeWindow] = []
    for nw in nak_windows:
        nak_idx = nw["index"]
        n_start = nw["start_utc"]
        n_dur = nw["end_utc"] - n_start
        ghadi = n_dur / 60.0

        v_off = _VARJYAM_START_GHADI[nak_idx]
        v_s = n_start + ghadi * v_off
        v_e = v_s + ghadi * 4.0
        if v_e > day_start_utc and v_s < day_end_utc:
            varjyam_list.append(
                _make_time_window("VARJYAM", "వర్జ్యం", "Varjyam", v_s, v_e, tz, local_date, False)
            )

        a_off = _AMRITA_START_GHADI[nak_idx]
        a_s = n_start + ghadi * a_off
        a_e = a_s + ghadi * 4.0
        if a_e > day_start_utc and a_s < day_end_utc:
            amrita_list.append(
                _make_time_window(
                    "AMRITA_GHADIYALU",
                    "అమృత ఘడియలు",
                    "Amrita Ghadiyalu",
                    a_s,
                    a_e,
                    tz,
                    local_date,
                    True,
                )
            )

    return DailyTimings(
        rahu_kalam=rahu,
        yamagandam=yama,
        gulika_kalam=gulika,
        abhijit_muhurtham=abhijit,
        brahma_muhurtham=brahma,
        pradosha_kalam=pradosha,
        nishita_muhurtham=nishita,
        durmuhurtham=durmuhurthams,
        varjyam=varjyam_list,
        amrita_ghadiyalu=amrita_list,
    )


def compute_compact_day_timings(
    local_date: dt.date,
    sunrise_utc: Optional[dt.datetime],
    sunset_utc: Optional[dt.datetime],
    nak_windows: list[dict],
    day_start_utc: dt.datetime,
    day_end_utc: dt.datetime,
    tz: ZoneInfo,
) -> dict[str, Optional[str]]:
    """Compute concise daily timing strings matching Daily Panchangam for calendar cells."""
    wd = _sun_weekday_idx(local_date)
    abhijit_str: Optional[str] = None
    rahu_str: Optional[str] = None
    dur_str: Optional[str] = None

    def _fmt_span(s: dt.datetime, e: dt.datetime) -> str:
        sl, _ = format_local_dt(s, tz, local_date)
        el, _ = format_local_dt(e, tz, local_date)
        return f"{sl} - {el}"

    if sunrise_utc and sunset_utc and sunset_utc > sunrise_utc:
        day_len = sunset_utc - sunrise_utc
        part8 = day_len / 8
        r_slot = _RAHU_SLOT[wd]
        rahu_str = _fmt_span(sunrise_utc + part8 * (r_slot - 1), sunrise_utc + part8 * r_slot)

        part15 = day_len / 15
        abhijit_str = _fmt_span(sunrise_utc + part15 * 7, sunrise_utc + part15 * 8)

        d_slots = _DURMUHURTHAM_DAY_SLOTS[wd]
        if d_slots:
            s0 = d_slots[0]
            dur_str = _fmt_span(sunrise_utc + part15 * (s0 - 1), sunrise_utc + part15 * s0)

    varjyam_str: Optional[str] = None
    amrita_str: Optional[str] = None
    for nw in nak_windows:
        if nw["end_utc"] <= day_start_utc or nw["start_utc"] >= day_end_utc:
            continue
        nak_idx = nw["index"]
        n_start = nw["start_utc"]
        ghadi = (nw["end_utc"] - n_start) / 60.0

        if varjyam_str is None:
            v_s = n_start + ghadi * _VARJYAM_START_GHADI[nak_idx]
            v_e = v_s + ghadi * 4.0
            if v_e > day_start_utc and v_s < day_end_utc:
                varjyam_str = _fmt_span(v_s, v_e)

        if amrita_str is None:
            a_s = n_start + ghadi * _AMRITA_START_GHADI[nak_idx]
            a_e = a_s + ghadi * 4.0
            if a_e > day_start_utc and a_s < day_end_utc:
                amrita_str = _fmt_span(a_s, a_e)

    return {
        "abhijit_local": abhijit_str,
        "amrita_local": amrita_str,
        "rahu_kalam_local": rahu_str,
        "durmuhurtham_local": dur_str,
        "varjyam_local": varjyam_str,
    }


def _calculate_hora_and_gowri(
    local_date: dt.date,
    sunrise_utc: Optional[dt.datetime],
    sunset_utc: Optional[dt.datetime],
    next_sunrise_utc: Optional[dt.datetime],
    tz: ZoneInfo,
) -> tuple[list[TimeWindow], list[TimeWindow], list[TimeWindow], list[TimeWindow]]:
    hora_day: list[TimeWindow] = []
    hora_night: list[TimeWindow] = []
    gowri_day: list[TimeWindow] = []
    gowri_night: list[TimeWindow] = []

    wd = _sun_weekday_idx(local_date)
    if sunrise_utc and sunset_utc and sunset_utc > sunrise_utc:
        h_start = HORA_WEEKDAY_START_IDX[wd]
        h_step = (sunset_utc - sunrise_utc) / 12
        for i in range(12):
            lbl, is_good = HORA_PLANETS[(h_start + i) % 7]
            hora_day.append(
                _make_time_window(
                    f"HORA_{lbl['id']}",
                    lbl["te"],
                    lbl["en"],
                    sunrise_utc + h_step * i,
                    sunrise_utc + h_step * (i + 1),
                    tz,
                    local_date,
                    is_good,
                )
            )
        g_step = (sunset_utc - sunrise_utc) / 8
        for i, seg_key in enumerate(GOWRI_DAY_BY_WEEKDAY[wd]):
            lbl, is_good = GOWRI_SEGMENTS[seg_key]
            gowri_day.append(
                _make_time_window(
                    lbl["id"],
                    lbl["te"],
                    lbl["en"],
                    sunrise_utc + g_step * i,
                    sunrise_utc + g_step * (i + 1),
                    tz,
                    local_date,
                    is_good,
                )
            )

    if sunset_utc and next_sunrise_utc and next_sunrise_utc > sunset_utc:
        h_start = HORA_WEEKDAY_START_IDX[wd]
        hn_step = (next_sunrise_utc - sunset_utc) / 12
        for i in range(12):
            lbl, is_good = HORA_PLANETS[(h_start + 12 + i) % 7]
            hora_night.append(
                _make_time_window(
                    f"HORA_{lbl['id']}",
                    lbl["te"],
                    lbl["en"],
                    sunset_utc + hn_step * i,
                    sunset_utc + hn_step * (i + 1),
                    tz,
                    local_date,
                    is_good,
                )
            )
        gn_step = (next_sunrise_utc - sunset_utc) / 8
        for i, seg_key in enumerate(GOWRI_NIGHT_BY_WEEKDAY[wd]):
            lbl, is_good = GOWRI_SEGMENTS[seg_key]
            gowri_night.append(
                _make_time_window(
                    lbl["id"],
                    lbl["te"],
                    lbl["en"],
                    sunset_utc + gn_step * i,
                    sunset_utc + gn_step * (i + 1),
                    tz,
                    local_date,
                    is_good,
                )
            )

    return hora_day, hora_night, gowri_day, gowri_night


def _format_transitions(
    windows: list[dict], tz: ZoneInfo, ref_date: dt.date
) -> list[TransitionWindow]:
    out: list[TransitionWindow] = []
    for w in windows:
        s_loc, _ = format_local_dt(w["start_utc"], tz, ref_date)
        e_loc, crosses = format_local_dt(w["end_utc"], tz, ref_date)
        out.append(
            TransitionWindow(
                item=BilingualLabel(**w["item"]),
                pada=w.get("pada"),
                start_utc=w["start_utc"].isoformat(),
                end_utc=w["end_utc"].isoformat(),
                start_local=s_loc,
                end_local=e_loc,
                crosses_midnight=crosses,
            )
        )
    return out


def _compute_daily_panchangam_raw(
    date_iso: str, lat_r: float, lon_r: float, timezone_name: str
) -> dict:
    local_date = dt.date.fromisoformat(date_iso)
    tz = ZoneInfo(timezone_name)
    events = sun_events_for_local_date(local_date, lat_r, lon_r, timezone_name)
    next_events = sun_events_for_local_date(
        local_date + dt.timedelta(days=1), lat_r, lon_r, timezone_name
    )

    day_start_utc = events["day_start_utc"]
    day_end_utc = events["day_end_utc"]
    sunrise_utc = events["sunrise_utc"]
    sunset_utc = events["sunset_utc"]

    # Reference instant: local sunrise if available, else local noon
    ref_utc = sunrise_utc or (day_start_utc + dt.timedelta(hours=12))
    sunrise_snap = snapshot_at(ref_utc)
    lunar_info = lunar_month_for_utc(ref_utc)
    ayanam = ayanam_for_utc(ref_utc)
    phase = moon_illumination_and_phase(ref_utc)

    tithi_wins = find_transitions_in_window(day_start_utc, day_end_utc, "tithi")
    nak_wins = find_transitions_in_window(day_start_utc, day_end_utc, "nakshatra")
    yoga_wins = find_transitions_in_window(day_start_utc, day_end_utc, "yoga")
    karana_wins = find_transitions_in_window(day_start_utc, day_end_utc, "karana")

    timings = _calculate_daily_timings(
        local_date=local_date,
        sunrise_utc=sunrise_utc,
        sunset_utc=sunset_utc,
        next_sunrise_utc=next_events["sunrise_utc"],
        nak_windows=nak_wins,
        day_start_utc=day_start_utc,
        day_end_utc=day_end_utc,
        tz=tz,
    )
    hora_day, hora_night, gowri_day, gowri_night = _calculate_hora_and_gowri(
        local_date=local_date,
        sunrise_utc=sunrise_utc,
        sunset_utc=sunset_utc,
        next_sunrise_utc=next_events["sunrise_utc"],
        tz=tz,
    )
    chandrashtama = RASHIS[((sunrise_snap["rashi_number"] - 1) + 5) % 12]

    wd = WEEKDAYS[_sun_weekday_idx(local_date)]

    def fmt_opt(u: Optional[dt.datetime]) -> Optional[str]:
        if not u:
            return None
        return u.astimezone(tz).strftime("%H:%M:%S")

    return PanchangamData(
        date=date_iso,
        weekday=BilingualLabel(**wd),
        samvatsaram=BilingualLabel(**lunar_info["samvatsaram"]),
        shaka_year=lunar_info["shaka_year"],
        masam=BilingualLabel(**lunar_info["masam"]),
        is_adhika_masam=lunar_info["is_adhika_masam"],
        paksham=BilingualLabel(**sunrise_snap["paksham"]),
        ruthuvu=BilingualLabel(**lunar_info["ruthuvu"]),
        ayanam=BilingualLabel(**ayanam),
        sunrise_local=fmt_opt(sunrise_utc),
        sunset_local=fmt_opt(sunset_utc),
        moonrise_local=fmt_opt(events["moonrise_utc"]),
        moonset_local=fmt_opt(events["moonset_utc"]),
        special_sun_condition=events["special_sun_condition"],
        moon_phase=MoonPhaseInfo(
            illumination_pct=phase["illumination_pct"],
            phase_angle_deg=phase["phase_angle_deg"],
            waxing=phase["waxing"],
            label=BilingualLabel(**phase["label"]),
        ),
        sunrise_tithi=BilingualLabel(**sunrise_snap["tithi"]),
        sunrise_nakshatra=BilingualLabel(**sunrise_snap["nakshatra"]),
        sunrise_nakshatra_pada=sunrise_snap["nakshatra_pada"],
        sunrise_rashi=BilingualLabel(**sunrise_snap["rashi"]),
        chandrashtama_rashi=BilingualLabel(**chandrashtama),
        sunrise_yoga=BilingualLabel(**sunrise_snap["yoga"]),
        sunrise_karana=BilingualLabel(**sunrise_snap["karana"]),
        tithi_transitions=_format_transitions(tithi_wins, tz, local_date),
        nakshatra_transitions=_format_transitions(nak_wins, tz, local_date),
        yoga_transitions=_format_transitions(yoga_wins, tz, local_date),
        karana_transitions=_format_transitions(karana_wins, tz, local_date),
        timings=timings,
        hora_day=hora_day,
        hora_night=hora_night,
        gowri_day=gowri_day,
        gowri_night=gowri_night,
    ).model_dump()


@lru_cache(maxsize=512)
def _cached_daily_panchangam(
    date_iso: str, lat_r: float, lon_r: float, timezone_name: str
) -> PanchangamData:
    raw = cached_compute(
        "panchangam_day",
        (date_iso, lat_r, lon_r, timezone_name),
        lambda: _compute_daily_panchangam_raw(date_iso, lat_r, lon_r, timezone_name),
    )
    return PanchangamData(**raw)


def get_daily_panchangam(
    local_date: dt.date, location: LocationInput, include_current: bool = True
) -> PanchangamData:
    """Compute Daily Panchangam (cached by date + location + tz) and optionally attach current instant limbs."""
    base = _cached_daily_panchangam(
        local_date.isoformat(),
        round(location.latitude, 4),
        round(location.longitude, 4),
        location.timezone,
    ).model_copy(deep=True)

    if include_current:
        now_utc = dt.datetime.now(dt.timezone.utc)
        now_local_date = now_utc.astimezone(ZoneInfo(location.timezone)).date()
        if now_local_date == local_date:
            cur_snap = snapshot_at(now_utc)
            base.current_tithi = BilingualLabel(**cur_snap["tithi"])
            base.current_nakshatra = BilingualLabel(**cur_snap["nakshatra"])
            base.current_nakshatra_pada = cur_snap["nakshatra_pada"]
            base.current_rashi = BilingualLabel(**cur_snap["rashi"])
            base.current_yoga = BilingualLabel(**cur_snap["yoga"])
            base.current_karana = BilingualLabel(**cur_snap["karana"])

    return base
