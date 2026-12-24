# Archived Module: ముహూర్తాలు (Muhurthalu)

> **Status:** Deferred from Initial Release (v1.0). Preserved for future expansion.
> Do NOT expose in public navigation, routes, homepage cards, or search results.
> Note: Daily Panchangam timings (Rahu Kalam, Yamagandam, Gulika Kalam, Varjyam, Durmuhurtham, Amrita Ghadiyalu, Abhijit Muhurtham) remain active inside the Daily Panchangam module.

## 1. Preserved Prototype Source (`v0.1.1`)

From `archive/original-prototype/app.js`:
- Route ID: `muhurtham` (`['muhurtham', '◷', 'ముహూర్తాలు', 'Muhurtham']`)
- Form fields:
  - Ceremony select: `వివాహం / Wedding`, `గృహప్రవేశం / Housewarming`
  - Start date (`type="date"`, required)
  - End date (`type="date"`, required)
- Previous behavior: Submitted form rendered notice `"ఖగోళ గణన వ్యవస్థ ఇంకా అనుసంధానం కాలేదు."`

## 2. Planned Architecture (Preserved from Section 24)

### Ceremony Selection Structure
Supported ceremony identifiers:
- `WEDDING` (వివాహం)
- `GRUHAPRAVESAM` (గృహప్రవేశం)
- `NAMAKARANAM` (నామకరణం)
- `UPANAYANAM` (ఉపనయనం)
- `AKSHARABHYASAM` (అక్షరాభ్యాసం)
- `VAHANA_PUJA` (వాహన పూజ)

### Input Structure
- `ceremony_type`: canonical ceremony ID
- `start_date`, `end_date`: date range
- `location`: city/coords/timezone
- Optional participant Nakshatra/Rashi (for Tara Balam & Chandra Balam)

### Traditional Rule Engine Architecture
Evaluate candidate dates and Lagna windows against:
1. **Panchanga Shuddhi**: Auspicious Vara, Tithi (excluding Rikta/Amavasya unless ceremony permits), Nakshatra (Sthira/Chara/Mridu per ceremony), Yoga, Karana.
2. **Shukra & Guru Moudhyami (Combustion)** & **Adhika Masam** exclusions.
3. **Auspicious Lagna** & **Shuddha Navamsa**, avoiding Bhadra/Vishti, Varjyam, Durmuhurtham, Rahu Kalam.
4. **Ceremony-specific rules**:
   - **Wedding Muhurtham**: Uttarayana / auspicious Masas, Tara Balam & Chandra Balam compatibility, avoiding Guru/Shukra moodhami.
   - **Gruhapravesam**: Specific auspicious months (e.g., Magha, Phalguna, Vaisakha, Jyeshtha, Margasira per Telugu convention), Vastu/solar position checks.
   - **Namakaranam**: Post-birth day conventions (e.g., 11th/12th/21st day or auspicious Nakshatras).

## 3. Restoration Instructions

1. Build `backend/app/muhurthalu/` rule engine consuming shared Panchangam and planetary visibility calculations.
2. Add `/api/v1/muhurthalu/search` endpoint.
3. Restore `frontend/src/app/muhurthalu/page.tsx` with ceremony selector, date-range picker, and location selector.
4. Re-add `muhurthalu` to navigation and localization files.
5. Validate output against multiple traditional Telugu Muhurtha Panchangams and document regional variations.
