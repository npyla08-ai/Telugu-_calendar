import type {
  BirthdayCalculationResponse,
  ConverterGregorianResponse,
  ConverterTeluguResponse,
  FamilyCalendarEvent,
  FamilyMember,
  FestivalsResponse,
  GregorianCalendarResponse,
  GregorianYearCalendarResponse,
  LocationItem,
  LunarClockResponse,
  PanchangamResponse,
  TeluguCalendarResponse,
  UpcomingBirthdayResponse,
} from "@/types/calendar";

const API_BASE =
  process.env.NEXT_PUBLIC_API_BASE_URL || "http://localhost:8000/api/v1";

const CACHE_PREFIX = "tk_api_cache_v2:";
const memReadCache = new Map<string, { value: unknown; expiresAt: number }>();
const inflightGets = new Map<string, Promise<unknown>>();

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

function readClientCache<T>(cacheKey: string): T | null {
  const now = Date.now();
  const mem = memReadCache.get(cacheKey);
  if (mem) {
    if (mem.expiresAt > now) return mem.value as T;
    memReadCache.delete(cacheKey);
  }
  if (typeof window === "undefined") return null;
  try {
    const raw = window.sessionStorage.getItem(`${CACHE_PREFIX}${cacheKey}`);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as { value: T; expiresAt: number };
    if (parsed.expiresAt > now) {
      memReadCache.set(cacheKey, parsed);
      return parsed.value;
    }
    window.sessionStorage.removeItem(`${CACHE_PREFIX}${cacheKey}`);
  } catch {
    // ignore storage quota or parse errors
  }
  return null;
}

function writeClientCache(cacheKey: string, value: unknown, ttlMs: number): void {
  const entry = { value, expiresAt: Date.now() + ttlMs };
  memReadCache.set(cacheKey, entry);
  if (memReadCache.size > 150) {
    const firstKey = memReadCache.keys().next().value;
    if (firstKey) memReadCache.delete(firstKey);
  }
  if (typeof window === "undefined") return;
  try {
    window.sessionStorage.setItem(
      `${CACHE_PREFIX}${cacheKey}`,
      JSON.stringify(entry)
    );
  } catch {
    // ignore storage quota errors (e.g., large photo payloads)
  }
}

function invalidateFamilyCache(): void {
  for (const key of Array.from(memReadCache.keys())) {
    if (key.includes("/family")) memReadCache.delete(key);
  }
  if (typeof window === "undefined") return;
  try {
    for (let i = window.sessionStorage.length - 1; i >= 0; i--) {
      const k = window.sessionStorage.key(i);
      if (k && k.startsWith(CACHE_PREFIX) && k.includes("/family")) {
        window.sessionStorage.removeItem(k);
      }
    }
  } catch {
    // ignore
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

async function cachedGet<T>(
  path: string,
  ttlMs: number,
  profileScoped = false
): Promise<T> {
  const scope = profileScoped ? `${getFamilyProfileId()}:` : "";
  const cacheKey = `${scope}${path}`;
  const cached = readClientCache<T>(cacheKey);
  if (cached !== null) return cached;

  const existing = inflightGets.get(cacheKey);
  if (existing) return existing as Promise<T>;

  const promise = requestJson<T>(path)
    .then((data) => {
      writeClientCache(cacheKey, data, ttlMs);
      return data;
    })
    .finally(() => {
      inflightGets.delete(cacheKey);
    });
  inflightGets.set(cacheKey, promise);
  return promise;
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

const LONG_TTL_MS = 24 * 60 * 60 * 1000;
const SHORT_TTL_MS = 5 * 60 * 1000;

export const api = {
  searchLocations: (query: string) =>
    cachedGet<{ locations: LocationItem[] }>(
      `/locations/search?q=${encodeURIComponent(query)}`,
      LONG_TTL_MS
    ),

  getLunarClock: (loc: LocationItem) =>
    requestJson<LunarClockResponse>(`/lunar-clock?${locParams(loc)}`),

  getGregorianCalendar: (year: number, month: number, loc: LocationItem) =>
    cachedGet<GregorianCalendarResponse>(
      `/calendar/gregorian?year=${year}&month=${month}&${locParams(loc)}`,
      LONG_TTL_MS
    ),

  getGregorianCalendarYear: async (year: number, loc: LocationItem) => {
    const locQ = locParams(loc);
    const res = await cachedGet<GregorianYearCalendarResponse>(
      `/calendar/gregorian-year?year=${year}&${locQ}`,
      LONG_TTL_MS
    );
    for (const m of res.months) {
      writeClientCache(
        `/calendar/gregorian?year=${year}&month=${m.month}&${locQ}`,
        m,
        LONG_TTL_MS
      );
    }
    return res;
  },

  getTeluguCalendar: (
    samvatsaraYear: number,
    masamId: string,
    isAdhika: boolean,
    loc: LocationItem
  ) =>
    cachedGet<TeluguCalendarResponse>(
      `/calendar/telugu?year=${samvatsaraYear}&masam=${encodeURIComponent(
        masamId
      )}&adhika=${isAdhika}&${locParams(loc)}`,
      LONG_TTL_MS
    ),

  getPanchangam: (date: string, loc: LocationItem) =>
    cachedGet<PanchangamResponse>(
      `/panchangam?date=${encodeURIComponent(date)}&${locParams(loc)}`,
      SHORT_TTL_MS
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
    cachedGet<FestivalsResponse>(
      `/festivals?year=${year}&${locParams(loc)}${
        category ? `&category=${encodeURIComponent(category)}` : ""
      }`,
      LONG_TTL_MS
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
    cachedGet<{ members: FamilyMember[] }>("/family", SHORT_TTL_MS, true),

  getFamilyEvents: (loc: LocationItem, year?: number) =>
    cachedGet<{
      events: FamilyCalendarEvent[];
    }>(
      `/family/events?${locParams(loc)}${year ? `&year=${year}` : ""}`,
      SHORT_TTL_MS,
      true
    ),

  addFamilyMember: async (payload: Omit<FamilyMember, "id">) => {
    const res = await requestJson<FamilyMember>("/family", {
      method: "POST",
      body: JSON.stringify(payload),
    });
    invalidateFamilyCache();
    return res;
  },

  updateFamilyMember: async (
    id: string,
    payload: Partial<Omit<FamilyMember, "id">>
  ) => {
    const res = await requestJson<FamilyMember>(`/family/${encodeURIComponent(id)}`, {
      method: "PATCH",
      body: JSON.stringify(payload),
    });
    invalidateFamilyCache();
    return res;
  },

  deleteFamilyMember: async (id: string) => {
    const res = await requestJson<{ deleted: boolean }>(
      `/family/${encodeURIComponent(id)}`,
      {
        method: "DELETE",
      }
    );
    invalidateFamilyCache();
    return res;
  },
};
