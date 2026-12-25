"""Telugu Birthday Finder & Two-Way Date Converter Services."""

from __future__ import annotations

import datetime as dt
from zoneinfo import ZoneInfo

from app.astronomy.engine import (
    find_crossing_forward,
    find_transitions_in_window,
    snapshot_at,
    sun_events_for_local_date,
    sunrise_for_local_date,
)
from app.astronomy.telugu_calendar import find_lunation_for_masam, lunar_month_for_utc
from app.core.knowledge_base import MASAMS, NAKSHATRAS, PAKSHAMS, TITHIS, WEEKDAYS
from app.panchangam.service import format_local_dt, get_daily_panchangam
from app.schemas.models import (
    BilingualLabel,
    BirthdayCalculationResponse,
    ConverterGregorianResponse,
    ConverterTeluguResponse,
    LocationInput,
    TeluguToGregorianMatch,
    TransitionWindow,
    UpcomingBirthdayItem,
    UpcomingBirthdayResponse,
)


def _weekday_label(d: dt.date) -> BilingualLabel:
    idx = (d.weekday() + 1) % 7
    return BilingualLabel(**WEEKDAYS[idx])


def _parse_time_str(time_str: str) -> dt.time:
    parts = [int(p) for p in time_str.strip().split(":")]
    if len(parts) == 2:
        return dt.time(parts[0], parts[1], 0)
    if len(parts) == 3:
        return dt.time(parts[0], parts[1], parts[2])
    raise ValueError(f"Invalid time format: {time_str}")


def _format_transitions(windows: list[dict], tz: ZoneInfo, ref_date: dt.date) -> list[TransitionWindow]:
    out = []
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


def calculate_birth_panchangam(
    birth_date_str: str, birth_time_str: str | None, location: LocationInput, meta
) -> BirthdayCalculationResponse:
    bdate = dt.date.fromisoformat(birth_date_str)
    tz = ZoneInfo(location.timezone)
    wd = _weekday_label(bdate)

    if birth_time_str and birth_time_str.strip():
        btime = _parse_time_str(birth_time_str)
        local_dt = dt.datetime.combine(bdate, btime, tzinfo=tz)
        utc_dt = local_dt.astimezone(dt.timezone.utc)
        snap = snapshot_at(utc_dt)
        linfo = lunar_month_for_utc(utc_dt)

        return BirthdayCalculationResponse(
            meta=meta,
            birth_date=birth_date_str,
            birth_time=btime.strftime("%H:%M:%S"),
            birth_time_known=True,
            weekday=wd,
            samvatsaram=BilingualLabel(**linfo["samvatsaram"]),
            masam=BilingualLabel(**linfo["masam"]),
            is_adhika_masam=linfo["is_adhika_masam"],
            paksham=BilingualLabel(**snap["paksham"]),
            janma_tithi=BilingualLabel(**snap["tithi"]),
            janma_nakshatra=BilingualLabel(**snap["nakshatra"]),
            nakshatra_pada=snap["nakshatra_pada"],
            janma_rashi=BilingualLabel(**snap["rashi"]),
            yoga=BilingualLabel(**snap["yoga"]),
            karana=BilingualLabel(**snap["karana"]),
            explanation=(
                f"Calculated for exact local birth time {btime.strftime('%H:%M:%S')} "
                f"({location.timezone}, UTC{local_dt.strftime('%z')})."
            ),
        )

    # Missing birth time: never fabricate a birth time or claim exact Nakshatra Pada/Rashi
    sunrise_panch = get_daily_panchangam(bdate, location, include_current=False)
    ev = sun_events_for_local_date(bdate, location.latitude, location.longitude, location.timezone)
    t_wins = find_transitions_in_window(ev["day_start_utc"], ev["day_end_utc"], "tithi")
    n_wins = find_transitions_in_window(ev["day_start_utc"], ev["day_end_utc"], "nakshatra")

    possible_tithis = _format_transitions(t_wins, tz, bdate)
    possible_naks = _format_transitions(n_wins, tz, bdate)
    linfo_sr = lunar_month_for_utc(ev["sunrise_utc"] or (ev["day_start_utc"] + dt.timedelta(hours=12)))

    if len(possible_tithis) > 1 or len(possible_naks) > 1:
        meta.data_status = "PARTIAL"
        explanation = (
            "Birth time was not provided. Multiple Tithis or Nakshatras occur on this date, "
            "so an exact Janma Tithi, Nakshatra Pada, and Janma Rashi require the birth time. "
            "Local sunrise Panchangam is shown as a reference alongside all daily transitions."
        )
    else:
        explanation = (
            "Birth time was not provided; sunrise reference and daily transitions are shown. "
            "Exact Nakshatra Pada still requires birth time."
        )

    return BirthdayCalculationResponse(
        meta=meta,
        birth_date=birth_date_str,
        birth_time=None,
        birth_time_known=False,
        weekday=wd,
        samvatsaram=BilingualLabel(**linfo_sr["samvatsaram"]),
        masam=BilingualLabel(**linfo_sr["masam"]),
        is_adhika_masam=linfo_sr["is_adhika_masam"],
        paksham=sunrise_panch.paksham,
        janma_tithi=None,
        janma_nakshatra=None,
        nakshatra_pada=None,
        janma_rashi=None,
        yoga=None,
        karana=None,
        sunrise_reference=sunrise_panch,
        possible_tithis=possible_tithis,
        possible_nakshatras=possible_naks,
        explanation=explanation,
    )


def calculate_upcoming_birthdays(
    birth_date_str: str,
    birth_time_str: str | None,
    location: LocationInput,
    observance_method: str,
    years_ahead: int,
    meta,
    start_year_override: int | None = None,
    include_past_in_year: bool = False,
) -> UpcomingBirthdayResponse:
    bdate = dt.date.fromisoformat(birth_date_str)
    tz = ZoneInfo(location.timezone)

    if birth_time_str and birth_time_str.strip():
        btime = _parse_time_str(birth_time_str)
        ref_utc = dt.datetime.combine(bdate, btime, tzinfo=tz).astimezone(dt.timezone.utc)
        time_note = f"exact birth time {btime.strftime('%H:%M')}"
    else:
        ev = sun_events_for_local_date(bdate, location.latitude, location.longitude, location.timezone)
        ref_utc = ev["sunrise_utc"] or (ev["day_start_utc"] + dt.timedelta(hours=12))
        time_note = "sunrise reference (birth time unknown)"
        meta.warnings.append(
            "Birth time omitted; annual dates are projected from the local sunrise Tithi/Nakshatra reference."
        )

    birth_snap = snapshot_at(ref_utc)
    birth_linfo = lunar_month_for_utc(ref_utc)

    target_masam_id = birth_linfo["masam"]["id"]
    target_tithi_num = birth_snap["tithi_number"]
    target_nak_num = birth_snap["nakshatra_number"]
    born_in_adhika = birth_linfo["is_adhika_masam"]

    today_local = dt.datetime.now(dt.timezone.utc).astimezone(tz).date()
    start_year = start_year_override if start_year_override is not None else today_local.year
    upcoming: list[UpcomingBirthdayItem] = []

    end_year = start_year if start_year_override is not None and include_past_in_year else start_year + years_ahead
    for yr in range(start_year, end_year + 1):
        # Always observe in Nija Masam if born in Nija; if born in Adhika, check Adhika first then Nija
        lunations = []
        if born_in_adhika:
            lunations = find_lunation_for_masam(yr, target_masam_id, True)
        if not lunations:
            lunations = find_lunation_for_masam(yr, target_masam_id, False)
        if not lunations:
            continue

        # Pick the lunation in or after today if multiple exist across year boundary
        for linfo in lunations:
            nm_prev = linfo["nm_prev_utc"]
            nm_next = linfo["nm_next_utc"]
            match_date = None
            match_snap = None
            note = ""

            if observance_method == "JANMA_TITHI":
                start_deg = ((target_tithi_num - 1) * 12.0) % 360.0
                end_deg = (target_tithi_num * 12.0) % 360.0
                probe = nm_prev + dt.timedelta(days=max(0.0, (target_tithi_num - 2) * 0.92))
                t_start = (
                    nm_prev
                    if target_tithi_num == 1
                    else find_crossing_forward(probe, start_deg, "tithi", max_days=30.0, step_hours=3.0)
                )
                t_end = (
                    nm_next
                    if target_tithi_num == 30
                    else find_crossing_forward(t_start + dt.timedelta(minutes=10), end_deg, "tithi", max_days=3.0, step_hours=1.5)
                )

                # Prefer local sunrise inside [t_start, t_end)
                cur = t_start.astimezone(tz).date() - dt.timedelta(days=1)
                end_d = t_end.astimezone(tz).date() + dt.timedelta(days=1)
                sunrise_matches: list[tuple[dt.date, dict]] = []
                while cur <= end_d:
                    sr_utc, day_start_utc, _ = sunrise_for_local_date(
                        cur, location.latitude, location.longitude, location.timezone
                    )
                    sr = sr_utc or (day_start_utc + dt.timedelta(hours=12))
                    if t_start <= sr < t_end:
                        sunrise_matches.append((cur, snapshot_at(sr)))
                    cur += dt.timedelta(days=1)

                if sunrise_matches:
                    match_date, match_snap = sunrise_matches[0]
                    note = (
                        "Repeated sunrise Tithi (observed on first sunrise)"
                        if len(sunrise_matches) > 1
                        else "Observed at local sunrise"
                    )
                else:
                    mid = t_start + (t_end - t_start) / 2
                    match_date = mid.astimezone(tz).date()
                    match_snap = snapshot_at(mid)
                    note = "Skipped sunrise (Kshaya Tithi); observed on active daytime date"
            else:
                # JANMA_NAKSHATRA within the Telugu lunar month (jump near target angle for speed)
                nak_span = 360.0 / 27.0
                start_deg = ((target_nak_num - 1) * nak_span) % 360.0
                end_deg = (target_nak_num * nak_span) % 360.0
                snap_nm = snapshot_at(nm_prev)
                if snap_nm["nakshatra_number"] == target_nak_num:
                    n_start = nm_prev
                    n_end = find_crossing_forward(
                        nm_prev + dt.timedelta(minutes=5), end_deg, "nakshatra", max_days=3.0, step_hours=1.5
                    )
                else:
                    # Moon moves ~13.18 deg/day; jump to 2 days before estimated crossing
                    deg_diff = (start_deg - snap_nm["sidereal_moon_deg"]) % 360.0
                    est_days = max(0.0, deg_diff / 13.176 - 2.0)
                    n_start = find_crossing_forward(
                        nm_prev + dt.timedelta(days=est_days),
                        start_deg,
                        "nakshatra",
                        max_days=10.0,
                        step_hours=3.0,
                    )
                    n_end = find_crossing_forward(
                        n_start + dt.timedelta(minutes=5), end_deg, "nakshatra", max_days=3.0, step_hours=1.5
                    )

                if n_start < nm_next:
                    cur = n_start.astimezone(tz).date() - dt.timedelta(days=1)
                    end_d = n_end.astimezone(tz).date() + dt.timedelta(days=1)
                    while cur <= end_d:
                        sr_utc, day_start_utc, _ = sunrise_for_local_date(
                            cur, location.latitude, location.longitude, location.timezone
                        )
                        sr = sr_utc or (day_start_utc + dt.timedelta(hours=12))
                        if n_start <= sr < n_end and nm_prev <= sr < nm_next:
                            match_date = cur
                            match_snap = snapshot_at(sr)
                            note = "Janma Nakshatra prevailing at sunrise in birth Masam"
                            break
                        cur += dt.timedelta(days=1)
                    if match_date is None:
                        mid = max(n_start, nm_prev) + (min(n_end, nm_next) - max(n_start, nm_prev)) / 2
                        match_date = mid.astimezone(tz).date()
                        match_snap = snapshot_at(mid)
                        note = "Janma Nakshatra active during daytime (non-sunrise)"

            if match_date and match_snap and (include_past_in_year or match_date >= today_local):
                if start_year_override is not None and include_past_in_year and match_date.year != start_year_override:
                    continue
                if not any(u.gregorian_date == match_date.isoformat() for u in upcoming):
                    upcoming.append(
                        UpcomingBirthdayItem(
                            year=match_date.year,
                            gregorian_date=match_date.isoformat(),
                            days_remaining=(match_date - today_local).days,
                            samvatsaram=BilingualLabel(**linfo["samvatsaram"]),
                            masam=BilingualLabel(**linfo["masam"]),
                            is_adhika_masam=linfo["is_adhika_masam"],
                            paksham=BilingualLabel(**match_snap["paksham"]),
                            tithi=BilingualLabel(**match_snap["tithi"]),
                            nakshatra=BilingualLabel(**match_snap["nakshatra"]),
                            convention_note=note,
                        )
                    )

    upcoming.sort(key=lambda x: x.gregorian_date)
    upcoming = upcoming[:years_ahead]

    convention_used = (
        f"Telugu Amanta Lunar Month + {observance_method} ({time_note})"
    )
    return UpcomingBirthdayResponse(
        meta=meta,
        observance_method=observance_method,
        convention_used=convention_used,
        upcoming=upcoming,
    )


def convert_gregorian_to_telugu(
    date_str: str, time_str: str | None, location: LocationInput, meta
) -> ConverterGregorianResponse:
    gdate = dt.date.fromisoformat(date_str)
    tz = ZoneInfo(location.timezone)
    ev = sun_events_for_local_date(gdate, location.latitude, location.longitude, location.timezone)

    if time_str and time_str.strip():
        t_obj = _parse_time_str(time_str)
        utc_dt = dt.datetime.combine(gdate, t_obj, tzinfo=tz).astimezone(dt.timezone.utc)
        time_mode = "EXACT"
        time_used = t_obj.strftime("%H:%M:%S")
    else:
        utc_dt = ev["sunrise_utc"] or (ev["day_start_utc"] + dt.timedelta(hours=12))
        time_mode = "LOCAL_SUNRISE"
        time_used = utc_dt.astimezone(tz).strftime("%H:%M:%S")

    snap = snapshot_at(utc_dt)
    linfo = lunar_month_for_utc(utc_dt)
    t_wins = find_transitions_in_window(ev["day_start_utc"], ev["day_end_utc"], "tithi")

    return ConverterGregorianResponse(
        meta=meta,
        gregorian_date=date_str,
        time_used=time_used,
        time_mode=time_mode,
        samvatsaram=BilingualLabel(**linfo["samvatsaram"]),
        shaka_year=linfo["shaka_year"],
        masam=BilingualLabel(**linfo["masam"]),
        is_adhika_masam=linfo["is_adhika_masam"],
        paksham=BilingualLabel(**snap["paksham"]),
        tithi=BilingualLabel(**snap["tithi"]),
        nakshatra=BilingualLabel(**snap["nakshatra"]),
        nakshatra_pada=snap["nakshatra_pada"],
        rashi=BilingualLabel(**snap["rashi"]),
        yoga=BilingualLabel(**snap["yoga"]),
        karana=BilingualLabel(**snap["karana"]),
        tithi_transitions=_format_transitions(t_wins, tz, gdate),
    )


def convert_telugu_to_gregorian(
    samvatsaram_id: str,
    gregorian_year: int,
    masam_id: str,
    paksham_id: str,
    tithi_number: int,
    is_adhika_masam: bool,
    location: LocationInput,
    meta,
) -> ConverterTeluguResponse:
    tz = ZoneInfo(location.timezone)
    tithi_idx = tithi_number if paksham_id == "SHUKLA" else 15 + tithi_number
    lunations = find_lunation_for_masam(gregorian_year, masam_id, is_adhika_masam)

    matches: list[TeluguToGregorianMatch] = []
    warnings: list[str] = []

    for linfo in lunations:
        if samvatsaram_id != "AUTO" and linfo["samvatsaram"]["id"] != samvatsaram_id:
            warnings.append(
                f"Lunation in {gregorian_year} belongs to {linfo['samvatsaram']['en']} "
                f"(requested {samvatsaram_id})."
            )
            continue

        nm_prev = linfo["nm_prev_utc"]
        nm_next = linfo["nm_next_utc"]
        start_deg = ((tithi_idx - 1) * 12.0) % 360.0
        end_deg = (tithi_idx * 12.0) % 360.0
        probe = nm_prev + dt.timedelta(days=max(0.0, (tithi_idx - 2) * 0.92))
        t_start = (
            nm_prev
            if tithi_idx == 1
            else find_crossing_forward(probe, start_deg, "tithi", max_days=30.0, step_hours=3.0)
        )
        t_end = (
            nm_next
            if tithi_idx == 30
            else find_crossing_forward(t_start + dt.timedelta(minutes=10), end_deg, "tithi", max_days=3.0, step_hours=1.5)
        )

        cur = t_start.astimezone(tz).date() - dt.timedelta(days=1)
        end_d = t_end.astimezone(tz).date() + dt.timedelta(days=1)
        found_sunrise = False

        while cur <= end_d:
            ev = sun_events_for_local_date(cur, location.latitude, location.longitude, location.timezone)
            sr = ev["sunrise_utc"] or (ev["day_start_utc"] + dt.timedelta(hours=12))
            if t_start <= sr < t_end:
                found_sunrise = True
                s_loc, _ = format_local_dt(t_start, tz, cur)
                e_loc, _ = format_local_dt(t_end, tz, cur)
                matches.append(
                    TeluguToGregorianMatch(
                        gregorian_date=cur.isoformat(),
                        sunrise_local=sr.astimezone(tz).strftime("%H:%M:%S") if ev["sunrise_utc"] else None,
                        tithi_start_local=s_loc,
                        tithi_end_local=e_loc,
                        sunrise_relation="Prevailing at local sunrise",
                        is_adhika_masam=linfo["is_adhika_masam"],
                        samvatsaram=BilingualLabel(**linfo["samvatsaram"]),
                    )
                )
            cur += dt.timedelta(days=1)

        if not found_sunrise:
            mid = t_start + (t_end - t_start) / 2
            mid_d = mid.astimezone(tz).date()
            ev = sun_events_for_local_date(mid_d, location.latitude, location.longitude, location.timezone)
            s_loc, _ = format_local_dt(t_start, tz, mid_d)
            e_loc, _ = format_local_dt(t_end, tz, mid_d)
            matches.append(
                TeluguToGregorianMatch(
                    gregorian_date=mid_d.isoformat(),
                    sunrise_local=ev["sunrise_utc"].astimezone(tz).strftime("%H:%M:%S") if ev["sunrise_utc"] else None,
                    tithi_start_local=s_loc,
                    tithi_end_local=e_loc,
                    sunrise_relation="Skipped at sunrise (Kshaya Tithi spanning daytime)",
                    is_adhika_masam=linfo["is_adhika_masam"],
                    samvatsaram=BilingualLabel(**linfo["samvatsaram"]),
                )
            )

    explanation = None
    if len(matches) > 1:
        meta.data_status = "AMBIGUOUS"
        explanation = (
            "Multiple Gregorian dates match this Telugu lunar date (either repeated sunrise Tithi "
            "or two occurrences of the lunar month overlapping the Gregorian year)."
        )
    elif warnings:
        explanation = " ".join(warnings)
        meta.data_status = "AMBIGUOUS"

    return ConverterTeluguResponse(
        meta=meta,
        matches=matches,
        ambiguity_explanation=explanation,
    )
