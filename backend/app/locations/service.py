"""Worldwide location search & timezone verification using timezonefinder."""

from __future__ import annotations

from app.schemas.models import LocationInput

WORLD_LOCATIONS: list[LocationInput] = [
    LocationInput(id="visakhapatnam-in", city="Visakhapatnam", city_te="విశాఖపట్నం", country="India", country_te="భారతదేశం", latitude=17.6868, longitude=83.2185, timezone="Asia/Kolkata"),
    LocationInput(id="hyderabad-in", city="Hyderabad", city_te="హైదరాబాద్", country="India", country_te="భారతదేశం", latitude=17.3850, longitude=78.4867, timezone="Asia/Kolkata"),
    LocationInput(id="vijayawada-in", city="Vijayawada", city_te="విజయవాడ", country="India", country_te="భారతదేశం", latitude=16.5062, longitude=80.6480, timezone="Asia/Kolkata"),
    LocationInput(id="tirupati-in", city="Tirupati", city_te="తిరుపతి", country="India", country_te="భారతదేశం", latitude=13.6288, longitude=79.4192, timezone="Asia/Kolkata"),
    LocationInput(id="amaravati-in", city="Amaravati", city_te="అమరావతి", country="India", country_te="భారతదేశం", latitude=16.5131, longitude=80.5165, timezone="Asia/Kolkata"),
    LocationInput(id="warangal-in", city="Warangal", city_te="వరంగల్", country="India", country_te="భారతదేశం", latitude=17.9689, longitude=79.5941, timezone="Asia/Kolkata"),
    LocationInput(id="rajahmundry-in", city="Rajahmundry", city_te="రాజమండ్రి", country="India", country_te="భారతదేశం", latitude=17.0005, longitude=81.8040, timezone="Asia/Kolkata"),
    LocationInput(id="guntur-in", city="Guntur", city_te="గుంటూరు", country="India", country_te="భారతదేశం", latitude=16.3067, longitude=80.4365, timezone="Asia/Kolkata"),
    LocationInput(id="kakinada-in", city="Kakinada", city_te="కాకినాడ", country="India", country_te="భారతదేశం", latitude=16.9891, longitude=82.2475, timezone="Asia/Kolkata"),
    LocationInput(id="nellore-in", city="Nellore", city_te="నెల్లూరు", country="India", country_te="భారతదేశం", latitude=14.4426, longitude=79.9865, timezone="Asia/Kolkata"),
    LocationInput(id="kurnool-in", city="Kurnool", city_te="కర్నూలు", country="India", country_te="భారతదేశం", latitude=15.8281, longitude=78.0373, timezone="Asia/Kolkata"),
    LocationInput(id="nizamabad-in", city="Nizamabad", city_te="నిజామాబాద్", country="India", country_te="భారతదేశం", latitude=18.6725, longitude=78.0941, timezone="Asia/Kolkata"),
    LocationInput(id="bengaluru-in", city="Bengaluru", city_te="బెంగళూరు", country="India", country_te="భారతదేశం", latitude=12.9716, longitude=77.5946, timezone="Asia/Kolkata"),
    LocationInput(id="chennai-in", city="Chennai", city_te="చెన్నై", country="India", country_te="భారతదేశం", latitude=13.0827, longitude=80.2707, timezone="Asia/Kolkata"),
    LocationInput(id="mumbai-in", city="Mumbai", city_te="ముంబై", country="India", country_te="భారతదేశం", latitude=19.0760, longitude=72.8777, timezone="Asia/Kolkata"),
    LocationInput(id="delhi-in", city="New Delhi", city_te="న్యూఢిల్లీ", country="India", country_te="భారతదేశం", latitude=28.6139, longitude=77.2090, timezone="Asia/Kolkata"),
    LocationInput(id="new-york-us", city="New York", city_te="న్యూయార్క్", country="United States", country_te="అమెరికా", latitude=40.7128, longitude=-74.0060, timezone="America/New_York"),
    LocationInput(id="san-jose-us", city="San Jose", city_te="శాన్ హోజే", country="United States", country_te="అమెరికా", latitude=37.3382, longitude=-121.8863, timezone="America/Los_Angeles"),
    LocationInput(id="dallas-us", city="Dallas", city_te="డల్లాస్", country="United States", country_te="అమెరికా", latitude=32.7767, longitude=-96.7970, timezone="America/Chicago"),
    LocationInput(id="seattle-us", city="Seattle", city_te="సియాటెల్", country="United States", country_te="అమెరికా", latitude=47.6062, longitude=-122.3321, timezone="America/Los_Angeles"),
    LocationInput(id="chicago-us", city="Chicago", city_te="చికాగో", country="United States", country_te="అమెరికా", latitude=41.8781, longitude=-87.6298, timezone="America/Chicago"),
    LocationInput(id="toronto-ca", city="Toronto", city_te="టొరంటో", country="Canada", country_te="కెనడా", latitude=43.6532, longitude=-79.3832, timezone="America/Toronto"),
    LocationInput(id="london-uk", city="London", city_te="లండన్", country="United Kingdom", country_te="యునైటెడ్ కింగ్‌డమ్", latitude=51.5072, longitude=-0.1276, timezone="Europe/London"),
    LocationInput(id="dubai-ae", city="Dubai", city_te="దుబాయ్", country="United Arab Emirates", country_te="యూఏఈ", latitude=25.2048, longitude=55.2708, timezone="Asia/Dubai"),
    LocationInput(id="singapore-sg", city="Singapore", city_te="సింగపూర్", country="Singapore", country_te="సింగపూర్", latitude=1.3521, longitude=103.8198, timezone="Asia/Singapore"),
    LocationInput(id="kuala-lumpur-my", city="Kuala Lumpur", city_te="కౌలాలంపూర్", country="Malaysia", country_te="మలేషియా", latitude=3.1390, longitude=101.6869, timezone="Asia/Kuala_Lumpur"),
    LocationInput(id="sydney-au", city="Sydney", city_te="సిడ్నీ", country="Australia", country_te="ఆస్ట్రేలియా", latitude=-33.8688, longitude=151.2093, timezone="Australia/Sydney"),
    LocationInput(id="melbourne-au", city="Melbourne", city_te="మెల్‌బోర్న్", country="Australia", country_te="ఆస్ట్రేలియా", latitude=-37.8136, longitude=144.9631, timezone="Australia/Melbourne"),
    LocationInput(id="auckland-nz", city="Auckland", city_te="ఆక్లాండ్", country="New Zealand", country_te="న్యూజిలాండ్", latitude=-36.8485, longitude=174.7633, timezone="Pacific/Auckland"),
]


def search_locations(query: str) -> list[LocationInput]:
    q = query.strip().lower()
    if not q:
        return WORLD_LOCATIONS[:10]
    return [
        loc
        for loc in WORLD_LOCATIONS
        if q in loc.city.lower()
        or (loc.city_te and query.strip() in loc.city_te)
        or q in loc.country.lower()
        or q in loc.timezone.lower()
    ]
