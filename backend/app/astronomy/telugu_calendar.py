"""Telugu Amanta Lunar Calendar Determination (Samvatsaram, Masam, Adhika/Kshaya, Ruthuvu, Ayanam)."""

from __future__ import annotations

import datetime as dt
from functools import lru_cache

from app.astronomy.engine import (
    find_crossing_backward,
    find_crossing_forward,
    snapshot_at,
)
from app.core.cache import cached_compute
from app.core.knowledge_base import (
    AYANAMS,
    MASAMS,
    LabelEntry,
    ruthuvu_for_masam_index,
    samvatsaram_for_shaka_year,
)


def lunar_month_for_utc(dt_utc: dt.datetime) -> dict:
    """Determine Telugu Amanta lunar month, Adhika/Kshaya status, Shaka year, and Samvatsaram at dt_utc."""
    nm_prev = find_crossing_backward(dt_utc, 0.0, "tithi", max_days=32.0, step_hours=6.0)
    nm_next = find_crossing_forward(
        dt_utc + dt.timedelta(seconds=2), 0.0, "tithi", max_days=32.0, step_hours=6.0
    )

    s_prev = snapshot_at(nm_prev + dt.timedelta(minutes=2))
    s_next = snapshot_at(nm_next - dt.timedelta(minutes=2))

    r_prev = s_prev["sun_rashi_number"] - 1  # 0..11 (0=Mesha .. 11=Meena)
    r_next = s_next["sun_rashi_number"] - 1

    rashi_advance = (r_next - r_prev) % 12
    is_adhika = rashi_advance == 0
    is_kshaya = rashi_advance >= 2
    masam_idx_0 = (r_prev + 1) % 12

    # Compute the Gregorian year of Chaitra start (near sidereal sun = 330..360 deg)
    lam_prev = s_prev["sidereal_sun_deg"]
    frac_yr = nm_prev.year + (nm_prev.timetuple().tm_yday - 1) / 365.2425
    chaitra_greg_year = round(frac_yr - ((lam_prev - 335.0) % 360.0) / 360.0)
    shaka_year = chaitra_greg_year - 78
    samvatsaram = samvatsaram_for_shaka_year(shaka_year)
    ruthuvu = ruthuvu_for_masam_index(masam_idx_0)

    return {
        "nm_prev_utc": nm_prev,
        "nm_next_utc": nm_next,
        "masam_index_0": masam_idx_0,
        "masam": MASAMS[masam_idx_0],
        "is_adhika_masam": is_adhika,
        "is_kshaya_masam": is_kshaya,
        "shaka_year": shaka_year,
        "samvatsaram": samvatsaram,
        "ruthuvu": ruthuvu,
    }


def ayanam_for_utc(dt_utc: dt.datetime) -> LabelEntry:
    """Uttarayana when Sun is in Makara..Mithuna (270..360 or 0..90 sidereal); Dakshinayana otherwise."""
    snap = snapshot_at(dt_utc)
    sid_sun = snap["sidereal_sun_deg"]
    if sid_sun >= 270.0 or sid_sun < 90.0:
        return AYANAMS["UTTARAYANA"]
    return AYANAMS["DAKSHINAYANA"]


def _build_lunation_dict(nm_prev: dt.datetime, nm_next: dt.datetime) -> dict:
    s_prev = snapshot_at(nm_prev + dt.timedelta(minutes=2))
    s_next = snapshot_at(nm_next - dt.timedelta(minutes=2))

    r_prev = s_prev["sun_rashi_number"] - 1
    r_next = s_next["sun_rashi_number"] - 1
    rashi_advance = (r_next - r_prev) % 12
    is_adhika = rashi_advance == 0
    is_kshaya = rashi_advance >= 2
    masam_idx_0 = (r_prev + 1) % 12

    lam_prev = s_prev["sidereal_sun_deg"]
    frac_yr = nm_prev.year + (nm_prev.timetuple().tm_yday - 1) / 365.2425
    chaitra_greg_year = round(frac_yr - ((lam_prev - 335.0) % 360.0) / 360.0)
    shaka_year = chaitra_greg_year - 78
    samvatsaram = samvatsaram_for_shaka_year(shaka_year)
    ruthuvu = ruthuvu_for_masam_index(masam_idx_0)

    return {
        "nm_prev_utc": nm_prev,
        "nm_next_utc": nm_next,
        "masam_index_0": masam_idx_0,
        "masam": MASAMS[masam_idx_0],
        "is_adhika_masam": is_adhika,
        "is_kshaya_masam": is_kshaya,
        "shaka_year": shaka_year,
        "samvatsaram": samvatsaram,
        "ruthuvu": ruthuvu,
    }


@lru_cache(maxsize=128)
def all_lunations_for_year(approx_gregorian_year: int) -> tuple[dict, ...]:
    """Compute and cache (RAM + DB) all Amanta lunations overlapping approx_gregorian_year."""

    def _compute() -> list[dict]:
        start_probe = dt.datetime(approx_gregorian_year, 1, 1, 0, 0, tzinfo=dt.timezone.utc) - dt.timedelta(days=34)
        end_probe = dt.datetime(approx_gregorian_year, 12, 31, 23, 59, tzinfo=dt.timezone.utc) + dt.timedelta(days=92)

        nm_prev = find_crossing_backward(start_probe, 0.0, "tithi", max_days=32.0, step_hours=12.0)
        raw_list: list[dict] = []
        while nm_prev < end_probe:
            nm_next = find_crossing_forward(
                nm_prev + dt.timedelta(days=27.5), 0.0, "tithi", max_days=4.5, step_hours=8.0
            )
            info = _build_lunation_dict(nm_prev, nm_next)
            raw_list.append(
                {
                    **info,
                    "nm_prev_utc": info["nm_prev_utc"].isoformat(),
                    "nm_next_utc": info["nm_next_utc"].isoformat(),
                }
            )
            nm_prev = nm_next
        return raw_list

    raw_rows = cached_compute("lunations_year", (approx_gregorian_year,), _compute)
    return tuple(
        {
            **r,
            "nm_prev_utc": dt.datetime.fromisoformat(r["nm_prev_utc"]),
            "nm_next_utc": dt.datetime.fromisoformat(r["nm_next_utc"]),
        }
        for r in raw_rows
    )


def find_lunation_for_masam(
    approx_gregorian_year: int, masam_id: str, is_adhika: bool
) -> list[dict]:
    """Locate lunation(s) matching (masam_id, is_adhika) in/around approx_gregorian_year."""
    return [
        info
        for info in all_lunations_for_year(approx_gregorian_year)
        if info["masam"]["id"] == masam_id and info["is_adhika_masam"] == is_adhika
    ]
