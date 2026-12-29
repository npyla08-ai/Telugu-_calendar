"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { api } from "@/lib/api";
import { formatAnyLocalTimesTo12h } from "@/lib/timeFormat";
import { useApp } from "@/hooks/useAppContext";
import { StatusNotice } from "@/components/shared/StatusNotice";
import type { LunarClockResponse } from "@/types/calendar";

interface ClockState {
  status: "loading" | "live" | "expired" | "unavailable";
  data: LunarClockResponse | null;
  clockOffsetMs: number;
  errorMsg: string | null;
}

function formatDuration(ms: number): string {
  const totalSec = Math.max(0, Math.floor(ms / 1000));
  const hrs = Math.floor(totalSec / 3600);
  const mins = Math.floor((totalSec % 3600) / 60);
  const secs = totalSec % 60;
  return `${String(hrs).padStart(2, "0")}:${String(mins).padStart(
    2,
    "0"
  )}:${String(secs).padStart(2, "0")}`;
}

function MoonPhaseSvg({
  illuminationPct,
  waxing,
}: {
  illuminationPct: number;
  waxing: boolean;
}) {
  // Independent lunar illumination disk visualization
  const frac = Math.max(0, Math.min(1, illuminationPct / 100));
  const rx = Math.abs(2 * frac - 1) * 18;
  const sweepLeft = waxing ? 0 : 1;
  const sweepTerminator = frac >= 0.5 ? (waxing ? 1 : 0) : waxing ? 0 : 1;
  const path =
    frac <= 0.01
      ? ""
      : frac >= 0.99
      ? "M 120 56 A 18 18 0 1 1 119.9 56 Z"
      : `M 120 56 A 18 18 0 0 ${sweepLeft} 120 92 A ${rx} 18 0 0 ${sweepTerminator} 120 56 Z`;

  return (
    <g aria-hidden="true">
      <circle
        cx="120"
        cy="74"
        r="18"
        fill="var(--bg-main)"
        stroke="var(--accent-primary)"
        strokeWidth="1.2"
        opacity="0.9"
      />
      {path && <path d={path} fill="var(--accent-primary)" opacity="0.92" />}
    </g>
  );
}

export function LiveLunarClock() {
  const { location, lang, t, tr } = useApp();
  const [state, setState] = useState<ClockState>({
    status: "loading",
    data: null,
    clockOffsetMs: 0,
    errorMsg: null,
  });
  const [nowMs, setNowMs] = useState<number>(() => Date.now());
  const fetchingRef = useRef(false);

  const fetchClock = useCallback(async () => {
    if (fetchingRef.current) return;
    fetchingRef.current = true;
    try {
      const res = await api.getLunarClock(location);
      const serverMs = Date.parse(res.server_time_utc);
      const localMs = Date.now();
      const offset = Number.isFinite(serverMs) ? serverMs - localMs : 0;
      setState({
        status: "live",
        data: res,
        clockOffsetMs: offset,
        errorMsg: null,
      });
      setNowMs(localMs);
    } catch {
      setState((prev) => ({
        status: "unavailable",
        data: null,
        clockOffsetMs: prev.clockOffsetMs,
        errorMsg: t.status.clockUnavailable,
      }));
    } finally {
      fetchingRef.current = false;
    }
  }, [location, t.status.clockUnavailable]);

  useEffect(() => {
    setState((prev) => ({ ...prev, status: "loading" }));
    fetchClock();
  }, [fetchClock]);

  useEffect(() => {
    const onVisibility = () => {
      if (document.visibilityState === "visible") {
        fetchClock();
      }
    };
    document.addEventListener("visibilitychange", onVisibility);
    return () => document.removeEventListener("visibilitychange", onVisibility);
  }, [fetchClock]);

  useEffect(() => {
    const id = window.setInterval(() => {
      setNowMs(Date.now());
    }, 1000);
    return () => window.clearInterval(id);
  }, []);

  const computed = useMemo(() => {
    if (!state.data) return null;
    const startMs = Date.parse(state.data.tithi_start_utc);
    const endMs = Date.parse(state.data.tithi_end_utc);
    if (!Number.isFinite(startMs) || !Number.isFinite(endMs) || endMs <= startMs) {
      return null;
    }
    const authNow = nowMs + state.clockOffsetMs;
    const expired = authNow >= endMs;
    const rawPct = ((authNow - startMs) / (endMs - startMs)) * 100;
    const progressPct = Math.max(0, Math.min(100, rawPct));
    const remainingMs = Math.max(0, endMs - authNow);
    return { progressPct, remainingMs, expired };
  }, [state.data, state.clockOffsetMs, nowMs]);

  useEffect(() => {
    if (state.status === "live" && computed?.expired) {
      setState((prev) => ({ ...prev, status: "expired" }));
      fetchClock();
    }
  }, [state.status, computed?.expired, fetchClock]);

  const circumference = 2 * Math.PI * 92;
  const ticks = useMemo(() => {
    return Array.from({ length: 12 }, (_, idx) => {
      const angle = (idx * 30 * Math.PI) / 180;
      const x1 = 120 + Math.cos(angle) * 104;
      const y1 = 120 + Math.sin(angle) * 104;
      const x2 = 120 + Math.cos(angle) * 110;
      const y2 = 120 + Math.sin(angle) * 110;
      return { x1, y1, x2, y2 };
    });
  }, []);

  return (
    <section
      className="cosmic-card p-5"
      aria-label={t.lunarClock.title}
      data-testid="live-lunar-clock"
    >
      <div className="mb-3 flex items-start justify-between gap-2">
        <div>
          <h2
            className="m-0 text-lg font-bold"
            style={{ color: "var(--accent-primary)" }}
          >
            {t.lunarClock.title}
          </h2>
          <p className="m-0 text-xs" style={{ color: "var(--text-secondary)" }}>
            {t.lunarClock.subtitle}
          </p>
        </div>
        <span
          className="rounded-full px-2.5 py-1 text-[11px] font-medium"
          style={{
            backgroundColor: "var(--accent-soft)",
            color:
              state.status === "live"
                ? "var(--status-success)"
                : "var(--status-warning)",
          }}
        >
          {state.status === "live"
            ? tr("ప్రత్యక్షం", "LIVE")
            : state.status === "loading"
            ? tr("లోడ్...", "SYNC")
            : tr("ఆఫ్‌లైన్", "OFFLINE")}
        </span>
      </div>

      {state.status === "loading" && (
        <div className="py-10 text-center text-sm" style={{ color: "var(--text-secondary)" }}>
          {t.controls.loading}
        </div>
      )}

      {(state.status === "unavailable" || state.status === "expired") && (
        <StatusNotice
          tone={state.status === "expired" ? "warning" : "error"}
          message={
            state.status === "expired"
              ? t.status.clockExpired
              : state.errorMsg || t.status.clockUnavailable
          }
          actionLabel={t.controls.retry}
          onAction={fetchClock}
        />
      )}

      {state.status === "live" && state.data && computed && !computed.expired && (
        <div>
          <svg
            viewBox="0 0 240 240"
            className="mx-auto my-2 block w-full max-w-[248px]"
            role="img"
            aria-label={`${
              lang === "te"
                ? state.data.current_tithi.te
                : state.data.current_tithi.en
            } ${computed.progressPct.toFixed(1)}%`}
          >
            {ticks.map((tk, i) => (
              <line
                key={i}
                x1={tk.x1}
                y1={tk.y1}
                x2={tk.x2}
                y2={tk.y2}
                stroke="var(--border)"
                strokeWidth="1.5"
              />
            ))}
            <circle
              cx="120"
              cy="120"
              r="102"
              fill="none"
              stroke="var(--border)"
              strokeWidth="1"
            />
            <circle
              cx="120"
              cy="120"
              r="92"
              fill="none"
              stroke="var(--border)"
              strokeWidth="8"
            />
            <circle
              cx="120"
              cy="120"
              r="92"
              fill="none"
              stroke="var(--accent-primary)"
              strokeWidth="8"
              strokeLinecap="round"
              strokeDasharray={`${
                (circumference * computed.progressPct) / 100
              } ${circumference}`}
              transform="rotate(-90 120 120)"
            />
            <MoonPhaseSvg
              illuminationPct={state.data.moon_phase.illumination_pct}
              waxing={state.data.moon_phase.waxing}
            />
            <text
              x="120"
              y="112"
              textAnchor="middle"
              fill="var(--text-secondary)"
              fontSize="11"
            >
              {lang === "te" ? state.data.paksham.te : state.data.paksham.en}
            </text>
            <text
              x="120"
              y="136"
              textAnchor="middle"
              fill="var(--accent-primary)"
              fontSize="17"
              fontWeight="700"
            >
              {lang === "te"
                ? state.data.current_tithi.te
                : state.data.current_tithi.en}
            </text>
            <text
              x="120"
              y="162"
              textAnchor="middle"
              fill="var(--text-primary)"
              fontSize="20"
              fontWeight="600"
            >
              {computed.progressPct.toFixed(1)}%
            </text>
          </svg>

          <div className="mt-3 grid grid-cols-2 gap-2 text-xs">
            <div
              className="rounded-lg p-2.5"
              style={{ border: "1px solid var(--border)" }}
            >
              <span style={{ color: "var(--text-secondary)" }}>
                {t.lunarClock.start}
              </span>
              <strong className="mt-1 block font-semibold">
                {formatAnyLocalTimesTo12h(state.data.tithi_start_local)}
              </strong>
            </div>
            <div
              className="rounded-lg p-2.5"
              style={{ border: "1px solid var(--border)" }}
            >
              <span style={{ color: "var(--text-secondary)" }}>
                {t.lunarClock.end}
              </span>
              <strong className="mt-1 block font-semibold">
                {formatAnyLocalTimesTo12h(state.data.tithi_end_local)}
              </strong>
            </div>
          </div>

          <div className="mt-3 space-y-1.5 text-sm">
            <div className="flex items-center justify-between">
              <span style={{ color: "var(--text-secondary)" }}>
                {t.lunarClock.remaining}
              </span>
              <strong
                className="tabular-nums"
                style={{ color: "var(--accent-primary)" }}
              >
                {formatDuration(computed.remainingMs)}
              </strong>
            </div>
            <div className="flex items-center justify-between">
              <span style={{ color: "var(--text-secondary)" }}>
                {t.lunarClock.nextTithi}
              </span>
              <span>
                {lang === "te"
                  ? state.data.next_tithi.te
                  : state.data.next_tithi.en}
              </span>
            </div>
            <div className="flex items-center justify-between text-xs">
              <span style={{ color: "var(--text-secondary)" }}>
                {t.lunarClock.illumination}
              </span>
              <span>
                {state.data.moon_phase.illumination_pct.toFixed(1)}% ·{" "}
                {lang === "te"
                  ? state.data.moon_phase.label.te
                  : state.data.moon_phase.label.en}
              </span>
            </div>
            <div className="flex items-center justify-between text-xs">
              <span style={{ color: "var(--text-secondary)" }}>
                {t.lunarClock.timezone}
              </span>
              <span>{location.timezone}</span>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
