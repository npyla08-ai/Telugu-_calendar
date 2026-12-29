"use client";

import React, { useState } from "react";
import { useApp } from "@/hooks/useAppContext";
import { api } from "@/lib/api";
import { StatusNotice } from "@/components/shared/StatusNotice";
import { DateDDMMYYYYInput } from "@/components/forms/DateDDMMYYYYInput";
import { Time12HourInput } from "@/components/forms/Time12HourInput";
import {
  formatAnyLocalTimesTo12h,
  formatDateDDMMYYYY,
  formatTime12h,
} from "@/lib/timeFormat";
import type {
  ConverterGregorianResponse,
  ConverterTeluguResponse,
} from "@/types/calendar";

const MASAMS = [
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

export default function ConverterPage() {
  const { lang, location, t, tr } = useApp();
  const [direction, setDirection] = useState<"G2T" | "T2G">("G2T");
  const [gDate, setGDate] = useState("");
  const [gTime, setGTime] = useState("");

  const [tYear, setTYear] = useState(2026);
  const [tMasam, setTMasam] = useState("CHAITRAM");
  const [tPaksham, setTPaksham] = useState("SHUKLA");
  const [tTithi, setTTithi] = useState(1);
  const [tAdhika, setTAdhika] = useState(false);

  const [g2tRes, setG2tRes] = useState<ConverterGregorianResponse | null>(null);
  const [t2gRes, setT2gRes] = useState<ConverterTeluguResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    try {
      if (direction === "G2T") {
        const res = await api.convertGregorianToTelugu({
          date: gDate,
          time: gTime.trim() ? gTime.trim() : null,
          location,
        });
        setG2tRes(res);
        setT2gRes(null);
      } else {
        const res = await api.convertTeluguToGregorian({
          samvatsaram_id: "AUTO",
          gregorian_year: tYear,
          masam_id: tMasam,
          paksham_id: tPaksham,
          tithi_number: tTithi,
          is_adhika_masam: tAdhika,
          location,
        });
        setT2gRes(res);
        setG2tRes(null);
      }
    } catch {
      setError(t.status.backendUnavailable);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-4">
      <section className="cosmic-hero p-5 md:p-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1
              className="m-0 text-2xl font-bold md:text-[30px]"
              style={{ color: "var(--accent-primary)" }}
            >
              {t.converter.title}
            </h1>
            <p className="mt-1 mb-0 text-sm" style={{ color: "var(--text-secondary)" }}>
              {t.converter.subtitle}
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              setDirection((d) => (d === "G2T" ? "T2G" : "G2T"));
              setG2tRes(null);
              setT2gRes(null);
            }}
            className="cosmic-btn font-medium"
          >
            ⇄{" "}
            {direction === "G2T"
              ? t.converter.gregorianToTelugu
              : t.converter.teluguToGregorian}
          </button>
        </div>
      </section>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <section className="cosmic-card p-5">
          <form onSubmit={handleSubmit} className="space-y-4">
            {direction === "G2T" ? (
              <>
                <div>
                  <label htmlFor="conv-gdate" className="mb-1.5 block text-sm font-medium">
                    {tr("ఆంగ్ల తేదీ", "Gregorian Date")}
                  </label>
                  <DateDDMMYYYYInput
                    id="conv-gdate"
                    required
                    value={gDate}
                    onChange={setGDate}
                  />
                </div>
                <div>
                  <label htmlFor="conv-gtime" className="mb-1.5 block text-sm font-medium">
                    {t.converter.timeOptional}
                  </label>
                  <Time12HourInput
                    id="conv-gtime"
                    value={gTime}
                    onChange={setGTime}
                  />
                </div>
              </>
            ) : (
              <>
                <div>
                  <label htmlFor="conv-tyear" className="mb-1.5 block text-sm font-medium">
                    {t.converter.yearRange}
                  </label>
                  <input
                    id="conv-tyear"
                    type="number"
                    min={1850}
                    max={2150}
                    required
                    value={tYear}
                    onChange={(e) => setTYear(Number(e.target.value))}
                    className="cosmic-input"
                  />
                </div>
                <div>
                  <label htmlFor="conv-masam" className="mb-1.5 block text-sm font-medium">
                    {t.panchangam.masam}
                  </label>
                  <select
                    id="conv-masam"
                    value={tMasam}
                    onChange={(e) => setTMasam(e.target.value)}
                    className="cosmic-input"
                  >
                    {MASAMS.map((m) => (
                      <option key={m.id} value={m.id}>
                        {lang === "te" ? m.te : m.en}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label htmlFor="conv-paksham" className="mb-1.5 block text-sm font-medium">
                      {t.panchangam.paksham}
                    </label>
                    <select
                      id="conv-paksham"
                      value={tPaksham}
                      onChange={(e) => setTPaksham(e.target.value)}
                      className="cosmic-input"
                    >
                      <option value="SHUKLA">{tr("శుక్ల పక్షం", "Shukla Paksham")}</option>
                      <option value="KRISHNA">{tr("కృష్ణ పక్షం", "Krishna Paksham")}</option>
                    </select>
                  </div>
                  <div>
                    <label htmlFor="conv-tithi" className="mb-1.5 block text-sm font-medium">
                      {t.panchangam.tithi} (1–15)
                    </label>
                    <input
                      id="conv-tithi"
                      type="number"
                      min={1}
                      max={15}
                      required
                      value={tTithi}
                      onChange={(e) => setTTithi(Number(e.target.value))}
                      className="cosmic-input"
                    />
                  </div>
                </div>
                <label className="flex min-h-[44px] items-center gap-2 text-sm">
                  <input
                    type="checkbox"
                    checked={tAdhika}
                    onChange={(e) => setTAdhika(e.target.checked)}
                  />
                  <span>{t.converter.adhikaMasam}</span>
                </label>
              </>
            )}

            <button
              type="submit"
              disabled={loading}
              className="cosmic-btn cosmic-btn-primary w-full"
            >
              {loading ? t.controls.loading : t.controls.submit}
            </button>
          </form>
        </section>

        <section className="cosmic-card p-5" aria-live="polite">
          {error && <StatusNotice tone="error" message={error} />}

          {!error && !g2tRes && !t2gRes && (
            <StatusNotice
              tone="info"
              message={tr(
                "ఆంగ్ల తేదీ నుండి తెలుగు తేదీకి లేదా తెలుగు తేదీ నుండి సరిపోయే ఆంగ్ల తేదీలకు మార్పిడి చేయండి.",
                "Convert between Gregorian dates and Telugu Amanta lunar dates with sunrise and ambiguity details."
              )}
            />
          )}

          {g2tRes && (
            <div className="space-y-3">
              <h2
                className="m-0 text-lg font-bold"
                style={{ color: "var(--accent-primary)" }}
              >
                {formatDateDDMMYYYY(g2tRes.gregorian_date)} · {formatTime12h(g2tRes.time_used)}
              </h2>
              <div className="grid grid-cols-2 gap-2.5">
                {[
                  [
                    t.panchangam.samvatsaram,
                    lang === "te" ? g2tRes.samvatsaram.te : g2tRes.samvatsaram.en,
                  ],
                  [t.panchangam.shakaYear, String(g2tRes.shaka_year)],
                  [
                    t.panchangam.masam,
                    `${g2tRes.is_adhika_masam ? `${t.calendar.adhika} ` : ""}${
                      lang === "te" ? g2tRes.masam.te : g2tRes.masam.en
                    }`,
                  ],
                  [
                    t.panchangam.paksham,
                    lang === "te" ? g2tRes.paksham.te : g2tRes.paksham.en,
                  ],
                  [
                    t.panchangam.tithi,
                    lang === "te" ? g2tRes.tithi.te : g2tRes.tithi.en,
                  ],
                  [
                    t.panchangam.nakshatra,
                    `${
                      lang === "te" ? g2tRes.nakshatra.te : g2tRes.nakshatra.en
                    } (${t.birthday.pada} ${g2tRes.nakshatra_pada})`,
                  ],
                ].map(([k, v]) => (
                  <div
                    key={k}
                    className="rounded-xl p-3"
                    style={{ border: "1px solid var(--border)" }}
                  >
                    <span className="block text-xs" style={{ color: "var(--text-secondary)" }}>
                      {k}
                    </span>
                    <strong className="mt-1 block text-sm">{v}</strong>
                  </div>
                ))}
              </div>
            </div>
          )}

          {t2gRes && (
            <div className="space-y-3">
              {t2gRes.ambiguity_explanation && (
                <StatusNotice tone="warning" message={t2gRes.ambiguity_explanation} />
              )}
              {t2gRes.matches.length === 0 ? (
                <StatusNotice
                  tone="info"
                  message={tr(
                    "ఎంచుకున్న సంవత్సరంలో సరిపోయే తేదీ కనుగొనబడలేదు (క్షయ లేదా అధిక మాసం పరిశీలించండి).",
                    "No matching date found in the specified year (check Adhika/Kshaya Masam)."
                  )}
                />
              ) : (
                <div className="space-y-2">
                  {t2gRes.matches.map((m, idx) => (
                    <div
                      key={`${m.gregorian_date}-${idx}`}
                      className="rounded-xl p-3 text-sm"
                      style={{ border: "1px solid var(--border)" }}
                    >
                      <strong style={{ color: "var(--accent-primary)" }}>
                        {formatDateDDMMYYYY(m.gregorian_date)}
                      </strong>
                      <div className="mt-1 text-xs" style={{ color: "var(--text-secondary)" }}>
                        {lang === "te" ? m.samvatsaram.te : m.samvatsaram.en} ·{" "}
                        {m.sunrise_relation}
                      </div>
                      <div className="mt-1 text-xs tabular-nums">
                        {formatAnyLocalTimesTo12h(m.tithi_start_local)} →{" "}
                        {formatAnyLocalTimesTo12h(m.tithi_end_local)}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
