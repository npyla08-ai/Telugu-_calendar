"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useApp } from "@/hooks/useAppContext";
import { api } from "@/lib/api";
import { LiveLunarClock } from "@/components/lunar-clock/LiveLunarClock";
import { StatusNotice } from "@/components/shared/StatusNotice";
import type {
  FestivalsResponse,
  GregorianCalendarResponse,
  PanchangamResponse,
  TeluguCalendarResponse,
} from "@/types/calendar";

const TELUGU_MASAMS = [
  { id: "CHAITRAM", te: "చైత్రం", en: "Chaitram" },
  { id: "VAISHAKHAM", te: "వైశాఖం", en: "Vaishakham" },
  { id: "JYESHTHAM", te: "జ్యేష్ఠం", en: "Jyeshtham" },
  { id: "ASHADHAM", te: "ఆషాఢం", en: "Ashadham" },
  { id: "SHRAVANAM", te: "శ్రావణం", en: "Shravanam" },
  { id: "BHADRAPADAM", te: "భాద్రపదం", en: "Bhadrapadam" },
  { id: "ASHWAYUJAM", te: "ఆశ్వయుజం", en: "Ashwayujam" },
  { id: "KARTHIKAM", te: "కార్తీకం", en: "Karthikam" },
  { id: "MARGASHIRAM", te: "మార్గశిరం", en: "Margashiram" },
  { id: "PUSHYAM", te: "పుష్యం", en: "Pushyam" },
  { id: "MAGHAM", te: "మాఘం", en: "Magham" },
  { id: "PHALGUNAM", te: "ఫాల్గుణం", en: "Phalgunam" },
];

function buildFallbackCells(year: number, month: number) {
  const firstDow = new Date(year, month - 1, 1).getDay();
  const daysInMonth = new Date(year, month, 0).getDate();
  const blanks = Array.from({ length: firstDow }, () => null);
  const days = Array.from({ length: daysInMonth }, (_, i) => {
    const day = i + 1;
    const iso = `${year}-${String(month).padStart(2, "0")}-${String(
      day
    ).padStart(2, "0")}`;
    return { day, iso };
  });
  return [...blanks, ...days];
}

export function CalendarDashboard() {
  const { lang, location, selectedDate, setSelectedDate, authToken, t, tr } = useApp();
  const initialDate = useMemo(() => {
    const parts = selectedDate.split("-").map(Number);
    return parts.length === 3
      ? { y: parts[0], m: parts[1] }
      : { y: new Date().getFullYear(), m: new Date().getMonth() + 1 };
  }, [selectedDate]);

  const [mode, setMode] = useState<"gregorian" | "telugu">("gregorian");
  const [viewYear, setViewYear] = useState<number>(initialDate.y);
  const [viewMonth, setViewMonth] = useState<number>(initialDate.m);
  const [teluguMasam, setTeluguMasam] = useState<string>("CHAITRAM");
  const [teluguAdhika, setTeluguAdhika] = useState<boolean>(false);

  const [gregData, setGregData] = useState<GregorianCalendarResponse | null>(
    null
  );
  const [teluguData, setTeluguData] = useState<TeluguCalendarResponse | null>(
    null
  );
  const [selectedPanchangam, setSelectedPanchangam] =
    useState<PanchangamResponse | null>(null);
  const [festivalsData, setFestivalsData] = useState<FestivalsResponse | null>(
    null
  );
  const [familyEvents, setFamilyEvents] = useState<
    {
      member_id: string;
      gregorian_date: string;
      days_remaining: number;
      label_te: string;
      label_en: string;
    }[]
  >([]);

  const [calLoading, setCalLoading] = useState(false);
  const [calError, setCalError] = useState<string | null>(null);
  const [panchError, setPanchError] = useState<string | null>(null);

  const loadCalendar = useCallback(async () => {
    setCalLoading(true);
    setCalError(null);
    try {
      if (mode === "gregorian") {
        const res = await api.getGregorianCalendar(
          viewYear,
          viewMonth,
          location
        );
        setGregData(res);
      } else {
        const res = await api.getTeluguCalendar(
          viewYear,
          teluguMasam,
          teluguAdhika,
          location
        );
        setTeluguData(res);
      }
    } catch {
      setCalError(t.status.backendUnavailable);
      setGregData(null);
      setTeluguData(null);
    } finally {
      setCalLoading(false);
    }
  }, [mode, viewYear, viewMonth, teluguMasam, teluguAdhika, location, t.status.backendUnavailable]);

  const loadSelectedPanchangam = useCallback(async () => {
    setPanchError(null);
    try {
      const res = await api.getPanchangam(selectedDate, location);
      setSelectedPanchangam(res);
    } catch {
      setSelectedPanchangam(null);
      setPanchError(t.status.backendUnavailable);
    }
  }, [selectedDate, location, t.status.backendUnavailable]);

  const loadFestivals = useCallback(async () => {
    try {
      const res = await api.getFestivals(viewYear, location);
      setFestivalsData(res);
    } catch {
      setFestivalsData(null);
    }
  }, [viewYear, location]);

  useEffect(() => {
    loadCalendar();
  }, [loadCalendar]);

  useEffect(() => {
    loadSelectedPanchangam();
  }, [loadSelectedPanchangam]);

  useEffect(() => {
    loadFestivals();
  }, [loadFestivals]);

  useEffect(() => {
    if (!authToken) {
      setFamilyEvents([]);
      return;
    }
    api
      .getFamilyEvents(authToken, location)
      .then((res) => setFamilyEvents(res.events))
      .catch(() => setFamilyEvents([]));
  }, [authToken, location]);

  const shiftMonth = (delta: number) => {
    if (mode === "gregorian") {
      const d = new Date(viewYear, viewMonth - 1 + delta, 1);
      setViewYear(d.getFullYear());
      setViewMonth(d.getMonth() + 1);
    } else {
      const idx = TELUGU_MASAMS.findIndex((m) => m.id === teluguMasam);
      const nextIdx = (idx + delta + 12) % 12;
      if (idx + delta < 0) setViewYear((y) => y - 1);
      if (idx + delta >= 12) setViewYear((y) => y + 1);
      setTeluguMasam(TELUGU_MASAMS[nextIdx].id);
    }
  };

  const handleToday = () => {
    const now = new Date();
    const y = now.getFullYear();
    const m = now.getMonth() + 1;
    const d = now.getDate();
    const iso = `${y}-${String(m).padStart(2, "0")}-${String(d).padStart(
      2,
      "0"
    )}`;
    setViewYear(y);
    setViewMonth(m);
    setSelectedDate(iso);
  };

  const monthHeading = useMemo(() => {
    const d = new Date(viewYear, viewMonth - 1, 1);
    return d.toLocaleDateString(lang === "te" ? "te-IN" : "en-IN", {
      month: "long",
      year: "numeric",
    });
  }, [viewYear, viewMonth, lang]);

  const fallbackCells = useMemo(
    () => buildFallbackCells(viewYear, viewMonth),
    [viewYear, viewMonth]
  );

  const upcomingFestivals = useMemo(() => {
    if (!festivalsData?.festivals) return [];
    return festivalsData.festivals
      .filter((f) => f.days_until >= 0)
      .slice(0, 4);
  }, [festivalsData]);

  const yearBannerTitle = selectedPanchangam?.panchangam
    ? `${
        lang === "te"
          ? selectedPanchangam.panchangam.samvatsaram.te
          : selectedPanchangam.panchangam.samvatsaram.en
      } · ${
        lang === "te"
          ? selectedPanchangam.panchangam.masam.te
          : selectedPanchangam.panchangam.masam.en
      }`
    : `${t.appName} · ${viewYear}`;

  return (
    <div className="space-y-4">
      {/* Telugu Year Banner */}
      <section className="cosmic-hero p-5 md:p-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1
              className="m-0 text-2xl font-bold md:text-[30px]"
              style={{ color: "var(--accent-primary)" }}
            >
              {yearBannerTitle}
            </h1>
            <p
              className="mt-1 mb-0 text-sm"
              style={{ color: "var(--text-secondary)" }}
            >
              {selectedDate} ·{" "}
              {lang === "te" && location.city_te
                ? location.city_te
                : location.city}{" "}
              ({location.timezone})
            </p>
          </div>

          <div
            className="flex rounded-lg p-1"
            style={{
              backgroundColor: "var(--bg-main)",
              border: "1px solid var(--border)",
            }}
            role="tablist"
            aria-label={tr("క్యాలెండర్ విధానం", "Calendar mode")}
          >
            <button
              type="button"
              role="tab"
              aria-selected={mode === "gregorian"}
              onClick={() => setMode("gregorian")}
              className="cosmic-btn border-0 px-3 py-2 text-sm"
              style={{
                backgroundColor:
                  mode === "gregorian" ? "var(--accent-soft)" : "transparent",
                color:
                  mode === "gregorian"
                    ? "var(--accent-primary)"
                    : "var(--text-secondary)",
              }}
            >
              {t.controls.gregorianMode}
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={mode === "telugu"}
              onClick={() => setMode("telugu")}
              className="cosmic-btn border-0 px-3 py-2 text-sm"
              style={{
                backgroundColor:
                  mode === "telugu" ? "var(--accent-soft)" : "transparent",
                color:
                  mode === "telugu"
                    ? "var(--accent-primary)"
                    : "var(--text-secondary)",
              }}
            >
              {t.controls.teluguLunarMode}
            </button>
          </div>
        </div>
      </section>

      {/* Main grid: desktop 2 columns, mobile ordered naturally */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-[minmax(0,2fr)_minmax(300px,1fr)]">
        {/* Left/Main Calendar Column */}
        <section className="cosmic-card p-4 md:p-5">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => shiftMonth(-1)}
                className="cosmic-btn px-3"
                aria-label={t.controls.prevMonth}
              >
                ‹
              </button>
              <button
                type="button"
                onClick={handleToday}
                className="cosmic-btn text-sm font-medium"
              >
                {t.controls.today}
              </button>
              <button
                type="button"
                onClick={() => shiftMonth(1)}
                className="cosmic-btn px-3"
                aria-label={t.controls.nextMonth}
              >
                ›
              </button>
            </div>

            {mode === "gregorian" ? (
              <div className="flex flex-wrap items-center gap-2">
                <h2
                  className="m-0 text-lg font-bold md:text-xl"
                  style={{ color: "var(--accent-primary)" }}
                >
                  {monthHeading}
                </h2>
                <select
                  aria-label={tr("నెల", "Month")}
                  value={viewMonth}
                  onChange={(e) => setViewMonth(Number(e.target.value))}
                  className="cosmic-input w-auto text-sm"
                >
                  {Array.from({ length: 12 }, (_, i) => i + 1).map((m) => (
                    <option key={m} value={m}>
                      {new Date(2026, m - 1, 1).toLocaleDateString(
                        lang === "te" ? "te-IN" : "en-US",
                        { month: "short" }
                      )}
                    </option>
                  ))}
                </select>
                <input
                  type="number"
                  aria-label={tr("సంవత్సరం", "Year")}
                  value={viewYear}
                  min={1900}
                  max={2050}
                  onChange={(e) => {
                    const y = Number(e.target.value);
                    if (y >= 1900 && y <= 2050) setViewYear(y);
                  }}
                  className="cosmic-input w-24 text-sm"
                />
              </div>
            ) : (
              <div className="flex flex-wrap items-center gap-2">
                <select
                  aria-label={t.panchangam.masam}
                  value={teluguMasam}
                  onChange={(e) => setTeluguMasam(e.target.value)}
                  className="cosmic-input w-auto text-sm"
                >
                  {TELUGU_MASAMS.map((m) => (
                    <option key={m.id} value={m.id}>
                      {lang === "te" ? m.te : m.en}
                    </option>
                  ))}
                </select>
                <label className="flex min-h-[44px] items-center gap-2 text-xs">
                  <input
                    type="checkbox"
                    checked={teluguAdhika}
                    onChange={(e) => setTeluguAdhika(e.target.checked)}
                  />
                  <span>{t.calendar.adhika}</span>
                </label>
                <input
                  type="number"
                  aria-label={tr("సంవత్సరం", "Year")}
                  value={viewYear}
                  min={1900}
                  max={2050}
                  onChange={(e) => {
                    const y = Number(e.target.value);
                    if (y >= 1900 && y <= 2050) setViewYear(y);
                  }}
                  className="cosmic-input w-24 text-sm"
                />
              </div>
            )}
          </div>

          {calError && (
            <div className="mb-3">
              <StatusNotice
                tone="warning"
                message={calError}
                actionLabel={t.controls.retry}
                onAction={loadCalendar}
              />
            </div>
          )}

          {mode === "gregorian" ? (
            <div>
              <div className="grid grid-cols-7 gap-1.5 text-center text-xs font-medium">
                {t.calendar.weekdays.map((wd) => (
                  <div
                    key={wd}
                    className="py-2"
                    style={{ color: "var(--text-secondary)" }}
                  >
                    {wd}
                  </div>
                ))}
              </div>

              <div className="mt-1 grid grid-cols-7 gap-1.5">
                {gregData?.cells
                  ? gregData.cells.map((cell, idx) =>
                      !cell.in_current_month ? (
                        <div key={`blank-${idx}`} className="min-h-[78px]" />
                      ) : (
                        <button
                          key={cell.gregorian_date}
                          type="button"
                          onClick={() => setSelectedDate(cell.gregorian_date)}
                          className="flex min-h-[88px] flex-col justify-between gap-1 rounded-xl px-2 pt-2 pb-2.5 text-left transition-colors"
                          style={{
                            border:
                              selectedDate === cell.gregorian_date
                                ? "1.5px solid var(--accent-primary)"
                                : "1px solid var(--border)",
                            backgroundColor:
                              selectedDate === cell.gregorian_date
                                ? "var(--accent-soft)"
                                : "var(--bg-main)",
                          }}
                        >
                          <div className="flex w-full items-start justify-between">
                            <span
                              className="text-lg font-semibold leading-snug md:text-xl"
                              style={{
                                color:
                                  selectedDate === cell.gregorian_date
                                    ? "var(--accent-primary)"
                                    : "var(--text-primary)",
                              }}
                            >
                              {cell.day}
                            </span>
                            <span className="flex gap-1 text-[10px]">
                              {cell.lunar_phase_marker === "POURNAMI" && (
                                <span title="Pournami">🌕</span>
                              )}
                              {cell.lunar_phase_marker === "AMAVASYA" && (
                                <span title="Amavasya">🌑</span>
                              )}
                              {cell.festivals.length > 0 && (
                                <span
                                  style={{ color: "var(--accent-primary)" }}
                                  title={cell.festivals
                                    .map((f) => (lang === "te" ? f.te : f.en))
                                    .join(", ")}
                                >
                                  ✧
                                </span>
                              )}
                              {cell.has_vratham && (
                                <span
                                  style={{ color: "var(--status-success)" }}
                                  title="Vratham"
                                >
                                  ●
                                </span>
                              )}
                            </span>
                          </div>
                          <span
                            className="block text-[11px] leading-[1.55] pb-0.5 break-words"
                            style={{ color: "var(--text-secondary)" }}
                          >
                            {cell.sunrise_tithi
                              ? lang === "te"
                                ? cell.sunrise_tithi.te
                                : cell.sunrise_tithi.en
                              : "—"}
                          </span>
                        </button>
                      )
                    )
                  : fallbackCells.map((cell, idx) =>
                      cell === null ? (
                        <div key={`fb-blank-${idx}`} className="min-h-[78px]" />
                      ) : (
                        <button
                          key={cell.iso}
                          type="button"
                          onClick={() => setSelectedDate(cell.iso)}
                          className="flex min-h-[88px] flex-col justify-between gap-1 rounded-xl px-2 pt-2 pb-2.5 text-left"
                          style={{
                            border:
                              selectedDate === cell.iso
                                ? "1.5px solid var(--accent-primary)"
                                : "1px solid var(--border)",
                            backgroundColor:
                              selectedDate === cell.iso
                                ? "var(--accent-soft)"
                                : "var(--bg-main)",
                          }}
                        >
                          <span className="text-lg font-semibold">
                            {cell.day}
                          </span>
                          <span
                            className="text-[11px]"
                            style={{ color: "var(--text-secondary)" }}
                          >
                            {calLoading ? "..." : "—"}
                          </span>
                        </button>
                      )
                    )}
              </div>
            </div>
          ) : teluguData ? (
            <div>
              <div className="mb-3 flex flex-wrap items-center justify-between gap-2 text-sm">
                <span style={{ color: "var(--accent-primary)" }}>
                  {lang === "te"
                    ? teluguData.samvatsaram.te
                    : teluguData.samvatsaram.en}{" "}
                  ·{" "}
                  {teluguData.is_adhika_masam ? `${t.calendar.adhika} ` : ""}
                  {lang === "te" ? teluguData.masam.te : teluguData.masam.en}
                </span>
                <span style={{ color: "var(--text-secondary)" }}>
                  {teluguData.gregorian_start} → {teluguData.gregorian_end} (
                  {teluguData.days.length}{" "}
                  {tr("రోజులు", "days")})
                </span>
              </div>
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 md:grid-cols-5">
                {teluguData.days.map((d) => (
                  <button
                    key={d.gregorian_date}
                    type="button"
                    onClick={() => setSelectedDate(d.gregorian_date)}
                    className="flex min-h-[92px] flex-col justify-between gap-1 rounded-xl px-2.5 pt-2.5 pb-3 text-left"
                    style={{
                      border:
                        selectedDate === d.gregorian_date
                          ? "1.5px solid var(--accent-primary)"
                          : "1px solid var(--border)",
                      backgroundColor:
                        selectedDate === d.gregorian_date
                          ? "var(--accent-soft)"
                          : "var(--bg-main)",
                    }}
                  >
                    <div className="flex items-center justify-between text-xs">
                      <span style={{ color: "var(--text-secondary)" }}>
                        {d.gregorian_date}
                      </span>
                      {d.is_repeated && (
                        <span
                          title={t.calendar.repeated}
                          style={{ color: "var(--status-warning)" }}
                        >
                          +
                        </span>
                      )}
                    </div>
                    <div
                      className="text-sm font-semibold leading-[1.5]"
                      style={{ color: "var(--accent-primary)" }}
                    >
                      {lang === "te" ? d.tithi.te : d.tithi.en}
                    </div>
                    <div
                      className="text-[11px]"
                      style={{ color: "var(--text-secondary)" }}
                    >
                      {lang === "te" ? d.paksham.te : d.paksham.en}
                    </div>
                  </button>
                ))}
              </div>
            </div>
          ) : (
            <div
              className="py-10 text-center text-sm"
              style={{ color: "var(--text-secondary)" }}
            >
              {calLoading ? t.controls.loading : t.status.noDataFabricated}
            </div>
          )}
        </section>

        {/* Right Contextual Column */}
        <aside className="space-y-4">
          <LiveLunarClock />

          <section className="cosmic-card p-5">
            <div className="mb-3 flex items-center justify-between">
              <h2
                className="m-0 text-lg font-bold"
                style={{ color: "var(--accent-primary)" }}
              >
                {t.panchangam.title}
              </h2>
              <span
                className="text-xs"
                style={{ color: "var(--text-secondary)" }}
              >
                {selectedDate}
              </span>
            </div>

            {selectedPanchangam?.panchangam ? (
              <div className="space-y-2 text-sm">
                <div className="grid grid-cols-2 gap-2">
                  {[
                    [
                      t.panchangam.tithi,
                      lang === "te"
                        ? selectedPanchangam.panchangam.sunrise_tithi.te
                        : selectedPanchangam.panchangam.sunrise_tithi.en,
                    ],
                    [
                      t.panchangam.nakshatra,
                      lang === "te"
                        ? selectedPanchangam.panchangam.sunrise_nakshatra.te
                        : selectedPanchangam.panchangam.sunrise_nakshatra.en,
                    ],
                    [
                      t.panchangam.yoga,
                      lang === "te"
                        ? selectedPanchangam.panchangam.sunrise_yoga.te
                        : selectedPanchangam.panchangam.sunrise_yoga.en,
                    ],
                    [
                      t.panchangam.karana,
                      lang === "te"
                        ? selectedPanchangam.panchangam.sunrise_karana.te
                        : selectedPanchangam.panchangam.sunrise_karana.en,
                    ],
                    [
                      t.panchangam.sunrise,
                      selectedPanchangam.panchangam.sunrise_local || "—",
                    ],
                    [
                      t.panchangam.sunset,
                      selectedPanchangam.panchangam.sunset_local || "—",
                    ],
                  ].map(([k, v]) => (
                    <div
                      key={k}
                      className="rounded-lg p-2.5"
                      style={{ border: "1px solid var(--border)" }}
                    >
                      <span
                        className="block text-xs"
                        style={{ color: "var(--text-secondary)" }}
                      >
                        {k}
                      </span>
                      <strong className="mt-0.5 block">{v}</strong>
                    </div>
                  ))}
                </div>
                <Link
                  href={`/panchangam?date=${selectedDate}`}
                  className="cosmic-btn mt-3 inline-flex w-full items-center justify-center text-sm font-semibold no-underline"
                >
                  {t.calendar.fullPanchangam} →
                </Link>
              </div>
            ) : (
              <StatusNotice
                tone="info"
                message={panchError || t.controls.loading}
              />
            )}
          </section>

          <section className="cosmic-card p-5">
            <div className="mb-2 flex items-center justify-between">
              <h2
                className="m-0 text-lg font-bold"
                style={{ color: "var(--accent-primary)" }}
              >
                {t.calendar.upcomingFestivals}
              </h2>
              <Link
                href="/festivals"
                className="text-xs no-underline"
                style={{ color: "var(--accent-primary)" }}
              >
                {tr("అన్నీ", "View all")}
              </Link>
            </div>
            {upcomingFestivals.length > 0 ? (
              <ul className="m-0 list-none space-y-2 p-0 text-sm">
                {upcomingFestivals.map((f) => (
                  <li
                    key={`${f.id}-${f.gregorian_date}`}
                    className="flex items-center justify-between rounded-lg p-2.5"
                    style={{ border: "1px solid var(--border)" }}
                  >
                    <div>
                      <div className="font-medium">
                        {lang === "te" ? f.te : f.en}
                      </div>
                      <div
                        className="text-xs"
                        style={{ color: "var(--text-secondary)" }}
                      >
                        {f.gregorian_date}
                      </div>
                    </div>
                    <span
                      className="text-xs font-semibold"
                      style={{ color: "var(--accent-primary)" }}
                    >
                      {f.days_until === 0
                        ? tr("ఈ రోజు", "Today")
                        : `${f.days_until}d`}
                    </span>
                  </li>
                ))}
              </ul>
            ) : (
              <p
                className="m-0 text-xs"
                style={{ color: "var(--text-secondary)" }}
              >
                {t.status.noDataFabricated}
              </p>
            )}
          </section>
          <section className="cosmic-card p-5">
            <div className="mb-2 flex items-center justify-between">
              <h2
                className="m-0 text-lg font-bold"
                style={{ color: "var(--accent-primary)" }}
              >
                {t.calendar.upcomingFamily}
              </h2>
              <Link
                href="/family"
                className="text-xs no-underline"
                style={{ color: "var(--accent-primary)" }}
              >
                {t.nav.family}
              </Link>
            </div>
            {!authToken ? (
              <p className="m-0 text-xs" style={{ color: "var(--text-secondary)" }}>
                <Link href="/family" style={{ color: "var(--accent-primary)" }}>
                  {t.family.signInRequired}
                </Link>
              </p>
            ) : familyEvents.length > 0 ? (
              <ul className="m-0 list-none space-y-2 p-0 text-sm">
                {familyEvents.slice(0, 4).map((ev, i) => (
                  <li
                    key={`${ev.member_id}-${ev.gregorian_date}-${i}`}
                    className="flex items-center justify-between rounded-lg p-2.5"
                    style={{ border: "1px solid var(--border)" }}
                  >
                    <div>
                      <div className="font-medium">
                        {lang === "te" ? ev.label_te : ev.label_en}
                      </div>
                      <div className="text-xs" style={{ color: "var(--text-secondary)" }}>
                        {ev.gregorian_date}
                      </div>
                    </div>
                    <span className="text-xs font-semibold" style={{ color: "var(--accent-primary)" }}>
                      {ev.days_remaining === 0 ? tr("ఈ రోజు", "Today") : `${ev.days_remaining}d`}
                    </span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="m-0 text-xs" style={{ color: "var(--text-secondary)" }}>
                {tr("కుటుంబ శుభదినాలు ఇంకా లేవు.", "No upcoming family events yet.")}
              </p>
            )}
          </section>
        </aside>
      </div>
    </div>
  );
}
