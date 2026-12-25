import type {
  FamilyCalendarEvent,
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

/**
 * Generate a standalone printable HTML document for the full 12-month calendar,
 * including saved family birthdays (with photos) and festivals, while skipping
 * Live Lunar Clock, Daily Panchangam, and Teedi Marpidi.
 */
export function buildWholeYearPrintableHtml(params: {
  year: number;
  months: GregorianCalendarResponse[];
  familyEvents: FamilyCalendarEvent[];
  festivals: FestivalItem[];
  location: LocationItem;
  lang: Language;
}): string {
  const { year, months, familyEvents, festivals, location, lang } = params;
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
        lang === "te" ? `${m.month_name.te} ${m.year}` : `${m.month_name.en} ${m.year}`;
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
                ? `<img src="${fe.photo_data_url}" alt="${escHtml(fe.member_name)}" class="avatar" />`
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
              c.sunrise_tithi ? (lang === "te" ? c.sunrise_tithi.te : c.sunrise_tithi.en) : "—"
            )}</div>
            ${festBadges}
            ${fBadges}
          </div>`;
        })
        .join("");

      return `<section class="month-page">
        <div class="month-head">
          <h2>${escHtml(monthTitle)}</h2>
          <span>${escHtml(samvTitle)} · ${escHtml(m.masam_summary)}</span>
        </div>
        <div class="grid weekdays">${weekdays
          .map((w) => `<div class="wd">${escHtml(w)}</div>`)
          .join("")}</div>
        <div class="grid">${cellsHtml}</div>
      </section>`;
    })
    .join("");

  const familySummaryHtml =
    familyEvents.length > 0
      ? `<section class="summary-card">
          <h2>${
            lang === "te"
              ? `కుటుంబ జన్మదినాలు & శుభదినాలు (${year})`
              : `Saved Family Birthdays & Celebrations (${year})`
          }</h2>
          <div class="summary-grid">
            ${familyEvents
              .map((ev) => {
                const avatar = ev.photo_data_url
                  ? `<img src="${ev.photo_data_url}" alt="${escHtml(
                      ev.member_name
                    )}" class="summary-avatar" />`
                  : `<div class="summary-avatar fallback">${escHtml(
                      ev.member_name.slice(0, 1).toUpperCase()
                    )}</div>`;
                return `<div class="summary-item">
                  ${avatar}
                  <div>
                    <strong>${escHtml(
                      lang === "te" ? ev.label_te : ev.label_en
                    )}</strong>
                    <div class="muted">${escHtml(ev.gregorian_date)} · ${escHtml(
                  lang === "te" ? ev.telugu_info_te : ev.telugu_info_en
                )}</div>
                  </div>
                </div>`;
              })
              .join("")}
          </div>
        </section>`
      : "";

  const festivalsSummaryHtml =
    festivals.length > 0
      ? `<section class="summary-card">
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
    body { margin: 0; padding: 20px; font-family: "Noto Sans Telugu", "Inter", system-ui, sans-serif; color: #1a202c; background: #ffffff; }
    .topbar { display: flex; justify-content: space-between; align-items: center; border-bottom: 2px solid #806025; padding-bottom: 12px; margin-bottom: 20px; }
    h1 { margin: 0; font-size: 24px; color: #806025; }
    h2 { margin: 0 0 8px; font-size: 18px; color: #806025; }
    .muted { color: #555; font-size: 12px; }
    .print-btn { background: #806025; color: #fff; border: none; border-radius: 8px; padding: 10px 18px; font-weight: 700; cursor: pointer; font-size: 14px; }
    .month-page { page-break-after: always; margin-bottom: 28px; }
    .month-head { display: flex; justify-content: space-between; align-items: baseline; margin-bottom: 8px; }
    .grid { display: grid; grid-template-columns: repeat(7, minmax(0, 1fr)); gap: 4px; }
    .wd { text-align: center; font-weight: 700; font-size: 12px; padding: 4px 0; border-bottom: 1px solid #cbd5e1; }
    .cell { min-height: 86px; border: 1px solid #cbd5e1; border-radius: 8px; padding: 5px; display: flex; flex-direction: column; gap: 3px; }
    .cell.blank { border: none; }
    .cell-top { display: flex; justify-content: space-between; align-items: center; }
    .day-num { font-size: 15px; font-weight: 700; }
    .tithi { font-size: 10.5px; color: #475569; line-height: 1.45; }
    .fest-pill { font-size: 10px; color: #806025; font-weight: 600; line-height: 1.35; }
    .fam-pill { display: flex; align-items: center; gap: 4px; background: #fef3c7; border: 1px solid #d97706; border-radius: 999px; padding: 1px 5px 1px 2px; font-size: 10px; font-weight: 600; color: #78350f; }
    .avatar { width: 16px; height: 16px; border-radius: 999px; object-fit: cover; flex-shrink: 0; }
    .avatar-fallback { width: 16px; height: 16px; border-radius: 999px; background: #806025; color: #fff; display: inline-flex; align-items: center; justify-content: center; font-size: 9px; flex-shrink: 0; }
    .summary-card { border: 1px solid #cbd5e1; border-radius: 12px; padding: 14px; margin-bottom: 18px; page-break-inside: avoid; }
    .summary-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(260px, 1fr)); gap: 10px; }
    .summary-item { display: flex; align-items: center; gap: 10px; border: 1px solid #e2e8f0; border-radius: 8px; padding: 8px; }
    .summary-avatar { width: 38px; height: 38px; border-radius: 999px; object-fit: cover; flex-shrink: 0; }
    .summary-avatar.fallback { background: #806025; color: #fff; display: flex; align-items: center; justify-content: center; font-weight: 700; }
    .fest-list { display: grid; grid-template-columns: repeat(auto-fill, minmax(300px, 1fr)); gap: 6px; font-size: 12px; }
    .fest-row { padding: 4px 0; border-bottom: 1px dashed #e2e8f0; }
    @media print {
      @page { size: landscape; margin: 10mm; }
      body { padding: 0; }
      .print-btn { display: none; }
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
  ${familySummaryHtml}
  ${monthsHtml}
  ${festivalsSummaryHtml}
</body>
</html>`;
}
