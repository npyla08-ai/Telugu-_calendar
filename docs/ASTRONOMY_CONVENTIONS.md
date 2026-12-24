# Astronomical Conventions & Ephemeris Evaluation

## 1. Ephemeris Library Evaluation & Licensing

| Candidate | Accuracy | Supported Range | License | Production Decision |
|---|---|---|---|---|
| **Skyfield + NASA JPL DE440s** | Sub-arcsecond (JPL DE440s) | 1849–2150 CE (`de440s.bsp`) | **MIT** (Skyfield/jplephem) + **Public Domain** (NASA JPL DE440s) | **Selected for Production** |
| **Swiss Ephemeris (`pyswisseph`)** | Sub-arcsecond | 13000 BCE – 17000 CE | **AGPLv3** or Paid Commercial License | **Used in Dev/Test Cross-Validation Only** |

**Rationale:** Using Skyfield + JPL DE440s eliminates AGPLv3 copyleft or commercial licensing obligations in production while delivering JPL-grade geocentric apparent positions, Delta-T/TT/UT1 time-scale conversions, and local rise/set calculations. `pyswisseph` is retained strictly as an independent cross-validation reference in automated tests.

## 2. Finalized Astronomical Conventions (`DRIK_GANITHA_AMANTA_LAHIRI`)

- **Calculation Paradigm:** Drik Ganitha (true/apparent celestial observation)
- **Lunar Month System:** Amanta (month ends on New Moon / Amavasya; named by the sidereal solar Rashi in which the New Moon occurs — i.e. solar ingress convention)
- **Ayanamsa:** Lahiri (Chitra Paksha) sidereal reference
- **Positions:** Geocentric apparent celestial ecliptic longitudes referred to the true equinox and ecliptic of date
- **Time Scales:** UTC converted to Terrestrial Time (TT) and UT1 via Skyfield's built-in IERS/Delta-T tables
- **Sunrise / Sunset:** Upper limb with standard atmospheric refraction (`0.5667°` refraction + solar angular semi-diameter, matching Skyfield `risings_and_settings`). Polar regions with no sunrise/sunset return explicit `None` and `special_sun_condition` metadata.
- **Timezone:** Full IANA timezone database (`zoneinfo`) including historical offsets and DST rules.

## 3. Core Formulas

- **Tithi:** `elongation = (λ_moon_apparent - λ_sun_apparent) mod 360`; `tithi_index = floor(elongation / 12) + 1` (1–15 Shukla, 16–30 Krishna).
- **Nakshatra & Pada:** `nakshatra_index = floor(λ_moon_sidereal / (360 / 27)) + 1` (1–27); `pada = (floor(λ_moon_sidereal / (360 / 108)) mod 4) + 1` (1–4).
- **Yoga:** `yoga_index = floor(((λ_sun_sidereal + λ_moon_sidereal) mod 360) / (360 / 27)) + 1` (1–27).
- **Karana:** `half_tithi = floor(elongation / 6)` (0–59), mapped to fixed (`Kimstughna`, `Shakuni`, `Chatushpada`, `Naga`) and 7 repeating (`Bava`..`Vishti`) Karanas.
- **Rashi:** `rashi_index = floor(λ_moon_sidereal / 30) + 1` (1–12).
- **Samvatsaram:** 60-year Jovian cycle starting on Telugu Ugadi (Chaitra Shukla Padyami), indexed from Shaka year `(shaka_year + 11) mod 60`.
- **Numerical Transition Finding:** Bracketed sampling + Brent's method (`tol = 1e-7 days ≈ 8.6 ms`) using signed modular angular difference to prevent 360° wraparound discontinuities.

## 4. Accuracy Tolerances
- **Longitude Agreement vs Swiss Ephemeris:** < `0.002°` (< 7 arcseconds)
- **Transition Time Agreement (Tithi/Nakshatra/Yoga/Karana):** < `15 seconds`
- **Sunrise / Sunset Agreement:** < `2 minutes` (due to refraction/limb modeling variations)
