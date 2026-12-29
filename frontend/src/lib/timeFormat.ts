/** Format canonical ISO date ("YYYY-MM-DD" or ISO prefix) as "DD-MM-YYYY". */
export function formatDateDDMMYYYY(dateStr?: string | null): string {
  if (!dateStr || !dateStr.trim()) return "";
  const trimmed = dateStr.trim();
  const match = /^(\d{4})-(\d{2})-(\d{2})(?:$|T|\s)/.exec(trimmed);
  if (!match) return trimmed;
  return `${match[3]}-${match[2]}-${match[1]}`;
}

/** Replace any embedded YYYY-MM-DD date tokens inside text with DD-MM-YYYY. */
export function formatDatesInTextToDDMMYYYY(text?: string | null): string {
  if (!text || !text.trim()) return "";
  return text.replace(/\b(\d{4})-(\d{2})-(\d{2})\b/g, "$3-$2-$1");
}

/** Parse "DD-MM-YYYY" (or "DD/MM/YYYY") into canonical "YYYY-MM-DD", or null if invalid. */
export function parseDDMMYYYYToIso(text?: string | null): string | null {
  if (!text || !text.trim()) return null;
  const match = /^(\d{2})[-/.](\d{2})[-/.](\d{4})$/.exec(text.trim());
  if (!match) return null;
  const dd = Number(match[1]);
  const mm = Number(match[2]);
  const yyyy = Number(match[3]);
  if (yyyy < 1850 || yyyy > 2150 || mm < 1 || mm > 12 || dd < 1 || dd > 31) {
    return null;
  }
  const probe = new Date(Date.UTC(yyyy, mm - 1, dd));
  if (
    probe.getUTCFullYear() !== yyyy ||
    probe.getUTCMonth() + 1 !== mm ||
    probe.getUTCDate() !== dd
  ) {
    return null;
  }
  return `${String(yyyy).padStart(4, "0")}-${String(mm).padStart(2, "0")}-${String(dd).padStart(2, "0")}`;
}

/** Format canonical 24-hour time ("HH:MM" or "HH:MM:SS") into explicit 12-hour AM/PM display. */
export function formatTime12h(timeStr?: string | null): string {
  if (!timeStr || !timeStr.trim()) return "";
  const parts = timeStr.trim().split(":");
  if (parts.length < 2) return timeStr;
  const hour24 = Number(parts[0]);
  const minute = Number(parts[1]);
  if (!Number.isInteger(hour24) || !Number.isInteger(minute) || hour24 < 0 || hour24 > 23 || minute < 0 || minute > 59) {
    return timeStr;
  }
  const period = hour24 >= 12 ? "PM" : "AM";
  const hour12 = hour24 % 12 === 0 ? 12 : hour24 % 12;
  return `${String(hour12).padStart(2, "0")}:${String(minute).padStart(2, "0")} ${period}`;
}

/**
 * Convert any YYYY-MM-DD dates to DD-MM-YYYY and 24-hour HH:MM(:SS) occurrences
 * inside local datetime strings (e.g. "2026-12-30 14:14" -> "30-12-2026 02:14 PM").
 */
export function formatAnyLocalTimesTo12h(text?: string | null): string {
  if (!text || !text.trim()) return "";
  const withDdMmYyyy = formatDatesInTextToDDMMYYYY(text);
  // Avoid double-converting strings that already carry AM/PM
  if (/\b(AM|PM)\b/i.test(withDdMmYyyy)) return withDdMmYyyy;
  return withDdMmYyyy.replace(/\b(\d{2}):(\d{2})(?::(\d{2}))?\b/g, (_m, hh, mm) =>
    formatTime12h(`${hh}:${mm}`)
  );
}

export function parseTime24To12Parts(timeStr?: string | null): {
  hour12: string;
  minute: string;
  period: "AM" | "PM";
} {
  if (!timeStr || !timeStr.trim()) {
    return { hour12: "", minute: "", period: "AM" };
  }
  const parts = timeStr.trim().split(":");
  if (parts.length < 2) {
    return { hour12: "", minute: "", period: "AM" };
  }
  const hour24 = Number(parts[0]);
  const minute = Number(parts[1]);
  if (!Number.isInteger(hour24) || !Number.isInteger(minute) || hour24 < 0 || hour24 > 23 || minute < 0 || minute > 59) {
    return { hour12: "", minute: "", period: "AM" };
  }
  const period: "AM" | "PM" = hour24 >= 12 ? "PM" : "AM";
  const hour12Num = hour24 % 12 === 0 ? 12 : hour24 % 12;
  return {
    hour12: String(hour12Num).padStart(2, "0"),
    minute: String(minute).padStart(2, "0"),
    period,
  };
}

export function toTime24From12Parts(
  hour12Str: string,
  minuteStr: string,
  period: "AM" | "PM"
): string {
  if (!hour12Str || !minuteStr) return "";
  const h12 = Number(hour12Str);
  const m = Number(minuteStr);
  if (!Number.isInteger(h12) || !Number.isInteger(m) || h12 < 1 || h12 > 12 || m < 0 || m > 59) {
    return "";
  }
  let h24 = h12 % 12;
  if (period === "PM") {
    h24 += 12;
  }
  return `${String(h24).padStart(2, "0")}:${String(m).padStart(2, "0")}`;
}
