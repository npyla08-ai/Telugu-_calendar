"use client";

import React, { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useApp } from "@/hooks/useAppContext";
import { DEFAULT_LOCATIONS } from "@/lib/locations";
import { api } from "@/lib/api";
import { SketchFillTitle } from "@/components/shared/SketchFillTitle";
import type { LocationItem } from "@/types/calendar";

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const { lang, toggleLang, theme, toggleTheme, location, setLocation, t, tr } =
    useApp();
  const [locOpen, setLocOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [searchResults, setSearchResults] =
    useState<LocationItem[]>(DEFAULT_LOCATIONS);

  const navItems = [
    { href: "/", match: ["/", "/calendar"], icon: "▦", label: t.nav.calendar },
    {
      href: "/panchangam",
      match: ["/panchangam"],
      icon: "☼",
      label: t.nav.panchangam,
    },
    {
      href: "/birthday",
      match: ["/birthday"],
      icon: "☾",
      label: t.nav.birthday,
    },
    {
      href: "/converter",
      match: ["/converter"],
      icon: "⇄",
      label: t.nav.converter,
    },
    {
      href: "/festivals",
      match: ["/festivals"],
      icon: "✧",
      label: t.nav.festivals,
    },
    { href: "/family", match: ["/family"], icon: "♧", label: t.nav.family },
  ];

  const handleSearch = async (val: string) => {
    setQuery(val);
    const localFiltered = DEFAULT_LOCATIONS.filter(
      (l) =>
        l.city.toLowerCase().includes(val.toLowerCase()) ||
        (l.city_te && l.city_te.includes(val)) ||
        l.country.toLowerCase().includes(val.toLowerCase())
    );
    setSearchResults(localFiltered);
    if (val.trim().length >= 2) {
      try {
        const res = await api.searchLocations(val.trim());
        if (res.locations.length > 0) {
          setSearchResults(res.locations);
        }
      } catch {
        // Fallback cleanly to local suggested list when backend offline
      }
    }
  };

  const activeLocationLabel =
    lang === "te" && location.city_te ? location.city_te : location.city;

  return (
    <div className="print-flow-block min-h-screen flex flex-col">
      <header
        className="no-print flex flex-wrap items-center justify-between gap-3 px-4 py-3 md:px-7 md:py-4"
        style={{ borderBottom: "1px solid var(--border)" }}
      >
        <Link
          href="/"
          className="flex items-center gap-3 no-underline"
          style={{ color: "var(--accent-primary)" }}
        >
          <span
            aria-hidden="true"
            className="flex h-10 w-10 items-center justify-center rounded-full text-xl"
            style={{
              backgroundColor: "var(--accent-soft)",
              border: "1px solid var(--accent-primary)",
            }}
          >
            ☾
          </span>
          <div>
            <SketchFillTitle text={t.appName} />
            <small
              className="block text-[11px] font-normal"
              style={{ color: "var(--text-secondary)" }}
            >
              {t.tagline}
            </small>
          </div>
        </Link>

        <div className="flex flex-wrap items-center gap-2">
          <div className="relative">
            <button
              type="button"
              onClick={() => setLocOpen((o) => !o)}
              className="cosmic-btn flex items-center gap-2 text-sm"
              aria-expanded={locOpen}
              aria-label={t.controls.locationLabel}
            >
              <span aria-hidden="true">⌖</span>
              <span>{activeLocationLabel}</span>
            </button>

            {locOpen && (
              <div
                className="cosmic-card absolute right-0 z-40 mt-2 w-72 p-3 shadow-xl"
                role="dialog"
                aria-label={t.controls.locationLabel}
              >
                <input
                  type="search"
                  value={query}
                  onChange={(e) => handleSearch(e.target.value)}
                  placeholder={tr("నగరం శోధించండి...", "Search city...")}
                  className="cosmic-input mb-2 text-sm"
                  autoFocus
                />
                <ul className="m-0 max-h-60 list-none space-y-1 overflow-y-auto p-0">
                  {searchResults.map((loc) => (
                    <li key={loc.id}>
                      <button
                        type="button"
                        onClick={() => {
                          setLocation(loc);
                          setLocOpen(false);
                        }}
                        className="w-full rounded-lg px-3 py-2 text-left text-sm transition-colors"
                        style={{
                          minHeight: "44px",
                          backgroundColor:
                            loc.id === location.id
                              ? "var(--accent-soft)"
                              : "transparent",
                          color:
                            loc.id === location.id
                              ? "var(--accent-primary)"
                              : "var(--text-primary)",
                        }}
                      >
                        <div className="font-medium">
                          {lang === "te" && loc.city_te ? loc.city_te : loc.city}
                        </div>
                        <div
                          className="text-xs"
                          style={{ color: "var(--text-secondary)" }}
                        >
                          {loc.country} · {loc.timezone}
                        </div>
                      </button>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>

          <button
            type="button"
            onClick={toggleLang}
            className="cosmic-btn text-sm font-medium"
          >
            {t.controls.languageToggle}
          </button>

          <button
            type="button"
            onClick={toggleTheme}
            className="cosmic-btn text-sm"
            aria-label={
              theme === "dark" ? t.controls.themeLight : t.controls.themeDark
            }
            title={
              theme === "dark" ? t.controls.themeLight : t.controls.themeDark
            }
          >
            {theme === "dark" ? "☀" : "☾"}
          </button>
        </div>
      </header>

      <div className="print-flow-block flex flex-1 flex-col md:flex-row">
        <nav
          aria-label="Primary navigation"
          className="no-print flex shrink-0 gap-1 overflow-x-auto px-3 py-2 md:w-[240px] md:flex-col md:overflow-visible md:p-4"
          style={{
            borderBottom: "1px solid var(--border)",
            borderRight: "1px solid var(--border)",
          }}
        >
          {navItems.map((item) => {
            const isActive = item.match.includes(pathname);
            return (
              <Link
                key={item.href}
                href={item.href}
                aria-current={isActive ? "page" : undefined}
                className="flex min-h-[44px] shrink-0 items-center gap-3 rounded-lg px-3.5 py-2.5 text-sm font-medium no-underline transition-colors"
                style={{
                  backgroundColor: isActive ? "var(--accent-soft)" : "transparent",
                  color: isActive
                    ? "var(--accent-primary)"
                    : "var(--text-secondary)",
                  border: isActive
                    ? "1px solid var(--accent-primary)"
                    : "1px solid transparent",
                }}
              >
                <span aria-hidden="true">{item.icon}</span>
                <span className="whitespace-nowrap">{item.label}</span>
              </Link>
            );
          })}
        </nav>

        <main className="mx-auto w-full max-w-[1400px] flex-1 p-4 md:p-6 print:max-w-none print:p-0">
          {children}
        </main>
      </div>

      <footer
        className="no-print px-4 py-5 text-center text-xs"
        style={{
          color: "var(--text-secondary)",
          borderTop: "1px solid var(--border)",
        }}
      >
        {t.appName} · {t.tagline} · v0.2.0
      </footer>
    </div>
  );
}
