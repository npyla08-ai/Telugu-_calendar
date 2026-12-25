import type {
  FamilyCalendarEvent,
  FamilyMember,
  FestivalItem,
  GregorianCalendarResponse,
  Language,
  LocationItem,
} from "@/types/calendar";

function escHtml(s: string): string {
  return String(s).replace(/[&<>"']/g, (c) =>
    ({
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      '"': "&quot;",
      "'": "&#39;",
    }[c] || c)
  );
}

export interface PrintableMemberCard {
  member_id: string;
  name: string;
  relationship: string;
  birth_date: string;
  birth_city?: string | null;
  photo_data_url?: string | null;
  gregorian_birthday_in_year?: string;
  telugu_birthday_in_year?: string;
  telugu_info?: string;
}

export function mergeMembersWithEvents(
  members: FamilyMember[],
  events: FamilyCalendarEvent[],
  lang: Language
): PrintableMemberCard[] {
  if (members.length === 0 && events.length > 0) {
    // Fallback grouping when only events are provided
    const byId = new Map<string, PrintableMemberCard>();
    for (const ev of events) {
      const existing = byId.get(ev.member_id) || {
        member_id: ev.member_id,
        name: ev.member_name,
        relationship: ev.relationship,
        birth_date: ev.gregorian_date,
        photo_data_url: ev.photo_data_url,
      };
      if (ev.photo_data_url && !existing.photo_data_url) {
        existing.photo_data_url = ev.photo_data_url;
      }
      if (ev.event_type === "GREGORIAN_BIRTHDAY") {
        existing.gregorian_birthday_in_year = ev.gregorian_date;
      } else if (ev.event_type === "TELUGU_BIRTHDAY") {
        existing.telugu_birthday_in_year = ev.gregorian_date;
        existing.telugu_info = lang === "te" ? ev.telugu_info_te : ev.telugu_info_en;
      }
      byId.set(ev.member_id, existing);
    }
    return Array.from(byId.values());
  }

  return members.map((m) => {
    const mEvents = events.filter((e) => e.member_id === m.id);
    const gregEv = mEvents.find((e) => e.event_type === "GREGORIAN_BIRTHDAY");
    const telEv = mEvents.find((e) => e.event_type === "TELUGU_BIRTHDAY");
    return {
      member_id: m.id,
      name: m.name,
      relationship: m.relationship,
      birth_date: m.birth_date,
      birth_city: m.birth_city,
      photo_data_url: m.photo_data_url,
      gregorian_birthday_in_year: gregEv?.gregorian_date,
      telugu_birthday_in_year: telEv?.gregorian_date,
      telugu_info: telEv
        ? lang === "te"
          ? telEv.telugu_info_te
          : telEv.telugu_info_en
        : undefined,
    };
  });
}

/**
 * Generate a standalone printable HTML document for the full 12-month calendar:
 * - Months January..December (1 month per landscape page)
 * - Festivals list
 * - Final Page: All saved birthdays with passport-size (35:45) portrait photos
 * - Skips Live Lunar Clock, Daily Panchangam, and Teedi Marpidi.
 */
export function buildWholeYearPrintableHtml(params: {
  year: number;
  months: GregorianCalendarResponse[];
  familyEvents: FamilyCalendarEvent[];
  familyMembers?: FamilyMember[];
  festivals: FestivalItem[];
  location: LocationItem;
  lang: Language;
}): string {
  const {
    year,
    months,
    familyEvents,
    familyMembers = [],
    festivals,
    location,
    lang,
  } = params;
  const weekdays =
    lang === "te"
      ? ["ఆది", "సోమ", "మంగళ", "బుధ", "గురు", "శుక్ర", "శని"]
      : ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

  const eventsByDate = new Map<string, FamilyCalendarEvent[]>();
  for (const ev of familyEvents) {
    const list = eventsByDate.get(ev.gregorian_date) || [];
    list.push(ev);
    eventsByDate.set(ev.gregorian_date, list);
  }

  const monthsHtml = months
    .map((m) => {
      const monthTitle =
        lang === "te"
          ? `${m.month_name.te} ${m.year}`
          : `${m.month_name.en} ${m.year}`;
      const samvTitle =
        lang === "te" ? m.samvatsaram_summary.te : m.samvatsaram_summary.en;

      const cellsHtml = m.cells
        .map((c) => {
          if (!c.in_current_month) {
            return `<div class="cell blank"></div>`;
          }
          const fEvents = eventsByDate.get(c.gregorian_date) || [];
          const fBadges = fEvents
            .map((fe) => {
              const avatar = fe.photo_data_url
                ? `<img src="${fe.photo_data_url}" alt="${escHtml(
                    fe.member_name
                  )}" class="avatar" />`
                : `<span>🎂</span>`;
              return `<div class="fam-pill">${avatar}<span>${escHtml(
                fe.member_name
              )}</span></div>`;
            })
            .join("");
          const festBadges = c.festivals
            .map(
              (f) =>
                `<div class="fest-pill">✧ ${escHtml(
                  lang === "te" ? f.te : f.en
                )}</div>`
            )
            .join("");

          return `<div class="cell">
            <div class="cell-top">
              <span class="day-num">${c.day}</span>
              <span class="markers">${
                c.lunar_phase_marker === "POURNAMI"
                  ? "🌕"
                  : c.lunar_phase_marker === "AMAVASYA"
                  ? "🌑"
                  : ""
              }</span>
            </div>
            <div class="tithi">${escHtml(
              c.sunrise_tithi
                ? lang === "te"
                  ? c.sunrise_tithi.te
                  : c.sunrise_tithi.en
                : "—"
            )}</div>
            ${festBadges}
            ${fBadges}
          </div>`;
        })
        .join("");

      return `<section class="month-page">
        <div class="month-head">
          <div>
            <h2>${escHtml(monthTitle)}</h2>
            <span class="muted">${escHtml(location.city)} (${escHtml(
        location.timezone
      )})</span>
          </div>
          <span>${escHtml(samvTitle)} · ${escHtml(m.masam_summary)}</span>
        </div>
        <div class="grid weekdays">${weekdays
          .map((w) => `<div class="wd">${escHtml(w)}</div>`)
          .join("")}</div>
        <div class="grid">${cellsHtml}</div>
      </section>`;
    })
    .join("");

  const festivalsSummaryHtml =
    festivals.length > 0
      ? `<section class="summary-page">
          <h2>${
            lang === "te"
              ? `పండుగలు & వ్రతాలు (${year})`
              : `Festivals & Vrathams (${year})`
          }</h2>
          <div class="fest-list">
            ${festivals
              .map(
                (f) =>
                  `<div class="fest-row"><strong>${escHtml(
                    f.gregorian_date
                  )}</strong> — ${escHtml(
                    lang === "te" ? f.te : f.en
                  )} <span class="muted">(${escHtml(
                    lang === "te" ? f.telugu_date_text : f.telugu_date_text_en
                  )})</span></div>`
              )
              .join("")}
          </div>
        </section>`
      : "";

  const memberCards = mergeMembersWithEvents(familyMembers, familyEvents, lang);
  const lastPageBirthdaysHtml =
    memberCards.length > 0
      ? `<section class="last-birthdays-page">
          <h2>${
            lang === "te"
              ? `సేవ్ చేసిన కుటుంబ జన్మదినాలు (${year})`
              : `Saved Family Birthdays (${year})`
          }</h2>
          <div class="passport-grid">
            ${memberCards
              .map((mc) => {
                const photo = mc.photo_data_url
                  ? `<img src="${mc.photo_data_url}" alt="${escHtml(
                      mc.name
                    )}" class="passport-photo" />`
                  : `<div class="passport-photo passport-fallback">${escHtml(
                      mc.name.slice(0, 1).toUpperCase()
                    )}</div>`;
                return `<div class="passport-card">
                  ${photo}
                  <div class="passport-meta">
                    <div class="passport-name">${escHtml(mc.name)}</div>
                    <div class="muted">${escHtml(mc.relationship)}${
                  mc.birth_city ? ` · ${escHtml(mc.birth_city)}` : ""
                }</div>
                    <div><strong>${
                      lang === "te" ? "జన్మ తేదీ:" : "Birth Date:"
                    }</strong> ${escHtml(mc.birth_date)}</div>
                    ${
                      mc.gregorian_birthday_in_year
                        ? `<div><strong>${year}:</strong> ${escHtml(
                            mc.gregorian_birthday_in_year
                          )}</div>`
                        : ""
                    }
                    ${
                      mc.telugu_birthday_in_year
                        ? `<div><strong>${
                            lang === "te" ? "తెలుగు జన్మదినం:" : "Telugu Birthday:"
                          }</strong> ${escHtml(mc.telugu_birthday_in_year)}</div>`
                        : ""
                    }
                    ${
                      mc.telugu_info
                        ? `<div class="muted">${escHtml(mc.telugu_info)}</div>`
                        : ""
                    }
                  </div>
                </div>`;
              })
              .join("")}
          </div>
        </section>`
      : "";

  const title =
    lang === "te"
      ? `తెలుగు కాలమానం ${year} — ముద్రణ క్యాలెండర్`
      : `Telugu Kaalamaanam ${year} — Printable Calendar`;

  return `<!doctype html>
<html lang="${lang}">
<head>
  <meta charset="utf-8" />
  <title>${escHtml(title)}</title>
  <link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Inter:wght@400;600;700&family=Noto+Sans+Telugu:wght@400;600;700&display=swap" />
  <style>
    * { box-sizing: border-box; }
    body { margin: 0; padding: 16px; font-family: "Noto Sans Telugu", "Inter", system-ui, sans-serif; color: #1a202c; background: #ffffff; }
    .topbar { display: flex; justify-content: space-between; align-items: center; border-bottom: 2px solid #806025; padding-bottom: 10px; margin-bottom: 14px; }
    h1 { margin: 0; font-size: 22px; color: #806025; }
    h2 { margin: 0 0 6px; font-size: 17px; color: #806025; }
    .muted { color: #555; font-size: 11px; }
    .print-btn { background: #806025; color: #fff; border: none; border-radius: 8px; padding: 10px 18px; font-weight: 700; cursor: pointer; font-size: 14px; }
    .month-page, .summary-page { break-inside: avoid; page-break-inside: avoid; break-after: page; page-break-after: always; margin-bottom: 24px; padding: 10px; border: 1px solid #cbd5e1; border-radius: 10px; }
    .last-birthdays-page { break-inside: avoid; page-break-inside: avoid; padding: 12px; border: 1px solid #cbd5e1; border-radius: 10px; }
    .month-head { display: flex; justify-content: space-between; align-items: baseline; margin-bottom: 6px; }
    .grid { display: grid; grid-template-columns: repeat(7, minmax(0, 1fr)); gap: 3px; }
    .wd { text-align: center; font-weight: 700; font-size: 11px; padding: 3px 0; border-bottom: 1px solid #cbd5e1; }
    .cell { min-height: 74px; border: 1px solid #cbd5e1; border-radius: 6px; padding: 4px; display: flex; flex-direction: column; gap: 2px; }
    .cell.blank { border: none; }
    .cell-top { display: flex; justify-content: space-between; align-items: center; }
    .day-num { font-size: 13px; font-weight: 700; }
    .tithi { font-size: 10px; color: #475569; line-height: 1.4; }
    .fest-pill { font-size: 9.5px; color: #806025; font-weight: 600; line-height: 1.3; }
    .fam-pill { display: flex; align-items: center; gap: 3px; background: #fef3c7; border: 1px solid #d97706; border-radius: 999px; padding: 1px 4px 1px 2px; font-size: 9.5px; font-weight: 600; color: #78350f; }
    .avatar { width: 15px; height: 15px; border-radius: 999px; object-fit: cover; flex-shrink: 0; }
    .fest-list { display: grid; grid-template-columns: repeat(auto-fill, minmax(280px, 1fr)); gap: 4px; font-size: 11px; }
    .fest-row { padding: 3px 0; border-bottom: 1px dashed #e2e8f0; }
    .passport-grid { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 12px; margin-top: 10px; }
    .passport-card { display: flex; gap: 10px; align-items: flex-start; border: 1px solid #cbd5e1; border-radius: 10px; padding: 10px; break-inside: avoid; page-break-inside: avoid; }
    .passport-photo { width: 84px; height: 108px; border-radius: 6px; border: 1.5px solid #806025; object-fit: cover; flex-shrink: 0; }
    .passport-fallback { background: #fef3c7; color: #806025; display: flex; align-items: center; justify-content: center; font-size: 28px; font-weight: 700; }
    .passport-meta { font-size: 11.5px; line-height: 1.45; }
    .passport-name { font-size: 14px; font-weight: 700; color: #806025; }
    @media print {
      @page { size: landscape; margin: 7mm; }
      body { padding: 0; }
      .topbar { display: none; }
      .month-page, .summary-page { margin-bottom: 0; }
    }
  </style>
</head>
<body>
  <div class="topbar">
    <div>
      <h1>☾ ${escHtml(title)}</h1>
      <p class="muted">${escHtml(location.city)} (${escHtml(
    location.timezone
  )}) · ${
    lang === "te"
      ? "పండుగలు మరియు కుటుంబ జన్మదినాలతో కూడిన సంపూర్ణ క్యాలెండర్"
      : "Full Calendar with Saved Family Birthdays & Festivals"
  }</p>
    </div>
    <button class="print-btn" onclick="window.print()">🖨 ${
      lang === "te" ? "ప్రింట్ / PDF సేవ్" : "Print / Save PDF"
    }</button>
  </div>
  ${monthsHtml}
  ${festivalsSummaryHtml}
  ${lastPageBirthdaysHtml}
</body>
</html>`;
}
