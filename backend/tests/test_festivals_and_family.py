from fastapi.testclient import TestClient

from app.core.database import init_db
from app.main import app

init_db()
client = TestClient(app)


def test_all_19_initial_festivals_generated_for_2026():
    r = client.get("/api/v1/festivals?year=2026&lat=17.6868&lon=83.2185&tz=Asia/Kolkata")
    assert r.status_code == 200
    fests = r.json()["festivals"]
    ids = {f["id"] for f in fests}
    expected = {
        "UGADI",
        "SRI_RAMA_NAVAMI",
        "HANUMAN_JAYANTI_TELUGU",
        "AKSHAYA_TRITIYA",
        "GURU_PURNIMA",
        "VARALAKSHMI_VRATHAM",
        "RAKSHA_BANDHAN",
        "KRISHNA_JANMASHTAMI",
        "VINAYAKA_CHAVITHI",
        "DASARA",
        "DEEPAVALI",
        "NAGULA_CHAVITHI",
        "KARTHIKA_POURNAMI",
        "VAIKUNTHA_EKADASHI",
        "BHOGI",
        "MAKARA_SANKRANTI",
        "KANUMA",
        "MAHA_SHIVARATRI",
        "HOLI",
    }
    assert expected.issubset(ids)

    # Check Makara Sankranti 2026 = Jan 14 or Jan 15 (Jan 14, 2026 ingress is ~15:13 IST before sunset -> Jan 14!)
    ms = next(f for f in fests if f["id"] == "MAKARA_SANKRANTI")
    assert ms["gregorian_date"] in ("2026-01-14", "2026-01-15")
    ug = next(f for f in fests if f["id"] == "UGADI")
    assert ug["gregorian_date"] == "2026-03-19"


def test_family_direct_access_photos_and_profile_isolation():
    # CORS preflight with X-Family-Profile-Id must succeed for browser requests
    preflight = client.options(
        "/api/v1/family",
        headers={
            "Origin": "http://localhost:3000",
            "Access-Control-Request-Method": "POST",
            "Access-Control-Request-Headers": "content-type,x-family-profile-id",
        },
    )
    assert preflight.status_code == 200

    # Direct access works without email/password login
    assert client.get("/api/v1/family").status_code == 200

    hdr_a = {"X-Family-Profile-Id": "test-household-a"}
    hdr_b = {"X-Family-Profile-Id": "test-household-b"}

    # Invalid image format rejected
    bad_img = client.post(
        "/api/v1/family",
        headers=hdr_a,
        json={
            "name": "BadImg",
            "relationship": "Brother",
            "birth_date": "1999-04-26",
            "photo_data_url": "data:text/html;base64,PHNjcmlwdD4=",
        },
    )
    assert bad_img.status_code == 422

    # Profile A creates family member with photo
    sample_photo = "data:image/jpeg;base64,/9j/4AAQSkZJRgABAQEASABIAAD/2wBDAP=="
    created = client.post(
        "/api/v1/family",
        headers=hdr_a,
        json={
            "name": "Ravi",
            "relationship": "Brother",
            "birth_date": "1999-04-26",
            "birth_time": "10:15",
            "birth_city": "Hyderabad",
            "birthday_observance_method": "JANMA_TITHI",
            "reminders_enabled": True,
            "photo_data_url": sample_photo,
        },
    )
    assert created.status_code == 201
    mid = created.json()["id"]
    assert created.json()["photo_data_url"] == sample_photo

    # Profile A upcoming family events for 2026 include photo and both Telugu & Gregorian birthdays
    ev_res = client.get("/api/v1/family/events?year=2026", headers=hdr_a)
    assert ev_res.status_code == 200
    evs = ev_res.json()["events"]
    assert any(e["event_type"] == "TELUGU_BIRTHDAY" and e["photo_data_url"] == sample_photo for e in evs)
    assert any(e["event_type"] == "GREGORIAN_BIRTHDAY" and e["gregorian_date"] == "2026-04-26" for e in evs)

    # Profile B cannot see, update, or delete Profile A's member
    b_list = client.get("/api/v1/family", headers=hdr_b).json()["members"]
    assert all(m["id"] != mid for m in b_list)
    assert (
        client.patch(
            f"/api/v1/family/{mid}",
            headers=hdr_b,
            json={"name": "Hacked"},
        ).status_code
        == 404
    )
    assert (
        client.delete(
            f"/api/v1/family/{mid}",
            headers=hdr_b,
        ).status_code
        == 404
    )

    # Profile A deletes member
    assert (
        client.delete(
            f"/api/v1/family/{mid}",
            headers=hdr_a,
        ).status_code
        == 200
    )
