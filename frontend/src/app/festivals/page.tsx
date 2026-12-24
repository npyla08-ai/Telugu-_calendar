"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import { useApp } from "@/hooks/useAppContext";
import { api } from "@/lib/api";
import { StatusNotice } from "@/components/shared/StatusNotice";
import type { FestivalsResponse } from "@/types/calendar";

export default function FestivalsPage() {
  const { lang, location, t, tr } = useApp();
  const [year, setYear] = useState<number>(() => new Date().getFullYear());
  const [category, setCategory] = useState<string>("ALL");
  const [data, setData] = useState<FestivalsResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await api.getFestivals(year, location);
      setData(res);
    } catch {
      setData(null);
      setError(t.status.backendUnavailable);
    } finally {
      setLoading(false);
    }
  }, [year, location, t.status.backendUnavailable]);

  useEffect(() => {
    load();
  }, [load]);

  const categories = useMemo(() => {
    if (!data?.festivals) return [];
    const seen = new Map<string, string>();
    for (const f of data.festivals) {
      if (!seen.has(f.category)) {
        seen.set(f.category, lang === "te" ? f.category_te : f.category);
      }
    }
    return Array.from(seen.entries());
  }, [data, lang]);

  const filtered = useMemo(() => {
    if (!data?.festivals) return [];
    if (category === "ALL") return data.festivals;
    return data.festivals.filter((f) => f.category === category);
  }, [data, category]);

  return (
    <div className="space-y-4">
      <section className="cosmic-hero p-5 md:p-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1
              className="m-0 text-2xl font-bold md:text-[30px]"
              style={{ color: "var(--accent-primary)" }}
            >
              {t.festivals.title}
            </h1>
            <p className="mt-1 mb-0 text-sm" style={{ color: "var(--text-secondary)" }}>
              {t.festivals.subtitle}
            </p>
          </div>
          <div className="flex items-center gap-2">
            <input
              type="number"
              aria-label={tr("సంవత్సరం", "Year")}
              min={1900}
              max={2050}
              value={year}
              onChange={(e) => {
                const y = Number(e.target.value);
                if (y >= 1900 && y <= 2050) setYear(y);
              }}
              className="cosmic-input w-24"
            />
          </div>
        </div>
      </section>

      {categories.length > 0 && (
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => setCategory("ALL")}
            className="cosmic-btn text-xs"
            style={{
              borderColor:
                category === "ALL" ? "var(--accent-primary)" : "var(--border)",
              backgroundColor:
                category === "ALL" ? "var(--accent-soft)" : "var(--bg-card)",
            }}
          >
            {t.festivals.allCategories}
          </button>
          {categories.map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => setCategory(id)}
              className="cosmic-btn text-xs"
              style={{
                borderColor:
                  category === id ? "var(--accent-primary)" : "var(--border)",
                backgroundColor:
                  category === id ? "var(--accent-soft)" : "var(--bg-card)",
              }}
            >
              {label}
            </button>
          ))}
        </div>
      )}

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

      {filtered.length > 0 && (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {filtered.map((f) => (
            <article
              key={`${f.id}-${f.gregorian_date}`}
              className="cosmic-card flex flex-col justify-between p-5"
            >
              <div>
                <div className="mb-2 flex items-start justify-between gap-2">
                  <div>
                    <h2
                      className="m-0 text-lg font-bold"
                      style={{ color: "var(--accent-primary)" }}
                    >
                      {lang === "te" ? f.te : f.en}
                    </h2>
                    <p
                      className="mt-0.5 mb-0 text-xs"
                      style={{ color: "var(--text-secondary)" }}
                    >
                      {lang === "te" ? f.category_te : f.category}
                    </p>
                  </div>
                  <span
                    className="rounded-lg px-2.5 py-1 text-xs font-semibold tabular-nums"
                    style={{
                      backgroundColor: "var(--accent-soft)",
                      color: "var(--accent-primary)",
                    }}
                  >
                    {f.gregorian_date}
                  </span>
                </div>
                <p className="mt-2 mb-2 text-xs font-medium">
                  {lang === "te" ? f.telugu_date_text : f.telugu_date_text_en}
                </p>
                <p
                  className="m-0 text-sm leading-relaxed"
                  style={{ color: "var(--text-secondary)" }}
                >
                  {lang === "te" ? f.significance_te : f.significance_en}
                </p>
              </div>
              <div
                className="mt-4 border-t pt-3 text-xs"
                style={{
                  borderColor: "var(--border)",
                  color: "var(--text-secondary)",
                }}
              >
                <div>
                  <strong>{tr("నియమం:", "Rule:")}</strong>{" "}
                  {lang === "te" ? f.observance_rule_te : f.observance_rule_en}
                </div>
                {f.observance_window_local && (
                  <div className="mt-1">
                    <strong>{tr("సమయం:", "Window:")}</strong>{" "}
                    {f.observance_window_local}
                  </div>
                )}
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
