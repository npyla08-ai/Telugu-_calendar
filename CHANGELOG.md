# Changelog

All notable changes to **తెలుగు కాలమానం (Telugu Kaalamaanam)** will be documented in this file.

## [1.2.1] - 2026-12-29
### Added & Improved
- **Sketch Fill Reveal Application Title:** Added `SketchFillTitle` (`frontend/src/components/shared/SketchFillTitle.tsx`) SVG hatch-and-outline animation (`2.7s` reveal) specifically to the application brand title in `AppShell.tsx`, keeping section headings clean.
- **Legible Print & Download Calendar Typography:** Increased print cell height (`74px`), reduced page margin (`5mm`), allowed full-width printing in `AppShell.tsx`, and scaled up Tithi (`12px`), Nakshatra/end-time (`10.5px`), date numerals (`16px`), floating summary cards, and festival summary fonts across `CalendarDashboard.tsx`, `globals.css`, and `printableCalendar.ts`.
- **Standardized `DD-MM-YYYY` Date Display & Input (`DateDDMMYYYYInput`):** Added `formatDateDDMMYYYY`, `formatDatesInTextToDDMMYYYY`, `parseDDMMYYYYToIso`, and `DateDDMMYYYYInput` (with built-in native calendar picker button) so all displayed dates, form controls, transition timestamps, and print/download outputs use `DD-MM-YYYY` while keeping canonical `YYYY-MM-DD` API payloads.
- **Birthday Finder → My Family Save Prefill:** Added a `నా కుటుంబంలో సేవ్ చేయండి →` / `Save to My Family →` action on Birthday Finder (`/birthday`) results that opens `/family` with the calculated birth date, birth time, birthplace, and observance tradition prefilled.

## [1.2.0] - 2026-12-29
### Added & Improved
- **Wall-Calendar Panchangam Book UI & Traditional Maroon Light Theme:** Upgraded Light Mode (`globals.css`) to a Deep Maroon (`#7A0F1F`) + Turmeric Gold (`#FFB400`) + Warm Cream (`#FFFDF8`) palette (keeping Dark Cosmic `#090F20` + Gold as default), wrapped the monthly calendar in a spiral-ring book frame (`.cal-book`, `.cal-rings`, `.cal-book-header`), added a 12-month quick-jump bar and color legend, and added `Anek Telugu` display typography.
- **Richer Calendar Cells & 12-Hour Times Everywhere:** Calendar cells now include `sunrise_nakshatra`, `tithi_end_local`, and `sunrise_local` alongside `sunrise_tithi`, Pournami/Amavasya/Ekadashi pills, festivals, and family birthday avatars (`engine_version = "0.3.0"`), with all displayed times converted to 12-hour `AM/PM` across Calendar, Panchangam, Live Lunar Clock, Festivals, Converter, and Birthday Finder.
- **Extended Daily Panchangam Details:** Added Chandra Rashi, Chandrashtamam, Brahma Muhurtham, Pradosha Kalam, Nishita Muhurtham, Auspicious/Inauspicious grouping, 12-slot Planetary Hora (`Day` + `Night`), 8-slot Gowri Panchangam (`Day` + `Night`), quick `« Prev Day | Today | Next Day »` buttons, and a bilingual Panchangam Guide.
- **Month-Specific Floating Cards in Print / Download:** Placed standalone floating cards (not trapped inside the calendar container) directly beneath each printed/downloaded month grid showing that specific month's Family Birthdays (photo + details), Month Festivals, Auspicious Days with `దిన కాల విభాగాలు` timings (`అభిజిత్`, `అమృత`), and Caution Days with `దిన కాల విభాగాలు` timings (`రాహుకాలం`, `వర్జ్యం` / `దుర్ముహూర్తం`) (`engine_version = "0.4.0"`), while keeping the live web UI uncluttered.
- **Form Overflow Fix:** Moved `.cosmic-input` and `.cosmic-btn` inside `@layer components` in `globals.css` and switched `Time12HourInput` to a constrained CSS Grid layout so all birth-time controls stay strictly within card boundaries.

## [1.1.5] - 2026-12-29
### Added & Improved
- **12-Hour Cycle Birth & Reference Time Inputs (`Time12HourInput`):** Replaced browser-locale-dependent `<input type="time">` fields in Birthday Finder (`/birthday`), My Family (`/family`), and Date Converter (`/converter`) with an explicit 12-hour (`01–12 : 00–59 AM/PM`) selector and `formatTime12h` display helper.
- **Persistent Database Cache (`calculation_cache`) & Singleflight Locking:** Added `CalculationCacheModel` (`calculation_cache` table) and `backend/app/core/cache.py` (RAM LRU + Neon PostgreSQL/SQLite persistence + per-key locking) across lunations, festivals, daily Panchangam, Gregorian/Telugu calendars, and upcoming birthdays, plus background startup prewarming for default Indian cities.
- **Vectorized Astronomy & Single-Pass Whole-Year Calendar API:** Vectorized coarse crossing detection and batch sunrise/snapshot evaluations in `backend/app/astronomy/engine.py`, added `GET /api/v1/calendar/gregorian-year` for whole-year Print/Download in a single request, and added frontend read-through `sessionStorage`/memory caching + in-flight deduplication in `frontend/src/lib/api.ts`.

## [1.1.4] - 2026-12-29
### Changed
- **Blank Default Form Inputs:** Removed hardcoded default birth date (`1999-04-26`), relationship (`Family`), and default birthplace city from the Birthday Finder (`/birthday`), Two-Way Date Converter (`/converter`), and My Family (`/family`) forms so users start with blank fields to enter their own details.

## [1.1.1] - 2026-12-25
### Added & Fixed
- **Security & Dependency Upgrades (`v1.1.3`):** Upgraded frontend dependencies to `next@16.5.3`, `eslint-config-next@16.5.3`, `vitest@5.1.2`, `vite@8`, and `jsdom@29.1.1`, migrated ESLint to flat config (`eslint.config.mjs`), renamed Vitest config to `vitest.config.mts`, and configured `turbopackPluginRuntimeStrategy: "workerThreads"` — resolving all 10 `npm audit` vulnerabilities (`0 vulnerabilities`).
- **Render Static Site Export (`v1.1.2`):** Enabled `output: "export"`, `trailingSlash: true`, and `images: { unoptimized: true }` in `frontend/next.config.ts` so the frontend deploys as a zero-sleep Render Static Site (`out/`), and updated `render.yaml` CORS regex for `*.onrender.com`.
- **Production Deployment Readiness:** Added `frontend/.eslintrc.json` (non-interactive ESLint), split test/AGPLv3 dev dependency `pyswisseph` into `backend/requirements-dev.txt`, added `psycopg2-binary` to `backend/requirements.txt`, added `backend/Dockerfile` and `render.yaml` (auto-downloading `de440s.bsp`), normalized `postgres://` / `postgresql://` URLs with dialect-agnostic column migration in `database.py`, and added `CORS_ORIGIN_REGEX` support for Vercel domains.

## [1.1.0] - 2026-12-24
### Added
- **Printable & Downloadable Calendar (Any Specific Year + Clean Page Breaks + Passport Birthdays Last Page):** Added a dedicated year selector (`1850–2150`) for **Print (`YYYY`)** and **Download (`YYYY`)**, applied `print-avoid-break` + compact landscape cell sizing so each month prints on a single page without splitting across pages, and placed all saved family birthdays with passport-size (`84px × 108px`) photos on the **last page** exclusively for print/PDF/download (hidden in the live web app).
- **Passwordless My Family (`నా కుటుంబం`):** Removed email/password gate from `/family`; uses an automatic browser profile key (`X-Family-Profile-Id`) so users can directly save family birthdays with photos in a multi-column table and see them immediately on the front Calendar and Festivals.
- **Birthday & Photo Propagation:** Propagated saved family birthdays, anniversaries, and circular photos directly onto Gregorian & Telugu Calendar cells, Calendar Print/Download views, and the `/festivals` page (via `/api/v1/family/events?year=...` when authenticated).

## [1.0.0] - 2026-12-24
### Added
- **Phase 1 (Frontend Foundation):** Production Next.js 15 + React 19 + TypeScript + Tailwind CSS v4 frontend in `frontend/` with Cosmic Dark/Light themes, Telugu (`te`) & English (`en`) localization, worldwide location selector, and all six active modules.
- **Archive:** Preserved original `v0.1.1` prototype in `archive/original-prototype/` and deferred `jathakam` & `muhurthalu` modules in `archive/jathakam/` and `archive/muhurthalu/`.
- **Phase 2 (Astronomical Engine):** Shared Drik Ganitha engine using **Skyfield (MIT)** + **NASA JPL DE440s** (`de440s.bsp`, 1849–2150 CE), Lahiri (Chitra Paksha) Ayanamsa with IAU precession & nutation, Brent's root-finding with 360° wraparound handling, and polar sunrise/sunset handling.
- **Phase 3 (Telugu Calendar & Panchangam):** Amanta lunar month determination, Adhika/Kshaya Masam detection, Ugadi Samvatsara boundaries, 5 Panchangam limbs + daily timings (Rahu Kalam, Yamagandam, Gulika Kalam, Abhijit Muhurtham, Durmuhurtham, Varjyam, Amrita Ghadiyalu), and Gregorian + Telugu calendar endpoints.
- **Phase 4 (Live Lunar Clock):** Read-only `LiveLunarClock` component synced to `/api/v1/lunar-clock` with server-offset countdown, real lunar illumination visualization, tab-visibility resync, and explicit offline/expired error handling (demo slider removed).
- **Phase 5 (Birthday Finder & Two-Way Converter):** Historical IANA timezone birth Panchangam, honest partial output when birth time is omitted, 10-year `JANMA_TITHI` and `JANMA_NAKSHATRA` recurrence, and Gregorian ↔ Telugu conversion with ambiguity detection.
- **Phase 6 (Festivals & Vrathams):** Astronomically computed festival engine covering all 19 documented festivals (Sunrise, Madhyahna, Aparahna, Pradosha, Nishita, Solar Ingress, Dhanurmasa rules).
- **Phase 7 (Family Profiles & Privacy):** JWT + bcrypt authentication, private CRUD family profiles, `/api/v1/family/events`, PostgreSQL migration `database/migrations/001_initial_schema.sql`, and full account deletion.
- **Phase 8 (Optimization & Security):** Cached lunation scanning, fast sunrise grid queries, rate limiting, security headers, and full frontend + backend automated test suites.

## [0.1.1] - 2026-12-24 (Original Prototype)
- Initial dependency-free HTML/CSS/JS prototype with 8 routes and interactive demo lunar clock slider.
