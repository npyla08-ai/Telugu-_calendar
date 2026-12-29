"use client";

import React, { useEffect, useState } from "react";
import { formatDateDDMMYYYY, parseDDMMYYYYToIso } from "@/lib/timeFormat";

interface DateDDMMYYYYInputProps {
  id: string;
  value: string;
  onChange: (nextIso: string) => void;
  required?: boolean;
  className?: string;
}

/**
 * Displays and accepts dates in DD-MM-YYYY format with a built-in native calendar picker,
 * while storing and emitting canonical ISO "YYYY-MM-DD" strings for API compatibility.
 */
export function DateDDMMYYYYInput({
  id,
  value,
  onChange,
  required = false,
  className = "",
}: DateDDMMYYYYInputProps) {
  const [draft, setDraft] = useState(() => formatDateDDMMYYYY(value));

  useEffect(() => {
    setDraft(formatDateDDMMYYYY(value));
  }, [value]);

  const handleTextChange = (raw: string) => {
    // Auto-format plain 8-digit entry (e.g. "26041999") or preserve separators.
    let next = raw;
    if (/^\d{8}$/.test(raw.trim())) {
      const digits = raw.trim();
      next = `${digits.slice(0, 2)}-${digits.slice(2, 4)}-${digits.slice(4)}`;
    }
    setDraft(next);

    if (!next.trim() && !required) {
      onChange("");
      return;
    }
    const parsedIso = parseDDMMYYYYToIso(next);
    if (parsedIso) {
      onChange(parsedIso);
    }
  };

  const handleBlur = () => {
    if (!draft.trim() && !required) {
      onChange("");
      setDraft("");
      return;
    }
    const parsedIso = parseDDMMYYYYToIso(draft);
    if (parsedIso) {
      onChange(parsedIso);
      setDraft(formatDateDDMMYYYY(parsedIso));
    } else {
      setDraft(formatDateDDMMYYYY(value));
    }
  };

  return (
    <div
      className={`flex min-h-[44px] w-full max-w-full items-center gap-1 rounded-lg px-3 py-1 ${className}`}
      style={{
        backgroundColor: "var(--bg-main)",
        border: "1px solid var(--border)",
        color: "var(--text-primary)",
      }}
    >
      <input
        id={id}
        type="text"
        inputMode="numeric"
        required={required}
        pattern="\d{2}-\d{2}-\d{4}"
        placeholder="DD-MM-YYYY"
        title="DD-MM-YYYY"
        value={draft}
        onChange={(e) => handleTextChange(e.target.value)}
        onBlur={handleBlur}
        className="min-w-0 flex-1 border-0 bg-transparent py-1.5 text-sm outline-none tabular-nums"
        style={{ color: "var(--text-primary)" }}
      />
      <div
        className="relative flex h-8 w-8 shrink-0 items-center justify-center rounded-md"
        style={{
          backgroundColor: "var(--bg-card)",
          border: "1px solid var(--border)",
          color: "var(--accent-primary)",
        }}
        title="DD-MM-YYYY"
      >
        <span aria-hidden="true" className="text-sm leading-none">
          📅
        </span>
        <input
          type="date"
          aria-label="Open calendar picker"
          min="1850-01-01"
          max="2150-12-31"
          value={value}
          onChange={(e) => {
            const iso = e.target.value;
            if (iso || !required) {
              onChange(iso);
              setDraft(formatDateDDMMYYYY(iso));
            }
          }}
          className="absolute inset-0 h-full w-full cursor-pointer opacity-0"
        />
      </div>
    </div>
  );
}
