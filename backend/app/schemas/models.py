from typing import Literal, Optional
from pydantic import BaseModel, Field, field_validator


class LocationInput(BaseModel):
    id: str = "visakhapatnam-in"
    city: str = "Visakhapatnam"
    city_te: Optional[str] = "విశాఖపట్నం"
    country: str = "India"
    country_te: Optional[str] = "భారతదేశం"
    latitude: float = Field(..., ge=-90.0, le=90.0)
    longitude: float = Field(..., ge=-180.0, le=180.0)
    timezone: str = "Asia/Kolkata"


class SupportedDateRange(BaseModel):
    min_year: int
    max_year: int


class ApiMeta(BaseModel):
    engine_version: str
    convention: str
    location: LocationInput
    generated_at_utc: str
    data_status: Literal["VERIFIED", "UNAVAILABLE", "PARTIAL", "AMBIGUOUS"] = "VERIFIED"
    warnings: list[str] = Field(default_factory=list)
    supported_date_range: SupportedDateRange


class BilingualLabel(BaseModel):
    id: str
    te: str
    en: str


class TransitionWindow(BaseModel):
    item: BilingualLabel
    pada: Optional[int] = None
    start_utc: str
    end_utc: str
    start_local: str
    end_local: str
    crosses_midnight: bool = False


class TimeWindow(BaseModel):
    name: BilingualLabel
    start_local: str
    end_local: str
    start_utc: str
    end_utc: str
    is_auspicious: bool


class MoonPhaseInfo(BaseModel):
    illumination_pct: float
    phase_angle_deg: float
    waxing: bool
    label: BilingualLabel


class DailyTimings(BaseModel):
    rahu_kalam: Optional[TimeWindow] = None
    yamagandam: Optional[TimeWindow] = None
    gulika_kalam: Optional[TimeWindow] = None
    abhijit_muhurtham: Optional[TimeWindow] = None
    brahma_muhurtham: Optional[TimeWindow] = None
    pradosha_kalam: Optional[TimeWindow] = None
    nishita_muhurtham: Optional[TimeWindow] = None
    durmuhurtham: list[TimeWindow] = Field(default_factory=list)
    varjyam: list[TimeWindow] = Field(default_factory=list)
    amrita_ghadiyalu: list[TimeWindow] = Field(default_factory=list)


class PanchangamData(BaseModel):
    date: str
    weekday: BilingualLabel
    samvatsaram: BilingualLabel
    shaka_year: int
    masam: BilingualLabel
    is_adhika_masam: bool
    paksham: BilingualLabel
    ruthuvu: BilingualLabel
    ayanam: BilingualLabel
    sunrise_local: Optional[str] = None
    sunset_local: Optional[str] = None
    moonrise_local: Optional[str] = None
    moonset_local: Optional[str] = None
    special_sun_condition: Optional[str] = None
    moon_phase: MoonPhaseInfo
    sunrise_tithi: BilingualLabel
    sunrise_nakshatra: BilingualLabel
    sunrise_nakshatra_pada: int
    sunrise_rashi: Optional[BilingualLabel] = None
    chandrashtama_rashi: Optional[BilingualLabel] = None
    sunrise_yoga: BilingualLabel
    sunrise_karana: BilingualLabel
    current_tithi: Optional[BilingualLabel] = None
    current_nakshatra: Optional[BilingualLabel] = None
    current_nakshatra_pada: Optional[int] = None
    current_rashi: Optional[BilingualLabel] = None
    current_yoga: Optional[BilingualLabel] = None
    current_karana: Optional[BilingualLabel] = None
    tithi_transitions: list[TransitionWindow]
    nakshatra_transitions: list[TransitionWindow]
    yoga_transitions: list[TransitionWindow]
    karana_transitions: list[TransitionWindow]
    timings: DailyTimings
    hora_day: list[TimeWindow] = Field(default_factory=list)
    hora_night: list[TimeWindow] = Field(default_factory=list)
    gowri_day: list[TimeWindow] = Field(default_factory=list)
    gowri_night: list[TimeWindow] = Field(default_factory=list)


class PanchangamResponse(BaseModel):
    meta: ApiMeta
    panchangam: PanchangamData


class FestivalBadge(BaseModel):
    id: str
    te: str
    en: str
    category: str


class CalendarCell(BaseModel):
    gregorian_date: str
    day: int
    in_current_month: bool
    sunrise_tithi: Optional[BilingualLabel] = None
    tithi_end_local: Optional[str] = None
    sunrise_nakshatra: Optional[BilingualLabel] = None
    sunrise_local: Optional[str] = None
    abhijit_local: Optional[str] = None
    amrita_local: Optional[str] = None
    rahu_kalam_local: Optional[str] = None
    durmuhurtham_local: Optional[str] = None
    varjyam_local: Optional[str] = None
    tithi_status: Literal["REGULAR", "REPEATED", "SKIPPED_AT_SUNRISE"] = "REGULAR"
    paksham: Optional[BilingualLabel] = None
    masam: Optional[BilingualLabel] = None
    is_adhika_masam: bool = False
    lunar_phase_marker: Optional[Literal["POURNAMI", "AMAVASYA", "EKADASHI"]] = None
    festivals: list[FestivalBadge] = Field(default_factory=list)
    has_vratham: bool = False
    has_family_event: bool = False


class GregorianCalendarResponse(BaseModel):
    meta: ApiMeta
    year: int
    month: int
    month_name: BilingualLabel
    samvatsaram_summary: BilingualLabel
    masam_summary: str
    cells: list[CalendarCell]


class GregorianYearCalendarResponse(BaseModel):
    meta: ApiMeta
    year: int
    months: list[GregorianCalendarResponse]


class TeluguCalendarDay(BaseModel):
    gregorian_date: str
    tithi: BilingualLabel
    paksham: BilingualLabel
    tithi_number: int
    is_repeated: bool
    has_skipped_before: bool
    sunrise_local: Optional[str] = None
    festivals: list[FestivalBadge] = Field(default_factory=list)
    lunar_phase_marker: Optional[Literal["POURNAMI", "AMAVASYA", "EKADASHI"]] = None


class TeluguCalendarResponse(BaseModel):
    meta: ApiMeta
    samvatsaram: BilingualLabel
    shaka_year: int
    masam: BilingualLabel
    is_adhika_masam: bool
    gregorian_start: str
    gregorian_end: str
    days: list[TeluguCalendarDay]


class LunarClockResponse(BaseModel):
    meta: ApiMeta
    server_time_utc: str
    current_tithi: BilingualLabel
    next_tithi: BilingualLabel
    paksham: BilingualLabel
    masam: BilingualLabel
    is_adhika_masam: bool
    tithi_start_utc: str
    tithi_end_utc: str
    tithi_start_local: str
    tithi_end_local: str
    moon_phase: MoonPhaseInfo


class BirthdayRequest(BaseModel):
    birth_date: str
    birth_time: Optional[str] = None
    location: LocationInput


class UpcomingBirthdayRequest(BirthdayRequest):
    observance_method: Literal["JANMA_TITHI", "JANMA_NAKSHATRA"] = "JANMA_TITHI"
    years_ahead: int = Field(default=10, ge=1, le=15)


class BirthdayCalculationResponse(BaseModel):
    meta: ApiMeta
    birth_date: str
    birth_time: Optional[str]
    birth_time_known: bool
    weekday: BilingualLabel
    samvatsaram: Optional[BilingualLabel] = None
    masam: Optional[BilingualLabel] = None
    is_adhika_masam: Optional[bool] = None
    paksham: Optional[BilingualLabel] = None
    janma_tithi: Optional[BilingualLabel] = None
    janma_nakshatra: Optional[BilingualLabel] = None
    nakshatra_pada: Optional[int] = None
    janma_rashi: Optional[BilingualLabel] = None
    yoga: Optional[BilingualLabel] = None
    karana: Optional[BilingualLabel] = None
    sunrise_reference: Optional[PanchangamData] = None
    possible_tithis: list[TransitionWindow] = Field(default_factory=list)
    possible_nakshatras: list[TransitionWindow] = Field(default_factory=list)
    explanation: str


class UpcomingBirthdayItem(BaseModel):
    year: int
    gregorian_date: str
    days_remaining: int
    samvatsaram: BilingualLabel
    masam: BilingualLabel
    is_adhika_masam: bool
    paksham: BilingualLabel
    tithi: BilingualLabel
    nakshatra: BilingualLabel
    convention_note: str


class UpcomingBirthdayResponse(BaseModel):
    meta: ApiMeta
    observance_method: Literal["JANMA_TITHI", "JANMA_NAKSHATRA"]
    convention_used: str
    upcoming: list[UpcomingBirthdayItem]


class ConvertGregorianRequest(BaseModel):
    date: str
    time: Optional[str] = None
    location: LocationInput


class ConverterGregorianResponse(BaseModel):
    meta: ApiMeta
    gregorian_date: str
    time_used: str
    time_mode: Literal["EXACT", "LOCAL_SUNRISE"]
    samvatsaram: BilingualLabel
    shaka_year: int
    masam: BilingualLabel
    is_adhika_masam: bool
    paksham: BilingualLabel
    tithi: BilingualLabel
    nakshatra: BilingualLabel
    nakshatra_pada: int
    rashi: BilingualLabel
    yoga: BilingualLabel
    karana: BilingualLabel
    tithi_transitions: list[TransitionWindow]


class ConvertTeluguRequest(BaseModel):
    samvatsaram_id: str = "AUTO"
    gregorian_year: int = Field(..., ge=1850, le=2150)
    masam_id: str
    paksham_id: Literal["SHUKLA", "KRISHNA"]
    tithi_number: int = Field(..., ge=1, le=15)
    is_adhika_masam: bool = False
    location: LocationInput


class TeluguToGregorianMatch(BaseModel):
    gregorian_date: str
    sunrise_local: Optional[str]
    tithi_start_local: str
    tithi_end_local: str
    sunrise_relation: str
    is_adhika_masam: bool
    samvatsaram: BilingualLabel


class ConverterTeluguResponse(BaseModel):
    meta: ApiMeta
    matches: list[TeluguToGregorianMatch]
    ambiguity_explanation: Optional[str] = None


class FestivalItem(BaseModel):
    id: str
    te: str
    en: str
    category: str
    category_te: str
    gregorian_date: str
    telugu_date_text: str
    telugu_date_text_en: str
    significance_te: str
    significance_en: str
    observance_rule_te: str
    observance_rule_en: str
    observance_window_local: Optional[str] = None
    regional_convention: str
    days_until: int


class FestivalsResponse(BaseModel):
    meta: ApiMeta
    year: int
    festivals: list[FestivalItem]


class AuthRegisterRequest(BaseModel):
    email: str
    password: str = Field(..., min_length=8, max_length=128)
    preferred_language: Literal["te", "en"] = "te"


class AuthLoginRequest(BaseModel):
    email: str
    password: str


def _validate_photo_data_url(v: Optional[str]) -> Optional[str]:
    if v is None or v == "":
        return None
    if len(v) > 450_000:
        raise ValueError("Image size too large (max ~320 KB encoded).")
    allowed = ("data:image/jpeg;base64,", "data:image/png;base64,", "data:image/webp;base64,")
    if not v.startswith(allowed):
        raise ValueError("Invalid image format; expected JPEG, PNG, or WebP data URL.")
    return v


class FamilyMemberCreate(BaseModel):
    name: str = Field(..., min_length=1, max_length=80)
    relationship: str = Field(..., min_length=1, max_length=40)
    birth_date: str
    birth_time: Optional[str] = None
    birth_location_id: Optional[str] = None
    birth_city: Optional[str] = None
    birthday_observance_method: Literal["JANMA_TITHI", "JANMA_NAKSHATRA"] = "JANMA_TITHI"
    anniversary_date: Optional[str] = None
    reminders_enabled: bool = False
    photo_data_url: Optional[str] = None

    @field_validator("photo_data_url")
    @classmethod
    def check_photo(cls, v: Optional[str]) -> Optional[str]:
        return _validate_photo_data_url(v)


class FamilyMemberUpdate(BaseModel):
    name: Optional[str] = Field(default=None, min_length=1, max_length=80)
    relationship: Optional[str] = Field(default=None, min_length=1, max_length=40)
    birth_date: Optional[str] = None
    birth_time: Optional[str] = None
    birth_location_id: Optional[str] = None
    birth_city: Optional[str] = None
    birthday_observance_method: Optional[Literal["JANMA_TITHI", "JANMA_NAKSHATRA"]] = None
    anniversary_date: Optional[str] = None
    reminders_enabled: Optional[bool] = None
    photo_data_url: Optional[str] = None

    @field_validator("photo_data_url")
    @classmethod
    def check_photo(cls, v: Optional[str]) -> Optional[str]:
        return _validate_photo_data_url(v)


class FamilyMemberOut(BaseModel):
    id: str
    name: str
    relationship: str
    birth_date: str
    birth_time: Optional[str] = None
    birth_location_id: Optional[str] = None
    birth_city: Optional[str] = None
    birthday_observance_method: Literal["JANMA_TITHI", "JANMA_NAKSHATRA"]
    anniversary_date: Optional[str] = None
    reminders_enabled: bool
    photo_data_url: Optional[str] = None
