# తెలుగు కాలమానం — Product Specification & Inventory

**Project:** తెలుగు కాలమానం (Telugu Kaalamaanam)  
**Tagline:** కాలం · ఖగోళం · సంప్రదాయం  

## Prototype Inventory & Gap Comparison (`v0.1.1` vs Master Spec)

> **Note:** The master specification references `v0.1.2`, while the existing workspace archive (`telugu-kaalamaanam-phase1-v0.1.1.zip` and `telugu-kaalamaanam/README.md`) contains `v0.1.1`.

### Existing Prototype (`archive/original-prototype/`)
- **Files:** `index.html`, `style.css`, `app.js`, `README.md`
- **Implemented in Prototype:**
  - Dark/Light theme tokens (`#090F20`, `#111A30`, `#DFBD78`, `#F0EEE8`, `#9BA9C0`, `#29334A`)
  - Responsive sidebar + main area + right contextual column layout
  - Partial Telugu/English toggle
  - Gregorian monthly calendar navigation, Today button, date selection
  - Session-only family list
  - Demo Live Lunar Clock SVG with an interactive range slider (`#lunar-slider`)
- **Discrepancies / Missing vs Spec:**
  1. Exposed deferred routes (`muhurtham`, `kundali`) in navigation and routing — **Removed & Archived**.
  2. Included interactive demo slider in Live Lunar Clock and hardcoded `Ekadasi` / `06:00 AM` — **Slider removed; read-only real-time clock connected to backend**.
  3. Lacked Next.js/React/TypeScript/Tailwind CSS production architecture.
  4. Lacked location selector & worldwide timezone support.
  5. Lacked astronomical engine, Amanta Telugu calendar, Panchangam limbs/timings, Birthday finder, Date converter, Festivals engine, and authenticated persistent My Family storage.

## Active Release Scope (v1.0)
1. **క్యాలెండర్ (Calendar)** — Gregorian & Telugu Amanta lunar modes
2. **పంచాంగం (Daily Panchangam)** — 5 limbs, celestial rise/set, transitions, daily muhurtham/varjyam timings
3. **జన్మదినం (Telugu Birthday Finder)** — Exact & missing birth time modes, Janma Tithi & Nakshatra annual recurrence
4. **తేదీ మార్పిడి (Two-Way Date Converter)** — Gregorian ↔ Telugu Amanta with ambiguity handling
5. **పండుగలు (Festivals & Vrathams)** — Rule-driven festival calendar with regional conventions
6. **నా కుటుంబం (My Family)** — Private authenticated family profiles, events & opt-in reminders
7. **ప్రత్యక్ష తిథి చక్రం (Live Lunar Clock)** — Permanent read-only automatic lunar clock on homepage
