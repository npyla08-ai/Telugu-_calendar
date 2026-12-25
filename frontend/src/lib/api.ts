import type {
  BirthdayCalculationResponse,
  ConverterGregorianResponse,
  ConverterTeluguResponse,
  FamilyCalendarEvent,
  FamilyMember,
  FestivalsResponse,
  GregorianCalendarResponse,
  LocationItem,
  LunarClockResponse,
  PanchangamResponse,
  TeluguCalendarResponse,
  UpcomingBirthdayResponse,
} from "@/types/calendar";

const API_BASE =
  process.env.NEXT_PUBLIC_API_BASE_URL || "http://localhost:8000/api/v1";

export class ApiError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.status = status;
  }
}

function getFamilyProfileId(): string {
  if (typeof window === "undefined") return "local-household";
  try {
    let pid = window.localStorage.getItem("tk_family_profile_id");
    if (!pid) {
      pid =
        typeof crypto !== "undefined" && typeof crypto.randomUUID === "function"
          ? crypto.randomUUID()
          : `fam-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
      window.localStorage.setItem("tk_family_profile_id", pid);
    }
    return pid;
  } catch {
    return "local-household";
  }
}

async function requestJson<T>(
  path: string,
  options: RequestInit = {},
  token?: string | null
): Promise<T> {
  const headers: Record<string, string> = {
    "Content-Type": "application/json",
    "X-Family-Profile-Id": getFamilyProfileId(),
    ...(options.headers as Record<string, string> | undefined),
  };
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  const res = await fetch(`${API_BASE}${path}`, {
    ...options,
    headers,
    cache: "no-store",
  });

  if (!res.ok) {
    let detail = `HTTP ${res.status}`;
    try {
      const body = await res.json();
      if (body?.detail) detail = String(body.detail);
    } catch {
      // ignore non-json error bodies
    }
    throw new ApiError(detail, res.status);
  }
  return (await res.json()) as T;
}

function locParams(loc: LocationItem): string {
  const q = new URLSearchParams({
    city: loc.city,
    country: loc.country,
    lat: String(loc.latitude),
    lon: String(loc.longitude),
    tz: loc.timezone,
    location_id: loc.id,
  });
  return q.toString();
}

export const api = {
  searchLocations: (query: string) =>
    requestJson<{ locations: LocationItem[] }>(
      `/locations/search?q=${encodeURIComponent(query)}`
    ),

  getLunarClock: (loc: LocationItem) =>
    requestJson<LunarClockResponse>(`/lunar-clock?${locParams(loc)}`),

  getGregorianCalendar: (year: number, month: number, loc: LocationItem) =>
    requestJson<GregorianCalendarResponse>(
      `/calendar/gregorian?year=${year}&month=${month}&${locParams(loc)}`
    ),

  getTeluguCalendar: (
    samvatsaraYear: number,
    masamId: string,
    isAdhika: boolean,
    loc: LocationItem
  ) =>
    requestJson<TeluguCalendarResponse>(
      `/calendar/telugu?year=${samvatsaraYear}&masam=${encodeURIComponent(
        masamId
      )}&adhika=${isAdhika}&${locParams(loc)}`
    ),

  getPanchangam: (date: string, loc: LocationItem) =>
    requestJson<PanchangamResponse>(
      `/panchangam?date=${encodeURIComponent(date)}&${locParams(loc)}`
    ),

  convertGregorianToTelugu: (payload: {
    date: string;
    time?: string | null;
    location: LocationItem;
  }) =>
    requestJson<ConverterGregorianResponse>("/convert/gregorian", {
      method: "POST",
      body: JSON.stringify(payload),
    }),

  convertTeluguToGregorian: (payload: {
    samvatsaram_id: string;
    gregorian_year: number;
    masam_id: string;
    paksham_id: string;
    tithi_number: number;
    is_adhika_masam: boolean;
    location: LocationItem;
  }) =>
    requestJson<ConverterTeluguResponse>("/convert/telugu", {
      method: "POST",
      body: JSON.stringify(payload),
    }),

  calculateBirthday: (payload: {
    birth_date: string;
    birth_time?: string | null;
    location: LocationItem;
  }) =>
    requestJson<BirthdayCalculationResponse>("/birthday/calculate", {
      method: "POST",
      body: JSON.stringify(payload),
    }),

  getUpcomingBirthdays: (payload: {
    birth_date: string;
    birth_time?: string | null;
    location: LocationItem;
    observance_method: "JANMA_TITHI" | "JANMA_NAKSHATRA";
    years_ahead?: number;
  }) =>
    requestJson<UpcomingBirthdayResponse>("/birthday/upcoming", {
      method: "POST",
      body: JSON.stringify(payload),
    }),

  getFestivals: (year: number, loc: LocationItem, category?: string) =>
    requestJson<FestivalsResponse>(
      `/festivals?year=${year}&${locParams(loc)}${
        category ? `&category=${encodeURIComponent(category)}` : ""
      }`
    ),

  register: (email: string, password: string, preferred_language: string) =>
    requestJson<{ access_token: string; user: { id: string; email: string } }>(
      "/auth/register",
      {
        method: "POST",
        body: JSON.stringify({ email, password, preferred_language }),
      }
    ),

  login: (email: string, password: string) =>
    requestJson<{ access_token: string; user: { id: string; email: string } }>(
      "/auth/login",
      {
        method: "POST",
        body: JSON.stringify({ email, password }),
      }
    ),

  deleteAccount: (token: string) =>
    requestJson<{ deleted: boolean }>(
      "/auth/account",
      { method: "DELETE" },
      token
    ),

  getFamily: () =>
    requestJson<{ members: FamilyMember[] }>("/family"),

  getFamilyEvents: (loc: LocationItem, year?: number) =>
    requestJson<{
      events: FamilyCalendarEvent[];
    }>(
      `/family/events?${locParams(loc)}${year ? `&year=${year}` : ""}`
    ),

  addFamilyMember: (payload: Omit<FamilyMember, "id">) =>
    requestJson<FamilyMember>("/family", {
      method: "POST",
      body: JSON.stringify(payload),
    }),

  updateFamilyMember: (
    id: string,
    payload: Partial<Omit<FamilyMember, "id">>
  ) =>
    requestJson<FamilyMember>(`/family/${encodeURIComponent(id)}`, {
      method: "PATCH",
      body: JSON.stringify(payload),
    }),

  deleteFamilyMember: (id: string) =>
    requestJson<{ deleted: boolean }>(`/family/${encodeURIComponent(id)}`, {
      method: "DELETE",
    }),
};
