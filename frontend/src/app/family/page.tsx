"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useApp } from "@/hooks/useAppContext";
import { api } from "@/lib/api";
import { DEFAULT_LOCATIONS } from "@/lib/locations";
import { StatusNotice } from "@/components/shared/StatusNotice";
import { DateDDMMYYYYInput } from "@/components/forms/DateDDMMYYYYInput";
import { Time12HourInput } from "@/components/forms/Time12HourInput";
import {
  formatDateDDMMYYYY,
  formatDatesInTextToDDMMYYYY,
  formatTime12h,
} from "@/lib/timeFormat";
import type { FamilyCalendarEvent, FamilyMember } from "@/types/calendar";

async function resizeImageToDataUrl(file: File): Promise<string> {
  if (!file.type.startsWith("image/")) {
    throw new Error("Please select an image file (JPEG, PNG, or WebP).");
  }
  const objectUrl = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const i = new Image();
      i.onload = () => resolve(i);
      i.onerror = () => reject(new Error("Unable to read image file."));
      i.src = objectUrl;
    });
    const maxDim = 360;
    const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
    const width = Math.max(1, Math.round(img.width * scale));
    const height = Math.max(1, Math.round(img.height * scale));
    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("Canvas image processing unavailable.");
    ctx.drawImage(img, 0, 0, width, height);
    return canvas.toDataURL("image/jpeg", 0.82);
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

export default function FamilyPage() {
  const { lang, location, t, tr } = useApp();

  const [members, setMembers] = useState<FamilyMember[]>([]);
  const [eventsByMember, setEventsByMember] = useState<
    Record<string, FamilyCalendarEvent[]>
  >({});
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [editingId, setEditingId] = useState<string | null>(null);
  const [name, setName] = useState("");
  const [relationship, setRelationship] = useState("");
  const [birthDate, setBirthDate] = useState("");
  const [birthTime, setBirthTime] = useState("");
  const [birthCity, setBirthCity] = useState("");
  const [method, setMethod] = useState<"JANMA_TITHI" | "JANMA_NAKSHATRA">(
    "JANMA_TITHI"
  );
  const [anniversary, setAnniversary] = useState("");
  const [reminders, setReminders] = useState(false);
  const [photoDataUrl, setPhotoDataUrl] = useState<string | null>(null);
  const [prefilledFromBirthday, setPrefilledFromBirthday] = useState(false);
  const nameInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const params = new URLSearchParams(window.location.search);
    const qDate = params.get("birth_date")?.trim() || "";
    if (!/^\d{4}-\d{2}-\d{2}$/.test(qDate)) return;

    setEditingId(null);
    setBirthDate(qDate);

    const qTime = params.get("birth_time")?.trim() || "";
    if (/^\d{2}:\d{2}(:\d{2})?$/.test(qTime)) {
      setBirthTime(qTime.slice(0, 5));
    }

    const qCity = params.get("birth_city")?.trim() || "";
    if (qCity) {
      const matched = DEFAULT_LOCATIONS.find(
        (l) => l.city.toLowerCase() === qCity.toLowerCase() || l.id === qCity
      );
      if (matched) {
        setBirthCity(matched.city);
      }
    }

    const qMethod = params.get("method")?.trim();
    if (qMethod === "JANMA_TITHI" || qMethod === "JANMA_NAKSHATRA") {
      setMethod(qMethod);
    }

    setPrefilledFromBirthday(true);
    setTimeout(() => nameInputRef.current?.focus(), 0);
  }, []);

  const loadMembers = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [famRes, evRes] = await Promise.all([
        api.getFamily(),
        api.getFamilyEvents(location),
      ]);
      setMembers(famRes.members);
      const grouped: Record<string, FamilyCalendarEvent[]> = {};
      for (const ev of evRes.events) {
        grouped[ev.member_id] = grouped[ev.member_id] || [];
        grouped[ev.member_id].push(ev);
      }
      setEventsByMember(grouped);
    } catch {
      setError(t.status.backendUnavailable);
    } finally {
      setLoading(false);
    }
  }, [location, t.status.backendUnavailable]);

  useEffect(() => {
    loadMembers();
  }, [loadMembers]);

  const resetForm = () => {
    setEditingId(null);
    setName("");
    setRelationship("");
    setBirthDate("");
    setBirthTime("");
    setBirthCity("");
    setMethod("JANMA_TITHI");
    setAnniversary("");
    setReminders(false);
    setPhotoDataUrl(null);
    setPrefilledFromBirthday(false);
  };

  const startEdit = (m: FamilyMember) => {
    setEditingId(m.id);
    setName(m.name);
    setRelationship(m.relationship);
    setBirthDate(m.birth_date);
    setBirthTime(m.birth_time || "");
    setBirthCity(m.birth_city || "");
    setMethod(m.birthday_observance_method);
    setAnniversary(m.anniversary_date || "");
    setReminders(m.reminders_enabled);
    setPhotoDataUrl(m.photo_data_url || null);
  };

  const handlePhotoChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setError(null);
    try {
      const dataUrl = await resizeImageToDataUrl(file);
      setPhotoDataUrl(dataUrl);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load image");
    }
  };

  const handleSubmitMember = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError(null);
    try {
      const loc = DEFAULT_LOCATIONS.find((l) => l.city === birthCity);
      const payload = {
        name: name.trim(),
        relationship: relationship.trim(),
        birth_date: birthDate,
        birth_time: birthTime.trim() ? birthTime.trim() : null,
        birth_location_id: loc?.id || null,
        birth_city: birthCity.trim() ? birthCity.trim() : null,
        birthday_observance_method: method,
        anniversary_date: anniversary.trim() ? anniversary.trim() : null,
        reminders_enabled: reminders,
        photo_data_url: photoDataUrl,
      };
      if (editingId) {
        await api.updateFamilyMember(editingId, payload);
      } else {
        await api.addFamilyMember(payload);
      }
      resetForm();
      await loadMembers();
    } catch (err) {
      setError(err instanceof Error ? err.message : t.status.backendUnavailable);
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteMember = async (id: string) => {
    setError(null);
    try {
      await api.deleteFamilyMember(id);
      if (editingId === id) resetForm();
      await loadMembers();
    } catch (err) {
      setError(err instanceof Error ? err.message : t.status.backendUnavailable);
    }
  };

  return (
    <div className="space-y-4">
      <section className="cosmic-hero p-5 md:p-6">
        <h1
          className="m-0 text-2xl font-bold md:text-[30px]"
          style={{ color: "var(--accent-primary)" }}
        >
          {t.family.title}
        </h1>
        <p className="mt-1 mb-0 text-sm" style={{ color: "var(--text-secondary)" }}>
          {tr(
            "కుటుంబ సభ్యుల జన్మదినాలు & ఫోటోలు సేవ్ చేయండి — ఇవి నేరుగా క్యాలెండర్ మరియు పండుగలలో కనిపిస్తాయి.",
            "Save family birthdays with photos — they automatically appear on the front Calendar and Festivals."
          )}
        </p>
      </section>

      {error && <StatusNotice tone="error" message={error} />}

      <div className="grid grid-cols-1 gap-4 xl:grid-cols-[380px_minmax(0,1fr)]">
        <section className="cosmic-card p-5">
          <div className="mb-3 flex items-center justify-between">
            <h2
              className="m-0 text-lg font-bold"
              style={{ color: "var(--accent-primary)" }}
            >
              {editingId
                ? tr("సభ్యుడి వివరాలు సవరించు", "Edit Family Member")
                : t.family.addMember}
            </h2>
            {editingId && (
              <button
                type="button"
                onClick={resetForm}
                className="cosmic-btn text-xs"
              >
                {tr("రద్దు", "Cancel")}
              </button>
            )}
          </div>

          {prefilledFromBirthday && !editingId && (
            <div className="mb-3">
              <StatusNotice
                tone="info"
                message={tr(
                  "తెలుగు జన్మదిన అన్వేషణ నుండి పుట్టిన తేదీ, సమయం, స్థలం మరియు సంప్రదాయం లోడ్ చేయబడ్డాయి. దయచేసి పేరు, సంబంధం మరియు ఫోటో (ఐచ్ఛికం) నమోదు చేసి సేవ్ చేయండి.",
                  "Birth details were loaded from Birthday Finder. Please enter Name, Relationship (and optional photo), then save."
                )}
              />
            </div>
          )}

          <form onSubmit={handleSubmitMember} className="space-y-3">
            <div>
              <label htmlFor="fm-photo" className="mb-1 block text-sm">
                {tr("జన్మదిన ఫోటో (ఐచ్ఛికం)", "Birthday Person Photo (optional)")}
              </label>
              <div className="flex items-center gap-3">
                {photoDataUrl ? (
                  <img
                    src={photoDataUrl}
                    alt={name || "Preview"}
                    className="h-14 w-14 shrink-0 rounded-full object-cover"
                    style={{ border: "2px solid var(--accent-primary)" }}
                  />
                ) : (
                  <div
                    className="flex h-14 w-14 shrink-0 items-center justify-center rounded-full text-lg font-bold"
                    style={{
                      backgroundColor: "var(--accent-soft)",
                      color: "var(--accent-primary)",
                      border: "1px solid var(--border)",
                    }}
                  >
                    {name ? name.slice(0, 1).toUpperCase() : "☾"}
                  </div>
                )}
                <div className="flex flex-1 flex-col gap-1.5">
                  <input
                    id="fm-photo"
                    type="file"
                    accept="image/png,image/jpeg,image/webp"
                    onChange={handlePhotoChange}
                    className="cosmic-input text-xs"
                  />
                  {photoDataUrl && (
                    <button
                      type="button"
                      onClick={() => setPhotoDataUrl(null)}
                      className="self-start text-xs underline"
                      style={{ color: "var(--status-error)" }}
                    >
                      {tr("ఫోటో తొలగించు", "Remove photo")}
                    </button>
                  )}
                </div>
              </div>
            </div>

            <div>
              <label htmlFor="fm-name" className="mb-1 block text-sm">
                {t.family.name}
              </label>
              <input
                ref={nameInputRef}
                id="fm-name"
                required
                maxLength={80}
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="cosmic-input"
              />
            </div>

            <div>
              <label htmlFor="fm-rel" className="mb-1 block text-sm">
                {t.family.relationship}
              </label>
              <input
                id="fm-rel"
                required
                maxLength={40}
                placeholder={tr("ఉదా: తల్లి, సోదరుడు", "e.g. Mother, Brother")}
                value={relationship}
                onChange={(e) => setRelationship(e.target.value)}
                className="cosmic-input"
              />
            </div>

            <div>
              <label htmlFor="fm-dob" className="mb-1 block text-sm">
                {t.birthday.birthDate}
              </label>
              <DateDDMMYYYYInput
                id="fm-dob"
                required
                value={birthDate}
                onChange={setBirthDate}
              />
            </div>

            <div>
              <label htmlFor="fm-time" className="mb-1 block text-sm">
                {t.birthday.birthTime}
              </label>
              <Time12HourInput
                id="fm-time"
                value={birthTime}
                onChange={setBirthTime}
              />
            </div>

            <div>
              <label htmlFor="fm-city" className="mb-1 block text-sm">
                {t.birthday.birthPlace}
              </label>
              <select
                id="fm-city"
                value={birthCity}
                onChange={(e) => setBirthCity(e.target.value)}
                className="cosmic-input"
              >
                <option value="">
                  {tr("జన్మస్థలం ఎంచుకోండి (ఐచ్ఛికం)", "Select birthplace (optional)")}
                </option>
                {DEFAULT_LOCATIONS.map((l) => (
                  <option key={l.id} value={l.city}>
                    {lang === "te" && l.city_te ? l.city_te : l.city}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="fm-method" className="mb-1 block text-sm">
                {t.birthday.tradition}
              </label>
              <select
                id="fm-method"
                value={method}
                onChange={(e) =>
                  setMethod(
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

            <div>
              <label htmlFor="fm-anniv" className="mb-1 block text-sm">
                {t.family.anniversary}
              </label>
              <DateDDMMYYYYInput
                id="fm-anniv"
                value={anniversary}
                onChange={setAnniversary}
              />
            </div>

            <label className="flex min-h-[44px] items-center gap-2 text-sm">
              <input
                type="checkbox"
                checked={reminders}
                onChange={(e) => setReminders(e.target.checked)}
              />
              <span>{t.family.reminders}</span>
            </label>

            <button
              type="submit"
              disabled={saving}
              className="cosmic-btn cosmic-btn-primary w-full"
            >
              {saving
                ? t.controls.loading
                : editingId
                ? tr("మార్పులు సేవ్ చేయి", "Save Changes")
                : t.family.addMember}
            </button>
          </form>
        </section>

        <section className="cosmic-card p-5">
          <h2
            className="mt-0 mb-3 text-lg font-bold"
            style={{ color: "var(--accent-primary)" }}
          >
            {tr("సేవ్ చేసిన కుటుంబ జన్మదినాలు", "Saved Family Birthdays")}
          </h2>

          {loading ? (
            <div className="py-6 text-center text-sm">{t.controls.loading}</div>
          ) : members.length === 0 ? (
            <StatusNotice
              tone="info"
              message={tr(
                "ఇంకా కుటుంబ సభ్యులు జోడించబడలేదు. ఎడమవైపు ఫారమ్ ద్వారా పేరు, పుట్టిన తేదీ మరియు ఫోటో జోడించండి.",
                "No family birthdays saved yet. Use the form to add a person's name, birth date, and photo."
              )}
            />
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-left text-sm">
                <thead>
                  <tr
                    className="text-xs"
                    style={{
                      color: "var(--accent-primary)",
                      borderBottom: "1px solid var(--border)",
                    }}
                  >
                    <th className="py-2.5 pr-3">{tr("ఫోటో", "Photo")}</th>
                    <th className="py-2.5 pr-3">{tr("పేరు & బంధుత్వం", "Name & Relation")}</th>
                    <th className="py-2.5 pr-3">{tr("పుట్టిన తేదీ", "Birth Date")}</th>
                    <th className="py-2.5 pr-3">{tr("తదుపరి తెలుగు జన్మదినం", "Next Telugu Birthday")}</th>
                    <th className="py-2.5 pr-3">{tr("విధానం", "Method")}</th>
                    <th className="py-2.5 text-right">{tr("చర్యలు", "Actions")}</th>
                  </tr>
                </thead>
                <tbody>
                  {members.map((m) => {
                    const evs = eventsByMember[m.id] || [];
                    const teluguBday = evs.find(
                      (ev) => ev.event_type === "TELUGU_BIRTHDAY"
                    );
                    return (
                      <tr
                        key={m.id}
                        style={{ borderBottom: "1px solid var(--border)" }}
                      >
                        <td className="py-3 pr-3">
                          {m.photo_data_url ? (
                            <img
                              src={m.photo_data_url}
                              alt={m.name}
                              className="h-12 w-12 rounded-full object-cover"
                              style={{ border: "1.5px solid var(--accent-primary)" }}
                            />
                          ) : (
                            <div
                              className="flex h-12 w-12 items-center justify-center rounded-full text-base font-bold"
                              style={{
                                backgroundColor: "var(--accent-soft)",
                                color: "var(--accent-primary)",
                              }}
                            >
                              {m.name.slice(0, 1).toUpperCase()}
                            </div>
                          )}
                        </td>
                        <td className="py-3 pr-3">
                          <div
                            className="font-semibold"
                            style={{ color: "var(--accent-primary)" }}
                          >
                            {m.name}
                          </div>
                          <div
                            className="text-xs"
                            style={{ color: "var(--text-secondary)" }}
                          >
                            {m.relationship}
                            {m.birth_city ? ` · ${m.birth_city}` : ""}
                          </div>
                        </td>
                        <td className="py-3 pr-3 tabular-nums">
                          <div>{formatDateDDMMYYYY(m.birth_date)}</div>
                          {m.birth_time && (
                            <div
                              className="text-xs"
                              style={{ color: "var(--text-secondary)" }}
                            >
                              {formatTime12h(m.birth_time)}
                            </div>
                          )}
                        </td>
                        <td className="py-3 pr-3">
                          {teluguBday ? (
                            <div>
                              <div
                                className="font-medium tabular-nums"
                                style={{ color: "var(--status-success)" }}
                              >
                                {formatDateDDMMYYYY(teluguBday.gregorian_date)}
                              </div>
                              <div
                                className="text-xs"
                                style={{ color: "var(--text-secondary)" }}
                              >
                                {formatDatesInTextToDDMMYYYY(
                                  lang === "te"
                                    ? teluguBday.telugu_info_te
                                    : teluguBday.telugu_info_en
                                )}
                              </div>
                              <Link
                                href={`/calendar?date=${teluguBday.gregorian_date}`}
                                className="mt-1 inline-block text-xs underline"
                                style={{ color: "var(--accent-primary)" }}
                              >
                                {tr("క్యాలెండర్‌లో చూడండి →", "Show on Calendar →")}
                              </Link>
                            </div>
                          ) : (
                            "—"
                          )}
                        </td>
                        <td
                          className="py-3 pr-3 text-xs"
                          style={{ color: "var(--text-secondary)" }}
                        >
                          {m.birthday_observance_method === "JANMA_TITHI"
                            ? t.birthday.tithiTradition
                            : t.birthday.nakshatraTradition}
                        </td>
                        <td className="py-3 text-right">
                          <div className="inline-flex gap-1.5">
                            <button
                              type="button"
                              onClick={() => startEdit(m)}
                              className="cosmic-btn px-3 text-xs"
                            >
                              {tr("సవరించు", "Edit")}
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDeleteMember(m.id)}
                              className="cosmic-btn px-3 text-xs"
                              style={{ color: "var(--status-error)" }}
                              aria-label={`Delete ${m.name}`}
                            >
                              ×
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
