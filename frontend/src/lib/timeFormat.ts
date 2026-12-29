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
