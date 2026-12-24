import datetime as dt
import pytest
import swisseph as swe

from app.astronomy.engine import (
    ensure_supported_year,
    find_current_tithi_interval,
    find_new_moons_between,
    find_transitions_in_window,
    julian_day_tt,
    julian_day_ut,
    lahiri_ayanamsa_deg,
    moon_illumination_and_phase,
    sidereal_sun_moon_lon,
    snapshot_at,
    sun_events_for_local_date,
    to_sf_time,
    tropical_sun_moon_lon,
)
from app.astronomy.root_finding import normalize_deg, signed_angle_diff


@pytest.mark.parametrize(
    "utc_dt",
    [
        dt.datetime(1956, 3, 21, 0, 0, tzinfo=dt.timezone.utc),
        dt.datetime(1999, 4, 26, 0, 30, tzinfo=dt.timezone.utc),
        dt.datetime(2024, 4, 9, 0, 30, tzinfo=dt.timezone.utc),
        dt.datetime(2026, 3, 19, 0, 30, tzinfo=dt.timezone.utc),
        dt.datetime(2026, 12, 24, 11, 0, tzinfo=dt.timezone.utc),
        dt.datetime(2040, 11, 14, 12, 0, tzinfo=dt.timezone.utc),
    ],
)
def test_longitudes_and_ayanamsa_match_swiss_ephemeris(utc_dt: dt.datetime):
    swe.set_sid_mode(swe.SIDM_LAHIRI)
    t = to_sf_time(utc_dt)
    jd_ut = julian_day_ut(utc_dt)
    assert julian_day_tt(utc_dt) > jd_ut - 0.01  # TT & UT1 distinct via Delta T

    trop_sun, trop_moon = tropical_sun_moon_lon(t)
    sid_sun, sid_moon = sidereal_sun_moon_lon(t)

    swe_trop_sun = swe.calc_ut(jd_ut, swe.SUN, swe.FLG_MOSEPH)[0][0]
    swe_trop_moon = swe.calc_ut(jd_ut, swe.MOON, swe.FLG_MOSEPH)[0][0]
    swe_sid_sun = swe.calc_ut(jd_ut, swe.SUN, swe.FLG_MOSEPH | swe.FLG_SIDEREAL)[0][0]
    swe_sid_moon = swe.calc_ut(jd_ut, swe.MOON, swe.FLG_MOSEPH | swe.FLG_SIDEREAL)[0][0]

    assert abs(signed_angle_diff(trop_sun, swe_trop_sun)) < 0.001
    assert abs(signed_angle_diff(trop_moon, swe_trop_moon)) < 0.002
    assert abs(signed_angle_diff(sid_sun, swe_sid_sun)) < 0.001
    assert abs(signed_angle_diff(sid_moon, swe_sid_moon)) < 0.002
    assert lahiri_ayanamsa_deg(t) > 23.0


def test_tithi_boundary_root_finding_accuracy_and_wraparound():
    # Around 2026-12-24 11:00 UTC, find current Tithi interval and verify boundaries
    now = dt.datetime(2026, 12, 24, 11, 0, tzinfo=dt.timezone.utc)
    info = find_current_tithi_interval(now)
    start_u = info["tithi_start_utc"]
    end_u = info["tithi_end_utc"]

    assert start_u < now < end_u
    duration_hours = (end_u - start_u).total_seconds() / 3600.0
    assert 19.0 < duration_hours < 27.0  # Real astronomical Tithi duration

    # Verify elongation just before and just after end boundary
    before = snapshot_at(end_u - dt.timedelta(seconds=5))
    after = snapshot_at(end_u + dt.timedelta(seconds=5))
    assert before["tithi_number"] == info["tithi_number"]
    assert after["tithi_number"] == (info["tithi_number"] % 30) + 1

    # Verify Amavasya -> Shukla Padyami 360->0 wraparound boundary
    new_moons = find_new_moons_between(
        dt.datetime(2026, 3, 1, 0, 0, tzinfo=dt.timezone.utc),
        dt.datetime(2026, 4, 1, 0, 0, tzinfo=dt.timezone.utc),
    )
    assert len(new_moons) == 1
    nm = new_moons[0]
    before_nm = snapshot_at(nm - dt.timedelta(seconds=5))
    after_nm = snapshot_at(nm + dt.timedelta(seconds=5))
    assert before_nm["tithi_number"] == 30  # Amavasya
    assert after_nm["tithi_number"] == 1    # Shukla Padyami


def test_transitions_cover_local_day_and_karana_sequence():
    start = dt.datetime(2026, 12, 23, 18, 30, tzinfo=dt.timezone.utc)
    end = dt.datetime(2026, 12, 24, 18, 30, tzinfo=dt.timezone.utc)

    for kind in ("tithi", "nakshatra", "yoga", "karana"):
        wins = find_transitions_in_window(start, end, kind)
        assert len(wins) >= 1
        assert wins[0]["start_utc"] <= start
        assert wins[-1]["end_utc"] >= end
        for i in range(len(wins) - 1):
            assert abs((wins[i]["end_utc"] - wins[i + 1]["start_utc"]).total_seconds()) < 5


def test_sunrise_sunset_across_timezones_and_polar_condition():
    # Visakhapatnam
    vizag = sun_events_for_local_date(
        dt.date(2026, 12, 24), 17.6868, 83.2185, "Asia/Kolkata"
    )
    assert vizag["sunrise_utc"] is not None
    assert vizag["sunset_utc"] is not None
    assert vizag["sunrise_utc"] < vizag["sunset_utc"]
    assert vizag["special_sun_condition"] is None

    # New York DST summer day
    ny = sun_events_for_local_date(
        dt.date(2026, 7, 4), 40.7128, -74.006, "America/New_York"
    )
    assert ny["sunrise_utc"] is not None
    assert ny["sunset_utc"] is not None

    # Svalbard polar night (Dec 24)
    polar_night = sun_events_for_local_date(
        dt.date(2026, 12, 24), 78.2232, 15.6267, "Arctic/Longyearbyen"
    )
    assert polar_night["sunrise_utc"] is None
    assert polar_night["special_sun_condition"] == "POLAR_NIGHT_NO_SUNRISE"


def test_moon_phase_and_out_of_range_guard():
    phase = moon_illumination_and_phase(dt.datetime(2026, 12, 24, 11, 0, tzinfo=dt.timezone.utc))
    assert 0.0 <= phase["illumination_pct"] <= 100.0
    assert 0.0 <= normalize_deg(phase["phase_angle_deg"]) < 360.0

    with pytest.raises(ValueError):
        ensure_supported_year(1700)
