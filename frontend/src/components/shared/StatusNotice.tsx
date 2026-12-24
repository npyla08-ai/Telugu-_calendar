"use client";

import React from "react";

interface StatusNoticeProps {
  tone?: "info" | "warning" | "error" | "success";
  title?: string;
  message: string;
  actionLabel?: string;
  onAction?: () => void;
}

const BORDER_MAP = {
  info: "var(--accent-primary)",
  warning: "var(--status-warning)",
  error: "var(--status-error)",
  success: "var(--status-success)",
};

export function StatusNotice({
  tone = "info",
  title,
  message,
  actionLabel,
  onAction,
}: StatusNoticeProps) {
  return (
    <div
      role={tone === "error" ? "alert" : "status"}
      className="rounded-xl p-4 text-sm"
      style={{
        backgroundColor: "var(--bg-main)",
        border: "1px solid var(--border)",
        borderLeft: `4px solid ${BORDER_MAP[tone]}`,
        color: "var(--text-secondary)",
      }}
    >
      {title && (
        <p
          className="mb-1 font-semibold"
          style={{ color: BORDER_MAP[tone] }}
        >
          {title}
        </p>
      )}
      <p className="m-0 leading-relaxed">{message}</p>
      {actionLabel && onAction && (
        <button
          type="button"
          onClick={onAction}
          className="cosmic-btn mt-3 text-xs font-semibold"
        >
          {actionLabel}
        </button>
      )}
    </div>
  );
}
