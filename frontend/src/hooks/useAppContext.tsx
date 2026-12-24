"use client";

import React, { createContext, useContext, useEffect, useState } from "react";
import teDict from "@/locales/te.json";
import enDict from "@/locales/en.json";
import { DEFAULT_LOCATIONS } from "@/lib/locations";
import type { Language, LocationItem, ThemeMode } from "@/types/calendar";

type Dict = typeof teDict;

interface AppContextValue {
  lang: Language;
  setLang: (l: Language) => void;
  toggleLang: () => void;
  theme: ThemeMode;
  setTheme: (t: ThemeMode) => void;
  toggleTheme: () => void;
  location: LocationItem;
  setLocation: (loc: LocationItem) => void;
  selectedDate: string;
  setSelectedDate: (isoDate: string) => void;
  authToken: string | null;
  setAuthToken: (token: string | null) => void;
  t: Dict;
  tr: (te: string, en: string) => string;
}

const AppContext = createContext<AppContextValue | null>(null);

function todayIsoLocal(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export function AppProvider({ children }: { children: React.ReactNode }) {
  const [lang, setLang] = useState<Language>("te");
  const [theme, setTheme] = useState<ThemeMode>("dark");
  const [location, setLocation] = useState<LocationItem>(DEFAULT_LOCATIONS[0]);
  const [selectedDate, setSelectedDate] = useState<string>(todayIsoLocal);
  const [authToken, setAuthToken] = useState<string | null>(null);

  useEffect(() => {
    document.documentElement.lang = lang;
  }, [lang]);

  useEffect(() => {
    document.documentElement.setAttribute("data-theme", theme);
  }, [theme]);

  useEffect(() => {
    try {
      const savedLoc = localStorage.getItem("tk_location");
      if (savedLoc) {
        const parsed = JSON.parse(savedLoc) as LocationItem;
        if (parsed?.timezone && typeof parsed.latitude === "number") {
          setLocation(parsed);
        }
      }
      const savedTheme = localStorage.getItem("tk_theme");
      if (savedTheme === "light" || savedTheme === "dark") {
        setTheme(savedTheme);
      }
      const savedLang = localStorage.getItem("tk_lang");
      if (savedLang === "te" || savedLang === "en") {
        setLang(savedLang);
      }
      const savedToken = sessionStorage.getItem("tk_token");
      if (savedToken) {
        setAuthToken(savedToken);
      }
    } catch {
      // ignore storage access issues
    }
  }, []);

  const handleSetLocation = (loc: LocationItem) => {
    setLocation(loc);
    try {
      localStorage.setItem("tk_location", JSON.stringify(loc));
    } catch {
      // ignore
    }
  };

  const handleSetTheme = (next: ThemeMode) => {
    setTheme(next);
    try {
      localStorage.setItem("tk_theme", next);
    } catch {
      // ignore
    }
  };

  const handleSetLang = (next: Language) => {
    setLang(next);
    try {
      localStorage.setItem("tk_lang", next);
    } catch {
      // ignore
    }
  };

  const handleSetToken = (tok: string | null) => {
    setAuthToken(tok);
    try {
      if (tok) sessionStorage.setItem("tk_token", tok);
      else sessionStorage.removeItem("tk_token");
    } catch {
      // ignore
    }
  };

  const dict = lang === "te" ? teDict : enDict;

  return (
    <AppContext.Provider
      value={{
        lang,
        setLang: handleSetLang,
        toggleLang: () => handleSetLang(lang === "te" ? "en" : "te"),
        theme,
        setTheme: handleSetTheme,
        toggleTheme: () => handleSetTheme(theme === "dark" ? "light" : "dark"),
        location,
        setLocation: handleSetLocation,
        selectedDate,
        setSelectedDate,
        authToken,
        setAuthToken: handleSetToken,
        t: dict,
        tr: (te: string, en: string) => (lang === "te" ? te : en),
      }}
    >
      {children}
    </AppContext.Provider>
  );
}

export function useApp(): AppContextValue {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error("useApp must be used inside AppProvider");
  return ctx;
}
