# తెలుగు కాలమానం — Phase 1
Open index.html in a modern browser. No installation or server required. This is a dependency-free UI foundation, not the proposed production Next.js stack yet.

Approved design: Telugu-first, cosmic dark default, optional light theme, balanced calendar cells, modern numerals, Gregorian and lunar view controls, monthly homepage. Eight routes: calendar, panchangam, birthday, converter, festivals, family, muhurtham, kundali.

Working: Gregorian month navigation, date selection, today, theme and partial language switching, form validation, session-only family profiles. Lunar view and astronomical results intentionally show pending states. No backend, authentication, external requests, verified festival dates or notifications. Fonts fall back to system fonts if unavailable. Do not use for religious or astrological decisions yet.

Next: migrate reusable UI to Next.js/TypeScript; establish astronomical conventions, timezone handling and library licensing; implement and validate calculation API before populating lunar dates. Test historical dates, sunrise boundaries, leap months, missing birth times and locations. Browser visual and accessibility testing remains outstanding.

## Lunar clock (v0.1.1)
Homepage lunar clock includes an interactive progress ring, illustrative start/end times, remaining duration and next Tithi. Explicit demo only; no current Tithi is asserted. Production requires verified start/end timestamps and next interval from the astronomical backend.
