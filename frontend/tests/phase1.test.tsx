import React from "react";
import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, waitFor, fireEvent } from "@testing-library/react";
import { AppProvider } from "@/hooks/useAppContext";
import { AppShell } from "@/components/layout/AppShell";
import { LiveLunarClock } from "@/components/lunar-clock/LiveLunarClock";

vi.mock("next/navigation", () => ({
  usePathname: () => "/",
}));

describe("Phase 1 Frontend Foundation", () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    localStorage.clear();
    sessionStorage.clear();
  });

  it("renders only the six active navigation modules and excludes deferred modules", () => {
    render(
      <AppProvider>
        <AppShell>
          <div>Content</div>
        </AppShell>
      </AppProvider>
    );

    const nav = screen.getByRole("navigation", { name: "Primary navigation" });
    expect(nav).toHaveTextContent("క్యాలెండర్");
    expect(nav).toHaveTextContent("పంచాంగం");
    expect(nav).toHaveTextContent("జన్మదినం");
    expect(nav).toHaveTextContent("తేదీ మార్పిడి");
    expect(nav).toHaveTextContent("పండుగలు");
    expect(nav).toHaveTextContent("నా కుటుంబం");

    expect(nav).not.toHaveTextContent("ముహూర్తాలు");
    expect(nav).not.toHaveTextContent("Muhurtham");
    expect(nav).not.toHaveTextContent("జాతకం");
    expect(nav).not.toHaveTextContent("Kundali");
  });

  it("toggles language between Telugu and English and theme between dark and light", () => {
    render(
      <AppProvider>
        <AppShell>
          <div>Body</div>
        </AppShell>
      </AppProvider>
    );

    expect(document.documentElement.getAttribute("data-theme")).toBe("dark");
    fireEvent.click(screen.getByRole("button", { name: "వెలుతురు థీమ్" }));
    expect(document.documentElement.getAttribute("data-theme")).toBe("light");

    fireEvent.click(screen.getByRole("button", { name: "English" }));
    expect(screen.getByRole("navigation", { name: "Primary navigation" })).toHaveTextContent("Panchangam");
  });

  it("LiveLunarClock has no slider and renders offline notice when API is unavailable", async () => {
    vi.spyOn(globalThis, "fetch").mockRejectedValue(new Error("offline"));

    const { container } = render(
      <AppProvider>
        <LiveLunarClock />
      </AppProvider>
    );

    expect(container.querySelector('input[type="range"]')).toBeNull();
    await waitFor(() => {
      expect(screen.getByRole("alert")).toBeInTheDocument();
    });
  });

  it("LiveLunarClock displays live Tithi progress and countdown from verified intervals", async () => {
    const now = Date.now();
    const start = new Date(now - 6 * 3600 * 1000).toISOString();
    const end = new Date(now + 18 * 3600 * 1000).toISOString();

    vi.spyOn(globalThis, "fetch").mockResolvedValue({
      ok: true,
      json: async () => ({
        meta: {
          engine_version: "0.2.0",
          convention: "DRIK_GANITHA_AMANTA_LAHIRI",
          location: {
            id: "visakhapatnam-in",
            city: "Visakhapatnam",
            country: "India",
            latitude: 17.6868,
            longitude: 83.2185,
            timezone: "Asia/Kolkata",
          },
          generated_at_utc: new Date(now).toISOString(),
          data_status: "VERIFIED",
          warnings: [],
          supported_date_range: { min_year: 1850, max_year: 2150 },
        },
        server_time_utc: new Date(now).toISOString(),
        current_tithi: { id: "SHUKLA_PANCHAMI", te: "శుక్ల పంచమి", en: "Shukla Panchami" },
        next_tithi: { id: "SHUKLA_SHASHTI", te: "శుక్ల షష్ఠి", en: "Shukla Shashti" },
        paksham: { id: "SHUKLA", te: "శుక్ల పక్షం", en: "Shukla Paksham" },
        masam: { id: "MARGASHIRAM", te: "మార్గశిరం", en: "Margashiram" },
        is_adhika_masam: false,
        tithi_start_utc: start,
        tithi_end_utc: end,
        tithi_start_local: "10:41",
        tithi_end_local: "10:41 (+1d)",
        moon_phase: {
          illumination_pct: 25.0,
          phase_angle_deg: 60.0,
          waxing: true,
          label: { id: "WAXING_CRESCENT", te: "వెలగడం చంద్రవంక", en: "Waxing Crescent" },
        },
      }),
    } as Response);

    const { container } = render(
      <AppProvider>
        <LiveLunarClock />
      </AppProvider>
    );

    expect(container.querySelector('input[type="range"]')).toBeNull();
    await waitFor(() => {
      expect(screen.getByText("శుక్ల పంచమి")).toBeInTheDocument();
      expect(screen.getByText("25.0%")).toBeInTheDocument();
    });
  });
});
