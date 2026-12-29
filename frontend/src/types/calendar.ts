export type Language = "te" | "en";
export type ThemeMode = "dark" | "light";
export type DataStatus = "VERIFIED" | "UNAVAILABLE" | "PARTIAL" | "AMBIGUOUS";

export interface LocationItem {
  id: string;
  city: string;
  city_te?: string;
  country: string;
  country_te?: string;
  latitude: number;
  longitude: number;
  timezone: string;
}

export interface ApiMeta {
  engine_version: string;
  convention: string;
  location: LocationItem;
  generated_at_utc: string;
  data_status: DataStatus;
  warnings: string[];
  supported_date_range: {
    min_year: number;
    max_year: number;
  };
}

export interface BilingualLabel {
  id: string;
  te: string;
  en: string;
}

export interface TransitionWindow {
  item: BilingualLabel;
  pada?: number | null;
  start_utc: string;
  end_utc: string;
  start_local: string;
  end_local: string;
  crosses_midnight?: boolean;
}

export interface TimeWindow {
  name: BilingualLabel;
  start_local: string;
  end_local: string;
  start_utc: string;
  end_utc: string;
  is_auspicious: boolean;
}

export interface PanchangamData {
  date: string;
  weekday: BilingualLabel;
  samvatsaram: BilingualLabel;
  shaka_year: number;
  masam: BilingualLabel;
  is_adhika_masam: boolean;
  paksham: BilingualLabel;
  ruthuvu: BilingualLabel;
  ayanam: BilingualLabel;
  sunrise_local: string | null;
  sunset_local: string | null;
  moonrise_local: string | null;
  moonset_local: string | null;
  special_sun_condition?: string | null;
  moon_phase: {
    illumination_pct: number;
    phase_angle_deg: number;
    waxing: boolean;
    label: BilingualLabel;
  };
  sunrise_tithi: BilingualLabel;
  sunrise_nakshatra: BilingualLabel;
  sunrise_nakshatra_pada: number;
  sunrise_rashi?: BilingualLabel | null;
  chandrashtama_rashi?: BilingualLabel | null;
  sunrise_yoga: BilingualLabel;
  sunrise_karana: BilingualLabel;
  current_tithi?: BilingualLabel | null;
  current_nakshatra?: BilingualLabel | null;
  current_nakshatra_pada?: number | null;
  current_rashi?: BilingualLabel | null;
  current_yoga?: BilingualLabel | null;
  current_karana?: BilingualLabel | null;
  tithi_transitions: TransitionWindow[];
  nakshatra_transitions: TransitionWindow[];
  yoga_transitions: TransitionWindow[];
  karana_transitions: TransitionWindow[];
  timings: {
    rahu_kalam: TimeWindow | null;
    yamagandam: TimeWindow | null;
    gulika_kalam: TimeWindow | null;
    abhijit_muhurtham: TimeWindow | null;
    brahma_muhurtham?: TimeWindow | null;
    pradosha_kalam?: TimeWindow | null;
    nishita_muhurtham?: TimeWindow | null;
    durmuhurtham: TimeWindow[];
    varjyam: TimeWindow[];
    amrita_ghadiyalu: TimeWindow[];
  };
  hora_day?: TimeWindow[];
  hora_night?: TimeWindow[];
  gowri_day?: TimeWindow[];
  gowri_night?: TimeWindow[];
}

export interface PanchangamResponse {
  meta: ApiMeta;
  panchangam: PanchangamData;
}

export interface CalendarCell {
  gregorian_date: string;
  day: number;
  in_current_month: boolean;
  sunrise_tithi: BilingualLabel | null;
  tithi_end_local?: string | null;
  sunrise_nakshatra?: BilingualLabel | null;
  sunrise_local?: string | null;
  abhijit_local?: string | null;
  amrita_local?: string | null;
  rahu_kalam_local?: string | null;
  durmuhurtham_local?: string | null;
  varjyam_local?: string | null;
  tithi_status?: "REGULAR" | "REPEATED" | "SKIPPED_AT_SUNRISE";
  paksham: BilingualLabel | null;
  masam: BilingualLabel | null;
  is_adhika_masam: boolean;
  lunar_phase_marker?: "POURNAMI" | "AMAVASYA" | "EKADASHI" | null;
  festivals: { id: string; te: string; en: string; category: string }[];
  has_vratham: boolean;
  has_family_event?: boolean;
}

export interface GregorianCalendarResponse {
  meta: ApiMeta;
  year: number;
  month: number;
  month_name: BilingualLabel;
  samvatsaram_summary: BilingualLabel;
  masam_summary: string;
  cells: CalendarCell[];
}

export interface GregorianYearCalendarResponse {
  meta: ApiMeta;
  year: number;
  months: GregorianCalendarResponse[];
}

export interface TeluguCalendarDay {
  gregorian_date: string;
  tithi: BilingualLabel;
  paksham: BilingualLabel;
  tithi_number: number;
  is_repeated: boolean;
  has_skipped_before: boolean;
  sunrise_local: string | null;
  festivals: { id: string; te: string; en: string; category: string }[];
  lunar_phase_marker?: "POURNAMI" | "AMAVASYA" | "EKADASHI" | null;
}

export interface TeluguCalendarResponse {
  meta: ApiMeta;
  samvatsaram: BilingualLabel;
  shaka_year: number;
  masam: BilingualLabel;
  is_adhika_masam: boolean;
  gregorian_start: string;
  gregorian_end: string;
  days: TeluguCalendarDay[];
}

export interface LunarClockResponse {
  meta: ApiMeta;
  server_time_utc: string;
  current_tithi: BilingualLabel;
  next_tithi: BilingualLabel;
  paksham: BilingualLabel;
  masam: BilingualLabel;
  is_adhika_masam: boolean;
  tithi_start_utc: string;
  tithi_end_utc: string;
  tithi_start_local: string;
  tithi_end_local: string;
  moon_phase: {
    illumination_pct: number;
    phase_angle_deg: number;
    waxing: boolean;
    label: BilingualLabel;
  };
}

export interface BirthdayCalculationResponse {
  meta: ApiMeta;
  birth_date: string;
  birth_time: string | null;
  birth_time_known: boolean;
  weekday: BilingualLabel;
  samvatsaram: BilingualLabel | null;
  masam: BilingualLabel | null;
  is_adhika_masam: boolean | null;
  paksham: BilingualLabel | null;
  janma_tithi: BilingualLabel | null;
  janma_nakshatra: BilingualLabel | null;
  nakshatra_pada: number | null;
  janma_rashi: BilingualLabel | null;
  yoga: BilingualLabel | null;
  karana: BilingualLabel | null;
  sunrise_reference?: PanchangamData | null;
  possible_tithis: TransitionWindow[];
  possible_nakshatras: TransitionWindow[];
  explanation: string;
}

export interface UpcomingBirthdayItem {
  year: number;
  gregorian_date: string;
  days_remaining: number;
  samvatsaram: BilingualLabel;
  masam: BilingualLabel;
  is_adhika_masam: boolean;
  paksham: BilingualLabel;
  tithi: BilingualLabel;
  nakshatra: BilingualLabel;
  convention_note: string;
}

export interface UpcomingBirthdayResponse {
  meta: ApiMeta;
  observance_method: "JANMA_TITHI" | "JANMA_NAKSHATRA";
  convention_used: string;
  upcoming: UpcomingBirthdayItem[];
}

export interface ConverterGregorianResponse {
  meta: ApiMeta;
  gregorian_date: string;
  time_used: string;
  time_mode: "EXACT" | "LOCAL_SUNRISE";
  samvatsaram: BilingualLabel;
  shaka_year: number;
  masam: BilingualLabel;
  is_adhika_masam: boolean;
  paksham: BilingualLabel;
  tithi: BilingualLabel;
  nakshatra: BilingualLabel;
  nakshatra_pada: number;
  rashi: BilingualLabel;
  yoga: BilingualLabel;
  karana: BilingualLabel;
  tithi_transitions: TransitionWindow[];
}

export interface TeluguToGregorianMatch {
  gregorian_date: string;
  sunrise_local: string | null;
  tithi_start_local: string;
  tithi_end_local: string;
  sunrise_relation: string;
  is_adhika_masam: boolean;
  samvatsaram: BilingualLabel;
}

export interface ConverterTeluguResponse {
  meta: ApiMeta;
  matches: TeluguToGregorianMatch[];
  ambiguity_explanation: string | null;
}

export interface FestivalItem {
  id: string;
  te: string;
  en: string;
  category: string;
  category_te: string;
  gregorian_date: string;
  telugu_date_text: string;
  telugu_date_text_en: string;
  significance_te: string;
  significance_en: string;
  observance_rule_te: string;
  observance_rule_en: string;
  observance_window_local: string | null;
  regional_convention: string;
  days_until: number;
}

export interface FestivalsResponse {
  meta: ApiMeta;
  year: number;
  festivals: FestivalItem[];
}

export interface FamilyMember {
  id: string;
  name: string;
  relationship: string;
  birth_date: string;
  birth_time: string | null;
  birth_location_id: string | null;
  birth_city: string | null;
  birthday_observance_method: "JANMA_TITHI" | "JANMA_NAKSHATRA";
  anniversary_date: string | null;
  reminders_enabled: boolean;
  photo_data_url?: string | null;
}

export interface FamilyCalendarEvent {
  member_id: string;
  member_name: string;
  relationship: string;
  photo_data_url?: string | null;
  event_type: "TELUGU_BIRTHDAY" | "GREGORIAN_BIRTHDAY" | "ANNIVERSARY";
  gregorian_date: string;
  days_remaining: number;
  telugu_info_te: string;
  telugu_info_en: string;
  label_te: string;
  label_en: string;
}
