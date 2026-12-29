"""Shared Drik Ganitha Astronomical Engine (Skyfield + NASA JPL DE440s).

All planetary longitudes are geocentric apparent ecliptic longitudes referred
to the true equinox and ecliptic of date, converted to sidereal longitudes
using Lahiri (Chitra Paksha) Ayanamsa.
"""

from __future__ import annotations

import datetime as dt
import math
from functools import lru_cache
from pathlib import Path
from typing import Literal, Optional
from zoneinfo import ZoneInfo

import numpy as np
from skyfield import almanac
from skyfield.api import Loader, Time, wgs84
from skyfield.framelib import ecliptic_frame
from skyfield.nutationlib import iau2000b_radians

from app.astronomy.root_finding import brent_root, normalize_deg, signed_angle_diff
from app.core.config import settings
from app.core.knowledge_base import (
    KARANAS,
    NAKSHATRAS,
    PAKSHAMS,
    RASHIS,
    TITHIS,
    YOGAS,
    LabelEntry,
    karana_for_half_tithi,
)

NAKSHATRA_SPAN_DEG = 360.0 / 27.0
PADA_SPAN_DEG = 360.0 / 108.0


class EphemerisUnavailableError(RuntimeError):
    """Raised when the required ephemeris file is missing or date is out of range."""


@lru_cache(maxsize=1)
def _load_skyfield():
    eph_dir = Path(settings.ephemeris_dir)
    bsp_path = eph_dir / settings.ephemeris_filename
    if not bsp_path.exists():
        raise EphemerisUnavailableError(
            f"Ephemeris file not found at {bsp_path}. Run setup to provide {settings.ephemeris_filename}."
        )
    loader = Loader(str(eph_dir), verbose=False)
    ts = loader.timescale()
    eph = loader(settings.ephemeris_filename)
    return ts, eph, eph["earth"], eph["sun"], eph["moon"]


def ensure_supported_year(year: int) -> None:
    if year < settings.supported_min_year or year > settings.supported_max_year:
        raise ValueError(
            f"Date year {year} outside supported ephemeris range "
            f"[{settings.supported_min_year}, {settings.supported_max_year}]."
        )


def _to_utc(dt_obj: dt.datetime) -> dt.datetime:
    if dt_obj.tzinfo is None:
        return dt_obj.replace(tzinfo=dt.timezone.utc)
    return dt_obj.astimezone(dt.timezone.utc)


def to_sf_time(dt_utc: dt.datetime) -> Time:
    dt_utc = _to_utc(dt_utc)
    ensure_supported_year(dt_utc.year)
    ts, *_ = _load_skyfield()
    return ts.from_datetime(dt_utc)


def sf_time_to_utc(t: Time) -> dt.datetime:
    d = t.utc_datetime()
    if d.tzinfo is None:
        return d.replace(tzinfo=dt.timezone.utc)
    return d.astimezone(dt.timezone.utc)


def julian_day_ut(dt_utc: dt.datetime) -> float:
    return float(to_sf_time(dt_utc).ut1)


def julian_day_tt(dt_utc: dt.datetime) -> float:
    return float(to_sf_time(dt_utc).tt)


def lahiri_ayanamsa_deg(t: Time) -> float:
    """True Lahiri (Chitra Paksha) Ayanamsa in degrees for apparent ecliptic of date.

    Includes IAU 1976 general precession from J2000.0 (23d51m25.5324s) plus
    nutation in longitude (delta psi), canceling nutation when subtracted from
    true apparent tropical ecliptic longitude.
    """
    centuries = (t.tt - 2451545.0) / 36525.0
    mean_ayan = 23.857092333333333 + (
        5029.0966 * centuries
        + 1.11113 * centuries * centuries
        - 0.000006 * centuries * centuries * centuries
    ) / 3600.0
    dpsi_rad, _ = iau2000b_radians(t)
    return mean_ayan + math.degrees(dpsi_rad)


def tropical_sun_moon_lon(t: Time) -> tuple[float, float]:
    _, _, earth, sun, moon = _load_skyfield()
    e_at = earth.at(t)
    _, slon, _ = e_at.observe(sun).apparent().frame_latlon(ecliptic_frame)
    _, mlon, _ = e_at.observe(moon).apparent().frame_latlon(ecliptic_frame)
    return normalize_deg(float(slon.degrees)), normalize_deg(float(mlon.degrees))


def sidereal_sun_moon_lon(t: Time) -> tuple[float, float]:
    slon, mlon = tropical_sun_moon_lon(t)
    ayan = lahiri_ayanamsa_deg(t)
    return normalize_deg(slon - ayan), normalize_deg(mlon - ayan)


def sun_moon_elongation_from_t(t: Time) -> float:
    slon, mlon = tropical_sun_moon_lon(t)
    return normalize_deg(mlon - slon)


def moon_illumination_and_phase(dt_utc: dt.datetime) -> dict:
    t = to_sf_time(dt_utc)
    _, eph, _, _, _ = _load_skyfield()
    slon, mlon = tropical_sun_moon_lon(t)
    elong = normalize_deg(mlon - slon)
    illum_pct = float(almanac.fraction_illuminated(eph, "moon", t)) * 100.0
    waxing = elong < 180.0

    if elong < 12.0 or elong >= 348.0:
        label = {"id": "NEW_MOON", "te": "అమావాస్య", "en": "New Moon"}
    elif elong < 84.0:
        label = {"id": "WAXING_CRESCENT", "te": "శుక్ల చంద్రవంక", "en": "Waxing Crescent"}
    elif elong < 96.0:
        label = {"id": "FIRST_QUARTER", "te": "శుక్ల అష్టమి అర్ధచంద్రుడు", "en": "First Quarter"}
    elif elong < 168.0:
        label = {"id": "WAXING_GIBBOUS", "te": "వెలగడం చంద్రుడు", "en": "Waxing Gibbous"}
    elif elong < 192.0:
        label = {"id": "FULL_MOON", "te": "పూర్ణిమ", "en": "Full Moon"}
    elif elong < 264.0:
        label = {"id": "WANING_GIBBOUS", "te": "క్షీణ చంద్రుడు", "en": "Waning Gibbous"}
    elif elong < 276.0:
        label = {"id": "LAST_QUARTER", "te": "కృష్ణ అష్టమి అర్ధచంద్రుడు", "en": "Last Quarter"}
    else:
        label = {"id": "WANING_CRESCENT", "te": "కృష్ణ చంద్రవంక", "en": "Waning Crescent"}

    return {
        "illumination_pct": round(illum_pct, 2),
        "phase_angle_deg": round(elong, 4),
        "waxing": waxing,
        "label": label,
    }


def snapshot_at(dt_utc: dt.datetime) -> dict:
    """Calculate all instant Panchangam astronomical limbs at dt_utc."""
    t = to_sf_time(dt_utc)
    trop_sun, trop_moon = tropical_sun_moon_lon(t)
    ayan = lahiri_ayanamsa_deg(t)
    sid_sun = normalize_deg(trop_sun - ayan)
    sid_moon = normalize_deg(trop_moon - ayan)
    elong = normalize_deg(trop_moon - trop_sun)

    tithi_idx = int(elong // 12.0) % 30 + 1  # 1..30
    paksham = PAKSHAMS["SHUKLA"] if tithi_idx <= 15 else PAKSHAMS["KRISHNA"]

    nak_idx_0 = int(sid_moon // NAKSHATRA_SPAN_DEG) % 27
    pada = (int(sid_moon // PADA_SPAN_DEG) % 4) + 1
    rashi_idx_0 = int(sid_moon // 30.0) % 12
    sun_rashi_idx_0 = int(sid_sun // 30.0) % 12

    yoga_sum = normalize_deg(sid_sun + sid_moon)
    yoga_idx_0 = int(yoga_sum // NAKSHATRA_SPAN_DEG) % 27

    half_tithi_idx = int(elong // 6.0) % 60
    karana = karana_for_half_tithi(half_tithi_idx)

    return {
        "utc": _to_utc(dt_utc),
        "ayanamsa_deg": ayan,
        "tropical_sun_deg": trop_sun,
        "tropical_moon_deg": trop_moon,
        "sidereal_sun_deg": sid_sun,
        "sidereal_moon_deg": sid_moon,
        "elongation_deg": elong,
        "tithi_number": tithi_idx,
        "tithi": TITHIS[tithi_idx - 1],
        "paksham": paksham,
        "nakshatra_number": nak_idx_0 + 1,
        "nakshatra": NAKSHATRAS[nak_idx_0],
        "nakshatra_pada": pada,
        "rashi_number": rashi_idx_0 + 1,
        "rashi": RASHIS[rashi_idx_0],
        "sun_rashi_number": sun_rashi_idx_0 + 1,
        "sun_rashi": RASHIS[sun_rashi_idx_0],
        "yoga_number": yoga_idx_0 + 1,
        "yoga": YOGAS[yoga_idx_0],
        "half_tithi_index": half_tithi_idx,
        "karana": karana,
    }


def _lahiri_ayanamsa_array(t_arr: Time) -> np.ndarray:
    centuries = (t_arr.tt - 2451545.0) / 36525.0
    mean_ayan = 23.857092333333333 + (
        5029.0966 * centuries
        + 1.11113 * centuries * centuries
        - 0.000006 * centuries * centuries * centuries
    ) / 3600.0
    dpsi_rad, _ = iau2000b_radians(t_arr)
    return mean_ayan + np.degrees(dpsi_rad)


def snapshots_at_many(utc_list: list[dt.datetime]) -> list[dict]:
    """Vectorized snapshot_at for a batch of UTC datetimes (e.g., an entire month or year)."""
    if not utc_list:
        return []
    ts, _, earth, sun, moon = _load_skyfield()
    norm_utcs = [_to_utc(d) for d in utc_list]
    for d in norm_utcs:
        ensure_supported_year(d.year)
    t_arr = ts.from_datetimes(norm_utcs)
    e_at = earth.at(t_arr)
    _, slon, _ = e_at.observe(sun).apparent().frame_latlon(ecliptic_frame)
    _, mlon, _ = e_at.observe(moon).apparent().frame_latlon(ecliptic_frame)
    trop_suns = np.mod(slon.degrees, 360.0)
    trop_moons = np.mod(mlon.degrees, 360.0)
    ayans = _lahiri_ayanamsa_array(t_arr)

    out: list[dict] = []
    for i, d_utc in enumerate(norm_utcs):
        trop_sun = float(trop_suns[i])
        trop_moon = float(trop_moons[i])
        ayan = float(ayans[i])
        sid_sun = normalize_deg(trop_sun - ayan)
        sid_moon = normalize_deg(trop_moon - ayan)
        elong = normalize_deg(trop_moon - trop_sun)

        tithi_idx = int(elong // 12.0) % 30 + 1
        paksham = PAKSHAMS["SHUKLA"] if tithi_idx <= 15 else PAKSHAMS["KRISHNA"]
        nak_idx_0 = int(sid_moon // NAKSHATRA_SPAN_DEG) % 27
        pada = (int(sid_moon // PADA_SPAN_DEG) % 4) + 1
        rashi_idx_0 = int(sid_moon // 30.0) % 12
        sun_rashi_idx_0 = int(sid_sun // 30.0) % 12
        yoga_idx_0 = int(normalize_deg(sid_sun + sid_moon) // NAKSHATRA_SPAN_DEG) % 27
        half_tithi_idx = int(elong // 6.0) % 60
        out.append(
            {
                "utc": d_utc,
                "ayanamsa_deg": ayan,
                "tropical_sun_deg": trop_sun,
                "tropical_moon_deg": trop_moon,
                "sidereal_sun_deg": sid_sun,
                "sidereal_moon_deg": sid_moon,
                "elongation_deg": elong,
                "tithi_number": tithi_idx,
                "tithi": TITHIS[tithi_idx - 1],
                "paksham": paksham,
                "nakshatra_number": nak_idx_0 + 1,
                "nakshatra": NAKSHATRAS[nak_idx_0],
                "nakshatra_pada": pada,
                "rashi_number": rashi_idx_0 + 1,
                "rashi": RASHIS[rashi_idx_0],
                "sun_rashi_number": sun_rashi_idx_0 + 1,
                "sun_rashi": RASHIS[sun_rashi_idx_0],
                "yoga_number": yoga_idx_0 + 1,
                "yoga": YOGAS[yoga_idx_0],
                "half_tithi_index": half_tithi_idx,
                "karana": karana_for_half_tithi(half_tithi_idx),
            }
        )
    return out


def _limb_angle_value(t: Time, kind: str) -> float:
    if kind == "tithi" or kind == "karana":
        return sun_moon_elongation_from_t(t)
    if kind == "nakshatra":
        _, smoon = sidereal_sun_moon_lon(t)
        return smoon
    if kind == "yoga":
        ssun, smoon = sidereal_sun_moon_lon(t)
        return normalize_deg(ssun + smoon)
    if kind == "solar_ingress":
        ssun, _ = sidereal_sun_moon_lon(t)
        return ssun
    raise ValueError(f"Unsupported limb kind: {kind}")


def _limb_step_deg(kind: str) -> float:
    if kind == "tithi":
        return 12.0
    if kind == "karana":
        return 6.0
    if kind in ("nakshatra", "yoga"):
        return NAKSHATRA_SPAN_DEG
    if kind == "solar_ingress":
        return 30.0
    raise ValueError(f"Unsupported limb kind: {kind}")


def _limb_angle_array(t_arr: Time, kind: str) -> np.ndarray:
    _, _, earth, sun, moon = _load_skyfield()
    e_at = earth.at(t_arr)
    if kind in ("tithi", "karana"):
        _, slon, _ = e_at.observe(sun).apparent().frame_latlon(ecliptic_frame)
        _, mlon, _ = e_at.observe(moon).apparent().frame_latlon(ecliptic_frame)
        return np.mod(mlon.degrees - slon.degrees, 360.0)
    if kind == "solar_ingress":
        _, slon, _ = e_at.observe(sun).apparent().frame_latlon(ecliptic_frame)
        ayan = _lahiri_ayanamsa_array(t_arr)
        return np.mod(slon.degrees - ayan, 360.0)
    _, slon, _ = e_at.observe(sun).apparent().frame_latlon(ecliptic_frame)
    _, mlon, _ = e_at.observe(moon).apparent().frame_latlon(ecliptic_frame)
    ayan = _lahiri_ayanamsa_array(t_arr)
    if kind == "nakshatra":
        return np.mod(mlon.degrees - ayan, 360.0)
    if kind == "yoga":
        return np.mod((slon.degrees - ayan) + (mlon.degrees - ayan), 360.0)
    raise ValueError(f"Unsupported limb kind: {kind}")


def find_crossing_forward(
    start_utc: dt.datetime,
    target_deg: float,
    kind: Literal["tithi", "nakshatra", "yoga", "karana", "solar_ingress"],
    max_days: float = 35.0,
    step_hours: float = 2.0,
) -> dt.datetime:
    """Find the first UTC timestamp >= start_utc where limb angle crosses target_deg."""
    ts, *_ = _load_skyfield()
    t0 = to_sf_time(start_utc)
    jd0 = float(t0.tt)
    step_days = step_hours / 24.0

    def eval_diff(jd_tt: float) -> float:
        t = ts.tt_jd(jd_tt)
        return signed_angle_diff(_limb_angle_value(t, kind), target_deg)

    n_steps = int(math.ceil(max_days / step_days))
    jds = jd0 + np.arange(0, n_steps + 1, dtype=np.float64) * step_days
    angles = _limb_angle_array(ts.tt_jd(jds), kind)
    diffs = ((angles - target_deg + 180.0) % 360.0) - 180.0

    if abs(float(diffs[0])) < 1e-6:
        return sf_time_to_utc(ts.tt_jd(float(jds[0])))

    for i in range(1, len(jds)):
        prev_val = float(diffs[i - 1])
        curr_val = float(diffs[i])
        # Forward monotonic crossing: prev_val <= 0 < curr_val (not wraparound jump from +179 to -179)
        if prev_val <= 0.0 and curr_val >= 0.0 and (curr_val - prev_val) < 180.0:
            root_jd = brent_root(eval_diff, float(jds[i - 1]), float(jds[i]), tol=1e-7)
            return sf_time_to_utc(ts.tt_jd(root_jd))

    raise RuntimeError(f"No crossing found for {kind} -> {target_deg} within {max_days} days")


def find_crossing_backward(
    end_utc: dt.datetime,
    target_deg: float,
    kind: Literal["tithi", "nakshatra", "yoga", "karana", "solar_ingress"],
    max_days: float = 5.0,
    step_hours: float = 2.0,
) -> dt.datetime:
    """Find the most recent UTC timestamp <= end_utc where limb angle crossed target_deg."""
    ts, *_ = _load_skyfield()
    t0 = to_sf_time(end_utc)
    jd0 = float(t0.tt)
    step_days = step_hours / 24.0

    def eval_diff(jd_tt: float) -> float:
        t = ts.tt_jd(jd_tt)
        return signed_angle_diff(_limb_angle_value(t, kind), target_deg)

    n_steps = int(math.ceil(max_days / step_days))
    jds = jd0 - np.arange(0, n_steps + 1, dtype=np.float64) * step_days
    angles = _limb_angle_array(ts.tt_jd(jds), kind)
    diffs = ((angles - target_deg + 180.0) % 360.0) - 180.0

    if abs(float(diffs[0])) < 1e-6:
        return sf_time_to_utc(ts.tt_jd(float(jds[0])))

    for i in range(1, len(jds)):
        curr_val = float(diffs[i - 1])
        prev_val = float(diffs[i])
        if prev_val <= 0.0 and curr_val >= 0.0 and (curr_val - prev_val) < 180.0:
            root_jd = brent_root(eval_diff, float(jds[i]), float(jds[i - 1]), tol=1e-7)
            return sf_time_to_utc(ts.tt_jd(root_jd))

    raise RuntimeError(f"No backward crossing found for {kind} -> {target_deg} within {max_days} days")


def find_current_tithi_interval(dt_utc: dt.datetime) -> dict:
    """Return exact start and end UTC bounds and current/next Tithi for instant dt_utc."""
    snap = snapshot_at(dt_utc)
    idx_1 = snap["tithi_number"]  # 1..30
    start_deg = ((idx_1 - 1) * 12.0) % 360.0
    end_deg = (idx_1 * 12.0) % 360.0

    start_utc = find_crossing_backward(dt_utc, start_deg, "tithi", max_days=3.0, step_hours=1.5)
    end_utc = find_crossing_forward(dt_utc, end_deg, "tithi", max_days=3.0, step_hours=1.5)
    next_idx_1 = (idx_1 % 30) + 1

    return {
        "tithi_number": idx_1,
        "current_tithi": TITHIS[idx_1 - 1],
        "next_tithi": TITHIS[next_idx_1 - 1],
        "paksham": snap["paksham"],
        "tithi_start_utc": start_utc,
        "tithi_end_utc": end_utc,
    }


def _index_for_angle(kind: str, angle: float) -> int:
    step = _limb_step_deg(kind)
    total = int(round(360.0 / step))
    return int(normalize_deg(angle) // step) % total


def _label_for_kind_index(kind: str, idx_0: int) -> tuple[LabelEntry, Optional[int]]:
    if kind == "tithi":
        return TITHIS[idx_0 % 30], None
    if kind == "nakshatra":
        return NAKSHATRAS[idx_0 % 27], None
    if kind == "yoga":
        return YOGAS[idx_0 % 27], None
    if kind == "karana":
        return karana_for_half_tithi(idx_0 % 60), None
    raise ValueError(f"Unsupported kind: {kind}")


def find_transitions_in_window(
    start_utc: dt.datetime,
    end_utc: dt.datetime,
    kind: Literal["tithi", "nakshatra", "yoga", "karana"],
) -> list[dict]:
    """Return ordered list of intervals active between start_utc and end_utc."""
    ts, *_ = _load_skyfield()
    step = _limb_step_deg(kind)
    total = int(round(360.0 / step))

    span_days = (_to_utc(end_utc) - _to_utc(start_utc)).total_seconds() / 86400.0
    if span_days > 2.5:
        # Single vectorized coarse grid scan across the entire multi-day window
        jd_s = float(to_sf_time(start_utc).tt)
        jd_e = float(to_sf_time(end_utc).tt)
        grid_step = 2.0 / 24.0
        jds = np.arange(jd_s - 2.0, jd_e + 2.5, grid_step, dtype=np.float64)
        angles = _limb_angle_array(ts.tt_jd(jds), kind)
        idxs = np.mod((angles // step).astype(int), total)

        crossings: list[tuple[int, dt.datetime]] = []
        for i in range(1, len(jds)):
            prev_i = int(idxs[i - 1])
            curr_i = int(idxs[i])
            if prev_i == curr_i:
                continue
            target_deg = (curr_i * step) % 360.0

            def eval_diff(jd_tt: float, td: float = target_deg) -> float:
                return signed_angle_diff(_limb_angle_value(ts.tt_jd(jd_tt), kind), td)

            root_jd = brent_root(eval_diff, float(jds[i - 1]), float(jds[i]), tol=1e-7)
            crossings.append((curr_i, sf_time_to_utc(ts.tt_jd(root_jd))))

        windows_fast: list[dict] = []
        for k in range(len(crossings) - 1):
            c_idx, c_start = crossings[k]
            _, c_end = crossings[k + 1]
            if c_end <= start_utc:
                continue
            label, _ = _label_for_kind_index(kind, c_idx)
            windows_fast.append(
                {
                    "index": c_idx + 1,
                    "item": label,
                    "pada": None,
                    "start_utc": c_start,
                    "end_utc": c_end,
                }
            )
            if c_end >= end_utc:
                break
        if windows_fast and windows_fast[0]["start_utc"] <= start_utc and windows_fast[-1]["end_utc"] >= end_utc:
            return windows_fast

    # Determine initial index at start_utc
    t_start = to_sf_time(start_utc)
    angle0 = _limb_angle_value(t_start, kind)
    idx0 = _index_for_angle(kind, angle0)

    # Find true start of the initial interval
    start_deg0 = (idx0 * step) % 360.0
    interval_start = find_crossing_backward(start_utc, start_deg0, kind, max_days=3.0, step_hours=1.0)

    windows: list[dict] = []
    cur_idx = idx0
    cur_start = interval_start
    probe_from = start_utc

    while True:
        next_idx = (cur_idx + 1) % total
        target_deg = (next_idx * step) % 360.0
        cur_end = find_crossing_forward(probe_from, target_deg, kind, max_days=3.0, step_hours=1.0)

        label, _ = _label_for_kind_index(kind, cur_idx)
        pada = None
        if kind == "nakshatra":
            mid_utc = cur_start + (cur_end - cur_start) / 2
            pada = snapshot_at(mid_utc)["nakshatra_pada"]

        windows.append(
            {
                "index": cur_idx + 1,
                "item": label,
                "pada": pada,
                "start_utc": cur_start,
                "end_utc": cur_end,
            }
        )

        if cur_end >= end_utc:
            break
        cur_idx = next_idx
        cur_start = cur_end
        probe_from = cur_end + dt.timedelta(seconds=2)

    return windows


def find_new_moons_between(start_utc: dt.datetime, end_utc: dt.datetime) -> list[dt.datetime]:
    """Find all exact New Moon (Amavasya end, elongation=0 deg) instants in [start_utc, end_utc]."""
    res: list[dt.datetime] = []
    probe = _to_utc(start_utc)
    end_u = _to_utc(end_utc)
    while probe < end_u:
        try:
            nm = find_crossing_forward(probe, 0.0, "tithi", max_days=32.0, step_hours=6.0)
        except RuntimeError:
            break
        if nm > end_u:
            break
        res.append(nm)
        probe = nm + dt.timedelta(days=25)
    return res


@lru_cache(maxsize=4096)
def _sunrise_cached(
    date_iso: str, lat_r: float, lon_r: float, timezone_name: str
) -> tuple[Optional[dt.datetime], dt.datetime, dt.datetime]:
    local_date = dt.date.fromisoformat(date_iso)
    ensure_supported_year(local_date.year)
    tz = ZoneInfo(timezone_name)
    day_start_local = dt.datetime.combine(local_date, dt.time(0, 0, 0), tzinfo=tz)
    day_end_local = day_start_local + dt.timedelta(days=1)
    day_start_utc = day_start_local.astimezone(dt.timezone.utc)
    day_end_utc = day_end_local.astimezone(dt.timezone.utc)

    t0 = to_sf_time(day_start_utc)
    t1 = to_sf_time(day_end_utc)
    _, _, earth, sun, _ = _load_skyfield()
    observer = earth + wgs84.latlon(lat_r, lon_r)
    sr_t, sr_y = almanac.find_risings(observer, sun, t0, t1)
    sunrise_utc = next((sf_time_to_utc(t) for t, y in zip(sr_t, sr_y) if y), None)
    return sunrise_utc, day_start_utc, day_end_utc


def sunrise_for_local_date(
    local_date: dt.date, latitude: float, longitude: float, timezone_name: str
) -> tuple[Optional[dt.datetime], dt.datetime, dt.datetime]:
    """Fast local sunrise lookup (avoids sunset/moonrise/moonset overhead for calendar grids)."""
    return _sunrise_cached(
        local_date.isoformat(), round(latitude, 4), round(longitude, 4), timezone_name
    )


def sunrises_for_date_range(
    start_date: dt.date,
    end_date: dt.date,
    latitude: float,
    longitude: float,
    timezone_name: str,
) -> dict[dt.date, tuple[Optional[dt.datetime], dt.datetime, dt.datetime]]:
    """Batch local sunrise lookup over [start_date, end_date] in one vectorized almanac call."""
    ensure_supported_year(start_date.year)
    ensure_supported_year(end_date.year)
    tz = ZoneInfo(timezone_name)
    range_start_local = dt.datetime.combine(start_date, dt.time(0, 0, 0), tzinfo=tz)
    range_end_local = dt.datetime.combine(end_date + dt.timedelta(days=1), dt.time(0, 0, 0), tzinfo=tz)

    t0 = to_sf_time(range_start_local.astimezone(dt.timezone.utc))
    t1 = to_sf_time(range_end_local.astimezone(dt.timezone.utc))
    _, _, earth, sun, _ = _load_skyfield()
    observer = earth + wgs84.latlon(round(latitude, 4), round(longitude, 4))
    sr_t, sr_y = almanac.find_risings(observer, sun, t0, t1)

    risings_by_date: dict[dt.date, dt.datetime] = {}
    for t, y in zip(sr_t, sr_y):
        if y:
            sr_utc = sf_time_to_utc(t)
            loc_d = sr_utc.astimezone(tz).date()
            if loc_d not in risings_by_date:
                risings_by_date[loc_d] = sr_utc

    result: dict[dt.date, tuple[Optional[dt.datetime], dt.datetime, dt.datetime]] = {}
    cur = start_date
    while cur <= end_date:
        ds_local = dt.datetime.combine(cur, dt.time(0, 0, 0), tzinfo=tz)
        ds_utc = ds_local.astimezone(dt.timezone.utc)
        de_utc = (ds_local + dt.timedelta(days=1)).astimezone(dt.timezone.utc)
        result[cur] = (risings_by_date.get(cur), ds_utc, de_utc)
        cur += dt.timedelta(days=1)
    return result


def sunrises_and_sunsets_for_date_range(
    start_date: dt.date,
    end_date: dt.date,
    latitude: float,
    longitude: float,
    timezone_name: str,
) -> dict[dt.date, tuple[Optional[dt.datetime], Optional[dt.datetime], dt.datetime, dt.datetime]]:
    """Batch local sunrise & sunset lookup over [start_date, end_date] in two vectorized almanac calls."""
    ensure_supported_year(start_date.year)
    ensure_supported_year(end_date.year)
    tz = ZoneInfo(timezone_name)
    range_start_local = dt.datetime.combine(start_date, dt.time(0, 0, 0), tzinfo=tz)
    range_end_local = dt.datetime.combine(end_date + dt.timedelta(days=1), dt.time(0, 0, 0), tzinfo=tz)

    t0 = to_sf_time(range_start_local.astimezone(dt.timezone.utc))
    t1 = to_sf_time(range_end_local.astimezone(dt.timezone.utc))
    _, _, earth, sun, _ = _load_skyfield()
    observer = earth + wgs84.latlon(round(latitude, 4), round(longitude, 4))
    sr_t, sr_y = almanac.find_risings(observer, sun, t0, t1)
    ss_t, ss_y = almanac.find_settings(observer, sun, t0, t1)

    risings_by_date: dict[dt.date, dt.datetime] = {}
    for t, y in zip(sr_t, sr_y):
        if y:
            sr_utc = sf_time_to_utc(t)
            loc_d = sr_utc.astimezone(tz).date()
            if loc_d not in risings_by_date:
                risings_by_date[loc_d] = sr_utc

    settings_by_date: dict[dt.date, dt.datetime] = {}
    for t, y in zip(ss_t, ss_y):
        if y:
            ss_utc = sf_time_to_utc(t)
            loc_d = ss_utc.astimezone(tz).date()
            if loc_d not in settings_by_date:
                settings_by_date[loc_d] = ss_utc

    result: dict[dt.date, tuple[Optional[dt.datetime], Optional[dt.datetime], dt.datetime, dt.datetime]] = {}
    cur = start_date
    while cur <= end_date:
        ds_local = dt.datetime.combine(cur, dt.time(0, 0, 0), tzinfo=tz)
        ds_utc = ds_local.astimezone(dt.timezone.utc)
        de_utc = (ds_local + dt.timedelta(days=1)).astimezone(dt.timezone.utc)
        result[cur] = (risings_by_date.get(cur), settings_by_date.get(cur), ds_utc, de_utc)
        cur += dt.timedelta(days=1)
    return result


@lru_cache(maxsize=4096)
def _sunrise_sunset_cached(
    date_iso: str, lat_r: float, lon_r: float, timezone_name: str
) -> dict:
    local_date = dt.date.fromisoformat(date_iso)
    ensure_supported_year(local_date.year)
    tz = ZoneInfo(timezone_name)
    day_start_local = dt.datetime.combine(local_date, dt.time(0, 0, 0), tzinfo=tz)
    day_end_local = day_start_local + dt.timedelta(days=1)
    day_start_utc = day_start_local.astimezone(dt.timezone.utc)
    day_end_utc = day_end_local.astimezone(dt.timezone.utc)

    t0 = to_sf_time(day_start_utc)
    t1 = to_sf_time(day_end_utc)
    _, _, earth, sun, _ = _load_skyfield()
    observer = earth + wgs84.latlon(lat_r, lon_r)
    sr_t, sr_y = almanac.find_risings(observer, sun, t0, t1)
    ss_t, ss_y = almanac.find_settings(observer, sun, t0, t1)
    sunrise_utc = next((sf_time_to_utc(t) for t, y in zip(sr_t, sr_y) if y), None)
    sunset_utc = next((sf_time_to_utc(t) for t, y in zip(ss_t, ss_y) if y), None)
    return {
        "day_start_utc": day_start_utc,
        "day_end_utc": day_end_utc,
        "sunrise_utc": sunrise_utc,
        "sunset_utc": sunset_utc,
    }


def sunrise_sunset_for_local_date(
    local_date: dt.date, latitude: float, longitude: float, timezone_name: str
) -> dict:
    """Calculate local sunrise and sunset without moonrise/moonset."""
    return _sunrise_sunset_cached(
        local_date.isoformat(), round(latitude, 4), round(longitude, 4), timezone_name
    )


@lru_cache(maxsize=2048)
def _sun_events_cached(
    date_iso: str, lat_r: float, lon_r: float, timezone_name: str
) -> dict:
    local_date = dt.date.fromisoformat(date_iso)
    ensure_supported_year(local_date.year)
    tz = ZoneInfo(timezone_name)
    day_start_local = dt.datetime.combine(local_date, dt.time(0, 0, 0), tzinfo=tz)
    day_end_local = day_start_local + dt.timedelta(days=1)

    t0 = to_sf_time(day_start_local.astimezone(dt.timezone.utc))
    t1 = to_sf_time(day_end_local.astimezone(dt.timezone.utc))
    _, _, earth, sun, moon = _load_skyfield()
    observer = earth + wgs84.latlon(lat_r, lon_r)

    sr_t, sr_y = almanac.find_risings(observer, sun, t0, t1)
    ss_t, ss_y = almanac.find_settings(observer, sun, t0, t1)
    mr_t, mr_y = almanac.find_risings(observer, moon, t0, t1)
    ms_t, ms_y = almanac.find_settings(observer, moon, t0, t1)

    sunrise_utc = next((sf_time_to_utc(t) for t, y in zip(sr_t, sr_y) if y), None)
    sunset_utc = next((sf_time_to_utc(t) for t, y in zip(ss_t, ss_y) if y), None)
    moonrise_utc = next((sf_time_to_utc(t) for t, y in zip(mr_t, mr_y) if y), None)
    moonset_utc = next((sf_time_to_utc(t) for t, y in zip(ms_t, ms_y) if y), None)

    special_condition: Optional[str] = None
    if sunrise_utc is None or sunset_utc is None:
        noon_utc = (day_start_local + dt.timedelta(hours=12)).astimezone(dt.timezone.utc)
        alt, _, _ = observer.at(to_sf_time(noon_utc)).observe(sun).apparent().altaz()
        if alt.degrees > 0:
            special_condition = "POLAR_DAY_NO_SUNSET"
        else:
            special_condition = "POLAR_NIGHT_NO_SUNRISE"

    return {
        "day_start_utc": day_start_local.astimezone(dt.timezone.utc),
        "day_end_utc": day_end_local.astimezone(dt.timezone.utc),
        "sunrise_utc": sunrise_utc,
        "sunset_utc": sunset_utc,
        "moonrise_utc": moonrise_utc,
        "moonset_utc": moonset_utc,
        "special_sun_condition": special_condition,
    }


def sun_events_for_local_date(
    local_date: dt.date, latitude: float, longitude: float, timezone_name: str
) -> dict:
    """Calculate local sunrise, sunset, moonrise, and moonset for local_date."""
    return _sun_events_cached(
        local_date.isoformat(), round(latitude, 4), round(longitude, 4), timezone_name
    )
