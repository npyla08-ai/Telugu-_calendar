"""Canonical Telugu Calendar Knowledge Base.

All internal identifiers are canonical ASCII keys (e.g., SHUKLA_EKADASHI),
kept strictly separate from Telugu and English display labels.
"""

from typing import TypedDict


class LabelEntry(TypedDict):
    id: str
    te: str
    en: str


WEEKDAYS: list[LabelEntry] = [
    {"id": "SUNDAY", "te": "ఆదివారం", "en": "Sunday"},
    {"id": "MONDAY", "te": "సోమవారం", "en": "Monday"},
    {"id": "TUESDAY", "te": "మంగళవారం", "en": "Tuesday"},
    {"id": "WEDNESDAY", "te": "బుధవారం", "en": "Wednesday"},
    {"id": "THURSDAY", "te": "గురువారం", "en": "Thursday"},
    {"id": "FRIDAY", "te": "శుక్రవారం", "en": "Friday"},
    {"id": "SATURDAY", "te": "శనివారం", "en": "Saturday"},
]

PAKSHAMS: dict[str, LabelEntry] = {
    "SHUKLA": {"id": "SHUKLA", "te": "శుక్ల పక్షం", "en": "Shukla Paksham"},
    "KRISHNA": {"id": "KRISHNA", "te": "కృష్ణ పక్షం", "en": "Krishna Paksham"},
}

AYANAMS: dict[str, LabelEntry] = {
    "UTTARAYANA": {"id": "UTTARAYANA", "te": "ఉత్తరాయణం", "en": "Uttarayana"},
    "DAKSHINAYANA": {"id": "DAKSHINAYANA", "te": "దక్షిణాయనం", "en": "Dakshinayana"},
}

RUTHUVULU: list[LabelEntry] = [
    {"id": "VASANTHA", "te": "వసంత ఋతువు", "en": "Vasantha Ruthuvu"},
    {"id": "GREESHMA", "te": "గ్రీష్మ ఋతువు", "en": "Greeshma Ruthuvu"},
    {"id": "VARSHA", "te": "వర్ష ఋతువు", "en": "Varsha Ruthuvu"},
    {"id": "SHARAD", "te": "శరద్ ఋతువు", "en": "Sharad Ruthuvu"},
    {"id": "HEMANTHA", "te": "హేమంత ఋతువు", "en": "Hemantha Ruthuvu"},
    {"id": "SHISHIRA", "te": "శిశిర ఋతువు", "en": "Shishira Ruthuvu"},
]

MASAMS: list[LabelEntry] = [
    {"id": "CHAITRAM", "te": "చైత్రం", "en": "Chaitram"},
    {"id": "VAISHAKHAM", "te": "వైశాఖం", "en": "Vaishakham"},
    {"id": "JYESHTHAM", "te": "జ్యేష్ఠం", "en": "Jyeshtham"},
    {"id": "ASHADHAM", "te": "ఆషాఢం", "en": "Ashadham"},
    {"id": "SHRAVANAM", "te": "శ్రావణం", "en": "Shravanam"},
    {"id": "BHADRAPADAM", "te": "భాద్రపదం", "en": "Bhadrapadam"},
    {"id": "ASHWAYUJAM", "te": "ఆశ్వయుజం", "en": "Ashwayujam"},
    {"id": "KARTHIKAM", "te": "కార్తీకం", "en": "Karthikam"},
    {"id": "MARGASHIRAM", "te": "మార్గశిరం", "en": "Margashiram"},
    {"id": "PUSHYAM", "te": "పుష్యం", "en": "Pushyam"},
    {"id": "MAGHAM", "te": "మాఘం", "en": "Magham"},
    {"id": "PHALGUNAM", "te": "ఫాల్గుణం", "en": "Phalgunam"},
]

_TITHI_BASES: list[tuple[str, str, str]] = [
    ("PADYAMI", "పాడ్యమి", "Padyami"),
    ("VIDIYA", "విదియ", "Vidiya"),
    ("TADIYA", "తదియ", "Tadiya"),
    ("CHAVITHI", "చవితి", "Chavithi"),
    ("PANCHAMI", "పంచమి", "Panchami"),
    ("SHASHTI", "షష్ఠి", "Shashti"),
    ("SAPTAMI", "సప్తమి", "Saptami"),
    ("ASHTAMI", "అష్టమి", "Ashtami"),
    ("NAVAMI", "నవమి", "Navami"),
    ("DASHAMI", "దశమి", "Dashami"),
    ("EKADASHI", "ఏకాదశి", "Ekadashi"),
    ("DWADASHI", "ద్వాదశి", "Dwadashi"),
    ("TRAYODASHI", "త్రయోదశి", "Trayodashi"),
    ("CHATURDASHI", "చతుర్దశి", "Chaturdashi"),
]

TITHIS: list[LabelEntry] = []
for _idx in range(1, 31):
    if _idx <= 14:
        _code, _te, _en = _TITHI_BASES[_idx - 1]
        TITHIS.append({"id": f"SHUKLA_{_code}", "te": f"శుక్ల {_te}", "en": f"Shukla {_en}"})
    elif _idx == 15:
        TITHIS.append({"id": "POURNAMI", "te": "పూర్ణిమ", "en": "Pournami"})
    elif _idx <= 29:
        _code, _te, _en = _TITHI_BASES[_idx - 16]
        TITHIS.append({"id": f"KRISHNA_{_code}", "te": f"కృష్ణ {_te}", "en": f"Krishna {_en}"})
    else:
        TITHIS.append({"id": "AMAVASYA", "te": "అమావాస్య", "en": "Amavasya"})

NAKSHATRAS: list[LabelEntry] = [
    {"id": "ASHWINI", "te": "అశ్విని", "en": "Ashwini"},
    {"id": "BHARANI", "te": "భరణి", "en": "Bharani"},
    {"id": "KRITTIKA", "te": "కృత్తిక", "en": "Krittika"},
    {"id": "ROHINI", "te": "రోహిణి", "en": "Rohini"},
    {"id": "MRIGASHIRA", "te": "మృగశిర", "en": "Mrigashira"},
    {"id": "ARDRA", "te": "ఆర్ద్ర", "en": "Ardra"},
    {"id": "PUNARVASU", "te": "పునర్వసు", "en": "Punarvasu"},
    {"id": "PUSHYA", "te": "పుష్యమి", "en": "Pushya"},
    {"id": "ASHLESHA", "te": "ఆశ్లేష", "en": "Ashlesha"},
    {"id": "MAGHA", "te": "మఘ", "en": "Magha"},
    {"id": "PURVA_PHALGUNI", "te": "పుబ్బ", "en": "Purva Phalguni"},
    {"id": "UTTARA_PHALGUNI", "te": "ఉత్తర", "en": "Uttara Phalguni"},
    {"id": "HASTA", "te": "హస్త", "en": "Hasta"},
    {"id": "CHITRA", "te": "చిత్త", "en": "Chitra"},
    {"id": "SWATI", "te": "స్వాతి", "en": "Swati"},
    {"id": "VISHAKHA", "te": "విశాఖ", "en": "Vishakha"},
    {"id": "ANURADHA", "te": "అనూరాధ", "en": "Anuradha"},
    {"id": "JYESHTHA", "te": "జ్యేష్ఠ", "en": "Jyeshtha"},
    {"id": "MULA", "te": "మూల", "en": "Mula"},
    {"id": "PURVA_ASHADHA", "te": "పూర్వాషాఢ", "en": "Purva Ashadha"},
    {"id": "UTTARA_ASHADHA", "te": "ఉత్తరాషాఢ", "en": "Uttara Ashadha"},
    {"id": "SHRAVANA", "te": "శ్రవణం", "en": "Shravana"},
    {"id": "DHANISHTHA", "te": "ధనిష్ఠ", "en": "Dhanishtha"},
    {"id": "SHATABHISHA", "te": "శతభిషం", "en": "Shatabhisha"},
    {"id": "PURVA_BHADRAPADA", "te": "పూర్వాభాద్ర", "en": "Purva Bhadrapada"},
    {"id": "UTTARA_BHADRAPADA", "te": "ఉత్తరాభాద్ర", "en": "Uttara Bhadrapada"},
    {"id": "REVATI", "te": "రేవతి", "en": "Revati"},
]

RASHIS: list[LabelEntry] = [
    {"id": "MESHA", "te": "మేషం", "en": "Mesha"},
    {"id": "VRISHABHA", "te": "వృషభం", "en": "Vrishabha"},
    {"id": "MITHUNA", "te": "మిథునం", "en": "Mithuna"},
    {"id": "KARKATAKA", "te": "కర్కాటకం", "en": "Karkataka"},
    {"id": "SIMHA", "te": "సింహం", "en": "Simha"},
    {"id": "KANYA", "te": "కన్య", "en": "Kanya"},
    {"id": "TULA", "te": "తుల", "en": "Tula"},
    {"id": "VRISCHIKA", "te": "వృశ్చికం", "en": "Vrischika"},
    {"id": "DHANUS", "te": "ధనుస్సు", "en": "Dhanus"},
    {"id": "MAKARA", "te": "మకరం", "en": "Makara"},
    {"id": "KUMBHA", "te": "కుంభం", "en": "Kumbha"},
    {"id": "MEENA", "te": "మీనం", "en": "Meena"},
]

YOGAS: list[LabelEntry] = [
    {"id": "VISHKUMBHA", "te": "విష్కంభం", "en": "Vishkumbha"},
    {"id": "PRITI", "te": "ప్రీతి", "en": "Priti"},
    {"id": "AYUSHMAN", "te": "ఆయుష్మాన్", "en": "Ayushman"},
    {"id": "SAUBHAGYA", "te": "సౌభాగ్యం", "en": "Saubhagya"},
    {"id": "SHOBHANA", "te": "శోభనం", "en": "Shobhana"},
    {"id": "ATIGANDA", "te": "అతిగండం", "en": "Atiganda"},
    {"id": "SUKARMA", "te": "సుకర్మ", "en": "Sukarma"},
    {"id": "DHRITI", "te": "ధృతి", "en": "Dhriti"},
    {"id": "SHULA", "te": "శూలం", "en": "Shula"},
    {"id": "GANDA", "te": "గండం", "en": "Ganda"},
    {"id": "VRIDDHI", "te": "వృద్ధి", "en": "Vriddhi"},
    {"id": "DHRUVA", "te": "ధ్రువం", "en": "Dhruva"},
    {"id": "VYAGHATA", "te": "వ్యాఘాతం", "en": "Vyaghata"},
    {"id": "HARSHANA", "te": "హర్షణం", "en": "Harshana"},
    {"id": "VAJRA", "te": "వజ్రం", "en": "Vajra"},
    {"id": "SIDDHI", "te": "సిద్ధి", "en": "Siddhi"},
    {"id": "VYATIPATA", "te": "వ్యతీపాతం", "en": "Vyatipata"},
    {"id": "VARIYAN", "te": "వరీయాన్", "en": "Variyan"},
    {"id": "PARIGHA", "te": "పరిఘం", "en": "Parigha"},
    {"id": "SHIVA", "te": "శివం", "en": "Shiva"},
    {"id": "SIDDHA", "te": "సిద్ధం", "en": "Siddha"},
    {"id": "SADHYA", "te": "సాధ్యం", "en": "Sadhya"},
    {"id": "SHUBHA", "te": "శుభం", "en": "Shubha"},
    {"id": "SHUKLA", "te": "శుక్లం", "en": "Shukla"},
    {"id": "BRAHMA", "te": "బ్రహ్మ", "en": "Brahma"},
    {"id": "INDRA", "te": "ఇంద్రం", "en": "Indra"},
    {"id": "VAIDHRITI", "te": "వైధృతి", "en": "Vaidhriti"},
]

KARANAS: dict[str, LabelEntry] = {
    "KIMSTUGHNA": {"id": "KIMSTUGHNA", "te": "కింస్తుఘ్న", "en": "Kimstughna"},
    "BAVA": {"id": "BAVA", "te": "బవ", "en": "Bava"},
    "BALAVA": {"id": "BALAVA", "te": "బాలవ", "en": "Balava"},
    "KAULAVA": {"id": "KAULAVA", "te": "కౌలవ", "en": "Kaulava"},
    "TAITULA": {"id": "TAITULA", "te": "తైతుల", "en": "Taitula"},
    "GARAJA": {"id": "GARAJA", "te": "గరజ", "en": "Garaja"},
    "VANIJA": {"id": "VANIJA", "te": "వణిజ", "en": "Vanija"},
    "VISHTI": {"id": "VISHTI", "te": "విష్టి (భద్ర)", "en": "Vishti (Bhadra)"},
    "SHAKUNI": {"id": "SHAKUNI", "te": "శకుని", "en": "Shakuni"},
    "CHATUSHPADA": {"id": "CHATUSHPADA", "te": "చతుష్పాద", "en": "Chatushpada"},
    "NAGA": {"id": "NAGA", "te": "నాగవ", "en": "Naga"},
}

REPEATING_KARANA_KEYS = ["BAVA", "BALAVA", "KAULAVA", "TAITULA", "GARAJA", "VANIJA", "VISHTI"]


def karana_for_half_tithi(half_tithi_index: int) -> LabelEntry:
    """Map 0-based half-tithi index (0..59) to traditional fixed/repeating Karana."""
    idx = half_tithi_index % 60
    if idx == 0:
        return KARANAS["KIMSTUGHNA"]
    if idx == 57:
        return KARANAS["SHAKUNI"]
    if idx == 58:
        return KARANAS["CHATUSHPADA"]
    if idx == 59:
        return KARANAS["NAGA"]
    return KARANAS[REPEATING_KARANA_KEYS[(idx - 1) % 7]]


SAMVATSARAMS: list[LabelEntry] = [
    {"id": "PRABHAVA", "te": "ప్రభవ", "en": "Prabhava"},
    {"id": "VIBHAVA", "te": "విభవ", "en": "Vibhava"},
    {"id": "SHUKLA", "te": "శుక్ల", "en": "Shukla"},
    {"id": "PRAMODOOTA", "te": "ప్రమోదూత", "en": "Pramodoota"},
    {"id": "PRAJOTPATTI", "te": "ప్రజోత్పత్తి", "en": "Prajothpatti"},
    {"id": "AANGEERASA", "te": "ఆంగీరస", "en": "Aangeerasa"},
    {"id": "SRIMUKHA", "te": "శ్రీముఖ", "en": "Srimukha"},
    {"id": "BHAVA", "te": "భావ", "en": "Bhava"},
    {"id": "YUVA", "te": "యువ", "en": "Yuva"},
    {"id": "DHAATA", "te": "ధాత", "en": "Dhaata"},
    {"id": "EESHWARA", "te": "ఈశ్వర", "en": "Eeshwara"},
    {"id": "BAHUDHANYA", "te": "బహుధాన్య", "en": "Bahudhanya"},
    {"id": "PRAMAADI", "te": "ప్రమాది", "en": "Pramaadi"},
    {"id": "VIKRAMA", "te": "విక్రమ", "en": "Vikrama"},
    {"id": "VRISHA", "te": "వృష", "en": "Vrisha"},
    {"id": "CHITRABHANU", "te": "చిత్రభాను", "en": "Chitrabhanu"},
    {"id": "SWABHANU", "te": "స్వభాను", "en": "Swabhanu"},
    {"id": "TAARANA", "te": "తారణ", "en": "Taarana"},
    {"id": "PAARTHIVA", "te": "పార్థివ", "en": "Paarthiva"},
    {"id": "VYAYA", "te": "వ్యయ", "en": "Vyaya"},
    {"id": "SARVAJIT", "te": "సర్వజిత్తు", "en": "Sarvajit"},
    {"id": "SARVADHARI", "te": "సర్వధారి", "en": "Sarvadhari"},
    {"id": "VIRODHI", "te": "విరోధి", "en": "Virodhi"},
    {"id": "VIKRITI", "te": "వికృతి", "en": "Vikriti"},
    {"id": "KHARA", "te": "ఖర", "en": "Khara"},
    {"id": "NANDANA", "te": "నందన", "en": "Nandana"},
    {"id": "VIJAYA", "te": "విజయ", "en": "Vijaya"},
    {"id": "JAYA", "te": "జయ", "en": "Jaya"},
    {"id": "MANMATHA", "te": "మన్మథ", "en": "Manmatha"},
    {"id": "DURMUKHI", "te": "దుర్ముఖి", "en": "Durmukhi"},
    {"id": "HEVILAMBI", "te": "హేవిళంబి", "en": "Hevilambi"},
    {"id": "VILAMBI", "te": "విళంబి", "en": "Vilambi"},
    {"id": "VIKARI", "te": "వికారి", "en": "Vikari"},
    {"id": "SHARVARI", "te": "శార్వరి", "en": "Sharvari"},
    {"id": "PLAVA", "te": "ప్లవ", "en": "Plava"},
    {"id": "SHUBHAKRIT", "te": "శుభకృతు", "en": "Shubhakrit"},
    {"id": "SHOBHAKRIT", "te": "శోభకృతు", "en": "Shobhakrit"},
    {"id": "KRODHI", "te": "క్రోధి", "en": "Krodhi"},
    {"id": "VISHWAVASU", "te": "విశ్వావసు", "en": "Vishwavasu"},
    {"id": "PARABHAVA", "te": "పరాభవ", "en": "Parabhava"},
    {"id": "PLAVANGA", "te": "ప్లవంగ", "en": "Plavanga"},
    {"id": "KEELAKA", "te": "కీలక", "en": "Keelaka"},
    {"id": "SAUMYA", "te": "సౌమ్య", "en": "Saumya"},
    {"id": "SADHARANA", "te": "సాధారణ", "en": "Sadharana"},
    {"id": "VIRODHIKRIT", "te": "విరోధికృతు", "en": "Virodhikrit"},
    {"id": "PARIDHAVI", "te": "పరీధావి", "en": "Paridhavi"},
    {"id": "PRAMADEECHA", "te": "ప్రమాదీచ", "en": "Pramadeecha"},
    {"id": "ANANDA", "te": "ఆనంద", "en": "Ananda"},
    {"id": "RAKSHASA", "te": "రాక్షస", "en": "Rakshasa"},
    {"id": "NALA", "te": "నల", "en": "Nala"},
    {"id": "PINGALA", "te": "పింగళ", "en": "Pingala"},
    {"id": "KALAYUKTI", "te": "కాళయుక్తి", "en": "Kalayukti"},
    {"id": "SIDDHARTHI", "te": "సిద్ధార్థి", "en": "Siddharthi"},
    {"id": "RAUDRI", "te": "రౌద్రి", "en": "Raudri"},
    {"id": "DURMATI", "te": "దుర్మతి", "en": "Durmati"},
    {"id": "DUNDUBHI", "te": "దుందుభి", "en": "Dundubhi"},
    {"id": "RUDHIRODGARI", "te": "రుధిరోద్గారి", "en": "Rudhirodgari"},
    {"id": "RAKTAKSHI", "te": "రక్తాక్షి", "en": "Raktakshi"},
    {"id": "KRODHANA", "te": "క్రోధన", "en": "Krodhana"},
    {"id": "AKSHAYA", "te": "అక్షయ", "en": "Akshaya"},
]


def samvatsaram_for_shaka_year(shaka_year: int) -> LabelEntry:
    """Return traditional South Indian Telugu Samvatsaram for a Shaka lunar year."""
    idx = (shaka_year + 11) % 60
    return SAMVATSARAMS[idx]


def ruthuvu_for_masam_index(masam_index_0: int) -> LabelEntry:
    return RUTHUVULU[(masam_index_0 // 2) % 6]


# Chaldean planetary Hora order: Sun, Venus, Mercury, Moon, Saturn, Jupiter, Mars
HORA_PLANETS: list[tuple[LabelEntry, bool]] = [
    ({"id": "SUN", "te": "రవి", "en": "Sun"}, False),
    ({"id": "VENUS", "te": "శుక్ర", "en": "Venus"}, True),
    ({"id": "MERCURY", "te": "బుధ", "en": "Mercury"}, True),
    ({"id": "MOON", "te": "చంద్ర", "en": "Moon"}, True),
    ({"id": "SATURN", "te": "శని", "en": "Saturn"}, False),
    ({"id": "JUPITER", "te": "గురు", "en": "Jupiter"}, True),
    ({"id": "MARS", "te": "కుజ", "en": "Mars"}, False),
]

# Weekday (Sun=0..Sat=6) -> starting index in HORA_PLANETS at local sunrise
HORA_WEEKDAY_START_IDX: dict[int, int] = {
    0: 0,  # Sunday -> Sun
    1: 3,  # Monday -> Moon
    2: 6,  # Tuesday -> Mars
    3: 2,  # Wednesday -> Mercury
    4: 5,  # Thursday -> Jupiter
    5: 1,  # Friday -> Venus
    6: 4,  # Saturday -> Saturn
}

GOWRI_SEGMENTS: dict[str, tuple[LabelEntry, bool]] = {
    "AMRITA": ({"id": "GOWRI_AMRITA", "te": "అమృత", "en": "Amrita"}, True),
    "UDYOGA": ({"id": "GOWRI_UDYOGA", "te": "ఉద్యోగ", "en": "Udyoga"}, True),
    "LABHA": ({"id": "GOWRI_LABHA", "te": "లాభ", "en": "Labha"}, True),
    "DHANA": ({"id": "GOWRI_DHANA", "te": "ధన", "en": "Dhana"}, True),
    "SUKHA": ({"id": "GOWRI_SUKHA", "te": "సుఖ", "en": "Sukha"}, True),
    "ROGA": ({"id": "GOWRI_ROGA", "te": "రోగ", "en": "Roga"}, False),
    "CHORA": ({"id": "GOWRI_CHORA", "te": "చోర", "en": "Chora"}, False),
    "VISHA": ({"id": "GOWRI_VISHA", "te": "విష", "en": "Visha"}, False),
}

# Traditional South Indian / Telugu Gowri Panchangam sequences (Sunday=0..Saturday=6)
GOWRI_DAY_BY_WEEKDAY: dict[int, list[str]] = {
    0: ["UDYOGA", "AMRITA", "VISHA", "ROGA", "LABHA", "DHANA", "SUKHA", "CHORA"],
    1: ["AMRITA", "VISHA", "ROGA", "LABHA", "DHANA", "SUKHA", "CHORA", "UDYOGA"],
    2: ["ROGA", "LABHA", "DHANA", "SUKHA", "CHORA", "UDYOGA", "AMRITA", "VISHA"],
    3: ["LABHA", "DHANA", "SUKHA", "CHORA", "UDYOGA", "AMRITA", "VISHA", "ROGA"],
    4: ["DHANA", "SUKHA", "CHORA", "UDYOGA", "AMRITA", "VISHA", "ROGA", "LABHA"],
    5: ["SUKHA", "CHORA", "UDYOGA", "AMRITA", "VISHA", "ROGA", "LABHA", "DHANA"],
    6: ["CHORA", "UDYOGA", "AMRITA", "VISHA", "ROGA", "LABHA", "DHANA", "SUKHA"],
}

GOWRI_NIGHT_BY_WEEKDAY: dict[int, list[str]] = {
    0: ["DHANA", "SUKHA", "CHORA", "VISHA", "UDYOGA", "AMRITA", "ROGA", "LABHA"],
    1: ["SUKHA", "CHORA", "UDYOGA", "AMRITA", "VISHA", "ROGA", "LABHA", "DHANA"],
    2: ["CHORA", "UDYOGA", "VISHA", "AMRITA", "ROGA", "LABHA", "DHANA", "SUKHA"],
    3: ["UDYOGA", "AMRITA", "ROGA", "LABHA", "DHANA", "SUKHA", "CHORA", "VISHA"],
    4: ["AMRITA", "VISHA", "ROGA", "LABHA", "DHANA", "SUKHA", "CHORA", "UDYOGA"],
    5: ["ROGA", "LABHA", "DHANA", "SUKHA", "CHORA", "UDYOGA", "VISHA", "AMRITA"],
    6: ["LABHA", "DHANA", "SUKHA", "CHORA", "UDYOGA", "VISHA", "AMRITA", "ROGA"],
}
