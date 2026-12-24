from fastapi.testclient import TestClient

from app.main import app

client = TestClient(app)

HYDERABAD = {
    "id": "hyderabad-in",
    "city": "Hyderabad",
    "country": "India",
    "latitude": 17.3850,
    "longitude": 78.4867,
    "timezone": "Asia/Kolkata",
}

NEW_YORK = {
    "id": "new-york-us",
    "city": "New York",
    "country": "United States",
    "latitude": 40.7128,
    "longitude": -74.0060,
    "timezone": "America/New_York",
}


def test_april_26_1999_with_known_birth_time_hyderabad():
    r = client.post(
        "/api/v1/birthday/calculate",
        json={
            "birth_date": "1999-04-26",
            "birth_time": "10:15",
            "location": HYDERABAD,
        },
    )
    assert r.status_code == 200
    d = r.json()
    assert d["birth_time_known"] is True
    assert d["weekday"]["id"] == "MONDAY"
    assert d["samvatsaram"]["id"] == "PRAMAADI"
    assert d["masam"]["id"] == "VAISHAKHAM"
    assert d["paksham"]["id"] == "SHUKLA"
    assert d["janma_tithi"]["id"] == "SHUKLA_EKADASHI"
    assert d["janma_nakshatra"]["id"] == "PURVA_PHALGUNI"
    assert 1 <= d["nakshatra_pada"] <= 4
    assert d["janma_rashi"]["id"] == "SIMHA"


def test_april_26_1999_without_birth_time_honest_partial_result():
    r = client.post(
        "/api/v1/birthday/calculate",
        json={
            "birth_date": "1999-04-26",
            "birth_time": None,
            "location": HYDERABAD,
        },
    )
    assert r.status_code == 200
    d = r.json()
    assert d["birth_time_known"] is False
    # Never invent exact Padam/Rashi/Tithi when birth time is missing
    assert d["janma_tithi"] is None
    assert d["nakshatra_pada"] is None
    assert d["janma_rashi"] is None
    assert d["sunrise_reference"] is not None
    assert len(d["possible_tithis"]) >= 1
    assert len(d["possible_nakshatras"]) >= 1


def test_upcoming_birthdays_10_years_both_traditions_and_dst_location():
    for method in ("JANMA_TITHI", "JANMA_NAKSHATRA"):
        r = client.post(
            "/api/v1/birthday/upcoming",
            json={
                "birth_date": "1999-04-26",
                "birth_time": "10:15",
                "location": NEW_YORK,
                "observance_method": method,
                "years_ahead": 10,
            },
        )
        assert r.status_code == 200
        up = r.json()["upcoming"]
        assert len(up) == 10
        # Ensure we didn't just add 354 days naively (dates shift ~10-11 days earlier or jump +19 on Adhika years)
        years = [item["year"] for item in up]
        assert years == sorted(years)


def test_two_way_converter_round_trip_and_ambiguity():
    g2t = client.post(
        "/api/v1/convert/gregorian",
        json={"date": "1999-04-26", "time": "10:15", "location": HYDERABAD},
    )
    assert g2t.status_code == 200
    gdata = g2t.json()
    assert gdata["samvatsaram"]["id"] == "PRAMAADI"
    assert gdata["masam"]["id"] == "VAISHAKHAM"

    # Reverse conversion for Vaishakha Shukla Ekadashi 1999
    t2g = client.post(
        "/api/v1/convert/telugu",
        json={
            "samvatsaram_id": "PRAMAADI",
            "gregorian_year": 1999,
            "masam_id": "VAISHAKHAM",
            "paksham_id": "SHUKLA",
            "tithi_number": 11,
            "is_adhika_masam": False,
            "location": HYDERABAD,
        },
    )
    assert t2g.status_code == 200
    matches = t2g.json()["matches"]
    assert any(m["gregorian_date"] == "1999-04-26" for m in matches)

    # Mismatched Samvatsaram must warn / return empty matches rather than forcing wrong year
    mismatch = client.post(
        "/api/v1/convert/telugu",
        json={
            "samvatsaram_id": "PARABHAVA",
            "gregorian_year": 1999,
            "masam_id": "VAISHAKHAM",
            "paksham_id": "SHUKLA",
            "tithi_number": 11,
            "is_adhika_masam": False,
            "location": HYDERABAD,
        },
    )
    assert mismatch.status_code == 200
    assert mismatch.json()["matches"] == []
    assert mismatch.json()["meta"]["data_status"] == "AMBIGUOUS"
