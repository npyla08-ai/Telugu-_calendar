"""Rule-driven Telugu Festivals & Vrathams Calculation Engine."""

from __future__ import annotations

import datetime as dt
from functools import lru_cache
from zoneinfo import ZoneInfo

from app.astronomy.engine import (
    find_crossing_forward,
    snapshot_at,
    sunrise_sunset_for_local_date,
)
from app.astronomy.telugu_calendar import find_lunation_for_masam, lunar_month_for_utc
from app.core.cache import cached_compute
from app.schemas.models import FestivalItem, LocationInput


def _day_windows_for_date(d: dt.date, loc: LocationInput) -> dict:
    ev = sunrise_sunset_for_local_date(d, loc.latitude, loc.longitude, loc.timezone)
    next_ev = sunrise_sunset_for_local_date(
        d + dt.timedelta(days=1), loc.latitude, loc.longitude, loc.timezone
    )
    sr = ev["sunrise_utc"] or (ev["day_start_utc"] + dt.timedelta(hours=6))
    ss = ev["sunset_utc"] or (ev["day_start_utc"] + dt.timedelta(hours=18))
    next_sr = next_ev["sunrise_utc"] or (next_ev["day_start_utc"] + dt.timedelta(hours=6))

    day_len = ss - sr
    night_len = next_sr - ss
    madhyahna = sr + day_len * 0.5
    aparahna = sr + day_len * 0.7
    pradosha = ss + dt.timedelta(minutes=45)
    nishita = ss + night_len * 0.5
    return {
        "sunrise": sr,
        "sunset": ss,
        "madhyahna": madhyahna,
        "aparahna": aparahna,
        "pradosha": pradosha,
        "nishita": nishita,
        "day_start": ev["day_start_utc"],
        "day_end": ev["day_end_utc"],
    }


def _find_tithi_date_in_lunation(
    linfo: dict,
    tithi_number: int,
    loc: LocationInput,
    window_key: str = "sunrise",
) -> tuple[dt.date, dt.datetime, dt.datetime]:
    """Find the local calendar date for a target Tithi (1..30) in a lunation using the given observance window."""
    nm_prev = linfo["nm_prev_utc"]
    nm_next = linfo["nm_next_utc"]
    start_deg = ((tithi_number - 1) * 12.0) % 360.0
    end_deg = (tithi_number * 12.0) % 360.0

    # Approximate offset inside lunation (~0.98 days per tithi)
    probe = nm_prev + dt.timedelta(days=max(0.0, (tithi_number - 2) * 0.92))
    if tithi_number == 1:
        t_start = nm_prev
    else:
        t_start = find_crossing_forward(probe, start_deg, "tithi", max_days=30.0, step_hours=3.0)

    if tithi_number == 30:
        t_end = nm_next
    else:
        t_end = find_crossing_forward(
            t_start + dt.timedelta(minutes=10), end_deg, "tithi", max_days=3.0, step_hours=1.5
        )

    tz = ZoneInfo(loc.timezone)
    d_start = t_start.astimezone(tz).date()
    d_end = t_end.astimezone(tz).date()

    candidates: list[dt.date] = []
    cur = d_start - dt.timedelta(days=1)
    while cur <= d_end + dt.timedelta(days=1):
        wins = _day_windows_for_date(cur, loc)
        probe_utc = wins[window_key]
        if t_start <= probe_utc < t_end:
            candidates.append(cur)
        cur += dt.timedelta(days=1)

    if candidates:
        return candidates[0], t_start, t_end

    # Fallback when Tithi falls strictly between two consecutive observance instants (e.g., Kshaya/short Tithi)
    mid_utc = t_start + (t_end - t_start) / 2
    return mid_utc.astimezone(tz).date(), t_start, t_end


def _fmt_win(t_start: dt.datetime, t_end: dt.datetime, tz: ZoneInfo) -> str:
    return f"{t_start.astimezone(tz).strftime('%b %d %H:%M')} → {t_end.astimezone(tz).strftime('%b %d %H:%M')}"


def _compute_festivals_uncached(
    year: int, lat_r: float, lon_r: float, timezone_name: str
) -> list[dict]:
    loc = LocationInput(
        id="calc",
        city="Calc",
        country="Calc",
        latitude=lat_r,
        longitude=lon_r,
        timezone=timezone_name,
    )
    tz = ZoneInfo(timezone_name)
    today_local = dt.datetime.now(dt.timezone.utc).astimezone(tz).date()

    items: list[FestivalItem] = []

    def add_item(
        fid: str,
        te: str,
        en: str,
        cat: str,
        cat_te: str,
        gdate: dt.date,
        tdate_te: str,
        tdate_en: str,
        sig_te: str,
        sig_en: str,
        rule_te: str,
        rule_en: str,
        win_str: str | None,
        conv: str = "Telugu Amanta Drik Ganitha",
    ):
        if gdate.year != year:
            return
        items.append(
            FestivalItem(
                id=fid,
                te=te,
                en=en,
                category=cat,
                category_te=cat_te,
                gregorian_date=gdate.isoformat(),
                telugu_date_text=tdate_te,
                telugu_date_text_en=tdate_en,
                significance_te=sig_te,
                significance_en=sig_en,
                observance_rule_te=rule_te,
                observance_rule_en=rule_en,
                observance_window_local=win_str,
                regional_convention=conv,
                days_until=(gdate - today_local).days,
            )
        )

    # Helper to get Nija lunation for (year, masam_id)
    def nija(masam_id: str, yr: int = year):
        res = find_lunation_for_masam(yr, masam_id, False)
        return res[0] if res else None

    # 1. Ugadi: Chaitra Shukla Padyami
    chaitra = nija("CHAITRAM")
    if chaitra:
        g, ts, te = _find_tithi_date_in_lunation(chaitra, 1, loc, "sunrise")
        samv = chaitra["samvatsaram"]
        add_item(
            "UGADI", "ఉగాది", "Ugadi", "TELUGU_FESTIVAL", "తెలుగు పండుగ", g,
            f"{samv['te']} · చైత్ర శుక్ల పాడ్యమి", f"{samv['en']} · Chaitra Shukla Padyami",
            "తెలుగు నూతన సంవత్సరాది ప్రారంభం.", "Marks the beginning of the Telugu Lunar New Year.",
            "చైత్ర శుక్ల పాడ్యమి సూర్యోదయ వ్యాప్తి / దిన వ్యాప్తి.", "Chaitra Shukla Padyami at sunrise or full daytime span.",
            _fmt_win(ts, te, tz),
        )
        # 2. Sri Rama Navami: Chaitra Shukla Navami at Madhyahna
        g2, ts2, te2 = _find_tithi_date_in_lunation(chaitra, 9, loc, "madhyahna")
        add_item(
            "SRI_RAMA_NAVAMI", "శ్రీరామ నవమి", "Sri Rama Navami", "HINDU_FESTIVAL", "హిందూ పండుగ", g2,
            "చైత్ర శుక్ల నవమి", "Chaitra Shukla Navami",
            "శ్రీరామచంద్రుని జన్మదినోత్సవం.", "Celebrates the birth of Sri Rama at midday.",
            "చైత్ర శుక్ల నవమి మధ్యాహ్న వ్యాప్తి.", "Chaitra Shukla Navami prevailing at Madhyahna (midday).",
            _fmt_win(ts2, te2, tz),
        )

    # 3 & 4. Vaishakham: Akshaya Tritiya (Shukla 3) & Telugu Hanuman Jayanti (Krishna 10)
    vaishakham = nija("VAISHAKHAM")
    if vaishakham:
        g, ts, te = _find_tithi_date_in_lunation(vaishakham, 3, loc, "sunrise")
        add_item(
            "AKSHAYA_TRITIYA", "అక్షయ తృతీయ", "Akshaya Tritiya", "HINDU_FESTIVAL", "హిందూ పండుగ", g,
            "వైశాఖ శుక్ల తదియ", "Vaishakha Shukla Tadiya",
            "అక్షయ ఫలాన్ని ఇచ్చే శుభ దినం.", "Auspicious day symbolizing inexhaustible prosperity.",
            "వైశాఖ శుక్ల తదియ సూర్యోదయ వ్యాప్తి.", "Vaishakha Shukla Tadiya prevailing at sunrise.",
            _fmt_win(ts, te, tz),
        )
        g_hj, ts_hj, te_hj = _find_tithi_date_in_lunation(vaishakham, 25, loc, "sunrise")
        add_item(
            "HANUMAN_JAYANTI_TELUGU", "హనుమాన్ జయంతి (తెలుగు సంప్రదాయం)", "Hanuman Jayanti (Telugu)", "TELUGU_FESTIVAL", "తెలుగు పండుగ", g_hj,
            "వైశాఖ కృష్ణ దశమి", "Vaishakha Krishna Dashami",
            "తెలుగు సంప్రదాయం ప్రకారం ఆంజనేయ స్వామి ఆరాధన దినం.", "Observed on Vaishakha Bahula Dashami in Telugu tradition.",
            "వైశాఖ కృష్ణ దశమి సూర్యోదయ వ్యాప్తి.", "Vaishakha Krishna Dashami at sunrise (Telugu tradition).",
            _fmt_win(ts_hj, te_hj, tz),
            conv="Telugu Tradition (Vaishakha Bahula Dashami)",
        )

    # 5. Guru Purnima: Ashadha Pournami
    ashadham = nija("ASHADHAM")
    if ashadham:
        g, ts, te = _find_tithi_date_in_lunation(ashadham, 15, loc, "sunrise")
        add_item(
            "GURU_PURNIMA", "గురు పూర్ణిమ", "Guru Purnima", "POURNAMI", "పూర్ణిమ", g,
            "ఆషాఢ పూర్ణిమ", "Ashadha Pournami",
            "వ్యాస మహర్షి మరియు గురువులకు వందనం చేసే పర్వదినం.", "Vyasa Purnima honoring spiritual teachers and sages.",
            "ఆషాఢ పూర్ణిమ సూర్యోదయ / దిన వ్యాప్తి.", "Ashadha Pournami prevailing at sunrise/daytime.",
            _fmt_win(ts, te, tz),
        )

    # 6, 7, 8. Shravanam: Varalakshmi Vratham, Raksha Bandhan, Krishna Janmashtami
    shravanam = nija("SHRAVANAM")
    if shravanam:
        g_rak, ts_rak, te_rak = _find_tithi_date_in_lunation(shravanam, 15, loc, "sunrise")
        add_item(
            "RAKSHA_BANDHAN", "రక్షా బంధన్ / శ్రావణ పూర్ణిమ", "Raksha Bandhan", "HINDU_FESTIVAL", "హిందూ పండుగ", g_rak,
            "శ్రావణ పూర్ణిమ", "Shravana Pournami",
            "సోదర సోదరీమణుల అనుబంధానికి ప్రతీక మరియు ఉపాకర్మ దినం.", "Celebrates sibling bond and Upakarma observance.",
            "శ్రావణ పూర్ణిమ సూర్యోదయ / అపరాహ్ణ వ్యాప్తి.", "Shravana Pournami at sunrise/daytime.",
            _fmt_win(ts_rak, te_rak, tz),
        )
        # Varalakshmi Vratham: Friday on or immediately before Shravana Pournami
        # weekday(): Mon=0..Fri=4..Sun=6
        days_back = (g_rak.weekday() - 4) % 7
        g_vara = g_rak - dt.timedelta(days=days_back)
        add_item(
            "VARALAKSHMI_VRATHAM", "వరలక్ష్మీ వ్రతం", "Varalakshmi Vratham", "VRATHAM", "వ్రతం", g_vara,
            "శ్రావణ శుక్ల పూర్ణిమ ముందు శుక్రవారం", "Shravana Shukla Friday before Pournami",
            "శ్రీ వరలక్ష్మీ దేవిని పూజించే ప్రధాన తెలుగు వ్రతం.", "Major Telugu Vratham honoring Goddess Varalakshmi.",
            "శ్రావణ పూర్ణిమకు ముందు లేదా సమీప శుక్రవారం.", "Friday on or immediately preceding Shravana Pournami.",
            None,
        )
        g_kj, ts_kj, te_kj = _find_tithi_date_in_lunation(shravanam, 23, loc, "nishita")
        add_item(
            "KRISHNA_JANMASHTAMI", "శ్రీ కృష్ణాష్టమి", "Krishna Janmashtami", "HINDU_FESTIVAL", "హిందూ పండుగ", g_kj,
            "శ్రావణ కృష్ణ అష్టమి", "Shravana Krishna Ashtami",
            "శ్రీకృష్ణ భగవానుని జన్మదిన వేడుక.", "Celebrates the midnight birth of Sri Krishna.",
            "శ్రావణ కృష్ణ అష్టమి నిశీథ (అర్ధరాత్రి) వ్యాప్తి.", "Shravana Krishna Ashtami prevailing at Nishita (midnight).",
            _fmt_win(ts_kj, te_kj, tz),
        )

    # 9. Vinayaka Chavithi: Bhadrapada Shukla Chavithi at Madhyahna
    bhadra = nija("BHADRAPADAM")
    if bhadra:
        g, ts, te = _find_tithi_date_in_lunation(bhadra, 4, loc, "madhyahna")
        add_item(
            "VINAYAKA_CHAVITHI", "వినాయక చవితి", "Vinayaka Chavithi", "TELUGU_FESTIVAL", "తెలుగు పండుగ", g,
            "భాద్రపద శుక్ల చవితి", "Bhadrapada Shukla Chavithi",
            "శ్రీ విఘ్నేశ్వరుని ఆరాధన మరియు గణేశ నవరాత్రుల ప్రారంభం.", "Honors Lord Ganesha; celebrated at midday.",
            "భాద్రపద శుక్ల చవితి మధ్యాహ్న వ్యాప్తి.", "Bhadrapada Shukla Chavithi prevailing at Madhyahna.",
            _fmt_win(ts, te, tz),
        )

    # 10 & 11. Ashwayujam: Dasara (Shukla 10 Aparahna) & Deepavali (Amavasya Pradosha)
    ashwa = nija("ASHWAYUJAM")
    if ashwa:
        g_das, ts_das, te_das = _find_tithi_date_in_lunation(ashwa, 10, loc, "aparahna")
        add_item(
            "DASARA", "దసరా (విజయదశమి)", "Dasara (Vijayadashami)", "TELUGU_FESTIVAL", "తెలుగు పండుగ", g_das,
            "ఆశ్వయుజ శుక్ల దశమి", "Ashwayuja Shukla Dashami",
            "చెడుపై మంచి సాధించిన విజయానికి ప్రతీక.", "Vijayadashami concluding Sharad Navaratri.",
            "ఆశ్వయుజ శుక్ల దశమి అపరాహ్ణ వ్యాప్తి.", "Ashwayuja Shukla Dashami prevailing at Aparahna.",
            _fmt_win(ts_das, te_das, tz),
        )
        g_deep, ts_deep, te_deep = _find_tithi_date_in_lunation(ashwa, 30, loc, "pradosha")
        add_item(
            "DEEPAVALI", "దీపావళి", "Deepavali", "TELUGU_FESTIVAL", "తెలుగు పండుగ", g_deep,
            "ఆశ్వయుజ బహుళ అమావాస్య", "Ashwayuja Amavasya",
            "దీపాల వెలుగులతో జరుపుకునే ఆనంద పర్వదినం.", "Festival of lights and Lakshmi Puja.",
            "ఆశ్వయుజ అమావాస్య ప్రదోష కాల వ్యాప్తి.", "Ashwayuja Amavasya prevailing at Pradosha (evening).",
            _fmt_win(ts_deep, te_deep, tz),
        )

    # 12 & 13. Karthikam: Nagula Chavithi (Shukla 4) & Karthika Pournami (15 Pradosha)
    karthik = nija("KARTHIKAM")
    if karthik:
        g_nag, ts_nag, te_nag = _find_tithi_date_in_lunation(karthik, 4, loc, "sunrise")
        add_item(
            "NAGULA_CHAVITHI", "నాగుల చవితి", "Nagula Chavithi", "TELUGU_FESTIVAL", "తెలుగు పండుగ", g_nag,
            "కార్తీక శుక్ల చవితి", "Karthika Shukla Chavithi",
            "నాగదేవత ఆరాధనకు ప్రత్యేకించిన తెలుగు పర్వదినం.", "Traditional Telugu serpent deity worship in Karthika.",
            "కార్తీక శుక్ల చవితి సూర్యోదయ వ్యాప్తి.", "Karthika Shukla Chavithi at sunrise (Telugu convention).",
            _fmt_win(ts_nag, te_nag, tz),
        )
        g_kp, ts_kp, te_kp = _find_tithi_date_in_lunation(karthik, 15, loc, "pradosha")
        add_item(
            "KARTHIKA_POURNAMI", "కార్తీక పూర్ణిమ", "Karthika Pournami", "POURNAMI", "పూర్ణిమ", g_kp,
            "కార్తీక పూర్ణిమ", "Karthika Pournami",
            "జ్వాలాతోరణం మరియు శివకేశవుల దీపారాధన దినం.", "Sacred full moon marked by Karthika Deepam.",
            "కార్తీక పూర్ణిమ ప్రదోష కాల వ్యాప్తి.", "Karthika Pournami prevailing at Pradosha.",
            _fmt_win(ts_kp, te_kp, tz),
        )

    # 14. Vaikuntha Ekadashi: Shukla Ekadashi occurring while Sidereal Sun is in Dhanus (240..270 deg)
    dhanus_start = find_crossing_forward(
        dt.datetime(year, 12, 1, 0, 0, tzinfo=dt.timezone.utc), 240.0, "solar_ingress", max_days=25.0, step_hours=6.0
    )
    makara_next = find_crossing_forward(
        dhanus_start + dt.timedelta(days=1), 270.0, "solar_ingress", max_days=35.0, step_hours=6.0
    )
    # Check Shukla Ekadashi (120..132 deg elongation) in Dhanurmasa
    ek_probe = dhanus_start - dt.timedelta(days=3)
    while ek_probe < makara_next:
        ek_start = find_crossing_forward(ek_probe, 120.0, "tithi", max_days=32.0, step_hours=3.0)
        ek_end = find_crossing_forward(ek_start + dt.timedelta(minutes=10), 132.0, "tithi", max_days=3.0, step_hours=1.5)
        # Check sunrise(s) inside [ek_start, ek_end]
        for offset in (-1, 0, 1):
            cand_d = ek_start.astimezone(tz).date() + dt.timedelta(days=offset)
            wins = _day_windows_for_date(cand_d, loc)
            sr = wins["sunrise"]
            if ek_start <= sr < ek_end and dhanus_start <= sr < makara_next:
                linfo_v = lunar_month_for_utc(sr)
                add_item(
                    "VAIKUNTHA_EKADASHI", "వైకుంఠ ఏకాదశి (ముక్కోటి ఏకాదశి)", "Vaikuntha Ekadashi", "EKADASHI", "ఏకాదశి", cand_d,
                    f"{linfo_v['masam']['te']} శుక్ల ఏకాదశి (ధనుర్మాసం)", f"{linfo_v['masam']['en']} Shukla Ekadashi (Dhanurmasa)",
                    "ధనుర్మాసంలో వచ్చే ముక్కోటి ఏకాదశి మహా పర్వదినం.", "Mukkoti Ekadashi observed when Shukla Ekadashi falls in Dhanurmasa.",
                    "ధనుస్సంక్రమణం నుండి మకర సంక్రమణం మధ్య శుక్ల ఏకాదశి సూర్యోదయ వ్యాప్తి.", "Shukla Ekadashi at sunrise while Sun is in Dhanus Rashi.",
                    _fmt_win(ek_start, ek_end, tz),
                )
        ek_probe = ek_end + dt.timedelta(days=20)

    # 15, 16, 17. Bhogi, Makara Sankranti, Kanuma (Solar ingress into Makara 270 deg in January of year)
    makara_ingress = find_crossing_forward(
        dt.datetime(year, 1, 1, 0, 0, tzinfo=dt.timezone.utc), 270.0, "solar_ingress", max_days=25.0, step_hours=6.0
    )
    ing_local_dt = makara_ingress.astimezone(tz)
    ing_date = ing_local_dt.date()
    ing_wins = _day_windows_for_date(ing_date, loc)
    # Traditional rule: if Makara Sankranti ingress is after sunset, Uttarayana Punya Kala starts next sunrise
    sankranti_date = ing_date if makara_ingress <= ing_wins["sunset"] else ing_date + dt.timedelta(days=1)
    ing_time_str = ing_local_dt.strftime("%Y-%m-%d %H:%M %Z")

    add_item(
        "BHOGI", "భోగి", "Bhogi", "SANKRAMANAM", "సంక్రమణం", sankranti_date - dt.timedelta(days=1),
        "మకర సంక్రాంతి ముందు రోజు", "Day preceding Makara Sankranti",
        "భోగి మంటలు మరియు రంగవల్లులతో సంక్రాంతి ఆరంభం.", "First day of the three-day Sankranti harvest festival.",
        "మకర సంక్రాంతికి ముందు రోజు.", "Calendar day immediately preceding Makara Sankranti.",
        None,
    )
    add_item(
        "MAKARA_SANKRANTI", "మకర సంక్రాంతి", "Makara Sankranti", "SANKRAMANAM", "సంక్రమణం", sankranti_date,
        "సూర్య మకర రాశి ప్రవేశం (పుష్యమాసం)", "Solar ingress into Makara Rashi",
        "సూర్యుడు మకర రాశిలోకి ప్రవేశించే ఉత్తరాయణ పుణ్యకాల పర్వదినం.", "Celebrates Sun's sidereal ingress into Capricorn (Makara) and Uttarayana Punya Kala.",
        "మకర సంక్రమణం సూర్యాస్తమయం లోపు ఉంటే అదే రోజు, లేనిచో మరుసటి రోజు.", "Makara ingress before sunset observed same day; after sunset observed next day.",
        ing_time_str,
    )
    add_item(
        "KANUMA", "కనుమ", "Kanuma", "SANKRAMANAM", "సంక్రమణం", sankranti_date + dt.timedelta(days=1),
        "మకర సంక్రాంతి మరుసటి రోజు", "Day following Makara Sankranti",
        "పశుపక్ష్యాదులను మరియు రైతు శ్రమను గౌరవించే పండుగ.", "Cattle and harvest gratitude day following Makara Sankranti.",
        "మకర సంక్రాంతి మరుసటి రోజు.", "Calendar day immediately following Makara Sankranti.",
        None,
    )

    # 18. Maha Shivaratri: Magha Krishna Chaturdashi at Nishita
    # Note: Magham for Jan/Feb/Mar of `year` belongs to previous Telugu year (`year - 1`)
    magham = nija("MAGHAM", year) or nija("MAGHAM", year - 1)
    if magham:
        g_ms, ts_ms, te_ms = _find_tithi_date_in_lunation(magham, 29, loc, "nishita")
        add_item(
            "MAHA_SHIVARATRI", "మహా శివరాత్రి", "Maha Shivaratri", "HINDU_FESTIVAL", "హిందూ పండుగ", g_ms,
            "మాఘ బహుళ చతుర్దశి", "Magha Krishna Chaturdashi",
            "లింగోద్భవ కాలమైన అర్ధరాత్రి శివారాధన పర్వదినం.", "Sacred night of Shiva worship centered on Nishita midnight.",
            "మాఘ కృష్ణ చతుర్దశి నిశీథ (అర్ధరాత్రి) వ్యాప్తి.", "Magha Krishna Chaturdashi prevailing at Nishita (midnight).",
            _fmt_win(ts_ms, te_ms, tz),
        )

    # 19. Holi: Phalguna Pournami at Pradosha
    phalgunam = nija("PHALGUNAM", year) or nija("PHALGUNAM", year - 1)
    if phalgunam:
        g_holi, ts_holi, te_holi = _find_tithi_date_in_lunation(phalgunam, 15, loc, "pradosha")
        add_item(
            "HOLI", "హోలీ (కామదహనం)", "Holi", "SEASONAL", "వసంతోత్సవం", g_holi,
            "ఫాల్గుణ పూర్ణిమ", "Phalguna Pournami",
            "వసంత ఆగమనాన్ని స్వాగతించే రంగుల పండుగ.", "Spring festival of colors celebrated on Phalguna Purnima.",
            "ఫాల్గుణ పూర్ణిమ ప్రదోష కాల వ్యాప్తి.", "Phalguna Pournami prevailing at Pradosha.",
            _fmt_win(ts_holi, te_holi, tz),
        )

    items.sort(key=lambda x: x.gregorian_date)
    return [item.model_dump() for item in items]


@lru_cache(maxsize=128)
def _festivals_base_cached(
    year: int, lat_r: float, lon_r: float, timezone_name: str
) -> tuple[FestivalItem, ...]:
    raw_items = cached_compute(
        "festivals_year",
        (year, lat_r, lon_r, timezone_name),
        lambda: _compute_festivals_uncached(year, lat_r, lon_r, timezone_name),
    )
    return tuple(FestivalItem(**row) for row in raw_items)


def get_festivals_for_year(
    year: int, location: LocationInput, category: str | None = None
) -> list[FestivalItem]:
    base_items = _festivals_base_cached(
        year, round(location.latitude, 4), round(location.longitude, 4), location.timezone
    )
    tz = ZoneInfo(location.timezone)
    today_local = dt.datetime.now(dt.timezone.utc).astimezone(tz).date()
    result: list[FestivalItem] = []
    for f in base_items:
        if category and f.category != category:
            continue
        gdate = dt.date.fromisoformat(f.gregorian_date)
        result.append(f.model_copy(update={"days_until": (gdate - today_local).days}))
    return result


def festivals_for_year_by_date(year: int, location: LocationInput) -> dict[str, list[FestivalItem]]:
    mapping: dict[str, list[FestivalItem]] = {}
    for item in get_festivals_for_year(year, location):
        mapping.setdefault(item.gregorian_date, []).append(item)
    return mapping
