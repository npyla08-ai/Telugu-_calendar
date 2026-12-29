"use client";

import React from "react";
import { parseTime24To12Parts, toTime24From12Parts } from "@/lib/timeFormat";

const HOURS_12 = Array.from({ length: 12 }, (_, idx) =>
  String(idx + 1).padStart(2, "0")
);
const MINUTES = Array.from({ length: 60 }, (_, idx) =>
  String(idx).padStart(2, "0")
);

interface Time12HourInputProps {
  id: string;
  value: string;
  onChange: (next24h: string) => void;
}

/**
 * Browser-independent 12-hour (HH : MM AM/PM) picker that emits canonical 24-hour "HH:MM"
 * (or "" when cleared/blank) so astronomical API calculations work uniformly everywhere.
 */
export function Time12HourInput({ id, value, onChange }: Time12HourInputProps) {
  const { hour12, minute, period } = parseTime24To12Parts(value);
  const hasValue = Boolean(hour12 && minute);

  const handleHourChange = (nextH: string) => {
    if (!nextH) {
      onChange("");
      return;
    }
    onChange(toTime24From12Parts(nextH, minute || "00", period));
  };

  const handleMinuteChange = (nextM: string) => {
    if (!nextM) {
      onChange("");
      return;
    }
    onChange(toTime24From12Parts(hour12 || "12", nextM, period));
  };

  const handlePeriodChange = (nextP: "AM" | "PM") => {
    if (!hour12 || !minute) return;
    onChange(toTime24From12Parts(hour12, minute, nextP));
  };

  return (
    <div className="flex items-center gap-1.5" role="group">
      <select
        id={id}
        aria-label="Hour (12-hour)"
        value={hour12}
        onChange={(e) => handleHourChange(e.target.value)}
        className="cosmic-input min-w-0 flex-1 px-2"
      >
        <option value="">--</option>
        {HOURS_12.map((h) => (
          <option key={h} value={h}>
            {h}
          </option>
        ))}
      </select>
      <span aria-hidden="true" className="text-sm font-bold" style={{ color: "var(--text-secondary)" }}>
        :
      </span>
      <select
        aria-label="Minute"
        value={minute}
        onChange={(e) => handleMinuteChange(e.target.value)}
        className="cosmic-input min-w-0 flex-1 px-2"
      >
        <option value="">--</option>
        {MINUTES.map((m) => (
          <option key={m} value={m}>
            {m}
          </option>
        ))}
      </select>
      <select
        aria-label="AM or PM"
        value={period}
        disabled={!hasValue}
        onChange={(e) => handlePeriodChange(e.target.value as "AM" | "PM")}
        className="cosmic-input w-[72px] shrink-0 px-2"
      >
        <option value="AM">AM</option>
        <option value="PM">PM</option>
      </select>
      {hasValue && (
        <button
          type="button"
          onClick={() => onChange("")}
          aria-label="Clear birth time"
          className="cosmic-btn shrink-0 px-2.5 text-xs"
          style={{ minHeight: "40px" }}
        >
          ×
        </button>
      )}
    </div>
  );
}
