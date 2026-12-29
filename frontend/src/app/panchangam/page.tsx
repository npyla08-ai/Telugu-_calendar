"use client";

import React, { useCallback, useEffect, useState } from "react";
import { useApp } from "@/hooks/useAppContext";
import { api } from "@/lib/api";
import {
  formatAnyLocalTimesTo12h,
  formatDateDDMMYYYY,
  formatTime12h,
} from "@/lib/timeFormat";
import { DateDDMMYYYYInput } from "@/components/forms/DateDDMMYYYYInput";
import { StatusNotice } from "@/components/shared/StatusNotice";
import type {
  PanchangamResponse,
  TimeWindow,
  TransitionWindow,
} from "@/types/calendar";

function shiftIsoDate(isoDate: string, deltaDays: number): string {
  const parts = isoDate.split("-").map(Number);
  if (parts.length !== 3) return isoDate;
  const d = new Date(Date.UTC(parts[0], parts[1] - 1, parts[2] + deltaDays));
  return d.toISOString().slice(0, 10);
}

function todayIsoLocal(): string {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(
    2,
    "0"
  )}-${String(now.getDate()).padStart(2, "0")}`;
}

export default function PanchangamPage() {
  const { lang, location, selectedDate, setSelectedDate, t, tr } = useApp();
  const [data, setData] = useState<PanchangamResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [activeTable, setActiveTable] = useState<"hora" | "gowri">("hora");

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await api.getPanchangam(selectedDate, location);
      setData(res);
    } catch {
      setData(null);
      setError(t.status.backendUnavailable);
    } finally {
      setLoading(false);
    }
  }, [selectedDate, location, t.status.backendUnavailable]);

  useEffect(() => {
    load();
  }, [load]);

  const p = data?.panchangam;

  const auspiciousTimings: TimeWindow[] = p
    ? [
        p.timings.abhijit_muhurtham,
        p.timings.brahma_muhurtham,
        p.timings.pradosha_kalam,
        p.timings.nishita_muhurtham,
        ...p.timings.amrita_ghadiyalu,
      ].filter((x): x is TimeWindow => Boolean(x))
    : [];

  const inauspiciousTimings: TimeWindow[] = p
    ? [
        p.timings.rahu_kalam,
        p.timings.yamagandam,
        p.timings.gulika_kalam,
        ...p.timings.durmuhurtham,
        ...p.timings.varjyam,
      ].filter((x): x is TimeWindow => Boolean(x))
    : [];

  const renderTransitions = (title: string, items: TransitionWindow[]) => (
    <div
      className="rounded-xl p-4"
      style={{ border: "1px solid var(--border)", backgroundColor: "var(--bg-main)" }}
    >
      <h3
        className="mt-0 mb-2 text-base font-semibold"
        style={{ color: "var(--accent-primary)" }}
      >
        {title}
      </h3>
      <ul className="m-0 list-none space-y-2 p-0 text-sm">
        {items.map((w, i) => (
          <li
            key={`${w.item.id}-${i}`}
            className="flex flex-wrap items-center justify-between gap-2 border-b pb-1.5 last:border-b-0"
            style={{ borderColor: "var(--border)" }}
          >
            <span className="font-medium">
              {lang === "te" ? w.item.te : w.item.en}
              {w.pada ? ` (${tr("పాదం", "Pada")} ${w.pada})` : ""}
            </span>
            <span
              className="text-xs tabular-nums"
              style={{ color: "var(--text-secondary)" }}
            >
              {formatAnyLocalTimesTo12h(w.start_local)} →{" "}
              {formatAnyLocalTimesTo12h(w.end_local)}
            </span>
          </li>
        ))}
      </ul>
    </div>
  );

  const renderSlotList = (title: string, slots: TimeWindow[]) => (
    <div
      className="rounded-xl p-4"
      style={{ border: "1px solid var(--border)", backgroundColor: "var(--bg-main)" }}
    >
      <h3
        className="mt-0 mb-2.5 text-sm font-bold"
        style={{ color: "var(--accent-primary)" }}
      >
        {title}
      </h3>
      <ul className="m-0 list-none space-y-1.5 p-0 text-xs sm:text-sm">
        {slots.map((slot, idx) => (
          <li
            key={`${slot.name.id}-${idx}`}
            className="flex items-center justify-between gap-2 rounded-lg px-2.5 py-1.5"
            style={{
              backgroundColor: "var(--bg-card)",
              borderLeft: `3px solid ${
                slot.is_auspicious
                  ? "var(--status-success)"
                  : "var(--status-warning)"
              }`,
            }}
          >
            <span className="font-medium">
              {lang === "te" ? slot.name.te : slot.name.en}
            </span>
            <span className="tabular-nums" style={{ color: "var(--text-secondary)" }}>
              {formatAnyLocalTimesTo12h(slot.start_local)} –{" "}
              {formatAnyLocalTimesTo12h(slot.end_local)}
            </span>
          </li>
        ))}
      </ul>
    </div>
  );

  return (
    <div className="space-y-4">
      <section className="cosmic-hero p-5 md:p-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1
              className="m-0 text-2xl font-bold md:text-[30px]"
              style={{ color: "var(--accent-primary)" }}
            >
              {t.panchangam.title}
            </h1>
            <p
              className="mt-1 mb-0 text-sm"
              style={{ color: "var(--text-secondary)" }}
            >
              {t.panchangam.subtitle} · {formatDateDDMMYYYY(selectedDate)} ·{" "}
              {lang === "te" && location.city_te
                ? location.city_te
                : location.city}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setSelectedDate(shiftIsoDate(selectedDate, -1))}
              className="cosmic-btn px-3 text-xs font-medium"
            >
              « {tr("మునుపటి రోజు", "Prev Day")}
            </button>
            <button
              type="button"
              onClick={() => setSelectedDate(todayIsoLocal())}
              className="cosmic-btn px-3 text-xs font-medium"
            >
              {t.controls.today}
            </button>
            <button
              type="button"
              onClick={() => setSelectedDate(shiftIsoDate(selectedDate, 1))}
              className="cosmic-btn px-3 text-xs font-medium"
            >
              {tr("తరువాతి రోజు", "Next Day")} »
            </button>
            <label htmlFor="panchangam-date" className="sr-only">
              {tr("తేదీ", "Date")}
            </label>
            <DateDDMMYYYYInput
              id="panchangam-date"
              required
              value={selectedDate}
              onChange={setSelectedDate}
              className="w-[175px]"
            />
          </div>
        </div>
      </section>

      {loading && (
        <div className="cosmic-card p-6 text-center text-sm">
          {t.controls.loading}
        </div>
      )}

      {error && (
        <StatusNotice
          tone="error"
          message={error}
          actionLabel={t.controls.retry}
          onAction={load}
        />
      )}

      {p && (
        <>
          <section className="cosmic-card p-5">
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
              {[
                [t.panchangam.samvatsaram, lang === "te" ? p.samvatsaram.te : p.samvatsaram.en],
                [t.panchangam.shakaYear, String(p.shaka_year)],
                [
                  t.panchangam.masam,
                  `${p.is_adhika_masam ? `${t.calendar.adhika} ` : ""}${
                    lang === "te" ? p.masam.te : p.masam.en
                  }`,
                ],
                [t.panchangam.paksham, lang === "te" ? p.paksham.te : p.paksham.en],
                [t.panchangam.ruthuvu, lang === "te" ? p.ruthuvu.te : p.ruthuvu.en],
                [t.panchangam.ayanam, lang === "te" ? p.ayanam.te : p.ayanam.en],
                [
                  tr("చంద్రరాశి", "Chandra Rashi"),
                  p.sunrise_rashi
                    ? lang === "te"
                      ? p.sunrise_rashi.te
                      : p.sunrise_rashi.en
                    : "—",
                ],
                [
                  tr("చంద్రాష్టమం", "Chandrashtamam"),
                  p.chandrashtama_rashi
                    ? lang === "te"
                      ? p.chandrashtama_rashi.te
                      : p.chandrashtama_rashi.en
                    : "—",
                ],
              ].map(([k, v]) => (
                <div
                  key={k}
                  className="rounded-xl p-3"
                  style={{ border: "1px solid var(--border)" }}
                >
                  <span
                    className="block text-xs"
                    style={{ color: "var(--text-secondary)" }}
                  >
                    {k}
                  </span>
                  <strong className="mt-1 block text-sm">{v}</strong>
                </div>
              ))}
            </div>
          </section>

          <section className="cosmic-card p-5">
            <h2
              className="mt-0 mb-3 text-lg font-bold"
              style={{ color: "var(--accent-primary)" }}
            >
              {t.panchangam.atSunrise}
            </h2>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
              {[
                [t.panchangam.vara, lang === "te" ? p.weekday.te : p.weekday.en],
                [t.panchangam.tithi, lang === "te" ? p.sunrise_tithi.te : p.sunrise_tithi.en],
                [
                  t.panchangam.nakshatra,
                  `${
                    lang === "te"
                      ? p.sunrise_nakshatra.te
                      : p.sunrise_nakshatra.en
                  } (${tr("పాదం", "Pada")} ${p.sunrise_nakshatra_pada})`,
                ],
                [t.panchangam.yoga, lang === "te" ? p.sunrise_yoga.te : p.sunrise_yoga.en],
                [t.panchangam.karana, lang === "te" ? p.sunrise_karana.te : p.sunrise_karana.en],
              ].map(([k, v]) => (
                <div
                  key={k}
                  className="rounded-xl p-3"
                  style={{ border: "1px solid var(--border)" }}
                >
                  <span
                    className="block text-xs"
                    style={{ color: "var(--text-secondary)" }}
                  >
                    {k}
                  </span>
                  <strong className="mt-1 block text-sm">{v}</strong>
                </div>
              ))}
            </div>

            {p.current_tithi && (
              <div
                className="mt-4 rounded-xl p-3 text-sm"
                style={{
                  backgroundColor: "var(--accent-soft)",
                  border: "1px solid var(--accent-primary)",
                }}
              >
                <strong style={{ color: "var(--accent-primary)" }}>
                  {t.panchangam.atCurrent}:{" "}
                </strong>
                <span>
                  {lang === "te" ? p.current_tithi.te : p.current_tithi.en} ·{" "}
                  {p.current_nakshatra
                    ? lang === "te"
                      ? p.current_nakshatra.te
                      : p.current_nakshatra.en
                    : ""}
                  {p.current_rashi
                    ? ` · ${tr("రాశి:", "Rashi:")} ${
                        lang === "te" ? p.current_rashi.te : p.current_rashi.en
                      }`
                    : ""}
                </span>
              </div>
            )}
          </section>

          <section className="cosmic-card p-5">
            <h2
              className="mt-0 mb-3 text-lg font-bold"
              style={{ color: "var(--accent-primary)" }}
            >
              {tr("సూర్య చంద్ర సమయాలు", "Sun & Moon Rise/Set")}
            </h2>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              {[
                [t.panchangam.sunrise, formatTime12h(p.sunrise_local) || "—"],
                [t.panchangam.sunset, formatTime12h(p.sunset_local) || "—"],
                [t.panchangam.moonrise, formatTime12h(p.moonrise_local) || "—"],
                [t.panchangam.moonset, formatTime12h(p.moonset_local) || "—"],
              ].map(([k, v]) => (
                <div
                  key={k}
                  className="rounded-xl p-3"
                  style={{ border: "1px solid var(--border)" }}
                >
                  <span
                    className="block text-xs"
                    style={{ color: "var(--text-secondary)" }}
                  >
                    {k}
                  </span>
                  <strong className="mt-1 block tabular-nums">{v}</strong>
                </div>
              ))}
            </div>
          </section>

          <section className="cosmic-card space-y-4 p-5">
            <h2
              className="m-0 text-lg font-bold"
              style={{ color: "var(--accent-primary)" }}
            >
              {t.panchangam.timings}
            </h2>
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              <div
                className="rounded-xl p-4"
                style={{
                  border: "1px solid var(--border)",
                  backgroundColor: "var(--bg-main)",
                }}
              >
                <h3
                  className="mt-0 mb-3 text-base font-bold"
                  style={{ color: "var(--status-success)" }}
                >
                  ✦ {tr("శుభ సమయాలు", "Auspicious Timings")}
                </h3>
                <div className="space-y-2">
                  {auspiciousTimings.map((win, idx) => (
                    <div
                      key={`good-${win.name.id}-${idx}`}
                      className="flex flex-wrap items-center justify-between gap-2 rounded-lg p-2.5 text-sm"
                      style={{
                        backgroundColor: "var(--bg-card)",
                        borderLeft: "4px solid var(--status-success)",
                      }}
                    >
                      <span className="font-medium">
                        {lang === "te" ? win.name.te : win.name.en}
                      </span>
                      <strong className="tabular-nums text-xs sm:text-sm">
                        {formatAnyLocalTimesTo12h(win.start_local)} –{" "}
                        {formatAnyLocalTimesTo12h(win.end_local)}
                      </strong>
                    </div>
                  ))}
                </div>
              </div>

              <div
                className="rounded-xl p-4"
                style={{
                  border: "1px solid var(--border)",
                  backgroundColor: "var(--bg-main)",
                }}
              >
                <h3
                  className="mt-0 mb-3 text-base font-bold"
                  style={{ color: "var(--status-warning)" }}
                >
                  ⚠ {tr("అశుభ సమయాలు", "Inauspicious Timings")}
                </h3>
                <div className="space-y-2">
                  {inauspiciousTimings.map((win, idx) => (
                    <div
                      key={`bad-${win.name.id}-${idx}`}
                      className="flex flex-wrap items-center justify-between gap-2 rounded-lg p-2.5 text-sm"
                      style={{
                        backgroundColor: "var(--bg-card)",
                        borderLeft: "4px solid var(--status-warning)",
                      }}
                    >
                      <span className="font-medium">
                        {lang === "te" ? win.name.te : win.name.en}
                      </span>
                      <strong className="tabular-nums text-xs sm:text-sm">
                        {formatAnyLocalTimesTo12h(win.start_local)} –{" "}
                        {formatAnyLocalTimesTo12h(win.end_local)}
                      </strong>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </section>

          <section className="cosmic-card p-5">
            <h2
              className="mt-0 mb-3 text-lg font-bold"
              style={{ color: "var(--accent-primary)" }}
            >
              {t.panchangam.transitions}
            </h2>
            <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
              {renderTransitions(t.panchangam.tithi, p.tithi_transitions)}
              {renderTransitions(t.panchangam.nakshatra, p.nakshatra_transitions)}
              {renderTransitions(t.panchangam.yoga, p.yoga_transitions)}
              {renderTransitions(t.panchangam.karana, p.karana_transitions)}
            </div>
          </section>

          {((p.hora_day && p.hora_day.length > 0) ||
            (p.gowri_day && p.gowri_day.length > 0)) && (
            <section className="cosmic-card space-y-4 p-5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2
                  className="m-0 text-lg font-bold"
                  style={{ color: "var(--accent-primary)" }}
                >
                  {tr("హోర & గౌరీ పంచాంగం", "Planetary Hora & Gowri Panchangam")}
                </h2>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => setActiveTable("hora")}
                    className="cosmic-btn px-3 py-1.5 text-xs font-semibold"
                    style={{
                      backgroundColor:
                        activeTable === "hora"
                          ? "var(--accent-soft)"
                          : "var(--bg-card)",
                      borderColor:
                        activeTable === "hora"
                          ? "var(--accent-primary)"
                          : "var(--border)",
                      color:
                        activeTable === "hora"
                          ? "var(--accent-primary)"
                          : "var(--text-primary)",
                    }}
                  >
                    {tr("హోర పట్టిక", "Hora Table")}
                  </button>
                  <button
                    type="button"
                    onClick={() => setActiveTable("gowri")}
                    className="cosmic-btn px-3 py-1.5 text-xs font-semibold"
                    style={{
                      backgroundColor:
                        activeTable === "gowri"
                          ? "var(--accent-soft)"
                          : "var(--bg-card)",
                      borderColor:
                        activeTable === "gowri"
                          ? "var(--accent-primary)"
                          : "var(--border)",
                      color:
                        activeTable === "gowri"
                          ? "var(--accent-primary)"
                          : "var(--text-primary)",
                    }}
                  >
                    {tr("గౌరీ పంచాంగం", "Gowri Panchangam")}
                  </button>
                </div>
              </div>

              {activeTable === "hora" ? (
                <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                  {renderSlotList(tr("పగటి హోర (12 భాగాలు)", "Daytime Hora"), p.hora_day || [])}
                  {renderSlotList(tr("రాత్రి హోర (12 భాగాలు)", "Nighttime Hora"), p.hora_night || [])}
                </div>
              ) : (
                <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                  {renderSlotList(tr("పగటి గౌరీ పంచాంగం (8 భాగాలు)", "Daytime Gowri"), p.gowri_day || [])}
                  {renderSlotList(tr("రాత్రి గౌరీ పంచాంగం (8 భాగాలు)", "Nighttime Gowri"), p.gowri_night || [])}
                </div>
              )}
            </section>
          )}

          <section className="cosmic-card p-5">
            <h2
              className="mt-0 mb-3 text-lg font-bold"
              style={{ color: "var(--accent-primary)" }}
            >
              {tr("పంచాంగం గురించి తెలుసుకోండి", "About Daily Panchangam")}
            </h2>
            <div className="grid grid-cols-1 gap-3 md:grid-cols-2 text-sm">
              <div
                className="rounded-xl p-3.5"
                style={{ border: "1px solid var(--border)" }}
              >
                <strong style={{ color: "var(--accent-primary)" }}>
                  {tr("పంచాంగం (ఐదు అంగాలు)", "Five Limbs of Panchangam")}
                </strong>
                <p className="mt-1 mb-0 text-xs leading-relaxed" style={{ color: "var(--text-secondary)" }}>
                  {tr(
                    "తిథి, వారం, నక్షత్రం, యోగం, కరణం అనే ఐదు ఖగోళ అంశాలతో పంచాంగం రూపొందుతుంది. ఇవన్నీ మీ ఎంపిక చేసుకున్న నగరం యొక్క సూర్యోదయ మరియు NASA JPL DE440s గ్రహ గణనలపై ఆధారపడి ఉంటాయి.",
                    "Panchangam combines five astronomical limbs — Tithi, Vara, Nakshatra, Yoga, and Karana — calculated dynamically for your selected location using NASA JPL DE440s and Lahiri Ayanamsa."
                  )}
                </p>
              </div>
              <div
                className="rounded-xl p-3.5"
                style={{ border: "1px solid var(--border)" }}
              >
                <strong style={{ color: "var(--accent-primary)" }}>
                  {tr("శుభ & అశుభ కాలాలు", "Auspicious & Inauspicious Windows")}
                </strong>
                <p className="mt-1 mb-0 text-xs leading-relaxed" style={{ color: "var(--text-secondary)" }}>
                  {tr(
                    "అభిజిత్ ముహూర్తం, అమృత ఘడియలు, బ్రహ్మ ముహూర్తం శుభ సమయాలుగాను; రాహుకాలం, యమగండం, దుర్ముహూర్తం, వర్జ్యం అప్రమత్తంగా ఉండవలసిన సమయాలుగాను సంప్రదాయంలో పరిగణించబడతాయి.",
                    "Abhijit Muhurtham, Amrita Ghadiyalu, and Brahma Muhurtham mark auspicious windows, whereas Rahu Kalam, Yamagandam, Durmuhurtham, and Varjyam mark intervals traditionally avoided for new beginnings."
                  )}
                </p>
              </div>
            </div>
          </section>
        </>
      )}
    </div>
  );
}
