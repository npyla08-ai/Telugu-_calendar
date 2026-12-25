"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useApp } from "@/hooks/useAppContext";
import { api } from "@/lib/api";
import {
  buildWholeYearPrintableHtml,
  mergeMembersWithEvents,
} from "@/lib/printableCalendar";
import { LiveLunarClock } from "@/components/lunar-clock/LiveLunarClock";
import { StatusNotice } from "@/components/shared/StatusNotice";
import type {
  FamilyCalendarEvent,
  FamilyMember,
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
  const { lang, location, selectedDate, setSelectedDate, t, tr } = useApp();
  const initialDate = useMemo(() => {
    const parts = selectedDate.split("-").map(Number);
    return parts.length === 3
      ? { y: parts[0], m: parts[1] }
      : { y: new Date().getFullYear(), m: new Date().getMonth() + 1 };
  }, [selectedDate]);

  const [mode, setMode] = useState<"gregorian" | "telugu">("gregorian");
  const [viewYear, setViewYear] = useState<number>(initialDate.y);
  const [viewMonth, setViewMonth] = useState<number>(initialDate.m);
  const [exportYear, setExportYear] = useState<number>(initialDate.y);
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
  const [familyEvents, setFamilyEvents] = useState<FamilyCalendarEvent[]>([]);
  const [savedMembers, setSavedMembers] = useState<FamilyMember[]>([]);
  const [upcomingFamilyEvents, setUpcomingFamilyEvents] = useState<
    FamilyCalendarEvent[]
  >([]);

  const [calLoading, setCalLoading] = useState(false);
  const [downloadingYear, setDownloadingYear] = useState(false);
  const [printingYear, setPrintingYear] = useState(false);
  const [printScope, setPrintScope] = useState<"month" | "year">("month");
  const [wholeYearBundle, setWholeYearBundle] = useState<{
    year: number;
    months: GregorianCalendarResponse[];
    familyEvents: FamilyCalendarEvent[];
    familyMembers: FamilyMember[];
    festivals: FestivalsResponse["festivals"];
  } | null>(null);
  const [pendingYearPrint, setPendingYearPrint] = useState(false);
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
  }, [
    mode,
    viewYear,
    viewMonth,
    teluguMasam,
    teluguAdhika,
    location,
    t.status.backendUnavailable,
  ]);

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
    try {
      const params = new URLSearchParams(window.location.search);
      const qDate = params.get("date");
      if (qDate && /^\d{4}-\d{2}-\d{2}$/.test(qDate)) {
        const [qy, qm] = qDate.split("-").map(Number);
        setViewYear(qy);
        setViewMonth(qm);
        setSelectedDate(qDate);
      }
    } catch {
      // ignore
    }
  }, [setSelectedDate]);

  useEffect(() => {
    api
      .getFamilyEvents(location, viewYear)
      .then((res) => setFamilyEvents(res.events))
      .catch(() => setFamilyEvents([]));
  }, [location, viewYear]);

  useEffect(() => {
    api
      .getFamilyEvents(location)
      .then((res) => setUpcomingFamilyEvents(res.events))
      .catch(() => setUpcomingFamilyEvents([]));
    api
      .getFamily()
      .then((res) => setSavedMembers(res.members))
      .catch(() => setSavedMembers([]));
  }, [location]);

  const familyEventsByDate = useMemo(() => {
    const map = new Map<string, FamilyCalendarEvent[]>();
    for (const ev of familyEvents) {
      const list = map.get(ev.gregorian_date) || [];
      list.push(ev);
      map.set(ev.gregorian_date, list);
    }
    return map;
  }, [familyEvents]);

  const selectedDateFamilyEvents = useMemo(
    () => familyEventsByDate.get(selectedDate) || [],
    [familyEventsByDate, selectedDate]
  );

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

  const jumpToDate = (isoDate: string) => {
    const parts = isoDate.split("-").map(Number);
    if (parts.length === 3) {
      setMode("gregorian");
      setViewYear(parts[0]);
      setViewMonth(parts[1]);
      setSelectedDate(isoDate);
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

  const fetchWholeYearBundle = useCallback(
    async (targetYear: number) => {
      const clampedYear = Math.max(1850, Math.min(2150, targetYear));
      const [months, festRes, famRes, membersRes] = await Promise.all([
        Promise.all(
          Array.from({ length: 12 }, (_, idx) =>
            api.getGregorianCalendar(clampedYear, idx + 1, location)
          )
        ),
        api.getFestivals(clampedYear, location),
        api
          .getFamilyEvents(location, clampedYear)
          .catch(() => ({ events: [] as FamilyCalendarEvent[] })),
        api
          .getFamily()
          .catch(() => ({ members: [] as FamilyMember[] })),
      ]);
      return {
        year: clampedYear,
        months,
        familyEvents: famRes.events,
        familyMembers: membersRes.members,
        festivals: festRes.festivals,
      };
    },
    [location]
  );

  useEffect(() => {
    if (!pendingYearPrint || !wholeYearBundle) return;
    const raf = window.requestAnimationFrame(() => {
      window.print();
      setPendingYearPrint(false);
    });
    return () => window.cancelAnimationFrame(raf);
  }, [pendingYearPrint, wholeYearBundle]);

  useEffect(() => {
    const onAfterPrint = () => setPrintScope("month");
    window.addEventListener("afterprint", onAfterPrint);
    return () => window.removeEventListener("afterprint", onAfterPrint);
  }, []);

  const handlePrintMonth = () => {
    setPrintScope("month");
    window.requestAnimationFrame(() => window.print());
  };

  const handlePrintWholeYear = async () => {
    setPrintingYear(true);
    setCalError(null);
    try {
      const bundle = await fetchWholeYearBundle(exportYear);
      setWholeYearBundle(bundle);
      setPrintScope("year");
      setPendingYearPrint(true);
    } catch {
      setCalError(t.status.backendUnavailable);
    } finally {
      setPrintingYear(false);
    }
  };

  const handleDownloadWholeCalendar = async () => {
    setDownloadingYear(true);
    setCalError(null);
    try {
      const bundle = await fetchWholeYearBundle(exportYear);
      setWholeYearBundle(bundle);
      const htmlDoc = buildWholeYearPrintableHtml({
        year: bundle.year,
        months: bundle.months,
        familyEvents: bundle.familyEvents,
        familyMembers: bundle.familyMembers,
        festivals: bundle.festivals,
        location,
        lang,
      });
      const blob = new Blob([htmlDoc], { type: "text/html;charset=utf-8" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `telugu-kaalamaanam-${bundle.year}.html`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
    } catch {
      setCalError(t.status.backendUnavailable);
    } finally {
      setDownloadingYear(false);
    }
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

  const renderFamilyAvatar = (ev: FamilyCalendarEvent) =>
    ev.photo_data_url ? (
      <img
        src={ev.photo_data_url}
        alt={ev.member_name}
        className="h-6 w-6 shrink-0 rounded-full object-cover"
        style={{ border: "1.5px solid var(--accent-primary)" }}
      />
    ) : (
      <span
        className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-[10px] font-bold"
        style={{
          backgroundColor: "var(--accent-primary)",
          color: "var(--bg-main)",
        }}
      >
        {ev.member_name.slice(0, 1).toUpperCase()}
      </span>
    );

  const renderPassportBirthdaysLastPage = (
    yearLabel: number,
    membersList: FamilyMember[],
    eventsList: FamilyCalendarEvent[]
  ) => {
    const cards = mergeMembersWithEvents(membersList, eventsList, lang);
    if (cards.length === 0) return null;
    return (
      <section className="print-only print-avoid-break rounded-xl border border-slate-300 p-4">
        <div className="mb-3 flex items-baseline justify-between border-b border-slate-300 pb-2">
          <h2 className="m-0 text-lg font-bold">
            {tr(
              `సేవ్ చేసిన కుటుంబ జన్మదినాలు (${yearLabel})`,
              `Saved Family Birthdays (${yearLabel})`
            )}
          </h2>
          <span className="text-xs">
            {lang === "te" && location.city_te
              ? location.city_te
              : location.city}
          </span>
        </div>
        <div className="grid grid-cols-3 gap-3 text-xs">
          {cards.map((mc) => (
            <div
              key={`pp-${mc.member_id}`}
              className="print-avoid-break flex items-start gap-3 rounded-lg border border-slate-300 p-2.5"
            >
              {mc.photo_data_url ? (
                <img
                  src={mc.photo_data_url}
                  alt={mc.name}
                  className="print-passport-photo"
                />
              ) : (
                <div className="print-passport-photo flex items-center justify-center bg-amber-50 text-2xl font-bold text-amber-800">
                  {mc.name.slice(0, 1).toUpperCase()}
                </div>
              )}
              <div className="space-y-0.5 leading-snug">
                <div className="text-sm font-bold text-amber-900">
                  {mc.name}
                </div>
                <div className="text-[11px] text-slate-600">
                  {mc.relationship}
                  {mc.birth_city ? ` · ${mc.birth_city}` : ""}
                </div>
                <div>
                  <strong>{tr("పుట్టిన తేదీ:", "Birth Date:")}</strong>{" "}
                  {mc.birth_date}
                </div>
                {mc.gregorian_birthday_in_year && (
                  <div>
                    <strong>{yearLabel}:</strong>{" "}
                    {mc.gregorian_birthday_in_year}
                  </div>
                )}
                {mc.telugu_birthday_in_year && (
                  <div>
                    <strong>{tr("తెలుగు జన్మదినం:", "Telugu:")}</strong>{" "}
                    {mc.telugu_birthday_in_year}
                  </div>
                )}
                {mc.telugu_info && (
                  <div className="text-[10.5px] text-slate-600">
                    {mc.telugu_info}
                  </div>
                )}
              </div>
            </div>
          ))}
        </div>
      </section>
    );
  };

  return (
    <div className="space-y-4">
      {/* Telugu Year Banner (hidden during print so calendar pages start cleanly without cutting) */}
      <section className="no-print cosmic-hero p-5 md:p-6">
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

          <div className="no-print flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handlePrintMonth}
              className="cosmic-btn text-xs font-medium"
              title={tr(
                "ప్రస్తుత మాసం ప్రింట్ / PDF",
                "Print current month only (skips Live Clock, Panchangam & Converter)"
              )}
            >
              🖨 {tr("ఈ నెల ప్రింట్", "Print Month")}
            </button>
            <div
              className="flex flex-wrap items-center gap-1.5 rounded-lg px-2 py-1"
              style={{
                backgroundColor: "var(--bg-main)",
                border: "1px solid var(--border)",
              }}
            >
              <label
                htmlFor="export-year-input"
                className="text-xs font-medium"
                style={{ color: "var(--text-secondary)" }}
              >
                {tr("సంవత్సరం:", "Year:")}
              </label>
              <input
                id="export-year-input"
                type="number"
                aria-label={tr("ప్రింట్ / డౌన్‌లోడ్ సంవత్సరం", "Print or download year")}
                min={1850}
                max={2150}
                value={exportYear}
                onChange={(e) => setExportYear(Number(e.target.value))}
                className="cosmic-input w-20 py-1 text-xs"
                style={{ minHeight: "36px" }}
              />
              <button
                type="button"
                onClick={handlePrintWholeYear}
                disabled={printingYear || exportYear < 1850 || exportYear > 2150}
                className="cosmic-btn text-xs font-medium"
                style={{ minHeight: "36px", padding: "6px 10px" }}
                title={tr(
                  "ఎంచుకున్న సంవత్సరం మొత్తం 12 నెలలు + కుటుంబ జన్మదినాలు ప్రింట్ / PDF",
                  "Print all 12 months + saved birthdays & festivals for this year"
                )}
              >
                🖨{" "}
                {printingYear
                  ? t.controls.loading
                  : tr(`ప్రింట్ (${exportYear})`, `Print (${exportYear})`)}
              </button>
              <button
                type="button"
                onClick={handleDownloadWholeCalendar}
                disabled={downloadingYear || exportYear < 1850 || exportYear > 2150}
                className="cosmic-btn text-xs font-medium"
                style={{ minHeight: "36px", padding: "6px 10px" }}
                title={tr(
                  "ఎంచుకున్న సంవత్సరం మొత్తం 12 నెలల క్యాలెండర్ + కుటుంబ జన్మదినాలు డౌన్‌లోడ్",
                  "Download full 12-month calendar + saved birthdays & photos for this year"
                )}
              >
                ⬇{" "}
                {downloadingYear
                  ? t.controls.loading
                  : tr(`డౌన్‌లోడ్ (${exportYear})`, `Download (${exportYear})`)}
              </button>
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
        </div>
      </section>

      {/* Main grid: desktop 2 columns, collapses to full width when printing */}
      <div
        className={`print-flow-block grid grid-cols-1 gap-4 lg:grid-cols-[minmax(0,2fr)_minmax(300px,1fr)] print:grid-cols-1 ${
          printScope === "year" ? "no-print" : ""
        }`}
      >
        {/* Left/Main Calendar Column */}
        <section
          className={`print-avoid-break cosmic-card p-4 md:p-5 ${
            savedMembers.length > 0 || familyEvents.length > 0
              ? "print-page-break"
              : ""
          }`}
        >
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <div className="print-only text-xs font-semibold">
              {yearBannerTitle} ·{" "}
              {lang === "te" && location.city_te
                ? location.city_te
                : location.city}
            </div>
            <div className="no-print flex items-center gap-2">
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
                  className="no-print cosmic-input w-auto text-sm"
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
                  className="no-print cosmic-input w-24 text-sm"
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
                <label className="no-print flex min-h-[44px] items-center gap-2 text-xs">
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
                  className="no-print cosmic-input w-24 text-sm"
                />
              </div>
            )}
          </div>

          {calError && (
            <div className="no-print mb-3">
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
                  ? gregData.cells.map((cell, idx) => {
                      if (!cell.in_current_month) {
                        return (
                          <div key={`blank-${idx}`} className="min-h-[88px]" />
                        );
                      }
                      const dayFamEvents =
                        familyEventsByDate.get(cell.gregorian_date) || [];
                      return (
                        <button
                          key={cell.gregorian_date}
                          type="button"
                          onClick={() => setSelectedDate(cell.gregorian_date)}
                          className="print-month-cell flex min-h-[88px] flex-col justify-between gap-1 rounded-xl px-2 pt-2 pb-2.5 text-left transition-colors"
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
                          <div className="flex w-full items-start justify-between gap-1">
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
                            <div className="flex items-center gap-1">
                              {dayFamEvents
                                .filter((fe) => Boolean(fe.photo_data_url))
                                .slice(0, 2)
                                .map((fe, fidx) => (
                                  <span
                                    key={`top-av-${fe.member_id}-${fidx}`}
                                    title={lang === "te" ? fe.label_te : fe.label_en}
                                  >
                                    {renderFamilyAvatar(fe)}
                                  </span>
                                ))}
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
                          </div>

                          <div className="space-y-1">
                            {dayFamEvents.slice(0, 2).map((fe, fidx) => (
                              <div
                                key={`${fe.member_id}-${fidx}`}
                                className="truncate rounded-md px-1.5 py-0.5 text-[10px] font-semibold"
                                style={{
                                  backgroundColor: "var(--accent-soft)",
                                  color: "var(--accent-primary)",
                                }}
                                title={lang === "te" ? fe.label_te : fe.label_en}
                              >
                                🎂 {fe.member_name}
                              </div>
                            ))}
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
                          </div>
                        </button>
                      );
                    })
                  : fallbackCells.map((cell, idx) =>
                      cell === null ? (
                        <div key={`fb-blank-${idx}`} className="min-h-[88px]" />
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
                          <span className="text-lg font-semibold leading-snug">
                            {cell.day}
                          </span>
                          <span
                            className="text-[11px] leading-[1.5]"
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
                  {teluguData.days.length} {tr("రోజులు", "days")})
                </span>
              </div>
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 md:grid-cols-5">
                {teluguData.days.map((d) => {
                  const dayFamEvents =
                    familyEventsByDate.get(d.gregorian_date) || [];
                  return (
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
                      {dayFamEvents.slice(0, 2).map((fe, fidx) => (
                        <div
                          key={`${fe.member_id}-${fidx}`}
                          className="flex items-center gap-1 text-[10px] font-medium"
                          style={{ color: "var(--accent-primary)" }}
                        >
                          {fe.photo_data_url ? renderFamilyAvatar(fe) : <span>🎂</span>}
                          <span className="truncate">{fe.member_name}</span>
                        </div>
                      ))}
                      <div
                        className="text-[11px] leading-[1.45]"
                        style={{ color: "var(--text-secondary)" }}
                      >
                        {lang === "te" ? d.paksham.te : d.paksham.en}
                      </div>
                    </button>
                  );
                })}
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

        {/* Right Contextual Column (hidden when printing calendar) */}
        <aside className="no-print space-y-4">
          {selectedDateFamilyEvents.length > 0 && (
            <section className="cosmic-card p-4">
              <h2
                className="mt-0 mb-2 text-base font-bold"
                style={{ color: "var(--accent-primary)" }}
              >
                {tr("ఈ రోజు కుటుంబ శుభదినాలు", "Family Celebrations on Date")}
              </h2>
              <ul className="m-0 list-none space-y-2 p-0 text-sm">
                {selectedDateFamilyEvents.map((ev, i) => (
                  <li
                    key={`${ev.member_id}-${i}`}
                    className="flex items-center gap-3 rounded-lg p-2"
                    style={{ border: "1px solid var(--border)" }}
                  >
                    {ev.photo_data_url ? (
                      <img
                        src={ev.photo_data_url}
                        alt={ev.member_name}
                        className="h-10 w-10 rounded-full object-cover"
                        style={{ border: "1.5px solid var(--accent-primary)" }}
                      />
                    ) : (
                      <span
                        className="flex h-10 w-10 items-center justify-center rounded-full font-bold"
                        style={{
                          backgroundColor: "var(--accent-soft)",
                          color: "var(--accent-primary)",
                        }}
                      >
                        {ev.member_name.slice(0, 1).toUpperCase()}
                      </span>
                    )}
                    <div>
                      <div className="font-semibold">
                        {lang === "te" ? ev.label_te : ev.label_en}
                      </div>
                      <div
                        className="text-xs"
                        style={{ color: "var(--text-secondary)" }}
                      >
                        {lang === "te" ? ev.telugu_info_te : ev.telugu_info_en}
                      </div>
                    </div>
                  </li>
                ))}
              </ul>
            </section>
          )}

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
            {upcomingFamilyEvents.length > 0 ? (
              <ul className="m-0 list-none space-y-2 p-0 text-sm">
                {upcomingFamilyEvents.slice(0, 6).map((ev, i) => (
                  <li key={`${ev.member_id}-${ev.gregorian_date}-${i}`}>
                    <button
                      type="button"
                      onClick={() => jumpToDate(ev.gregorian_date)}
                      className="flex w-full items-center justify-between gap-2 rounded-lg p-2.5 text-left transition-colors"
                      style={{
                        border: "1px solid var(--border)",
                        backgroundColor: "transparent",
                      }}
                    >
                      <div className="flex items-center gap-2.5">
                        {ev.photo_data_url ? (
                          <img
                            src={ev.photo_data_url}
                            alt={ev.member_name}
                            className="h-8 w-8 shrink-0 rounded-full object-cover"
                          />
                        ) : (
                          <span
                            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-xs font-bold"
                            style={{
                              backgroundColor: "var(--accent-soft)",
                              color: "var(--accent-primary)",
                            }}
                          >
                            🎂
                          </span>
                        )}
                        <div>
                          <div className="font-medium">
                            {lang === "te" ? ev.label_te : ev.label_en}
                          </div>
                          <div
                            className="text-xs"
                            style={{ color: "var(--text-secondary)" }}
                          >
                            {ev.gregorian_date} ·{" "}
                            {tr("క్యాలెండర్‌లో చూడండి →", "Jump to month →")}
                          </div>
                        </div>
                      </div>
                      <span
                        className="text-xs font-semibold"
                        style={{ color: "var(--accent-primary)" }}
                      >
                        {ev.days_remaining === 0
                          ? tr("ఈ రోజు", "Today")
                          : `${ev.days_remaining}d`}
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="m-0 text-xs" style={{ color: "var(--text-secondary)" }}>
                <Link href="/family" style={{ color: "var(--accent-primary)" }}>
                  {tr(
                    "కుటుంబ జన్మదినాలు జోడించండి →",
                    "Add family birthdays in My Family →"
                  )}
                </Link>
              </p>
            )}
          </section>
        </aside>
      </div>

      {/* Print-only Last Page for Single Month Print: Saved Birthdays with Passport-Size Photos */}
      {printScope === "month" &&
        renderPassportBirthdaysLastPage(viewYear, savedMembers, familyEvents)}

      {/* Print-all (12 months) container rendered when Print Year is triggered */}
      {printScope === "year" && wholeYearBundle && (
        <div className="print-only">
          {wholeYearBundle.months.map((m, mIdx) => {
            const hasAfterMonths =
              wholeYearBundle.festivals.length > 0 ||
              wholeYearBundle.familyMembers.length > 0 ||
              wholeYearBundle.familyEvents.length > 0;
            const shouldBreak =
              mIdx < wholeYearBundle.months.length - 1 || hasAfterMonths;
            return (
              <section
                key={`py-month-${m.year}-${m.month}`}
                className={`print-avoid-break rounded-xl border border-slate-300 p-3 ${
                  shouldBreak ? "print-page-break" : ""
                }`}
              >
                <div className="mb-1.5 flex items-baseline justify-between">
                  <div>
                    <h2 className="m-0 text-base font-bold">
                      {lang === "te"
                        ? `${m.month_name.te} ${m.year}`
                        : `${m.month_name.en} ${m.year}`}
                    </h2>
                    <span className="text-[10.5px]">
                      {lang === "te" && location.city_te
                        ? location.city_te
                        : location.city}{" "}
                      ({location.timezone})
                    </span>
                  </div>
                  <span className="text-[11px]">
                    {lang === "te"
                      ? m.samvatsaram_summary.te
                      : m.samvatsaram_summary.en}{" "}
                    · {m.masam_summary}
                  </span>
                </div>
                <div className="grid grid-cols-7 gap-1 text-center text-[11px] font-bold">
                  {t.calendar.weekdays.map((wd) => (
                    <div key={wd} className="border-b border-slate-300 py-0.5">
                      {wd}
                    </div>
                  ))}
                </div>
                <div className="mt-1 grid grid-cols-7 gap-1">
                  {m.cells.map((cell, cidx) => {
                    if (!cell.in_current_month) {
                      return (
                        <div
                          key={`py-blank-${m.month}-${cidx}`}
                          className="min-h-[68px]"
                        />
                      );
                    }
                    const dayFam = wholeYearBundle.familyEvents.filter(
                      (fe) => fe.gregorian_date === cell.gregorian_date
                    );
                    return (
                      <div
                        key={`py-cell-${cell.gregorian_date}`}
                        className="flex min-h-[68px] flex-col justify-between rounded-md border border-slate-300 p-1"
                      >
                        <div className="flex items-start justify-between">
                          <span className="text-xs font-bold">{cell.day}</span>
                          <span className="text-[10px]">
                            {cell.lunar_phase_marker === "POURNAMI"
                              ? "🌕"
                              : cell.lunar_phase_marker === "AMAVASYA"
                              ? "🌑"
                              : ""}
                          </span>
                        </div>
                        <div className="space-y-0.5">
                          {cell.festivals.map((f) => (
                            <div
                              key={f.id}
                              className="text-[9px] font-semibold leading-tight"
                            >
                              ✧ {lang === "te" ? f.te : f.en}
                            </div>
                          ))}
                          {dayFam.map((fe, fidx) => (
                            <div
                              key={`${fe.member_id}-${fidx}`}
                              className="flex items-center gap-1 rounded-full border border-amber-600 px-1 py-0.5 text-[9px] font-semibold"
                            >
                              {fe.photo_data_url ? (
                                <img
                                  src={fe.photo_data_url}
                                  alt={fe.member_name}
                                  className="h-3.5 w-3.5 shrink-0 rounded-full object-cover"
                                />
                              ) : (
                                <span>🎂</span>
                              )}
                              <span className="truncate">{fe.member_name}</span>
                            </div>
                          ))}
                          <div className="text-[9.5px] leading-[1.35]">
                            {cell.sunrise_tithi
                              ? lang === "te"
                                ? cell.sunrise_tithi.te
                                : cell.sunrise_tithi.en
                              : "—"}
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </section>
            );
          })}

          {wholeYearBundle.festivals.length > 0 && (
            <section
              className={`print-avoid-break rounded-xl border border-slate-300 p-4 ${
                wholeYearBundle.familyMembers.length > 0 ||
                wholeYearBundle.familyEvents.length > 0
                  ? "print-page-break"
                  : ""
              }`}
            >
              <h2 className="m-0 mb-2 text-base font-bold">
                {tr(
                  `పండుగలు & వ్రతాలు (${wholeYearBundle.year})`,
                  `Festivals & Vrathams (${wholeYearBundle.year})`
                )}
              </h2>
              <div className="grid grid-cols-3 gap-x-4 gap-y-1 text-[11px]">
                {wholeYearBundle.festivals.map((f) => (
                  <div key={`py-fest-${f.id}-${f.gregorian_date}`}>
                    <strong>{f.gregorian_date}</strong> —{" "}
                    {lang === "te" ? f.te : f.en}
                  </div>
                ))}
              </div>
            </section>
          )}

          {renderPassportBirthdaysLastPage(
            wholeYearBundle.year,
            wholeYearBundle.familyMembers,
            wholeYearBundle.familyEvents
          )}
        </div>
      )}
    </div>
  );
}
