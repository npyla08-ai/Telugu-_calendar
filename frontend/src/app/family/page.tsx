"use client";

import React, { useCallback, useEffect, useState } from "react";
import { useApp } from "@/hooks/useAppContext";
import { api } from "@/lib/api";
import { DEFAULT_LOCATIONS } from "@/lib/locations";
import { StatusNotice } from "@/components/shared/StatusNotice";
import type { FamilyMember } from "@/types/calendar";

export default function FamilyPage() {
  const { lang, authToken, setAuthToken, t, tr } = useApp();
  const [authMode, setAuthMode] = useState<"login" | "register">("login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");

  const [members, setMembers] = useState<FamilyMember[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [name, setName] = useState("");
  const [relationship, setRelationship] = useState("Family");
  const [birthDate, setBirthDate] = useState("1999-04-26");
  const [birthTime, setBirthTime] = useState("");
  const [birthCity, setBirthCity] = useState(DEFAULT_LOCATIONS[0].city);
  const [method, setMethod] = useState<"JANMA_TITHI" | "JANMA_NAKSHATRA">(
    "JANMA_TITHI"
  );
  const [anniversary, setAnniversary] = useState("");
  const [reminders, setReminders] = useState(false);

  const loadMembers = useCallback(async () => {
    if (!authToken) return;
    setLoading(true);
    setError(null);
    try {
      const res = await api.getFamily(authToken);
      setMembers(res.members);
    } catch {
      setError(t.status.backendUnavailable);
    } finally {
      setLoading(false);
    }
  }, [authToken, t.status.backendUnavailable]);

  useEffect(() => {
    loadMembers();
  }, [loadMembers]);

  const handleAuth = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const res =
        authMode === "login"
          ? await api.login(email, password)
          : await api.register(email, password, lang);
      setAuthToken(res.access_token);
      setPassword("");
    } catch (err) {
      setError(err instanceof Error ? err.message : t.status.backendUnavailable);
    } finally {
      setLoading(false);
    }
  };

  const handleAddMember = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!authToken) return;
    setError(null);
    try {
      const loc = DEFAULT_LOCATIONS.find((l) => l.city === birthCity);
      const created = await api.addFamilyMember(authToken, {
        name: name.trim(),
        relationship: relationship.trim(),
        birth_date: birthDate,
        birth_time: birthTime.trim() ? birthTime.trim() : null,
        birth_location_id: loc?.id || null,
        birth_city: birthCity,
        birthday_observance_method: method,
        anniversary_date: anniversary.trim() ? anniversary.trim() : null,
        reminders_enabled: reminders,
      });
      setMembers((prev) => [...prev, created]);
      setName("");
      setBirthTime("");
      setAnniversary("");
      setReminders(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : t.status.backendUnavailable);
    }
  };

  const handleDeleteMember = async (id: string) => {
    if (!authToken) return;
    try {
      await api.deleteFamilyMember(authToken, id);
      setMembers((prev) => prev.filter((m) => m.id !== id));
    } catch (err) {
      setError(err instanceof Error ? err.message : t.status.backendUnavailable);
    }
  };

  const handleDeleteAccount = async () => {
    if (!authToken) return;
    try {
      await api.deleteAccount(authToken);
      setAuthToken(null);
      setMembers([]);
    } catch (err) {
      setError(err instanceof Error ? err.message : t.status.backendUnavailable);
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
              {t.family.title}
            </h1>
            <p className="mt-1 mb-0 text-sm" style={{ color: "var(--text-secondary)" }}>
              {t.family.subtitle}
            </p>
          </div>
          {authToken && (
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => {
                  setAuthToken(null);
                  setMembers([]);
                }}
                className="cosmic-btn text-xs"
              >
                {tr("లాగ్అవుట్", "Sign out")}
              </button>
              <button
                type="button"
                onClick={handleDeleteAccount}
                className="cosmic-btn text-xs"
                style={{ color: "var(--status-error)" }}
              >
                {tr("ఖాతా తొలగించు", "Delete account")}
              </button>
            </div>
          )}
        </div>
      </section>

      {error && <StatusNotice tone="error" message={error} />}

      {!authToken ? (
        <section className="cosmic-card mx-auto max-w-md p-6">
          <StatusNotice tone="info" message={t.family.signInRequired} />
          <div className="mt-4 flex gap-2">
            <button
              type="button"
              onClick={() => setAuthMode("login")}
              className="cosmic-btn flex-1 text-sm"
              style={{
                borderColor:
                  authMode === "login"
                    ? "var(--accent-primary)"
                    : "var(--border)",
              }}
            >
              {tr("లాగిన్", "Sign in")}
            </button>
            <button
              type="button"
              onClick={() => setAuthMode("register")}
              className="cosmic-btn flex-1 text-sm"
              style={{
                borderColor:
                  authMode === "register"
                    ? "var(--accent-primary)"
                    : "var(--border)",
              }}
            >
              {tr("ఖాతా సృష్టించు", "Register")}
            </button>
          </div>

          <form onSubmit={handleAuth} className="mt-4 space-y-3">
            <div>
              <label htmlFor="fam-email" className="mb-1 block text-sm">
                Email
              </label>
              <input
                id="fam-email"
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="cosmic-input"
              />
            </div>
            <div>
              <label htmlFor="fam-pass" className="mb-1 block text-sm">
                {tr("పాస్‌వర్డ్", "Password")}
              </label>
              <input
                id="fam-pass"
                type="password"
                required
                minLength={8}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="cosmic-input"
              />
            </div>
            <button
              type="submit"
              disabled={loading}
              className="cosmic-btn cosmic-btn-primary w-full"
            >
              {authMode === "login"
                ? tr("లాగిన్ చేయండి", "Sign in")
                : tr("నమోదు చేయండి", "Create account")}
            </button>
          </form>
        </section>
      ) : (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.4fr)]">
          <section className="cosmic-card p-5">
            <h2
              className="mt-0 mb-3 text-lg font-bold"
              style={{ color: "var(--accent-primary)" }}
            >
              {t.family.addMember}
            </h2>
            <form onSubmit={handleAddMember} className="space-y-3">
              <div>
                <label htmlFor="fm-name" className="mb-1 block text-sm">
                  {t.family.name}
                </label>
                <input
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
                  value={relationship}
                  onChange={(e) => setRelationship(e.target.value)}
                  className="cosmic-input"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label htmlFor="fm-dob" className="mb-1 block text-sm">
                    {t.birthday.birthDate}
                  </label>
                  <input
                    id="fm-dob"
                    type="date"
                    required
                    value={birthDate}
                    onChange={(e) => setBirthDate(e.target.value)}
                    className="cosmic-input"
                  />
                </div>
                <div>
                  <label htmlFor="fm-time" className="mb-1 block text-sm">
                    {t.birthday.birthTime}
                  </label>
                  <input
                    id="fm-time"
                    type="time"
                    value={birthTime}
                    onChange={(e) => setBirthTime(e.target.value)}
                    className="cosmic-input"
                  />
                </div>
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
                <input
                  id="fm-anniv"
                  type="date"
                  value={anniversary}
                  onChange={(e) => setAnniversary(e.target.value)}
                  className="cosmic-input"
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
              <button type="submit" className="cosmic-btn cosmic-btn-primary w-full">
                {t.family.addMember}
              </button>
            </form>
          </section>

          <section className="cosmic-card p-5">
            <h2
              className="mt-0 mb-3 text-lg font-bold"
              style={{ color: "var(--accent-primary)" }}
            >
              {tr("కుటుంబ సభ్యులు", "Family Profiles")}
            </h2>
            {members.length === 0 ? (
              <StatusNotice
                tone="info"
                message={tr(
                  "ఇంకా కుటుంబ సభ్యులు జోడించబడలేదు.",
                  "No family members added yet."
                )}
              />
            ) : (
              <ul className="m-0 list-none space-y-2.5 p-0">
                {members.map((m) => (
                  <li
                    key={m.id}
                    className="flex flex-wrap items-center justify-between gap-2 rounded-xl p-3"
                    style={{ border: "1px solid var(--border)" }}
                  >
                    <div>
                      <strong style={{ color: "var(--accent-primary)" }}>
                        {m.name}
                      </strong>{" "}
                      <span className="text-xs" style={{ color: "var(--text-secondary)" }}>
                        ({m.relationship})
                      </span>
                      <div className="text-xs" style={{ color: "var(--text-secondary)" }}>
                        {m.birth_date}
                        {m.birth_time ? ` · ${m.birth_time}` : ""} ·{" "}
                        {m.birth_city || "—"} · {m.birthday_observance_method}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleDeleteMember(m.id)}
                      className="cosmic-btn text-xs"
                      style={{ color: "var(--status-error)" }}
                      aria-label={`Delete ${m.name}`}
                    >
                      ×
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>
      )}
    </div>
  );
}
