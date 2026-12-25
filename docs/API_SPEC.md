# API Specification (v1)

Base path: `/api/v1`

Every astronomical/calendar response includes standardized metadata:
- `engine_version`: string
- `convention`: `DRIK_GANITHA_AMANTA_LAHIRI`
- `location`: `{ id, city, country, latitude, longitude, timezone }`
- `generated_at_utc`: ISO-8601 UTC timestamp
- `data_status`: `"VERIFIED" | "UNAVAILABLE" | "PARTIAL" | "AMBIGUOUS"`
- `warnings`: list of strings
- `supported_date_range`: `{ min_year, max_year }`

## Endpoints
| Method | Endpoint | Purpose | Auth |
|---|---|---|---|
| GET | `/api/v1/health` | Service & ephemeris health | Public |
| GET | `/api/v1/locations/search` | Search worldwide locations | Public |
| GET | `/api/v1/panchangam` | Daily Panchangam for date & location | Public |
| GET | `/api/v1/calendar/gregorian` | Gregorian month with Telugu sunrise Tithi & indicators | Public |
| GET | `/api/v1/calendar/telugu` | Telugu Amanta lunar month grid | Public |
| GET | `/api/v1/lunar-clock` | Current Tithi boundaries & lunar phase | Public |
| POST | `/api/v1/convert/gregorian` | Gregorian → Telugu conversion | Public |
| POST | `/api/v1/convert/telugu` | Telugu → Gregorian conversion (handles ambiguity) | Public |
| POST | `/api/v1/birthday/calculate` | Birth Panchangam (known & unknown birth time) | Public |
| POST | `/api/v1/birthday/upcoming` | Upcoming annual Telugu birthdays (up to 10 years) | Public |
| GET | `/api/v1/festivals` | Annual / monthly festivals & observances | Public |
| POST | `/api/v1/auth/register` | Create user account | Public |
| POST | `/api/v1/auth/login` | Authenticate user (JWT) | Public |
| DELETE | `/api/v1/auth/account` | Delete user account & all personal data | Protected |
| GET | `/api/v1/family` | List family members for household profile (`X-Family-Profile-Id` or Bearer JWT) | Household / JWT |
| POST | `/api/v1/family` | Create family member (supports validated `photo_data_url`) | Household / JWT |
| PATCH | `/api/v1/family/{id}` | Update family member | Household / JWT |
| DELETE | `/api/v1/family/{id}` | Delete family member | Household / JWT |
| GET | `/api/v1/family/events` | Family Telugu/Gregorian birthdays & anniversaries (`?year=YYYY` optional, includes `photo_data_url`) | Household / JWT |
