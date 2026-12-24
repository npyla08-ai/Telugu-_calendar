"use client";

import React, { useCallback, useEffect, useState } from "react";
import { useApp } from "@/hooks/useAppContext";
import { api } from "@/lib/api";
import { StatusNotice } from "@/components/shared/StatusNotice";
import type { PanchangamResponse, TransitionWindow } from "@/types/calendar";

export default function PanchangamPage() {
  const { lang, location, selectedDate, setSelectedDate, t, tr } = useApp();
  const [data, setData] = useState<PanchangamResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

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
            <span>
              {lang === "te" ? w.item.te : w.item.en}
              {w.pada ? ` (${tr("పాదం", "Pada")} ${w.pada})` : ""}
            </span>
            <span
              className="text-xs tabular-nums"
              style={{ color: "var(--text-secondary)" }}
            >
              {w.start_local} → {w.end_local}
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
              {t.panchangam.subtitle} ·{" "}
              {lang === "te" && location.city_te
                ? location.city_te
                : location.city}
            </p>
          </div>
          <div className="flex items-center gap-2">
            <label htmlFor="panchangam-date" className="sr-only">
              {tr("తేదీ", "Date")}
            </label>
            <input
              id="panchangam-date"
              type="date"
              value={selectedDate}
              onChange={(e) => setSelectedDate(e.target.value)}
              className="cosmic-input w-auto"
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
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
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
                [t.panchangam.sunrise, p.sunrise_local || "—"],
                [t.panchangam.sunset, p.sunset_local || "—"],
                [t.panchangam.moonrise, p.moonrise_local || "—"],
                [t.panchangam.moonset, p.moonset_local || "—"],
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

          <section className="cosmic-card p-5">
            <h2
              className="mt-0 mb-3 text-lg font-bold"
              style={{ color: "var(--accent-primary)" }}
            >
              {t.panchangam.timings}
            </h2>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {[
                p.timings.rahu_kalam,
                p.timings.yamagandam,
                p.timings.gulika_kalam,
                p.timings.abhijit_muhurtham,
                ...p.timings.durmuhurtham,
                ...p.timings.varjyam,
                ...p.timings.amrita_ghadiyalu,
              ]
                .filter(Boolean)
                .map((win, idx) => (
                  <div
                    key={`${win!.name.id}-${idx}`}
                    className="rounded-xl p-3"
                    style={{
                      border: "1px solid var(--border)",
                      borderLeft: `4px solid ${
                        win!.is_auspicious
                          ? "var(--status-success)"
                          : "var(--status-warning)"
                      }`,
                    }}
                  >
                    <span
                      className="block text-xs"
                      style={{ color: "var(--text-secondary)" }}
                    >
                      {lang === "te" ? win!.name.te : win!.name.en}
                    </span>
                    <strong className="mt-1 block tabular-nums">
                      {win!.start_local} — {win!.end_local}
                    </strong>
                  </div>
                ))}
            </div>
          </section>
        </>
      )}
    </div>
  );
}
