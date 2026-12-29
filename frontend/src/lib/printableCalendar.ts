import {
  formatAnyLocalTimesTo12h,
  formatDateDDMMYYYY,
  formatDatesInTextToDDMMYYYY,
  formatTime12h,
} from "@/lib/timeFormat";
import type {
  CalendarCell,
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

const GOOD_TITHI_IDS = new Set([
  "POURNAMI",
  "SHUKLA_EKADASHI",
  "KRISHNA_EKADASHI",
  "SHUKLA_VIDIYA",
  "SHUKLA_TADIYA",
  "SHUKLA_PANCHAMI",
  "SHUKLA_SAPTAMI",
  "SHUKLA_DASHAMI",
  "SHUKLA_TRAYODASHI",
]);

const CAUTION_TITHI_IDS = new Set([
  "AMAVASYA",
  "SHUKLA_CHAVITHI",
  "KRISHNA_CHAVITHI",
  "SHUKLA_ASHTAMI",
  "KRISHNA_ASHTAMI",
  "SHUKLA_NAVAMI",
  "KRISHNA_NAVAMI",
  "SHUKLA_CHATURDASHI",
  "KRISHNA_CHATURDASHI",
]);

export interface MonthDayQualityItem {
  date: string;
  day: number;
  tithiTe: string;
  tithiEn: string;
  abhijit: string;
  amrita: string;
  rahu: string;
  durmuhurtham: string;
  varjyam: string;
}

export function classifyMonthDayQualities(cells: CalendarCell[]): {
  goodDays: MonthDayQualityItem[];
  cautionDays: MonthDayQualityItem[];
} {
  const goodDays: MonthDayQualityItem[] = [];
  const cautionDays: MonthDayQualityItem[] = [];

  for (const c of cells) {
    if (!c.in_current_month || !c.sunrise_tithi) continue;
    const tid = c.sunrise_tithi.id;
    const item: MonthDayQualityItem = {
      date: c.gregorian_date,
      day: c.day,
      tithiTe: c.sunrise_tithi.te,
      tithiEn: c.sunrise_tithi.en,
      abhijit: formatAnyLocalTimesTo12h(c.abhijit_local),
      amrita: formatAnyLocalTimesTo12h(c.amrita_local),
      rahu: formatAnyLocalTimesTo12h(c.rahu_kalam_local),
      durmuhurtham: formatAnyLocalTimesTo12h(c.durmuhurtham_local),
      varjyam: formatAnyLocalTimesTo12h(c.varjyam_local),
    };
    if (GOOD_TITHI_IDS.has(tid)) {
      goodDays.push(item);
    } else if (CAUTION_TITHI_IDS.has(tid)) {
      cautionDays.push(item);
    }
  }
  return { goodDays, cautionDays };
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
 * - Months January..December (1 month per landscape page, Maroon & Gold Panchangam book styling)
 * - Floating cards beneath each month for that month's Family Birthdays, Festivals, Good Days, and Caution Days
 * - Annual Festivals summary + Final Page of all saved birthdays with passport-size portrait photos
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
        .map((c, idx) => {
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

          const phaseTag =
            c.lunar_phase_marker === "POURNAMI"
              ? `<span class="tag tag-full">${lang === "te" ? "పౌర్ణమి" : "Full"}</span>`
              : c.lunar_phase_marker === "AMAVASYA"
              ? `<span class="tag tag-new">${lang === "te" ? "అమా" : "New"}</span>`
              : c.lunar_phase_marker === "EKADASHI"
              ? `<span class="tag tag-ek">${lang === "te" ? "ఏకాదశి" : "Ekad"}</span>`
              : "";

          const endStr = c.tithi_end_local
            ? formatAnyLocalTimesTo12h(c.tithi_end_local)
            : "";
          const nakStr = c.sunrise_nakshatra
            ? lang === "te"
              ? c.sunrise_nakshatra.te
              : c.sunrise_nakshatra.en
            : "";
          const srStr = c.sunrise_local ? formatTime12h(c.sunrise_local) : "";
          const hasFestClass = c.festivals.length > 0 ? " fest-day" : "";
          const sunClass = idx % 7 === 0 ? " sunday" : "";

          return `<div class="cell${hasFestClass}">
            <div class="cell-top">
              <span class="day-num${sunClass}">${c.day}</span>
              <span class="markers">${phaseTag}</span>
            </div>
            <div class="cell-body">
              ${fBadges}
              ${festBadges}
              <div class="tithi">${escHtml(
                c.sunrise_tithi
                  ? lang === "te"
                    ? c.sunrise_tithi.te
                    : c.sunrise_tithi.en
                  : "—"
              )}</div>
              ${
                endStr
                  ? `<div class="sub">${escHtml(
                      lang === "te" ? `${endStr} వరకు` : `until ${endStr}`
                    )}</div>`
                  : ""
              }
              ${
                nakStr
                  ? `<div class="nak">★ ${escHtml(nakStr)}</div>`
                  : ""
              }
              ${
                srStr
                  ? `<div class="sun">☀ ${escHtml(srStr)}</div>`
                  : ""
              }
            </div>
          </div>`;
        })
        .join("");

      const prefix = `${m.year}-${String(m.month).padStart(2, "0")}`;
      const monthEvents = familyEvents.filter((ev) =>
        ev.gregorian_date.startsWith(prefix)
      );
      const monthFestivals = festivals.filter((f) =>
        f.gregorian_date.startsWith(prefix)
      );
      const { goodDays, cautionDays } = classifyMonthDayQualities(m.cells);

      const birthdayCardsList: string[] = [];
      if (monthEvents.length > 0) {
        const byMember = new Map<
          string,
          { member?: FamilyMember; events: FamilyCalendarEvent[] }
        >();
        for (const ev of monthEvents) {
          const cur = byMember.get(ev.member_id) || {
            member: familyMembers.find((fm) => fm.id === ev.member_id),
            events: [],
          };
          cur.events.push(ev);
          byMember.set(ev.member_id, cur);
        }
        for (const { member, events } of byMember.values()) {
          const first = events[0];
          const photo = member?.photo_data_url || first.photo_data_url;
          const name = member?.name || first.member_name;
          const rel = member?.relationship || first.relationship;
          const imgTag = photo
            ? `<img src="${photo}" alt="${escHtml(name)}" class="mb-photo" />`
            : `<div class="mb-photo mb-fallback">${escHtml(
                name.slice(0, 1).toUpperCase()
              )}</div>`;
          const bornLine = member
            ? `<div class="mb-sub">${escHtml(
                lang === "te" ? "జననం:" : "Born:"
              )} ${escHtml(formatDateDDMMYYYY(member.birth_date))}${
                member.birth_time
                  ? ` · ${escHtml(formatTime12h(member.birth_time))}`
                  : ""
              }${member.birth_city ? ` · ${escHtml(member.birth_city)}` : ""}</div>`
            : "";
          const evLines = events
            .map(
              (ev) =>
                `<div class="mb-ev"><strong>${escHtml(
                  formatDateDDMMYYYY(ev.gregorian_date)
                )}</strong> · ${escHtml(
                  formatDatesInTextToDDMMYYYY(
                    lang === "te" ? ev.telugu_info_te : ev.telugu_info_en
                  )
                )}</div>`
            )
            .join("");
          birthdayCardsList.push(`<div class="mb-card">
            ${imgTag}
            <div class="mb-meta">
              <div class="mb-name">🎂 ${escHtml(name)} <span class="mb-rel">(${escHtml(
            rel
          )})</span></div>
              ${bornLine}
              ${evLines}
            </div>
          </div>`);
        }
      }

      const monthFestCardHtml =
        monthFestivals.length > 0
          ? `<div class="float-card month-festivals">
              <div class="fc-title fc-maroon">✧ ${escHtml(
                lang === "te" ? "ఈ నెల పండుగలు" : "Festivals This Month"
              )}</div>
              <div class="fc-list">
                ${monthFestivals
                  .map(
                    (f) =>
                      `<div class="fc-row"><strong>${escHtml(
                        f.gregorian_date.slice(8)
                      )}:</strong> ${escHtml(
                        lang === "te" ? f.te : f.en
                      )} <span class="fc-muted">(${escHtml(
                        lang === "te" ? f.telugu_date_text : f.telugu_date_text_en
                      )})</span></div>`
                  )
                  .join("")}
              </div>
            </div>`
          : "";

      const goodDaysCardHtml =
        goodDays.length > 0
          ? `<div class="float-card good-days-card">
              <div class="fc-title fc-good">✦ ${escHtml(
                lang === "te"
                  ? "ఈ నెల శుభ దినాలు & దిన కాల విభాగాలు"
                  : "Auspicious Days & Timings"
              )}</div>
              <div class="fc-list">
                ${goodDays
                  .map((d) => {
                    const parts: string[] = [];
                    if (d.abhijit) {
                      parts.push(
                        `${lang === "te" ? "అభిజిత్" : "Abhijit"}: ${escHtml(d.abhijit)}`
                      );
                    }
                    if (d.amrita) {
                      parts.push(
                        `${lang === "te" ? "అమృత" : "Amrita"}: ${escHtml(d.amrita)}`
                      );
                    }
                    return `<div class="fc-row"><strong>${d.day} (${escHtml(
                      lang === "te" ? d.tithiTe : d.tithiEn
                    )}):</strong> <span class="fc-muted">${parts.join(" · ") || "—"}</span></div>`;
                  })
                  .join("")}
              </div>
            </div>`
          : "";

      const cautionDaysCardHtml =
        cautionDays.length > 0
          ? `<div class="float-card caution-days-card">
              <div class="fc-title fc-warn">⚠ ${escHtml(
                lang === "te"
                  ? "ఈ నెల జాగ్రత్త దినాలు & దిన కాల విభాగాలు"
                  : "Caution Days & Timings"
              )}</div>
              <div class="fc-list">
                ${cautionDays
                  .map((d) => {
                    const parts: string[] = [];
                    if (d.rahu) {
                      parts.push(
                        `${lang === "te" ? "రాహు" : "Rahu"}: ${escHtml(d.rahu)}`
                      );
                    }
                    if (d.varjyam) {
                      parts.push(
                        `${lang === "te" ? "వర్జ్యం" : "Varjyam"}: ${escHtml(d.varjyam)}`
                      );
                    } else if (d.durmuhurtham) {
                      parts.push(
                        `${lang === "te" ? "దుర్ము" : "Dur"}: ${escHtml(d.durmuhurtham)}`
                      );
                    }
                    return `<div class="fc-row"><strong>${d.day} (${escHtml(
                      lang === "te" ? d.tithiTe : d.tithiEn
                    )}):</strong> <span class="fc-muted">${parts.join(" · ") || "—"}</span></div>`;
                  })
                  .join("")}
              </div>
            </div>`
          : "";

      const floatingCardsHtml = `<div class="month-birthdays">
        <div class="mb-grid">
          ${birthdayCardsList.join("")}
          ${monthFestCardHtml}
          ${goodDaysCardHtml}
          ${cautionDaysCardHtml}
        </div>
      </div>`;

      return `<section class="month-page">
        <div class="cal-box">
          <div class="month-head">
            <div>
              <h2>${escHtml(monthTitle)}</h2>
              <span class="head-sub">${escHtml(location.city)} (${escHtml(
        location.timezone
      )})</span>
            </div>
            <span class="head-sub">${escHtml(samvTitle)} · ${escHtml(m.masam_summary)}</span>
          </div>
          <div class="grid weekdays">${weekdays
            .map(
              (w, wIdx) =>
                `<div class="wd${wIdx === 0 ? " wd-sun" : ""}">${escHtml(w)}</div>`
            )
            .join("")}</div>
          <div class="grid body-grid">${cellsHtml}</div>
        </div>
        ${floatingCardsHtml}
      </section>`;
    })
    .join("");

  const festivalsSummaryHtml =
    festivals.length > 0
      ? `<section class="summary-page">
          <div class="month-head">
            <h2>${
              lang === "te"
                ? `పండుగలు & వ్రతాలు (${year})`
                : `Festivals & Vrathams (${year})`
            }</h2>
          </div>
          <div class="fest-list">
            ${festivals
              .map(
                (f) =>
                  `<div class="fest-row"><strong>${escHtml(
                    formatDateDDMMYYYY(f.gregorian_date)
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
          <div class="month-head">
            <h2>${
              lang === "te"
                ? `సేవ్ చేసిన కుటుంబ జన్మదినాలు (${year})`
                : `Saved Family Birthdays (${year})`
            }</h2>
          </div>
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
                    }</strong> ${escHtml(formatDateDDMMYYYY(mc.birth_date))}</div>
                    ${
                      mc.gregorian_birthday_in_year
                        ? `<div><strong>${year}:</strong> ${escHtml(
                            formatDateDDMMYYYY(mc.gregorian_birthday_in_year)
                          )}</div>`
                        : ""
                    }
                    ${
                      mc.telugu_birthday_in_year
                        ? `<div><strong>${
                            lang === "te" ? "తెలుగు జన్మదినం:" : "Telugu Birthday:"
                          }</strong> ${escHtml(
                            formatDateDDMMYYYY(mc.telugu_birthday_in_year)
                          )}</div>`
                        : ""
                    }
                    ${
                      mc.telugu_info
                        ? `<div class="muted">${escHtml(
                            formatDatesInTextToDDMMYYYY(mc.telugu_info)
                          )}</div>`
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
  <link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Anek+Telugu:wght@500;600;700&family=Inter:wght@400;600;700&family=Noto+Sans+Telugu:wght@400;600;700&display=swap" />
  <style>
    * { box-sizing: border-box; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
    body { margin: 0; padding: 14px; font-family: "Anek Telugu", "Noto Sans Telugu", "Inter", system-ui, sans-serif; color: #2B1016; background: #FFFDF8; font-size: 12px; }
    .topbar { display: flex; justify-content: space-between; align-items: center; border-bottom: 3px solid #7A0F1F; padding-bottom: 10px; margin-bottom: 14px; }
    h1 { margin: 0; font-size: 24px; color: #7A0F1F; }
    .muted { color: #6E333C; font-size: 12px; }
    .print-btn { background: #7A0F1F; color: #FFD970; border: none; border-radius: 8px; padding: 10px 18px; font-weight: 700; cursor: pointer; font-size: 14px; }
    .month-page { break-inside: avoid; page-break-inside: avoid; break-after: page; page-break-after: always; margin-bottom: 20px; }
    .cal-box { border: 1.5px solid rgba(180,118,22,0.35); border-radius: 12px; overflow: hidden; background: #FFFFFF; }
    .summary-page { break-inside: avoid; page-break-inside: avoid; break-after: page; page-break-after: always; margin-bottom: 20px; border: 1.5px solid rgba(180,118,22,0.35); border-radius: 12px; overflow: hidden; background: #FFFFFF; }
    .last-birthdays-page { break-inside: avoid; page-break-inside: avoid; border: 1.5px solid rgba(180,118,22,0.35); border-radius: 12px; overflow: hidden; background: #FFFFFF; }
    .month-head { display: flex; justify-content: space-between; align-items: baseline; padding: 8px 14px; background: linear-gradient(135deg, #7A0F1F, #961A2E); color: #FFD970; }
    .month-head h2 { margin: 0; font-size: 19px; color: #FFD970; }
    .head-sub { font-size: 12px; color: #FFE8A3; }
    .grid { display: grid; grid-template-columns: repeat(7, minmax(0, 1fr)); gap: 4px; }
    .weekdays { margin: 6px 8px 4px; background: #7A1424; color: #FFFDF8; border-radius: 6px; }
    .wd { text-align: center; font-weight: 700; font-size: 12.5px; padding: 4px 0; }
    .wd-sun { color: #FFB400; }
    .body-grid { padding: 0 8px 8px; }
    .cell { min-height: 74px; border: 1px solid rgba(180,118,22,0.3); border-radius: 6px; padding: 4px 5px; display: flex; flex-direction: column; justify-content: space-between; gap: 2px; background: #FFFDF8; }
    .cell.fest-day { background: #FFF6DC; }
    .cell.blank { border: none; background: transparent; }
    .cell-top { display: flex; justify-content: space-between; align-items: flex-start; gap: 2px; }
    .day-num { font-size: 16px; font-weight: 700; line-height: 1.05; }
    .day-num.sunday { color: #B81D33; }
    .tag { display: inline-block; border-radius: 999px; padding: 1px 5px; font-size: 10px; font-weight: 700; line-height: 1.3; }
    .tag-full { background: #FFB400; color: #2B1016; }
    .tag-new { background: #2B1016; color: #FFFDF8; }
    .tag-ek { background: #E4F3E8; color: #1D6B3A; }
    .cell-body { display: flex; flex-direction: column; gap: 1px; }
    .tithi { font-size: 12px; color: #2B1016; font-weight: 600; line-height: 1.3; }
    .sub, .nak, .sun { font-size: 10.5px; color: #6E333C; line-height: 1.25; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
    .fest-pill { font-size: 10.5px; color: #7A0F1F; font-weight: 700; line-height: 1.25; }
    .fam-pill { display: flex; align-items: center; gap: 3px; background: #FEF3C7; border: 1px solid #B45309; border-radius: 999px; padding: 1px 5px 1px 2px; font-size: 10.5px; font-weight: 700; color: #78350F; }
    .avatar { width: 15px; height: 15px; border-radius: 999px; object-fit: cover; flex-shrink: 0; }
    .month-birthdays { margin-top: 8px; }
    .mb-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(220px, 1fr)); gap: 8px; }
    .mb-card { display: flex; align-items: flex-start; gap: 9px; padding: 8px 10px; border: 1px solid rgba(180,118,22,0.32); border-top: 3px solid #7A0F1F; border-radius: 12px; background: #FFFFFF; box-shadow: 0 4px 12px rgba(122,15,31,0.12); break-inside: avoid; page-break-inside: avoid; }
    .mb-photo { width: 52px; height: 64px; border-radius: 7px; border: 1.5px solid #7A0F1F; object-fit: cover; flex-shrink: 0; }
    .mb-fallback { background: #FFF3CF; color: #7A0F1F; display: flex; align-items: center; justify-content: center; font-size: 18px; font-weight: 700; }
    .mb-meta { min-width: 0; flex: 1; font-size: 11px; line-height: 1.38; }
    .mb-name { font-size: 13px; font-weight: 700; color: #7A0F1F; }
    .mb-rel { font-weight: 500; color: #6E333C; font-size: 11px; }
    .mb-sub { color: #6E333C; margin-top: 2px; }
    .mb-ev { margin-top: 2px; }
    .mb-ev strong { color: #7A0F1F; }
    .float-card { padding: 8px 10px; border: 1px solid rgba(180,118,22,0.32); border-radius: 12px; background: #FFFFFF; box-shadow: 0 4px 12px rgba(122,15,31,0.10); break-inside: avoid; page-break-inside: avoid; }
    .month-festivals { border-top: 3px solid #7A0F1F; }
    .good-days-card { border-top: 3px solid #1D6B3A; }
    .caution-days-card { border-top: 3px solid #A6631B; }
    .fc-title { font-size: 12px; font-weight: 700; margin-bottom: 4px; }
    .fc-maroon { color: #7A0F1F; }
    .fc-good { color: #1D6B3A; }
    .fc-warn { color: #A6631B; }
    .fc-list { display: flex; flex-direction: column; gap: 2.5px; font-size: 11px; line-height: 1.35; }
    .fc-muted { color: #6E333C; }
    .fc-chips { display: flex; flex-wrap: wrap; gap: 4px; }
    .fc-chip { display: inline-block; padding: 2px 6px; border-radius: 6px; font-size: 10.5px; line-height: 1.3; }
    .chip-good { background: #E8F6ED; color: #14532D; border: 1px solid #9CCFAE; }
    .chip-warn { background: #FFF4E5; color: #7C3F08; border: 1px solid #F0C38E; }
    .fest-list { display: grid; grid-template-columns: repeat(auto-fill, minmax(290px, 1fr)); gap: 5px; padding: 10px 14px; font-size: 12px; }
    .fest-row { padding: 3px 0; border-bottom: 1px dashed rgba(180,118,22,0.3); }
    .passport-grid { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 12px; padding: 12px; }
    .passport-card { display: flex; gap: 10px; align-items: flex-start; border: 1px solid rgba(180,118,22,0.35); border-radius: 10px; padding: 10px; break-inside: avoid; page-break-inside: avoid; background: #FFFDF8; }
    .passport-photo { width: 84px; height: 108px; border-radius: 6px; border: 1.5px solid #7A0F1F; object-fit: cover; flex-shrink: 0; }
    .passport-fallback { background: #FFF3CF; color: #7A0F1F; display: flex; align-items: center; justify-content: center; font-size: 28px; font-weight: 700; }
    .passport-meta { font-size: 12px; line-height: 1.45; }
    .passport-name { font-size: 14.5px; font-weight: 700; color: #7A0F1F; }
    @media print {
      @page { size: landscape; margin: 5mm; }
      body { padding: 0; background: #FFFFFF; }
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
