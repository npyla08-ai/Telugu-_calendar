# Archived Module: జాతకం (Jathakam / Kundali)

> **Status:** Deferred from Initial Release (v1.0). Preserved for future expansion.
> Do NOT expose in public navigation, routes, homepage cards, or search results.

## 1. Preserved Prototype Source (`v0.1.1`)

From `archive/original-prototype/app.js`:
- Route ID: `kundali` (`['kundali', '◇', 'జాతకం', 'Kundali']`)
- Form fields:
  - Birth date (`#dob`, `type="date"`, required)
  - Birth time (`#time`, `type="time"`, required for Kundali)
  - Birthplace (`#place`, text input `"City, country"`, required for Kundali)
- Previous behavior: Submitted form rendered notice `"ఖగోళ గణన వ్యవస్థ ఇంకా అనుసంధానం కాలేదు."` / `"Astronomical engine is not connected. No lunar results are calculated."`

## 2. Planned Architecture (Preserved from Section 24)

### Birth Details Input Structure
```json
{
  "birth_date": "YYYY-MM-DD",
  "birth_time": "HH:MM:SS",
  "location": {
    "city": "string",
    "country": "string",
    "latitude": "float",
    "longitude": "float",
    "timezone": "IANA string"
  },
  "ayanamsa": "LAHIRI"
}
```

### South Indian Rashi Chart (రాశి చక్రం)
- Fixed 12-house clockwise 4x4 outer ring (Pisces/Meena top-left, Aries/Mesha next, etc.), center 2x2 metadata cell.
- Houses occupied by Grahas (Surya, Chandra, Kuja, Budha, Guru, Shukra, Shani, Rahu, Ketu) and Lagna (Ascendant).

### Navamsa Chart Structure (నవాంశ చక్రం - D9)
- Each 30° Rashi divided into 9 parts of 3°20' each.
- Mapped using movable (Chara), fixed (Sthira), dual (Dwiswabhava) sign starting rules.

### Planetary Positions Architecture
- Geocentric sidereal apparent longitudes (Lahiri Ayanamsa) for 9 Grahas (Rahu/Ketu mean or true node — document choice).
- Retrograde (`vakri`) status, degree-minute-second within Rashi, Nakshatra, and Pada.

### Lagna Calculation Plan
- Ascendant derived from Local Sidereal Time (LST), geographic latitude, and obliquity of the ecliptic, then converted to sidereal longitude by subtracting Lahiri Ayanamsa.

### Nakshatra & Pada Data Model
- Reuse `backend/app/astronomy/` Nakshatra (27) and Pada (1–4) calculations from the shared engine.

### Vimshottari Dasha Plan
- 120-year planetary cycle determined by Moon's Janma Nakshatra lord and remaining balance of Nakshatra at birth (`mahadasha`, `antardasha`, `pratyantardasha`).

## 3. Restoration Instructions

1. Implement planetary ephemeris extensions (`ephemeris.py` for Mars–Saturn and Nodes + Ascendant).
2. Add `/api/v1/jathakam/calculate` endpoint in `backend/app/api/`.
3. Restore `frontend/src/app/jathakam/page.tsx` and South Indian SVG chart components.
4. Re-add `jathakam` to navigation configuration and `locales/te.json` & `locales/en.json`.
5. Add automated unit & reference tests validating Lagna, D9 Navamsa, and Vimshottari Dasha balance.
