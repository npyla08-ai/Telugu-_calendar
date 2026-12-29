"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import { useApp } from "@/hooks/useAppContext";
import { api } from "@/lib/api";
import { DEFAULT_LOCATIONS } from "@/lib/locations";
import { StatusNotice } from "@/components/shared/StatusNotice";
import { DateDDMMYYYYInput } from "@/components/forms/DateDDMMYYYYInput";
import { Time12HourInput } from "@/components/forms/Time12HourInput";
import {
  formatAnyLocalTimesTo12h,
  formatDateDDMMYYYY,
  formatTime12h,
} from "@/lib/timeFormat";
import type {
  BirthdayCalculationResponse,
  LocationItem,
  UpcomingBirthdayResponse,
} from "@/types/calendar";

export default function BirthdayPage() {
  const { lang, location, t, tr } = useApp();
  const [birthDate, setBirthDate] = useState("");
  const [birthTime, setBirthTime] = useState("");
  const [birthLoc, setBirthLoc] = useState<LocationItem>(location);
  const [tradition, setTradition] = useState<"JANMA_TITHI" | "JANMA_NAKSHATRA">(
    "JANMA_TITHI"
  );

  const [birthResult, setBirthResult] =
    useState<BirthdayCalculationResponse | null>(null);
  const [upcomingResult, setUpcomingResult] =
    useState<UpcomingBirthdayResponse | null>(null);
  const [submittedInput, setSubmittedInput] = useState<{
    birthDate: string;
    birthTime: string;
    birthCity: string;
    method: "JANMA_TITHI" | "JANMA_NAKSHATRA";
  } | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const saveToFamilyHref = useMemo(() => {
    if (!birthResult) return "/family";
    const src = submittedInput || {
      birthDate: birthResult.birth_date,
      birthTime: birthTime.trim(),
      birthCity: birthLoc.city,
      method: tradition,
    };
    const q = new URLSearchParams({
      from: "birthday",
      birth_date: src.birthDate,
      birth_city: src.birthCity,
      method: src.method,
    });
    if (src.birthTime) {
      q.set("birth_time", src.birthTime);
    }
    return `/family?${q.toString()}`;
  }, [birthResult, submittedInput, birthTime, birthLoc.city, tradition]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    try {
      const [calcRes, upRes] = await Promise.all([
        api.calculateBirthday({
          birth_date: birthDate,
          birth_time: birthTime.trim() ? birthTime.trim() : null,
          location: birthLoc,
        }),
        api.getUpcomingBirthdays({
          birth_date: birthDate,
          birth_time: birthTime.trim() ? birthTime.trim() : null,
          location: birthLoc,
          observance_method: tradition,
          years_ahead: 10,
        }),
      ]);
      setBirthResult(calcRes);
      setUpcomingResult(upRes);
      setSubmittedInput({
        birthDate,
        birthTime: birthTime.trim(),
        birthCity: birthLoc.city,
        method: tradition,
      });
    } catch {
      setError(t.status.backendUnavailable);
      setBirthResult(null);
      setUpcomingResult(null);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-4">
      <section className="cosmic-hero p-5 md:p-6">
        <h1
          className="m-0 text-2xl font-bold md:text-[30px]"
          style={{ color: "var(--accent-primary)" }}
        >
          {t.birthday.title}
        </h1>
        <p className="mt-1 mb-0 text-sm" style={{ color: "var(--text-secondary)" }}>
          {t.birthday.subtitle}
        </p>
      </section>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.4fr)]">
        <section className="cosmic-card p-5">
          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label htmlFor="bd-date" className="mb-1.5 block text-sm font-medium">
                {t.birthday.birthDate}
              </label>
              <DateDDMMYYYYInput
                id="bd-date"
                required
                value={birthDate}
                onChange={setBirthDate}
              />
            </div>

            <div>
              <label htmlFor="bd-time" className="mb-1.5 block text-sm font-medium">
                {t.birthday.birthTime}
              </label>
              <Time12HourInput
                id="bd-time"
                value={birthTime}
                onChange={setBirthTime}
              />
              <p className="mt-1 mb-0 text-xs" style={{ color: "var(--text-secondary)" }}>
                {t.birthday.birthTimeHelp}
              </p>
            </div>

            <div>
              <label htmlFor="bd-place" className="mb-1.5 block text-sm font-medium">
                {t.birthday.birthPlace}
              </label>
              <select
                id="bd-place"
                value={birthLoc.id}
                onChange={(e) => {
                  const found = DEFAULT_LOCATIONS.find(
                    (l) => l.id === e.target.value
                  );
                  if (found) setBirthLoc(found);
                }}
                className="cosmic-input"
              >
                {DEFAULT_LOCATIONS.map((l) => (
                  <option key={l.id} value={l.id}>
                    {lang === "te" && l.city_te ? l.city_te : l.city} ({l.timezone})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="bd-tradition" className="mb-1.5 block text-sm font-medium">
                {t.birthday.tradition}
              </label>
              <select
                id="bd-tradition"
                value={tradition}
                onChange={(e) =>
                  setTradition(
                    e.target.value as "JANMA_TITHI" | "JANMA_NAKSHATRA"
                  )
                }
                className="cosmic-input"
              >
                <option value="JANMA_TITHI">{t.birthday.tithiTradition}</option>
                <option value="JANMA_NAKSHATRA">
                  {t.birthday.nakshatraTradition}
                </option>
              </select>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="cosmic-btn cosmic-btn-primary w-full"
            >
              {loading ? t.controls.loading : t.controls.submit}
            </button>
          </form>
        </section>

        <section className="space-y-4" aria-live="polite">
          {error && <StatusNotice tone="error" message={error} />}

          {!birthResult && !error && !loading && (
            <div className="cosmic-card p-5">
              <StatusNotice
                tone="info"
                message={tr(
                  "పుట్టిన వివరాలు నమోదు చేసి మీ జన్మ తిథి, నక్షత్రం మరియు రాబోయే 10 సంవత్సరాల తెలుగు జన్మదినాలను తెలుసుకోండి.",
                  "Submit your birth details to calculate your Janma Tithi, Nakshatra, and up to 10 years of upcoming Telugu birthdays."
                )}
              />
            </div>
          )}

          {birthResult && (
            <div className="cosmic-card space-y-4 p-5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2
                  className="m-0 text-xl font-bold"
                  style={{ color: "var(--accent-primary)" }}
                >
                  {tr("తెలుగు జన్మ పత్రం", "Telugu Birth Card")}
                </h2>
                <span className="text-xs" style={{ color: "var(--text-secondary)" }}>
                  {formatDateDDMMYYYY(birthResult.birth_date)} ·{" "}
                  {birthResult.birth_time_known
                    ? formatTime12h(birthResult.birth_time)
                    : tr("సమయం ఇవ్వలేదు", "Time unknown")}
                </span>
              </div>

              <StatusNotice
                tone={birthResult.birth_time_known ? "success" : "warning"}
                message={birthResult.explanation}
              />

              {birthResult.birth_time_known ? (
                <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                  {[
                    [
                      t.panchangam.vara,
                      lang === "te"
                        ? birthResult.weekday.te
                        : birthResult.weekday.en,
                    ],
                    [
                      t.panchangam.samvatsaram,
                      birthResult.samvatsaram
                        ? lang === "te"
                          ? birthResult.samvatsaram.te
                          : birthResult.samvatsaram.en
                        : "—",
                    ],
                    [
                      t.panchangam.masam,
                      birthResult.masam
                        ? `${birthResult.is_adhika_masam ? `${t.calendar.adhika} ` : ""}${
                            lang === "te"
                              ? birthResult.masam.te
                              : birthResult.masam.en
                          }`
                        : "—",
                    ],
                    [
                      t.panchangam.paksham,
                      birthResult.paksham
                        ? lang === "te"
                          ? birthResult.paksham.te
                          : birthResult.paksham.en
                        : "—",
                    ],
                    [
                      t.panchangam.tithi,
                      birthResult.janma_tithi
                        ? lang === "te"
                          ? birthResult.janma_tithi.te
                          : birthResult.janma_tithi.en
                        : "—",
                    ],
                    [
                      t.panchangam.nakshatra,
                      birthResult.janma_nakshatra
                        ? `${
                            lang === "te"
                              ? birthResult.janma_nakshatra.te
                              : birthResult.janma_nakshatra.en
                          } (${t.birthday.pada} ${birthResult.nakshatra_pada})`
                        : "—",
                    ],
                    [
                      t.birthday.rashi,
                      birthResult.janma_rashi
                        ? lang === "te"
                          ? birthResult.janma_rashi.te
                          : birthResult.janma_rashi.en
                        : "—",
                    ],
                    [
                      t.panchangam.yoga,
                      birthResult.yoga
                        ? lang === "te"
                          ? birthResult.yoga.te
                          : birthResult.yoga.en
                        : "—",
                    ],
                    [
                      t.panchangam.karana,
                      birthResult.karana
                        ? lang === "te"
                          ? birthResult.karana.te
                          : birthResult.karana.en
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
              ) : (
                <div className="space-y-3">
                  {birthResult.sunrise_reference && (
                    <div
                      className="rounded-xl p-3 text-sm"
                      style={{ border: "1px solid var(--border)" }}
                    >
                      <strong style={{ color: "var(--accent-primary)" }}>
                        {tr("సూర్యోదయ సూచన:", "Local Sunrise Reference:")}{" "}
                      </strong>
                      {lang === "te"
                        ? birthResult.sunrise_reference.sunrise_tithi.te
                        : birthResult.sunrise_reference.sunrise_tithi.en}{" "}
                      ·{" "}
                      {lang === "te"
                        ? birthResult.sunrise_reference.sunrise_nakshatra.te
                        : birthResult.sunrise_reference.sunrise_nakshatra.en}
                    </div>
                  )}
                  <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                    <div
                      className="rounded-xl p-3"
                      style={{ border: "1px solid var(--border)" }}
                    >
                      <h3 className="mt-0 mb-2 text-sm font-semibold">
                        {tr("ఆ రోజు సంభవించే తిథులు", "Possible Tithis on Birth Date")}
                      </h3>
                      <ul className="m-0 list-none space-y-1 p-0 text-xs">
                        {birthResult.possible_tithis.map((pt, i) => (
                          <li key={i}>
                            {lang === "te" ? pt.item.te : pt.item.en}:{" "}
                            {formatAnyLocalTimesTo12h(pt.start_local)} →{" "}
                            {formatAnyLocalTimesTo12h(pt.end_local)}
                          </li>
                        ))}
                      </ul>
                    </div>
                    <div
                      className="rounded-xl p-3"
                      style={{ border: "1px solid var(--border)" }}
                    >
                      <h3 className="mt-0 mb-2 text-sm font-semibold">
                        {tr("ఆ రోజు సంభవించే నక్షత్రాలు", "Possible Nakshatras on Birth Date")}
                      </h3>
                      <ul className="m-0 list-none space-y-1 p-0 text-xs">
                        {birthResult.possible_nakshatras.map((pn, i) => (
                          <li key={i}>
                            {lang === "te" ? pn.item.te : pn.item.en}:{" "}
                            {formatAnyLocalTimesTo12h(pn.start_local)} →{" "}
                            {formatAnyLocalTimesTo12h(pn.end_local)}
                          </li>
                        ))}
                      </ul>
                    </div>
                  </div>
                </div>
              )}

              <div
                className="flex flex-wrap items-center justify-between gap-3 rounded-xl p-3.5"
                style={{
                  backgroundColor: "var(--accent-soft)",
                  border: "1px solid var(--accent-primary)",
                }}
              >
                <div className="min-w-0 flex-1">
                  <div
                    className="text-sm font-semibold"
                    style={{ color: "var(--accent-primary)" }}
                  >
                    {tr(
                      "ఈ జన్మదినాన్ని నా కుటుంబంలో సేవ్ చేయండి",
                      "Save this birthday to My Family"
                    )}
                  </div>
                  <p
                    className="mt-0.5 mb-0 text-xs"
                    style={{ color: "var(--text-secondary)" }}
                  >
                    {tr(
                      "పుట్టిన తేదీ, సమయం, స్థలం మరియు సంప్రదాయం ఆటోమేటిక్‌గా నింపబడతాయి. పేరు, సంబంధం మరియు ఫోటో జోడించి సేవ్ చేయండి.",
                      "Birth date, time, place, and tradition will be prefilled. Add name, relationship, and optional photo to save."
                    )}
                  </p>
                </div>
                <Link
                  href={saveToFamilyHref}
                  className="cosmic-btn cosmic-btn-primary inline-flex items-center justify-center whitespace-nowrap px-4 py-2 text-xs font-bold no-underline"
                >
                  {tr("నా కుటుంబంలో సేవ్ చేయండి →", "Save to My Family →")}
                </Link>
              </div>
            </div>
          )}

          {upcomingResult && (
            <div className="cosmic-card p-5">
              <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                <h2
                  className="m-0 text-lg font-bold"
                  style={{ color: "var(--accent-primary)" }}
                >
                  {t.birthday.upcomingTitle}
                </h2>
                <span className="text-xs" style={{ color: "var(--text-secondary)" }}>
                  {upcomingResult.convention_used}
                </span>
              </div>
              <div className="space-y-2">
                {upcomingResult.upcoming.map((item) => (
                  <div
                    key={`${item.year}-${item.gregorian_date}`}
                    className="flex flex-wrap items-center justify-between gap-2 rounded-xl p-3 text-sm"
                    style={{ border: "1px solid var(--border)" }}
                  >
                    <div>
                      <strong style={{ color: "var(--accent-primary)" }}>
                        {formatDateDDMMYYYY(item.gregorian_date)}
                      </strong>
                      <div className="text-xs" style={{ color: "var(--text-secondary)" }}>
                        {lang === "te" ? item.samvatsaram.te : item.samvatsaram.en} ·{" "}
                        {item.is_adhika_masam ? `${t.calendar.adhika} ` : ""}
                        {lang === "te" ? item.masam.te : item.masam.en} ·{" "}
                        {lang === "te" ? item.paksham.te : item.paksham.en} ·{" "}
                        {lang === "te" ? item.tithi.te : item.tithi.en}
                      </div>
                    </div>
                    <span className="text-xs font-semibold">
                      {item.days_remaining} {tr("రోజులు", "days")}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
