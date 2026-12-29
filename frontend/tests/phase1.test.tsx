import React from "react";
import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, waitFor, fireEvent } from "@testing-library/react";
import { AppProvider } from "@/hooks/useAppContext";
import { AppShell } from "@/components/layout/AppShell";
import { LiveLunarClock } from "@/components/lunar-clock/LiveLunarClock";
import { Time12HourInput } from "@/components/forms/Time12HourInput";
import { DateDDMMYYYYInput } from "@/components/forms/DateDDMMYYYYInput";
import BirthdayPage from "@/app/birthday/page";
import FamilyPage from "@/app/family/page";
import {
  formatAnyLocalTimesTo12h,
  formatDateDDMMYYYY,
  formatTime12h,
  parseDDMMYYYYToIso,
} from "@/lib/timeFormat";
import { buildWholeYearPrintableHtml } from "@/lib/printableCalendar";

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

  it("buildWholeYearPrintableHtml includes saved birthdays & photos and skips Live Clock, Panchangam, and Teedi Marpidi", () => {
    const html = buildWholeYearPrintableHtml({
      year: 2026,
      months: [
        {
          meta: {
            engine_version: "0.2.0",
            convention: "DRIK_GANITHA_AMANTA_LAHIRI",
            location: {
              id: "hyderabad-in",
              city: "Hyderabad",
              country: "India",
              latitude: 17.385,
              longitude: 78.4867,
              timezone: "Asia/Kolkata",
            },
            generated_at_utc: "2026-12-24T00:00:00Z",
            data_status: "VERIFIED",
            warnings: [],
            supported_date_range: { min_year: 1850, max_year: 2150 },
          },
          year: 2026,
          month: 4,
          month_name: { id: "MONTH_4", te: "ఏప్రిల్", en: "April" },
          samvatsaram_summary: { id: "PARABHAVA", te: "పరాభవ", en: "Parabhava" },
          masam_summary: "చైత్రం / వైశాఖం",
          cells: [
            {
              gregorian_date: "2026-04-26",
              day: 26,
              in_current_month: true,
              sunrise_tithi: { id: "SHUKLA_DASHAMI", te: "శుక్ల దశమి", en: "Shukla Dashami" },
              abhijit_local: "11:55 - 12:40",
              amrita_local: "09:10 - 10:42",
              tithi_status: "REGULAR",
              paksham: { id: "SHUKLA", te: "శుక్ల పక్షం", en: "Shukla Paksham" },
              masam: { id: "VAISHAKHAM", te: "వైశాఖం", en: "Vaishakham" },
              is_adhika_masam: false,
              festivals: [],
              has_vratham: false,
            },
          ],
        },
      ],
      familyEvents: [
        {
          member_id: "m1",
          member_name: "Ravi",
          relationship: "Brother",
          photo_data_url: "data:image/jpeg;base64,AAAA",
          event_type: "GREGORIAN_BIRTHDAY",
          gregorian_date: "2026-04-26",
          days_remaining: 0,
          telugu_info_te: "జన్మ తేదీ 1999-04-26",
          telugu_info_en: "Born 1999-04-26",
          label_te: "Ravi జన్మదినం",
          label_en: "Ravi Birthday",
        },
      ],
      festivals: [],
      location: {
        id: "hyderabad-in",
        city: "Hyderabad",
        country: "India",
        latitude: 17.385,
        longitude: 78.4867,
        timezone: "Asia/Kolkata",
      },
      lang: "te",
    });

    expect(html).toContain("Ravi");
    expect(html).toContain("data:image/jpeg;base64,AAAA");
    expect(html).toContain("ఏప్రిల్ 2026");
    expect(html).toContain("break-inside: avoid");
    expect(html).toContain('class="last-birthdays-page"');
    expect(html).toContain('class="passport-photo"');
    expect(html).toContain('class="month-birthdays"');
    expect(html).toContain('class="float-card good-days-card"');
    expect(html).toContain("11:55 AM - 12:40 PM");
    expect(html).toContain("26-04-2026");
    expect(html).toContain("జన్మ తేదీ 26-04-1999");
    expect(html.indexOf('class="month-page"')).toBeLessThan(
      html.indexOf('class="last-birthdays-page"')
    );
    expect(html).not.toContain("ప్రత్యక్ష తిథి చక్రం");
    expect(html).not.toContain("దిన పంచాంగం");
    expect(html).not.toContain("తేదీ మార్పిడి");
  });

  it("Time12HourInput enforces 12-hour AM/PM selection while emitting canonical 24h strings", () => {
    const onChange = vi.fn();
    render(<Time12HourInput id="test-time" value="14:45" onChange={onChange} />);

    const hourSelect = screen.getByLabelText("Hour (12-hour)") as HTMLSelectElement;
    const minSelect = screen.getByLabelText("Minute") as HTMLSelectElement;
    const periodSelect = screen.getByLabelText("AM or PM") as HTMLSelectElement;

    expect(hourSelect.value).toBe("02");
    expect(minSelect.value).toBe("45");
    expect(periodSelect.value).toBe("PM");
    expect(formatTime12h("14:45")).toBe("02:45 PM");
    expect(formatTime12h("00:15")).toBe("12:15 AM");
    expect(formatAnyLocalTimesTo12h("2026-12-30 14:58:10")).toBe(
      "30-12-2026 02:58 PM"
    );

    fireEvent.change(hourSelect, { target: { value: "12" } });
    expect(onChange).toHaveBeenLastCalledWith("12:45");

    fireEvent.change(periodSelect, { target: { value: "AM" } });
    expect(onChange).toHaveBeenLastCalledWith("02:45");

    fireEvent.click(screen.getByLabelText("Clear birth time"));
    expect(onChange).toHaveBeenLastCalledWith("");
  });

  it("DateDDMMYYYYInput displays DD-MM-YYYY and emits canonical YYYY-MM-DD", () => {
    const onChange = vi.fn();
    render(
      <DateDDMMYYYYInput
        id="test-date"
        value="1999-04-26"
        onChange={onChange}
        required
      />
    );

    const textInput = screen.getByPlaceholderText("DD-MM-YYYY") as HTMLInputElement;
    expect(textInput.value).toBe("26-04-1999");
    expect(formatDateDDMMYYYY("2026-12-29")).toBe("29-12-2026");
    expect(parseDDMMYYYYToIso("29-02-2024")).toBe("2024-02-29");
    expect(parseDDMMYYYYToIso("31-02-2024")).toBeNull();

    fireEvent.change(textInput, { target: { value: "29-12-2026" } });
    expect(onChange).toHaveBeenLastCalledWith("2026-12-29");
  });

  it("BirthdayPage shows Save to My Family link with entered details and FamilyPage prefills them", async () => {
    vi.spyOn(globalThis, "fetch").mockImplementation(async (input) => {
      const url = typeof input === "string" ? input : input.toString();
      if (url.includes("/birthday/calculate")) {
        return {
          ok: true,
          json: async () => ({
            meta: {
              engine_version: "0.4.0",
              convention: "DRIK_GANITHA_AMANTA_LAHIRI",
              location: {
                id: "hyderabad-in",
                city: "Hyderabad",
                country: "India",
                latitude: 17.385,
                longitude: 78.4867,
                timezone: "Asia/Kolkata",
              },
              generated_at_utc: "2026-12-29T00:00:00Z",
              data_status: "VERIFIED",
              warnings: [],
              supported_date_range: { min_year: 1850, max_year: 2150 },
            },
            birth_date: "1999-04-26",
            birth_time: "14:30:00",
            birth_time_known: true,
            weekday: { id: "MONDAY", te: "సోమవారం", en: "Monday" },
            samvatsaram: { id: "PRAMATHI", te: "ప్రమాది", en: "Pramathi" },
            masam: { id: "VAISHAKHAM", te: "వైశాఖం", en: "Vaishakham" },
            is_adhika_masam: false,
            paksham: { id: "SHUKLA", te: "శుక్ల పక్షం", en: "Shukla Paksham" },
            janma_tithi: { id: "SHUKLA_DASHAMI", te: "శుక్ల దశమి", en: "Shukla Dashami" },
            janma_nakshatra: { id: "MAGHA", te: "మఘ", en: "Magha" },
            nakshatra_pada: 2,
            janma_rashi: { id: "SIMHA", te: "సింహం", en: "Simha" },
            yoga: { id: "VRIDDHI", te: "వృద్ధి", en: "Vriddhi" },
            karana: { id: "TAITILA", te: "తైతిల", en: "Taitila" },
            possible_tithis: [],
            possible_nakshatras: [],
            explanation: "Exact birth time calculation.",
          }),
        } as Response;
      }
      if (url.includes("/birthday/upcoming")) {
        return {
          ok: true,
          json: async () => ({
            convention_used: "JANMA_NAKSHATRA",
            upcoming: [],
          }),
        } as Response;
      }
      return {
        ok: true,
        json: async () => ({ members: [], events: [] }),
      } as Response;
    });

    const { unmount } = render(
      <AppProvider>
        <BirthdayPage />
      </AppProvider>
    );

    fireEvent.change(screen.getByPlaceholderText("DD-MM-YYYY"), {
      target: { value: "26-04-1999" },
    });
    fireEvent.change(screen.getByLabelText("Hour (12-hour)"), {
      target: { value: "02" },
    });
    fireEvent.change(screen.getByLabelText("Minute"), {
      target: { value: "30" },
    });
    fireEvent.change(screen.getByLabelText("AM or PM"), {
      target: { value: "PM" },
    });
    fireEvent.change(screen.getByLabelText("జన్మస్థలం"), {
      target: { value: "hyderabad-in" },
    });
    fireEvent.change(screen.getByLabelText("వార్షిక జన్మదిన సంప్రదాయం"), {
      target: { value: "JANMA_NAKSHATRA" },
    });

    fireEvent.click(screen.getByRole("button", { name: "ఫలితం చూడండి" }));

    const saveLink = await screen.findByRole("link", {
      name: /నా కుటుంబంలో సేవ్ చేయండి/,
    });
    const href = saveLink.getAttribute("href") || "";
    expect(href).toContain("birth_date=1999-04-26");
    expect(href).toContain("birth_time=14%3A30");
    expect(href).toContain("birth_city=Hyderabad");
    expect(href).toContain("method=JANMA_NAKSHATRA");
    unmount();

    const prevUrl = window.location.href;
    window.history.replaceState({}, "", href);
    try {
      render(
        <AppProvider>
          <FamilyPage />
        </AppProvider>
      );

      await waitFor(() => {
        expect(
          (screen.getByLabelText("పుట్టిన తేదీ") as HTMLInputElement).value
        ).toBe("26-04-1999");
      });
      expect((screen.getByLabelText("Hour (12-hour)") as HTMLSelectElement).value).toBe("02");
      expect((screen.getByLabelText("Minute") as HTMLSelectElement).value).toBe("30");
      expect((screen.getByLabelText("AM or PM") as HTMLSelectElement).value).toBe("PM");
      expect((screen.getByLabelText("జన్మస్థలం") as HTMLSelectElement).value).toBe("Hyderabad");
      expect((screen.getByLabelText("వార్షిక జన్మదిన సంప్రదాయం") as HTMLSelectElement).value).toBe("JANMA_NAKSHATRA");
    } finally {
      window.history.replaceState({}, "", prevUrl);
    }
  });
});
