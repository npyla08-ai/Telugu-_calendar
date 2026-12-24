# Test Plan & Verification Summary

## Test Suites
1. **Frontend Unit & Component Tests (`frontend/tests/phase1.test.tsx`)**
   - Verifies all 6 active routes are present and deferred routes (`Jathakam`, `Muhurtham`) are excluded.
   - Verifies Telugu/English switching and Dark/Light theme switching.
   - Verifies `LiveLunarClock` contains no slider, displays an offline alert when API is unavailable, and computes exact progress % and countdown from verified timestamps.
2. **Backend Astronomical Engine Tests (`backend/tests/test_astronomy.py`)**
   - Cross-validates Sun/Moon tropical & sidereal longitudes and Lahiri Ayanamsa against Swiss Ephemeris (`pyswisseph`) across 1956–2040 (< 0.002° tolerance).
   - Tests 360° wraparound, Brent root-finding boundary precision, sunrise/sunset in India/US-DST/Arctic Polar regions, and out-of-range year rejection.
3. **Calendar, Panchangam & Live Lunar Clock Tests (`backend/tests/test_calendar_and_panchangam.py`)**
   - Tests Gregorian month grid, repeated/skipped sunrise Tithis, Telugu Amanta lunar month length (29/30 days), Adhika Jyeshtham 2026 detection, Ugadi Samvatsara boundary, and `/api/v1/lunar-clock` API.
4. **Birthday Finder & Two-Way Converter Tests (`backend/tests/test_birthdays_and_converter.py`)**
   - Primary test case: **April 26, 1999** with explicit birth time & non-Visakhapatnam location (`Hyderabad` and `New York`), and without birth time (`PARTIAL` status, no invented time/Pada/Rashi).
   - Tests annual Janma Tithi and Janma Nakshatra recurrence across 10 years, and Gregorian ↔ Telugu round-trip + ambiguity handling.
5. **Festivals & Family Privacy Tests (`backend/tests/test_festivals_and_family.py`)**
   - Verifies all 19 documented festivals are computed astronomically for 2025 & 2026.
   - Verifies JWT auth, 401 protection on `/api/v1/family`, cross-user isolation, CRUD, rate-limit headers, and account deletion cascade.
