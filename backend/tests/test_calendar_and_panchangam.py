from fastapi.testclient import TestClient

from app.main import app

client = TestClient(app)


def test_health_and_locations():
    r = client.get("/api/v1/health")
    assert r.status_code == 200
    assert r.json()["status"] == "ok"

    locs = client.get("/api/v1/locations/search?q=Hyderabad")
    assert locs.status_code == 200
    assert any(l["city"] == "Hyderabad" for l in locs.json()["locations"])


def test_panchangam_dec_24_2026_and_ugadi_boundary():
    # Today: Dec 24, 2026 in Visakhapatnam -> Parabhava, Margashiram
    r = client.get(
        "/api/v1/panchangam?date=2026-12-24&lat=17.6868&lon=83.2185&tz=Asia/Kolkata"
    )
    assert r.status_code == 200
    p = r.json()["panchangam"]
    assert p["samvatsaram"]["id"] == "PARABHAVA"
    assert p["masam"]["id"] == "MARGASHIRAM"
    assert p["sunrise_local"] is not None
    assert p["sunset_local"] is not None
    assert p["timings"]["rahu_kalam"] is not None
    assert p["timings"]["abhijit_muhurtham"] is not None
    assert p["timings"]["brahma_muhurtham"] is not None
    assert p["timings"]["pradosha_kalam"] is not None
    assert p["timings"]["nishita_muhurtham"] is not None
    assert p["sunrise_rashi"] is not None
    assert p["chandrashtama_rashi"] is not None
    assert len(p["hora_day"]) == 12
    assert len(p["hora_night"]) == 12
    assert len(p["gowri_day"]) == 8
    assert len(p["gowri_night"]) == 8
    assert len(p["tithi_transitions"]) >= 1
    assert len(p["nakshatra_transitions"]) >= 1

    # Ugadi boundary 2025: Mar 29 (Krodhi Phalgunam) vs Mar 30 (Vishwavasu Chaitram)
    r_before = client.get("/api/v1/panchangam?date=2025-03-29&lat=17.385&lon=78.4867&tz=Asia/Kolkata")
    r_ugadi = client.get("/api/v1/panchangam?date=2025-03-30&lat=17.385&lon=78.4867&tz=Asia/Kolkata")
    assert r_before.json()["panchangam"]["samvatsaram"]["id"] == "KRODHI"
    assert r_before.json()["panchangam"]["masam"]["id"] == "PHALGUNAM"
    assert r_ugadi.json()["panchangam"]["samvatsaram"]["id"] == "VISHWAVASU"
    assert r_ugadi.json()["panchangam"]["masam"]["id"] == "CHAITRAM"


def test_gregorian_and_telugu_lunar_calendar_including_adhika_jyeshtham_2026():
    # Gregorian month May 2026 contains Adhika Jyeshtham
    r_greg = client.get(
        "/api/v1/calendar/gregorian?year=2026&month=5&lat=17.6868&lon=83.2185&tz=Asia/Kolkata"
    )
    assert r_greg.status_code == 200
    cells = [c for c in r_greg.json()["cells"] if c["in_current_month"]]
    assert len(cells) == 31
    assert any(c["is_adhika_masam"] and c["masam"]["id"] == "JYESHTHAM" for c in cells)
    assert all(
        c["sunrise_nakshatra"] is not None
        and c["tithi_end_local"] is not None
        and c["abhijit_local"] is not None
        and c["rahu_kalam_local"] is not None
        for c in cells
    )

    # Telugu lunar month Adhika Jyeshtham 2026
    r_tel = client.get(
        "/api/v1/calendar/telugu?year=2026&masam=JYESHTHAM&adhika=true&lat=17.6868&lon=83.2185&tz=Asia/Kolkata"
    )
    assert r_tel.status_code == 200
    tdata = r_tel.json()
    assert tdata["is_adhika_masam"] is True
    assert tdata["masam"]["id"] == "JYESHTHAM"
    assert 28 <= len(tdata["days"]) <= 31


def test_live_lunar_clock_endpoint():
    r = client.get("/api/v1/lunar-clock?lat=40.7128&lon=-74.006&tz=America/New_York")
    assert r.status_code == 200
    data = r.json()
    assert data["meta"]["data_status"] == "VERIFIED"
    assert data["tithi_start_utc"] < data["server_time_utc"] < data["tithi_end_utc"]
    assert data["current_tithi"]["id"] != data["next_tithi"]["id"]


def test_gregorian_year_endpoint_and_db_cache():
    from app.core.database import CalculationCacheModel, SessionLocal, init_db

    init_db()
    r = client.get("/api/v1/calendar/gregorian-year?year=2026&lat=17.6868&lon=83.2185&tz=Asia/Kolkata")
    assert r.status_code == 200
    body = r.json()
    assert body["year"] == 2026
    assert len(body["months"]) == 12
    assert [m["month"] for m in body["months"]] == list(range(1, 13))

    with SessionLocal() as db:
        cached_count = (
            db.query(CalculationCacheModel)
            .filter(CalculationCacheModel.calculation_type == "gregorian_year")
            .count()
        )
        assert cached_count >= 1
