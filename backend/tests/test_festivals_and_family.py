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


def test_family_auth_privacy_isolation_and_deletion():
    # Unauthenticated access rejected
    assert client.get("/api/v1/family").status_code == 401

    # Register user A and user B
    r_a = client.post(
        "/api/v1/auth/register",
        json={"email": "usera_test@example.com", "password": "Password123!", "preferred_language": "te"},
    )
    if r_a.status_code == 409:
        r_a = client.post(
            "/api/v1/auth/login",
            json={"email": "usera_test@example.com", "password": "Password123!"},
        )
    tok_a = r_a.json()["access_token"]

    r_b = client.post(
        "/api/v1/auth/register",
        json={"email": "userb_test@example.com", "password": "Password123!", "preferred_language": "en"},
    )
    if r_b.status_code == 409:
        r_b = client.post(
            "/api/v1/auth/login",
            json={"email": "userb_test@example.com", "password": "Password123!"},
        )
    tok_b = r_b.json()["access_token"]

    # User A creates family member
    created = client.post(
        "/api/v1/family",
        headers={"Authorization": f"Bearer {tok_a}"},
        json={
            "name": "Ravi",
            "relationship": "Brother",
            "birth_date": "1999-04-26",
            "birth_time": "10:15",
            "birth_city": "Hyderabad",
            "birthday_observance_method": "JANMA_TITHI",
            "reminders_enabled": True,
        },
    )
    assert created.status_code == 201
    mid = created.json()["id"]

    # User A upcoming family events
    ev_res = client.get("/api/v1/family/events", headers={"Authorization": f"Bearer {tok_a}"})
    assert ev_res.status_code == 200
    assert len(ev_res.json()["events"]) == 1

    # User B cannot see, update, or delete User A's member
    b_list = client.get("/api/v1/family", headers={"Authorization": f"Bearer {tok_b}"}).json()["members"]
    assert all(m["id"] != mid for m in b_list)
    assert (
        client.patch(
            f"/api/v1/family/{mid}",
            headers={"Authorization": f"Bearer {tok_b}"},
            json={"name": "Hacked"},
        ).status_code
        == 404
    )
    assert (
        client.delete(
            f"/api/v1/family/{mid}",
            headers={"Authorization": f"Bearer {tok_b}"},
        ).status_code
        == 404
    )

    # User A deletes member & account
    assert (
        client.delete(
            f"/api/v1/family/{mid}",
            headers={"Authorization": f"Bearer {tok_a}"},
        ).status_code
        == 200
    )
    assert (
        client.delete("/api/v1/auth/account", headers={"Authorization": f"Bearer {tok_a}"}).status_code
        == 200
    )
    assert (
        client.delete("/api/v1/auth/account", headers={"Authorization": f"Bearer {tok_b}"}).status_code
        == 200
    )
    # Token A is now invalid because account was deleted
    assert client.get("/api/v1/family", headers={"Authorization": f"Bearer {tok_a}"}).status_code == 401
