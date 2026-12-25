# తెలుగు కాలమానం (Telugu Kaalamaanam)

**కాలం · ఖగోళం · సంప్రదాయం** *(Time · Astronomy · Tradition)*  
**Version:** `1.0.0` · **Convention:** `DRIK_GANITHA_AMANTA_LAHIRI` · **Supported Ephemeris Range:** `1850–2150 CE`

> **Living Document Notice:** This `README.md` and its companion browser-viewable reference [`docs/ARCHITECTURE_REFERENCE.html`](docs/ARCHITECTURE_REFERENCE.html) document the complete architecture, database schema, API routes, data flow, and button-to-backend control flow of **తెలుగు కాలమానం**. Update both documents alongside [`CHANGELOG.md`](CHANGELOG.md) whenever features, endpoints, or schemas change.

---

## 1. Phase-by-Phase Implementation History (Phases 0–8)

| Phase | Scope | Summary of What Was Built |
|---|---|---|
| **Phase 0 & Archive** | Product spec & preservation | Preserved the original `v0.1.1` HTML/CSS/JS prototype in `archive/original-prototype/`. Archived deferred **Jathakam** (`archive/jathakam/README.md`) and **Muhurthalu** (`archive/muhurthalu/README.md`) designs and restoration plans; removed both from all public routes. |
| **Phase 1** | Frontend foundation | Built Next.js 15 + React 19 + TypeScript + Tailwind CSS v4 shell in `frontend/` with Cosmic Dark (`#090F20`, default) and Light (`#F7F4ED`) themes, Telugu (`te`) & English (`en`) localization, worldwide location selector, and all 6 active module layouts. |
| **Phase 2** | Astronomical engine | Built shared Drik Ganitha engine using **Skyfield (MIT)** + **NASA JPL DE440s** (`de440s.bsp`), Lahiri (Chitra Paksha) Ayanamsa with IAU precession & nutation, pure-Python Brent root-finding with 360° wraparound handling, and polar sunrise/sunset guards. Cross-validated against Swiss Ephemeris (`pyswisseph`). |
| **Phase 3** | Calendar & Panchangam | Implemented Telugu Amanta lunar months, Adhika/Kshaya Masam detection, Ugadi Samvatsara boundary, 5 Panchangam limbs, traditional daily timings (Rahu Kalam, Yamagandam, Gulika Kalam, Abhijit Muhurtham, Durmuhurtham, Varjyam, Amrita Ghadiyalu), and Gregorian + Telugu calendar APIs. |
| **Phase 4** | Live Lunar Clock | Removed the prototype slider. Built read-only `LiveLunarClock` synced to `/api/v1/lunar-clock` with server clock offset, 1s local countdown, independent moon-phase SVG, tab-visibility resync, and explicit offline/expired error handling. |
| **Phase 5** | Birthday & Converter | Implemented historical birth Panchangam (IANA timezones + DST), honest `PARTIAL` mode when birth time is omitted, 10-year `JANMA_TITHI` & `JANMA_NAKSHATRA` recurrence, and two-way Gregorian ↔ Telugu conversion with ambiguity explanations. |
| **Phase 6** | Festivals & Vrathams | Built rule-driven astronomical engine for all 19 documented festivals (Sunrise, Madhyahna, Aparahna, Pradosha, Nishita, Solar Ingress, Dhanurmasa rules). |
| **Phase 7** | Family & Privacy | Added `bcrypt` password hashing, `PyJWT` (`HS256`) bearer auth, per-user isolated family CRUD, `/api/v1/family/events`, account deletion cascade, and PostgreSQL schema migration. |
| **Phase 8** | Optimization & QA | Added `lru_cache` lunation caching, fast sunrise grid queries, security headers & sliding-window rate limiting; verified with Vitest, TypeScript, Next.js build, and Pytest. |

---

## 2. Tech Stack & Rationale

### Frontend (`frontend/`)
- **Next.js 15 (App Router) + React 19 + TypeScript**: File-based routing for the 6 active modules, compile-time API contract checking (`src/types/calendar.ts`), and responsive client/server separation.
- **Tailwind CSS v4 + CSS Custom Properties (`src/styles/globals.css`)**: Supports runtime Dark/Light switching via `html[data-theme]` without duplicating layout styles, plus `prefers-reduced-motion` accessibility.
- **Noto Sans Telugu + Inter**: Loaded with generous line-height (`1.4–1.55`) so Telugu subscript conjuncts (`ఒత్తులు`) render without bottom clipping.
- **Vitest + React Testing Library + jsdom**: Fast unit & component testing.

### Backend (`backend/`)
- **Python 3.13 + FastAPI + Pydantic v2 + Uvicorn**: Strict input/output schema validation, async-capable middleware, and OpenAPI documentation (`/docs`).
- **Skyfield 1.55 + NASA JPL DE440s (`de440s.bsp`)**:
  - **License choice:** Selected **Skyfield (MIT)** + **JPL DE440s (Public Domain)** for production instead of `pyswisseph` (AGPLv3 / paid commercial license). `pyswisseph` is retained strictly in dev/test cross-validation (`tests/test_astronomy.py`).
- **Pure-Python Brent's Method (`app/astronomy/root_finding.py`)**: Computes exact transition instants to `1e-7 days` (~8.6 ms) without constant angular velocity assumptions.
- **ZoneInfo + `timezonefinder`**: Full historical IANA timezone offsets and DST transitions worldwide.
- **bcrypt + PyJWT + Sliding-Window Rate Limiter + Security Headers**: Protects private user/family endpoints and hardens HTTP responses.

---

## 3. Database Choice, Architecture & Schema

### Database Engine
- **Local Development / Testing:** **SQLite** (`sqlite:///./data/telugu_kaalamaanam.db`) managed via **SQLAlchemy 2.0 ORM** (`backend/app/core/database.py`).
- **Production Target:** **PostgreSQL / Supabase** configured via `DATABASE_URL` and provisioned by [`database/migrations/001_initial_schema.sql`](database/migrations/001_initial_schema.sql).

### Tables & Storage Breakdown
- **Active SQLAlchemy Runtime ORM:** **2 active tables** (`users`, `family_members`).  
  *(Worldwide locations are currently served from `WORLD_LOCATIONS` in `backend/app/locations/service.py`, festival rules are evaluated in `backend/app/festivals/engine.py`, and astronomical results are cached in memory via `functools.lru_cache`.)*
- **PostgreSQL Production Migration (`001_initial_schema.sql`):** **7 tables** total:

| # | Table | Runtime Status | Columns & Purpose |
|---|---|---|---|
| 1 | `users` | Active (ORM + SQL) | `id` (PK), `email` (unique), `password_hash`, `preferred_language`, `preferred_theme`, `preferred_location_id` (FK → `locations.id`), `created_at`. |
| 2 | `family_members` | Active (ORM + SQL) | `id` (PK), `user_id` (FK → `users.id` CASCADE), `name`, `relationship`, `birth_date`, `birth_time` (nullable), `birth_location_id`, `birth_city`, `birthday_observance_method`, `anniversary_date` (nullable), `reminders_enabled`, `photo_data_url` (nullable JPEG/PNG/WebP base64), `created_at`, `updated_at`. |
| 3 | `locations` | SQL Migration | `id` (PK), `city`, `city_te`, `country`, `country_te`, `latitude`, `longitude`, `timezone`. |
| 4 | `personal_events` | SQL Migration | `id` (PK), `user_id` (FK), `family_member_id` (FK), `event_type`, `event_name`, `recurrence_rule`, `observance_convention`, `created_at`. |
| 5 | `reminders` | SQL Migration | `id` (PK), `user_id` (FK), `event_id` (FK), `scheduled_at`, `delivery_method`, `enabled`, `delivery_status`, `UNIQUE(event_id, scheduled_at, delivery_method)`. |
| 6 | `festival_rules` | SQL Migration | `id` (PK), `canonical_name`, `telugu_name`, `category`, `rule_version`, `regional_convention`, `rule_definition` (`JSONB`). |
| 7 | `calculation_cache` | SQL Migration | `cache_key` (PK), `calculation_type`, `engine_version`, `convention_version`, `calculated_data` (`JSONB`), `expires_at`. |

---

## 4. Application Architecture

```
Browser (Next.js 15 / React 19 / TypeScript)
  ├── AppProvider Context (lang, theme, location, selectedDate, authToken)
  ├── AppShell (Header, Location Search, Language/Theme toggles, 240px Sidebar)
  ├── Routes: /, /calendar, /panchangam, /birthday, /converter, /festivals, /family
  └── src/lib/api.ts (typed fetch client + Bearer JWT)
           │
           ▼  HTTP JSON (/api/v1/*)
FastAPI Backend (Python 3.13 / Uvicorn)
  ├── Middleware (CORS + Per-IP Rate Limiter + Security Headers)
  ├── APIRouter /api/v1 (Pydantic v2 request/response validation)
  ├── Domain Services (calendar, panchangam, birthdays, festivals, locations, family)
  ├── Shared Astronomical Engine (Skyfield + DE440s + Lahiri Ayanamsa + Brent Root Finding)
  ├── Canonical Knowledge Base (ASCII IDs <-> Telugu/English labels)
  └── SQLAlchemy ORM -> SQLite (dev) / PostgreSQL (prod)
```

---

## 5. Routes, Data Flow & Button Control Flow

### Frontend Routes (`frontend/src/app/`)
- `/` & `/calendar` — Monthly Gregorian & Telugu Amanta Calendar + Live Lunar Clock + Daily Panchangam + Upcoming Festivals + Upcoming Family Events
- `/panchangam` — Full Daily Panchangam (5 limbs, sun/moon rise/set, transitions, Rahu Kalam, Yamagandam, Gulika, Abhijit, Durmuhurtham, Varjyam, Amrita Ghadiyalu)
- `/birthday` — Telugu Birthday Finder (exact & unknown birth time + 10-year recurrence)
- `/converter` — Two-Way Gregorian ↔ Telugu Amanta Date Converter
- `/festivals` — Rule-driven Festivals & Vrathams with category filters
- `/family` — Authenticated private family profiles & account deletion

### Backend API Endpoints (`backend/app/api/routes.py`, `/api/v1`)
- **Health & Locations:** `GET /health`, `GET /locations/search`
- **Calendar & Panchangam:** `GET /lunar-clock`, `GET /panchangam`, `GET /calendar/gregorian`, `GET /calendar/telugu`, `GET /festivals`
- **Birthdays & Conversion:** `POST /convert/gregorian`, `POST /convert/telugu`, `POST /birthday/calculate`, `POST /birthday/upcoming`
- **Auth & Protected Family Data:** `POST /auth/register`, `POST /auth/login`, `DELETE /auth/account`, `GET /family`, `POST /family`, `PATCH /family/{member_id}`, `DELETE /family/{member_id}`, `GET /family/events`

### Control Flow on User Actions
1. **Location Selector (`AppShell`):** Typing queries `GET /api/v1/locations/search`; selecting a city updates `location` in `AppProvider` + `localStorage`, triggering `LiveLunarClock`, Calendar, Panchangam, and Festivals to re-fetch for the new coordinates & IANA timezone.
2. **Language / Theme Toggles (`AppShell`):** Updates `AppProvider` state + `localStorage` (`te`/`en` or `dark`/`light`) immediately without backend calls.
3. **Calendar Mode / Month / Date Cell / Print & Download (`CalendarDashboard`):** Mode switch toggles `GET /calendar/gregorian` vs `GET /calendar/telugu`; clicking any day updates `selectedDate` and fetches `GET /panchangam?date=...` for the contextual panel (without affecting `LiveLunarClock`). Saved birthdays, anniversaries, and circular photos propagate onto calendar cells via `GET /family/events?year=...`. **Print Month**, **Print (`<Year>`)**, and **Download (`<Year>`)** (`buildWholeYearPrintableHtml`) let the user specify any year (`1850–2150`), output months cleanly (1 month per page with `print-avoid-break`), place all saved birthdays with passport-size (`84×108px`) photos on the **last page only in print/PDF** (hidden in the live web app), and skip Live Lunar Clock, Daily Panchangam, and Teedi Marpidi.
4. **Live Lunar Clock (`LiveLunarClock`):** Fetches `GET /lunar-clock` on mount, location change, tab `visibilitychange`, and interval expiration. Computes `clockOffsetMs = server_time_utc - Date.now()` and updates progress `%` and `HH:MM:SS` countdown every second locally.
5. **Birthday / Converter Forms:** `POST /birthday/calculate` + `POST /birthday/upcoming` or `POST /convert/gregorian` / `POST /convert/telugu` validate inputs via Pydantic, compute astronomically via `engine.py`, and render bilingual results (or honest `PARTIAL` / `AMBIGUOUS` explanations).
6. **My Family Forms (`family/page.tsx`):** Opens directly without email/password login using an automatic browser profile key (`X-Family-Profile-Id`), displays a multi-column saved birthdays table (Photo, Name & Relation, Birth Date, Next Telugu Birthday, Method, Actions), and propagates photos & birthdays immediately onto Calendar date cells and Festivals.

---

## 6. Setup & Running Locally

### Prerequisites
- Node.js 20+ & npm
- Python 3.13+
- JPL DE440s ephemeris (`de440s.bsp`, ~31 MB) stored in `backend/data/ephemeris/`

### 1. Download Ephemeris & Install Backend
```bash
cd backend
python3 -m venv --system-site-packages .venv
.venv/bin/pip install -r requirements-dev.txt
.venv/bin/python -c "from skyfield.api import Loader; Loader('data/ephemeris')('de440s.bsp')"
.venv/bin/python -m uvicorn app.main:app --reload --port 8000
```

### 2. Install & Run Frontend
```bash
cd frontend
npm install
npm run dev
```

Open **http://localhost:3000** (API docs at **http://localhost:8000/docs**).

### 3. Run Automated Tests
```bash
# Backend
cd backend && .venv/bin/pytest tests -v

# Frontend
cd frontend && npm run typecheck && npm test && npm run build
```

---

## 7. Production Deployment (Vercel + Render/Docker + PostgreSQL)

1. **Deploy Backend + PostgreSQL (e.g. Render Blueprint via `render.yaml` or `backend/Dockerfile`):**
   - Connect your GitHub repository to Render → **New Blueprint** (uses [`render.yaml`](render.yaml)) or deploy `backend/Dockerfile`.
   - The build command automatically downloads `de440s.bsp` and provisions a managed PostgreSQL database (`DATABASE_URL`).
   - Note the deployed backend URL (e.g., `https://telugu-kaalamaanam-api.onrender.com`).
2. **Deploy Frontend on Vercel:**
   - Import the GitHub repository in Vercel.
   - Set **Root Directory** to `frontend`.
   - Add Environment Variable: `NEXT_PUBLIC_API_BASE_URL=https://telugu-kaalamaanam-api.onrender.com/api/v1`.
   - Deploy.
3. **Connect CORS:**
   - Set `CORS_ORIGINS=https://<your-vercel-domain>.vercel.app` (and optionally `CORS_ORIGIN_REGEX=https://.*\.vercel\.app`) on your backend service.

---

## 8. Documentation Maintenance Log
- **2026-12-25 (`v1.1.1`):** Added Vercel + Render/Docker + PostgreSQL deployment readiness (`frontend/.eslintrc.json`, `backend/requirements-dev.txt`, `backend/Dockerfile`, `render.yaml`, PostgreSQL `DATABASE_URL` normalization, `CORS_ORIGIN_REGEX`).
- **2026-12-24 (`v1.1.0`):** Added printable/downloadable calendar (skipping Live Lunar Clock, Panchangam, and Teedi Marpidi), family profile photos (`photo_data_url`), inline editing, and propagation of birthdays & photos onto Calendar and Festivals.
- **2026-12-24 (`v1.0.0`):** Created initial living reference in `README.md` and `docs/ARCHITECTURE_REFERENCE.html` covering Phases 0–8, tech stack, database schema, architecture, routes, and control flow.
