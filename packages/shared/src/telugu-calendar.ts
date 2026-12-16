/**
 * Telugu (amanta, lunisolar) calendar on top of the Panchang engine: lunar month with adhika
 * masam, samvatsara (60-year cycle, starting at Ugadi), daily tithi/nakshatra and the main Telugu
 * festivals, each found by its traditional observance time (sunrise, midday, pradosha or midnight).
 *
 * These are calculations for the given location. Local panchangams occasionally differ by a day
 * (different ayanamsa / observance conventions), so the UI should say "confirm with your pandit".
 */
import { PANCHANG_NAMES, type Locale } from './i18n';
import { addDaysISO } from './time';
import { dateFromJulianDay, elongation, julianDay, nakshatraIndexAt, sunRashiIndexAt, sunTimes, tithiIndexAt, weekdayOf } from './panchang';

// -------------------------------------------------------------------------------------
// Names
// -------------------------------------------------------------------------------------

/** Amanta lunar months, 0 = Chaitra .. 11 = Phalguna. */
export const LUNAR_MONTH_NAMES: Record<Locale, readonly string[]> = {
  en: ['Chaitra', 'Vaishakha', 'Jyeshtha', 'Ashadha', 'Shravana', 'Bhadrapada', 'Ashvayuja', 'Kartika', 'Margashira', 'Pushya', 'Magha', 'Phalguna'],
  te: ['చైత్రం', 'వైశాఖం', 'జ్యేష్ఠం', 'ఆషాఢం', 'శ్రావణం', 'భాద్రపదం', 'ఆశ్వయుజం', 'కార్తీకం', 'మార్గశిరం', 'పుష్యం', 'మాఘం', 'ఫాల్గుణం'],
  hi: ['चैत्र', 'वैशाख', 'ज्येष्ठ', 'आषाढ़', 'श्रावण', 'भाद्रपद', 'आश्विन', 'कार्तिक', 'मार्गशीर्ष', 'पौष', 'माघ', 'फाल्गुन'],
};

export const ADHIKA_LABEL: Record<Locale, string> = { en: 'Adhika', te: 'అధిక', hi: 'अधिक' };
export const MASAM_LABEL: Record<Locale, string> = { en: 'Masam', te: 'మాసం', hi: 'मास' };

/** The 60 samvatsaras, 0 = Prabhava. Ugadi 1987 began Prabhava; Ugadi 2026 begins Parabhava. */
export const SAMVATSARA_NAMES: Record<Locale, readonly string[]> = {
  en: [
    'Prabhava', 'Vibhava', 'Shukla', 'Pramoduta', 'Prajotpatti', 'Angirasa', 'Shrimukha', 'Bhava', 'Yuva', 'Dhatu',
    'Ishvara', 'Bahudhanya', 'Pramadi', 'Vikrama', 'Vrusha', 'Chitrabhanu', 'Svabhanu', 'Tarana', 'Parthiva', 'Vyaya',
    'Sarvajit', 'Sarvadhari', 'Virodhi', 'Vikruti', 'Khara', 'Nandana', 'Vijaya', 'Jaya', 'Manmatha', 'Durmukhi',
    'Hevilambi', 'Vilambi', 'Vikari', 'Sharvari', 'Plava', 'Shubhakrut', 'Shobhakrut', 'Krodhi', 'Vishvavasu', 'Parabhava',
    'Plavanga', 'Kilaka', 'Saumya', 'Sadharana', 'Virodhikrut', 'Paridhavi', 'Pramadicha', 'Ananda', 'Rakshasa', 'Nala',
    'Pingala', 'Kalayukti', 'Siddharthi', 'Raudri', 'Durmati', 'Dundubhi', 'Rudhirodgari', 'Raktakshi', 'Krodhana', 'Akshaya',
  ],
  te: [
    'ప్రభవ', 'విభవ', 'శుక్ల', 'ప్రమోదూత', 'ప్రజోత్పత్తి', 'ఆంగీరస', 'శ్రీముఖ', 'భావ', 'యువ', 'ధాత',
    'ఈశ్వర', 'బహుధాన్య', 'ప్రమాది', 'విక్రమ', 'వృష', 'చిత్రభాను', 'స్వభాను', 'తారణ', 'పార్థివ', 'వ్యయ',
    'సర్వజిత్', 'సర్వధారి', 'విరోధి', 'వికృతి', 'ఖర', 'నందన', 'విజయ', 'జయ', 'మన్మథ', 'దుర్ముఖి',
    'హేవిళంబి', 'విళంబి', 'వికారి', 'శార్వరి', 'ప్లవ', 'శుభకృత్', 'శోభకృత్', 'క్రోధి', 'విశ్వావసు', 'పరాభవ',
    'ప్లవంగ', 'కీలక', 'సౌమ్య', 'సాధారణ', 'విరోధికృత్', 'పరీధావి', 'ప్రమాదీచ', 'ఆనంద', 'రాక్షస', 'నల',
    'పింగళ', 'కాళయుక్తి', 'సిద్ధార్థి', 'రౌద్రి', 'దుర్మతి', 'దుందుభి', 'రుధిరోద్గారి', 'రక్తాక్షి', 'క్రోధన', 'అక్షయ',
  ],
  hi: [
    'प्रभव', 'विभव', 'शुक्ल', 'प्रमोद', 'प्रजापति', 'अंगिरा', 'श्रीमुख', 'भाव', 'युवा', 'धाता',
    'ईश्वर', 'बहुधान्य', 'प्रमाथी', 'विक्रम', 'वृष', 'चित्रभानु', 'सुभानु', 'तारण', 'पार्थिव', 'व्यय',
    'सर्वजित्', 'सर्वधारी', 'विरोधी', 'विकृति', 'खर', 'नन्दन', 'विजय', 'जय', 'मन्मथ', 'दुर्मुख',
    'हेमलम्बी', 'विलम्बी', 'विकारी', 'शार्वरी', 'प्लव', 'शुभकृत्', 'शोभकृत्', 'क्रोधी', 'विश्वावसु', 'पराभव',
    'प्लवंग', 'कीलक', 'सौम्य', 'साधारण', 'विरोधकृत्', 'परिधावी', 'प्रमादी', 'आनन्द', 'राक्षस', 'नल',
    'पिंगल', 'कालयुक्त', 'सिद्धार्थी', 'रौद्र', 'दुर्मति', 'दुन्दुभि', 'रुधिरोद्गारी', 'रक्ताक्षी', 'क्रोधन', 'अक्षय',
  ],
};

/** "శ్రీ పరాభవ నామ సంవత్సరం" style heading. */
export function samvatsaraHeading(index: number, locale: Locale): string {
  const name = SAMVATSARA_NAMES[locale][index];
  if (locale === 'te') return `శ్రీ ${name} నామ సంవత్సరం`;
  if (locale === 'hi') return `${name} नाम संवत्सर`;
  return `${name} Samvatsara`;
}

// -------------------------------------------------------------------------------------
// New moons and lunar months
// -------------------------------------------------------------------------------------

/** JD of the first new moon strictly after `jd` (elongation wraps 360 → 0). */
export function nextNewMoon(jd: number): number {
  let lo = jd;
  let hi = jd + 1;
  // Elongation grows ~12°/day; the new moon is where it wraps back below its previous value.
  while (elongation(hi) > elongation(lo)) {
    lo = hi;
    hi += 1;
  }
  for (let i = 0; i < 24; i++) {
    const mid = (lo + hi) / 2;
    if (elongation(mid) > 180) lo = mid;
    else hi = mid;
  }
  return hi;
}

/** JD of the last new moon at or before `jd`. */
export function previousNewMoon(jd: number): number {
  let hi = jd;
  let lo = jd - 1;
  while (elongation(lo) < elongation(hi)) {
    hi = lo;
    lo -= 1;
  }
  for (let i = 0; i < 24; i++) {
    const mid = (lo + hi) / 2;
    if (elongation(mid) > 180) lo = mid;
    else hi = mid;
  }
  return hi;
}

export interface LunarMonth {
  /** 0 = Chaitra .. 11 = Phalguna */
  index: number;
  /** Adhika (extra) month: no sankranti between its two new moons */
  adhika: boolean;
  /** JD of the new moons that start and end the month */
  startJd: number;
  endJd: number;
}

/**
 * Amanta lunar month containing `jd`. A month is named after the sankranti (Sun entering a rashi)
 * that falls inside it — the Sun entering Mesha happens in Chaitra. A month without a sankranti is
 * adhika and shares the name of the month that follows it.
 */
export function lunarMonthAt(jd: number): LunarMonth {
  const startJd = previousNewMoon(jd);
  const endJd = nextNewMoon(startJd + 0.5);
  const r1 = sunRashiIndexAt(startJd);
  const r2 = sunRashiIndexAt(endJd);
  return { index: (r1 + 1) % 12, adhika: r1 === r2, startJd, endJd };
}

/**
 * Samvatsara index (0 = Prabhava) in force on a civil date, given that day's lunar month. The new
 * samvatsara starts at Ugadi (Chaitra Shukla Pratipada, March/April).
 */
export function samvatsaraIndex(isoDate: string, lunarMonthIndex: number, adhika = false): number {
  const [y, m] = isoDate.split('-').map(Number);
  // Jan–Apr dates still in Pushya/Magha/Phalguna (or adhika Chaitra before Ugadi) belong to last year's samvatsara.
  const beforeUgadi = m <= 4 && (lunarMonthIndex >= 9 || (adhika && lunarMonthIndex === 0));
  const year = beforeUgadi ? y - 1 : y;
  return (((year - 1987) % 60) + 60) % 60;
}

// -------------------------------------------------------------------------------------
// Days
// -------------------------------------------------------------------------------------

export type DayMarker = 'EKADASHI' | 'PURNIMA' | 'AMAVASYA' | 'PRADOSHAM' | 'SANKASHTI';

export interface CalendarDay {
  iso: string;
  weekday: number;
  sunrise: Date;
  sunset: Date;
  /** Tithi at sunrise, 1..30 (15 = Purnima, 30 = Amavasya) */
  tithi: number;
  /** Nakshatra at sunrise, 1..27 */
  nakshatra: number;
  /** Lunar month at sunrise */
  month: number;
  adhika: boolean;
  samvatsara: number;
  markers: DayMarker[];
  /** Festival ids observed on this day (see FESTIVAL_NAMES) */
  festivals: FestivalId[];
}

/**
 * When a festival's tithi must prevail: at sunrise (udaya), madhyahna / aparahna (3rd / 4th fifth
 * of daytime), pradosha (2.4 h after sunset) or nishita (the ~48 min around midnight).
 */
type Observance = 'sunrise' | 'madhyahna' | 'aparahna' | 'pradosha' | 'nishita';

/** [start, end] JD of the observance window on a civil date (a single instant for sunrise). */
function observanceWindow(iso: string, lat: number, lng: number, when: Observance): [number, number] {
  const { sunrise, sunset, solarNoon } = sunTimes(iso, lat, lng);
  const sr = julianDay(sunrise);
  const ss = julianDay(sunset);
  const day = ss - sr;
  if (when === 'sunrise') return [sr, sr];
  if (when === 'madhyahna') return [sr + (2 / 5) * day, sr + (3 / 5) * day];
  if (when === 'aparahna') return [sr + (3 / 5) * day, sr + (4 / 5) * day];
  if (when === 'pradosha') return [ss, ss + 0.1];
  const mid = julianDay(solarNoon) + 0.5;
  return [mid - 1 / 60, mid + 1 / 60];
}

/** Whether tithi `t` (0..29) is in force at any moment of the window (windows are shorter than a tithi). */
function tithiInWindow([a, b]: [number, number], t: number): boolean {
  const ta = tithiIndexAt(a);
  const tb = tithiIndexAt(b);
  return ta === t || tb === t || (ta === (t + 29) % 30 && tb === (t + 1) % 30);
}

const observanceJd = (iso: string, lat: number, lng: number, when: Observance) => observanceWindow(iso, lat, lng, when)[0];

// -------------------------------------------------------------------------------------
// Festivals
// -------------------------------------------------------------------------------------

export type FestivalId =
  | 'UGADI'
  | 'SRI_RAMA_NAVAMI'
  | 'AKSHAYA_TRITIYA'
  | 'HANUMAN_JAYANTI'
  | 'THOLI_EKADASHI'
  | 'GURU_PURNIMA'
  | 'NAGULA_PANCHAMI'
  | 'VARALAKSHMI_VRATAM'
  | 'RAKHI_PURNIMA'
  | 'KRISHNASHTAMI'
  | 'VINAYAKA_CHAVITHI'
  | 'MAHALAYA_AMAVASYA'
  | 'DURGASHTAMI'
  | 'MAHANAVAMI'
  | 'VIJAYADASHAMI'
  | 'NARAKA_CHATURDASHI'
  | 'DEEPAVALI'
  | 'NAGULA_CHAVITHI'
  | 'KSHEERABDI_DWADASHI'
  | 'KARTHIKA_PURNIMA'
  | 'SUBRAHMANYA_SHASHTHI'
  | 'VAIKUNTHA_EKADASHI'
  | 'BHOGI'
  | 'MAKARA_SANKRANTI'
  | 'KANUMA'
  | 'VASANTA_PANCHAMI'
  | 'RATHA_SAPTAMI'
  | 'MAHA_SHIVARATRI'
  | 'HOLI';

export const FESTIVAL_NAMES: Record<FestivalId, { en: string; te: string; hi: string }> = {
  UGADI: { en: 'Ugadi', te: 'ఉగాది', hi: 'उगादि' },
  SRI_RAMA_NAVAMI: { en: 'Sri Rama Navami', te: 'శ్రీరామ నవమి', hi: 'श्रीराम नवमी' },
  AKSHAYA_TRITIYA: { en: 'Akshaya Tritiya', te: 'అక్షయ తృతీయ', hi: 'अक्षय तृतीया' },
  HANUMAN_JAYANTI: { en: 'Hanuman Jayanti', te: 'హనుమాన్ జయంతి', hi: 'हनुमान जयंती' },
  THOLI_EKADASHI: { en: 'Tholi Ekadashi', te: 'తొలి ఏకాదశి', hi: 'देवशयनी एकादशी' },
  GURU_PURNIMA: { en: 'Guru Purnima', te: 'గురు పౌర్ణమి', hi: 'गुरु पूर्णिमा' },
  NAGULA_PANCHAMI: { en: 'Nagula Panchami', te: 'నాగుల పంచమి', hi: 'नाग पंचमी' },
  VARALAKSHMI_VRATAM: { en: 'Varalakshmi Vratam', te: 'వరలక్ష్మీ వ్రతం', hi: 'वरलक्ष्मी व्रत' },
  RAKHI_PURNIMA: { en: 'Raksha Bandhan', te: 'రాఖీ పౌర్ణమి', hi: 'रक्षा बंधन' },
  KRISHNASHTAMI: { en: 'Sri Krishna Janmashtami', te: 'శ్రీ కృష్ణాష్టమి', hi: 'श्रीकृष्ण जन्माष्टमी' },
  VINAYAKA_CHAVITHI: { en: 'Vinayaka Chavithi', te: 'వినాయక చవితి', hi: 'गणेश चतुर्थी' },
  MAHALAYA_AMAVASYA: { en: 'Mahalaya Amavasya', te: 'మహాలయ అమావాస్య', hi: 'महालया अमावस्या' },
  DURGASHTAMI: { en: 'Durgashtami', te: 'దుర్గాష్టమి', hi: 'दुर्गाष्टमी' },
  MAHANAVAMI: { en: 'Mahanavami', te: 'మహర్నవమి', hi: 'महानवमी' },
  VIJAYADASHAMI: { en: 'Vijayadashami (Dasara)', te: 'విజయదశమి (దసరా)', hi: 'विजयादशमी (दशहरा)' },
  NARAKA_CHATURDASHI: { en: 'Naraka Chaturdashi', te: 'నరక చతుర్దశి', hi: 'नरक चतुर्दशी' },
  DEEPAVALI: { en: 'Deepavali', te: 'దీపావళి', hi: 'दीपावली' },
  NAGULA_CHAVITHI: { en: 'Nagula Chavithi', te: 'నాగుల చవితి', hi: 'नाग चतुर्थी' },
  KSHEERABDI_DWADASHI: { en: 'Ksheerabdi Dwadashi', te: 'క్షీరాబ్ది ద్వాదశి', hi: 'क्षीराब्धि द्वादशी' },
  KARTHIKA_PURNIMA: { en: 'Karthika Purnima', te: 'కార్తీక పౌర్ణమి', hi: 'कार्तिक पूर्णिमा' },
  SUBRAHMANYA_SHASHTHI: { en: 'Subrahmanya Shashthi', te: 'సుబ్రహ్మణ్య షష్ఠి', hi: 'सुब्रह्मण्य षष्ठी' },
  VAIKUNTHA_EKADASHI: { en: 'Vaikuntha (Mukkoti) Ekadashi', te: 'వైకుంఠ (ముక్కోటి) ఏకాదశి', hi: 'वैकुण्ठ एकादशी' },
  BHOGI: { en: 'Bhogi', te: 'భోగి', hi: 'भोगी' },
  MAKARA_SANKRANTI: { en: 'Makara Sankranti', te: 'మకర సంక్రాంతి', hi: 'मकर संक्रांति' },
  KANUMA: { en: 'Kanuma', te: 'కనుమ', hi: 'कनुमा' },
  VASANTA_PANCHAMI: { en: 'Vasanta Panchami', te: 'వసంత పంచమి', hi: 'वसंत पंचमी' },
  RATHA_SAPTAMI: { en: 'Ratha Saptami', te: 'రథ సప్తమి', hi: 'रथ सप्तमी' },
  MAHA_SHIVARATRI: { en: 'Maha Shivaratri', te: 'మహా శివరాత్రి', hi: 'महाशिवरात्रि' },
  HOLI: { en: 'Holi', te: 'హోళీ', hi: 'होली' },
};

export const DAY_MARKER_NAMES: Record<DayMarker, { en: string; te: string; hi: string }> = {
  EKADASHI: { en: 'Ekadashi', te: 'ఏకాదశి', hi: 'एकादशी' },
  PURNIMA: { en: 'Purnima', te: 'పౌర్ణమి', hi: 'पूर्णिमा' },
  AMAVASYA: { en: 'Amavasya', te: 'అమావాస్య', hi: 'अमावस्या' },
  PRADOSHAM: { en: 'Pradosham', te: 'ప్రదోషం', hi: 'प्रदोष' },
  SANKASHTI: { en: 'Sankashti Chaturthi', te: 'సంకష్టహర చతుర్థి', hi: 'संकष्टी चतुर्थी' },
};

/** Lunar festivals: month (0 = Chaitra), tithi (0..29) and the time the tithi must prevail. */
const LUNAR_FESTIVALS: { id: FestivalId; month: number; tithi: number; when: Observance }[] = [
  { id: 'UGADI', month: 0, tithi: 0, when: 'sunrise' },
  { id: 'SRI_RAMA_NAVAMI', month: 0, tithi: 8, when: 'madhyahna' },
  { id: 'AKSHAYA_TRITIYA', month: 1, tithi: 2, when: 'sunrise' },
  { id: 'HANUMAN_JAYANTI', month: 1, tithi: 24, when: 'sunrise' },
  { id: 'THOLI_EKADASHI', month: 3, tithi: 10, when: 'sunrise' },
  { id: 'GURU_PURNIMA', month: 3, tithi: 14, when: 'sunrise' },
  { id: 'NAGULA_PANCHAMI', month: 4, tithi: 4, when: 'sunrise' },
  { id: 'RAKHI_PURNIMA', month: 4, tithi: 14, when: 'sunrise' },
  { id: 'KRISHNASHTAMI', month: 4, tithi: 22, when: 'nishita' },
  { id: 'VINAYAKA_CHAVITHI', month: 5, tithi: 3, when: 'madhyahna' },
  { id: 'MAHALAYA_AMAVASYA', month: 5, tithi: 29, when: 'aparahna' },
  { id: 'DURGASHTAMI', month: 6, tithi: 7, when: 'sunrise' },
  { id: 'MAHANAVAMI', month: 6, tithi: 8, when: 'sunrise' },
  { id: 'VIJAYADASHAMI', month: 6, tithi: 9, when: 'aparahna' },
  { id: 'NARAKA_CHATURDASHI', month: 6, tithi: 28, when: 'sunrise' },
  { id: 'DEEPAVALI', month: 6, tithi: 29, when: 'pradosha' },
  { id: 'NAGULA_CHAVITHI', month: 7, tithi: 3, when: 'sunrise' },
  { id: 'KSHEERABDI_DWADASHI', month: 7, tithi: 11, when: 'sunrise' },
  { id: 'KARTHIKA_PURNIMA', month: 7, tithi: 14, when: 'sunrise' },
  { id: 'SUBRAHMANYA_SHASHTHI', month: 8, tithi: 5, when: 'sunrise' },
  { id: 'VASANTA_PANCHAMI', month: 10, tithi: 4, when: 'sunrise' },
  { id: 'RATHA_SAPTAMI', month: 10, tithi: 6, when: 'sunrise' },
  { id: 'MAHA_SHIVARATRI', month: 10, tithi: 28, when: 'nishita' },
  { id: 'HOLI', month: 11, tithi: 14, when: 'sunrise' },
];

const DEFAULT_LAT = 17.385; // Hyderabad — the Telugu calendar's natural default
const DEFAULT_LNG = 78.4867;

/**
 * Every civil day from `startIso` to `endIso` (inclusive) with its Telugu calendar details and
 * festivals. Festivals are searched with a few days' margin so a festival is placed on the first
 * day its tithi prevails at the observance time.
 */
export function teluguCalendarDays(startIso: string, endIso: string, lat = DEFAULT_LAT, lng = DEFAULT_LNG): CalendarDay[] {
  const from = addDaysISO(startIso, -2);
  const isos: string[] = [];
  for (let d = from; d <= endIso; d = addDaysISO(d, 1)) isos.push(d);

  // Lunar months, cached by their starting new moon.
  const months: LunarMonth[] = [];
  const monthAt = (jd: number) => {
    const hit = months.find((m) => jd >= m.startJd && jd < m.endJd);
    if (hit) return hit;
    const m = lunarMonthAt(jd);
    months.push(m);
    return m;
  };

  const tithiAt = (iso: string, when: Observance) => tithiIndexAt(observanceJd(iso, lat, lng, when));
  const all = isos.map((iso): CalendarDay => {
    const { sunrise, sunset } = sunTimes(iso, lat, lng);
    const jd = julianDay(sunrise);
    const t = tithiIndexAt(jd);
    const m = monthAt(jd);
    const markers: DayMarker[] = [];
    if (t === 10 || t === 25) markers.push('EKADASHI');
    if (t === 14) markers.push('PURNIMA');
    if (t === 29) markers.push('AMAVASYA');
    if ([12, 27].includes(tithiAt(iso, 'pradosha'))) markers.push('PRADOSHAM');
    if (tithiIndexAt(julianDay(sunset) + 0.15) === 18) markers.push('SANKASHTI'); // K4 at moonrise (~3.5 h after sunset)
    return {
      iso,
      weekday: weekdayOf(iso),
      sunrise,
      sunset,
      tithi: t + 1,
      nakshatra: nakshatraIndexAt(jd) + 1,
      month: m.index,
      adhika: m.adhika,
      samvatsara: samvatsaraIndex(iso, m.index, m.adhika),
      markers: [...new Set(markers)],
      festivals: [],
    };
  });

  // Lunar festivals: the first day (of a run) on which the tithi touches the observance window in
  // the right (nija) lunar month. If the tithi falls between two windows without touching either
  // (a kshaya tithi), the festival goes to the day on which the tithi begins.
  for (const f of LUNAR_FESTIVALS) {
    const hits = all.map((day) => {
      const w = observanceWindow(day.iso, lat, lng, f.when);
      const m = monthAt(w[0]);
      return !m.adhika && m.index === f.month && tithiInWindow(w, f.tithi);
    });
    for (let i = 0; i < all.length; i++) {
      if (hits[i] && !hits[i - 1]) {
        all[i].festivals.push(f.id);
        continue;
      }
      if (hits[i] || hits[i - 1] || i + 1 >= all.length || hits[i + 1]) continue;
      const a = observanceJd(all[i].iso, lat, lng, f.when);
      const b = observanceJd(all[i + 1].iso, lat, lng, f.when);
      const m = monthAt(b);
      if (!m.adhika && m.index === f.month && tithiIndexAt(a) === (f.tithi + 29) % 30 && tithiIndexAt(b) === (f.tithi + 1) % 30) all[i].festivals.push(f.id);
    }
  }

  for (let i = 0; i < all.length; i++) {
    const day = all[i];
    const sunriseJd = julianDay(day.sunrise);
    // Makara Sankranti: the Sun enters Makara (9) — before the next sunrise counts for this day.
    const nextSunrise = julianDay(sunTimes(addDaysISO(day.iso, 1), lat, lng).sunrise);
    if (sunRashiIndexAt(sunriseJd) === 8 && sunRashiIndexAt(nextSunrise) === 9) {
      // After sunset the festival moves to the next day.
      const sankrantiAfterSunset = sunRashiIndexAt(julianDay(day.sunset)) === 8;
      const target = sankrantiAfterSunset ? i + 1 : i;
      if (all[target - 1]) all[target - 1].festivals.push('BHOGI');
      if (all[target]) all[target].festivals.push('MAKARA_SANKRANTI');
      if (all[target + 1]) all[target + 1].festivals.push('KANUMA');
    }
    // Vaikuntha Ekadashi: Shukla Ekadashi while the Sun is in Dhanus.
    if (day.tithi === 11 && sunRashiIndexAt(sunriseJd) === 8 && !(all[i - 1]?.tithi === 11)) day.festivals.push('VAIKUNTHA_EKADASHI');
    // Varalakshmi Vratam: the last Friday of Shravana Shukla paksha before the Purnima.
    if (day.weekday === 5 && !day.adhika && day.month === 4 && day.tithi < 15) {
      const nextFri = all[i + 7] ?? null;
      const nextFriInfo = nextFri ?? calendarDayLite(addDaysISO(day.iso, 7), lat, lng, monthAt);
      if (!(nextFriInfo.month === 4 && !nextFriInfo.adhika && nextFriInfo.tithi < 15)) day.festivals.push('VARALAKSHMI_VRATAM');
    }
  }

  // Ugadi day itself already belongs to Chaitra and the new samvatsara, even if the new moon came after sunrise.
  for (const day of all) {
    if (!day.festivals.includes('UGADI')) continue;
    day.month = 0;
    day.adhika = false;
    day.samvatsara = samvatsaraIndex(day.iso, 0);
  }

  return all.filter((d) => d.iso >= startIso);
}

function calendarDayLite(iso: string, lat: number, lng: number, monthAt: (jd: number) => LunarMonth) {
  const jd = julianDay(sunTimes(iso, lat, lng).sunrise);
  const m = monthAt(jd);
  return { tithi: tithiIndexAt(jd) + 1, month: m.index, adhika: m.adhika };
}

/** When a yearly lunar date is kept: by the tithi at sunrise, or at aparahna (for shraddha). */
/**
 * Masa Shivaratri: Krishna Chaturdashi in force at nishita (midnight), on the first such day. Magha's is
 * Maha Shivaratri (a festival of its own), so it is left out here.
 */
export function isMasaShivaratri(iso: string, lat = DEFAULT_LAT, lng = DEFAULT_LNG): boolean {
  const hit = (d: string) => tithiInWindow(observanceWindow(d, lat, lng, 'nishita'), 28);
  if (!hit(iso) || hit(addDaysISO(iso, -1))) return false;
  return lunarMonthAt(observanceJd(iso, lat, lng, 'nishita')).index !== 10;
}

export type LunarObservance = Extract<Observance, 'sunrise' | 'aparahna'>;

/**
 * The first civil date on or after `fromIso` that keeps tithi `tithi` (1..30) of lunar month
 * `month` (0 = Chaitra, the nija month in an adhika year) — the same rule the festivals use:
 * the first day the tithi touches the observance time, or the day a kshaya tithi begins.
 * Null if none within `maxDays`.
 */
export function nextLunarDate(month: number, tithi: number, when: LunarObservance, fromIso: string, lat = DEFAULT_LAT, lng = DEFAULT_LNG, maxDays = 420): string | null {
  const t = tithi - 1;
  const months: LunarMonth[] = [];
  const monthAt = (jd: number) => {
    const hit = months.find((m) => jd >= m.startJd && jd < m.endJd);
    if (hit) return hit;
    const m = lunarMonthAt(jd);
    months.push(m);
    return m;
  };
  const rightMonth = (jd: number) => {
    const m = monthAt(jd);
    return !m.adhika && m.index === month;
  };
  // Only days whose tithi is within one of the target need the (slower) lunar-month check.
  const near = (jd: number) => {
    const d = (tithiIndexAt(jd) - t + 30) % 30;
    return d <= 1 || d === 29;
  };
  // Read the month while the tithi itself is in force: Amavasya ends a month and Pratipada starts one.
  const hit = (w: [number, number]) => near(w[0]) && tithiInWindow(w, t) && rightMonth(tithiIndexAt(w[0]) === t || t === 29 ? w[0] : w[1]);

  let prevHit = hit(observanceWindow(addDaysISO(fromIso, -1), lat, lng, when));
  for (let i = 0; i < maxDays; i++) {
    const iso = addDaysISO(fromIso, i);
    const w = observanceWindow(iso, lat, lng, when);
    const h = hit(w);
    if (h && !prevHit) return iso;
    if (!h && !prevHit && near(w[0]) && tithiIndexAt(w[0]) === (t + 29) % 30) {
      // Kshaya: the tithi starts after today's observance and is over before tomorrow's.
      const b = observanceJd(addDaysISO(iso, 1), lat, lng, when);
      if (tithiIndexAt(b) === (t + 1) % 30 && rightMonth(t === 0 ? b : w[0])) return iso;
    }
    prevHit = h;
  }
  return null;
}

/** Lunar month (0 = Chaitra), adhika flag and tithi (1..30) at a moment. */
export function lunarDateAt(jd: number): { month: number; adhika: boolean; tithi: number } {
  const m = lunarMonthAt(jd);
  return { month: m.index, adhika: m.adhika, tithi: tithiIndexAt(jd) + 1 };
}

/** Lunar month + samvatsara headings covering a set of days, e.g. for a Gregorian month view. */
export function monthHeadings(days: CalendarDay[], locale: Locale): { samvatsara: string[]; masams: string[] } {
  const samv = [...new Set(days.map((d) => d.samvatsara))].map((i) => samvatsaraHeading(i, locale));
  const masams = [...new Set(days.map((d) => `${d.adhika ? 1 : 0}:${d.month}`))].map((k) => {
    const [a, m] = k.split(':').map(Number);
    return `${a ? `${ADHIKA_LABEL[locale]} ` : ''}${LUNAR_MONTH_NAMES[locale][m]}`;
  });
  return { samvatsara: samv, masams };
}

/** Civil date (IST) of an instant given as JD. */
export function istDateOfJd(jd: number): string {
  return new Date(dateFromJulianDay(jd).getTime() + 330 * 60000).toISOString().slice(0, 10);
}

/** What the year view can list: festivals, one kind of special day, or every day. */
export const CALENDAR_INFO = ['FESTIVALS', 'EKADASHI', 'PURNIMA', 'AMAVASYA', 'PRADOSHAM', 'SANKASHTI', 'ALL'] as const;
export type CalendarInfo = (typeof CALENDAR_INFO)[number];

export function calendarInfoDays(days: readonly CalendarDay[], info: CalendarInfo): CalendarDay[] {
  if (info === 'ALL') return [...days];
  if (info === 'FESTIVALS') return days.filter((d) => d.festivals.length > 0);
  return days.filter((d) => d.markers.includes(info));
}

/** Tithi name at sunrise (Pratipada … Purnima, Amavasya). */
export function calendarTithiName(d: Pick<CalendarDay, 'tithi'>, locale: Locale): string {
  const names = PANCHANG_NAMES[locale];
  return d.tithi === 30 ? names.amavasya : names.tithi[(d.tithi - 1) % 15];
}

/** "Chaitra · Shukla Paksha Ekadashi" — the lunar month, paksha and tithi of a day. */
export function calendarDayDetail(d: Pick<CalendarDay, 'tithi' | 'month' | 'adhika'>, locale: Locale): string {
  const names = PANCHANG_NAMES[locale];
  const masa = `${d.adhika ? `${ADHIKA_LABEL[locale]} ` : ''}${LUNAR_MONTH_NAMES[locale][d.month]}`;
  const paksha = d.tithi <= 15 ? names.paksha.Shukla : names.paksha.Krishna;
  return `${masa} ${MASAM_LABEL[locale]} · ${paksha} · ${calendarTithiName(d, locale)}`;
}

/** The tithi (1..30) a lunar festival is defined by, or null for solar / weekday festivals. */
export function festivalTithi(id: FestivalId): number | null {
  const f = LUNAR_FESTIVALS.find((x) => x.id === id);
  return f ? f.tithi + 1 : null;
}

/**
 * The festival's day with its own tithi. A day's tithi is read at sunrise, but festivals such as
 * Vijayadashami, Deepavali or Maha Shivaratri are kept by the tithi at midday, dusk or midnight.
 */
export function festivalDay<T extends Pick<CalendarDay, 'tithi'>>(d: T, id: FestivalId): T {
  const tithi = festivalTithi(id);
  return tithi ? { ...d, tithi } : d;
}
