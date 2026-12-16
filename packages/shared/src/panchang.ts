/**
 * Panchang engine — pure TypeScript, no network.
 *
 * Sun: Meeus "Astronomical Algorithms" ch. 25 (low precision, ~0.01°).
 * Moon: Meeus ch. 47, main periodic terms of Table 47.A (~0.01°).
 * Sidereal positions use the Lahiri (Chitrapaksha) ayanamsa.
 * Sunrise / sunset: standard sunrise equation (−0.833° altitude, refraction + solar disc).
 * Tithi, Nakshatra, Yoga and Karana are reported as prevailing at local sunrise, per tradition,
 * with the exact clock time each one ends.
 *
 * All civil times are Indian Standard Time (UTC+05:30).
 */

const RAD = Math.PI / 180;
const norm360 = (x: number) => ((x % 360) + 360) % 360;
const sinD = (deg: number) => Math.sin(deg * RAD);

export const TITHI_NAMES = [
  'Pratipada', 'Dwitiya', 'Tritiya', 'Chaturthi', 'Panchami', 'Shashthi', 'Saptami', 'Ashtami',
  'Navami', 'Dashami', 'Ekadashi', 'Dwadashi', 'Trayodashi', 'Chaturdashi', 'Purnima',
  'Pratipada', 'Dwitiya', 'Tritiya', 'Chaturthi', 'Panchami', 'Shashthi', 'Saptami', 'Ashtami',
  'Navami', 'Dashami', 'Ekadashi', 'Dwadashi', 'Trayodashi', 'Chaturdashi', 'Amavasya',
] as const;

export const NAKSHATRA_NAMES = [
  'Ashwini', 'Bharani', 'Krittika', 'Rohini', 'Mrigashira', 'Ardra', 'Punarvasu', 'Pushya',
  'Ashlesha', 'Magha', 'Purva Phalguni', 'Uttara Phalguni', 'Hasta', 'Chitra', 'Swati',
  'Vishakha', 'Anuradha', 'Jyeshtha', 'Mula', 'Purva Ashadha', 'Uttara Ashadha', 'Shravana',
  'Dhanishta', 'Shatabhisha', 'Purva Bhadrapada', 'Uttara Bhadrapada', 'Revati',
] as const;

export const NAKSHATRA_DEITIES = [
  'Ashwini Kumaras', 'Yama', 'Agni', 'Brahma', 'Soma', 'Rudra', 'Aditi', 'Brihaspati',
  'Sarpas', 'Pitris', 'Bhaga', 'Aryaman', 'Savitar', 'Tvashtar', 'Vayu',
  'Indragni', 'Mitra', 'Indra', 'Nirriti', 'Apas', 'Vishvedevas', 'Vishnu',
  'Vasus', 'Varuna', 'Aja Ekapada', 'Ahirbudhnya', 'Pushan',
] as const;

export const YOGA_NAMES = [
  'Vishkambha', 'Priti', 'Ayushman', 'Saubhagya', 'Shobhana', 'Atiganda', 'Sukarma', 'Dhriti',
  'Shula', 'Ganda', 'Vriddhi', 'Dhruva', 'Vyaghata', 'Harshana', 'Vajra', 'Siddhi', 'Vyatipata',
  'Variyana', 'Parigha', 'Shiva', 'Siddha', 'Sadhya', 'Shubha', 'Shukla', 'Brahma', 'Indra',
  'Vaidhriti',
] as const;

const MOVABLE_KARANAS = ['Bava', 'Balava', 'Kaulava', 'Taitila', 'Garaja', 'Vanija', 'Vishti (Bhadra)'] as const;

export const RASHI_NAMES = [
  'Mesha', 'Vrishabha', 'Mithuna', 'Karka', 'Simha', 'Kanya',
  'Tula', 'Vrishchika', 'Dhanu', 'Makara', 'Kumbha', 'Meena',
] as const;

export const VARA_NAMES = [
  'Ravivara', 'Somavara', 'Mangalavara', 'Budhavara', 'Guruvara', 'Shukravara', 'Shanivara',
] as const;

/** Yogas traditionally avoided for new undertakings. */
const INAUSPICIOUS_YOGAS = new Set(['Vishkambha', 'Atiganda', 'Shula', 'Ganda', 'Vyaghata', 'Vajra', 'Vyatipata', 'Parigha', 'Vaidhriti']);

// 1-based segment (of 8 equal daytime parts) for Sunday..Saturday
const RAHU_SEGMENT = [8, 2, 7, 5, 6, 4, 3];
const YAMAGANDA_SEGMENT = [5, 4, 3, 2, 1, 7, 6];
const GULIKA_SEGMENT = [7, 6, 5, 4, 3, 2, 1];

/** Meeus Table 47.A — [D, M, M', F, Σl (1e-6 deg)] */
const MOON_TERMS: ReadonlyArray<readonly [number, number, number, number, number]> = [
  [0, 0, 1, 0, 6288774], [2, 0, -1, 0, 1274027], [2, 0, 0, 0, 658314], [0, 0, 2, 0, 213618],
  [0, 1, 0, 0, -185116], [0, 0, 0, 2, -114332], [2, 0, -2, 0, 58793], [2, -1, -1, 0, 57066],
  [2, 0, 1, 0, 53322], [2, -1, 0, 0, 45758], [0, 1, -1, 0, -40923], [1, 0, 0, 0, -34720],
  [0, 1, 1, 0, -30383], [2, 0, 0, -2, 15327], [0, 0, 1, 2, -12528], [0, 0, 1, -2, 10980],
  [4, 0, -1, 0, 10675], [0, 0, 3, 0, 10034], [4, 0, -2, 0, 8548], [2, 1, -1, 0, -7888],
  [2, 1, 0, 0, -6766], [1, 0, -1, 0, -5163], [1, 1, 0, 0, 4987], [2, -1, 1, 0, 4036],
  [2, 0, 2, 0, 3994], [4, 0, 0, 0, 3861], [2, 0, -3, 0, 3665], [0, 1, -2, 0, -2689],
  [2, 0, -1, 2, -2602], [2, -1, -2, 0, 2390], [1, 0, 1, 0, -2348], [2, -2, 0, 0, 2236],
  [0, 1, 2, 0, -2120], [0, 2, 0, 0, -2069], [2, -2, -1, 0, 2048], [2, 0, 1, -2, -1773],
  [2, 0, 0, 2, -1595], [4, -1, -1, 0, 1215], [0, 0, 2, 2, -1110], [3, 0, -1, 0, -892],
  [2, 1, 1, 0, -810], [4, -1, -2, 0, 759], [0, 2, -1, 0, -713], [2, 2, -1, 0, -700],
  [2, 1, -2, 0, 691], [2, -1, 0, -2, 596], [4, 0, 1, 0, 549], [0, 0, 4, 0, 537],
  [4, -1, 0, 0, 520], [1, 0, -2, 0, -487], [2, 1, 0, -2, -399], [0, 0, 2, -2, -381],
  [1, 1, 1, 0, 351], [3, 0, -2, 0, -340], [4, 0, -3, 0, 330], [2, -1, 2, 0, 327],
  [0, 2, 1, 0, -323], [1, 1, -1, 0, 299], [2, 0, 3, 0, 294],
];

export function julianDay(date: Date): number {
  return date.getTime() / 86400000 + 2440587.5;
}

export function dateFromJulianDay(jd: number): Date {
  return new Date((jd - 2440587.5) * 86400000);
}

function centuries(jd: number) {
  return (jd - 2451545.0) / 36525;
}

function nutationInLongitude(T: number): number {
  const omega = 125.04452 - 1934.136261 * T;
  const Ls = 280.4665 + 36000.7698 * T;
  const Lm = 218.3165 + 481267.8813 * T;
  // arcseconds → degrees
  return (-17.2 * sinD(omega) - 1.32 * sinD(2 * Ls) - 0.23 * sinD(2 * Lm) + 0.21 * sinD(2 * omega)) / 3600;
}

/** Apparent geocentric tropical longitude of the Sun, degrees. */
export function sunLongitude(jd: number): number {
  const T = centuries(jd);
  const L0 = 280.46646 + 36000.76983 * T + 0.0003032 * T * T;
  const M = 357.52911 + 35999.05029 * T - 0.0001537 * T * T;
  const C =
    (1.914602 - 0.004817 * T - 0.000014 * T * T) * sinD(M) +
    (0.019993 - 0.000101 * T) * sinD(2 * M) +
    0.000289 * sinD(3 * M);
  const omega = 125.04 - 1934.136 * T;
  return norm360(L0 + C - 0.00569 - 0.00478 * sinD(omega));
}

/** Apparent geocentric tropical longitude of the Moon, degrees. */
export function moonLongitude(jd: number): number {
  const T = centuries(jd);
  const T2 = T * T;
  const T3 = T2 * T;
  const T4 = T3 * T;
  const Lp = 218.3164477 + 481267.88123421 * T - 0.0015786 * T2 + T3 / 538841 - T4 / 65194000;
  const D = 297.8501921 + 445267.1114034 * T - 0.0018819 * T2 + T3 / 545868 - T4 / 113065000;
  const M = 357.5291092 + 35999.0502909 * T - 0.0001536 * T2 + T3 / 24490000;
  const Mp = 134.9633964 + 477198.8675055 * T + 0.0087414 * T2 + T3 / 69699 - T4 / 14712000;
  const F = 93.272095 + 483202.0175233 * T - 0.0036539 * T2 - T3 / 3526000 + T4 / 863310000;
  const E = 1 - 0.002516 * T - 0.0000074 * T2;

  let sum = 0;
  for (const [d, m, mp, f, coeff] of MOON_TERMS) {
    let c = coeff;
    if (Math.abs(m) === 1) c *= E;
    else if (Math.abs(m) === 2) c *= E * E;
    sum += c * sinD(d * D + m * M + mp * Mp + f * F);
  }
  const A1 = 119.75 + 131.849 * T;
  const A2 = 53.09 + 479264.29 * T;
  sum += 3958 * sinD(A1) + 1962 * sinD(Lp - F) + 318 * sinD(A2);

  return norm360(Lp + sum / 1e6 + nutationInLongitude(T));
}

/** Lahiri (Chitrapaksha) ayanamsa, degrees. */
export function lahiriAyanamsa(jd: number): number {
  const T = centuries(jd);
  return 23.85706 + 1.396971 * T + 0.000308 * T * T;
}

/** Moon − Sun longitude, 0..360 (0 = new moon). */
export const elongation = (jd: number) => norm360(moonLongitude(jd) - sunLongitude(jd));
/** Tithi in force at an instant, 0..29 (0 = Shukla Pratipada, 14 = Purnima, 29 = Amavasya). */
export const tithiIndexAt = (jd: number) => Math.floor(elongation(jd) / 12); // 0..29
export const karanaIndexAt = (jd: number) => Math.floor(elongation(jd) / 6); // 0..59
/** Nakshatra of the Moon at an instant, 0..26. */
export const nakshatraIndexAt = (jd: number) => Math.floor(norm360(moonLongitude(jd) - lahiriAyanamsa(jd)) / (360 / 27));
/** Sidereal (Lahiri) rashi of the Sun at an instant, 0 = Mesha .. 11 = Meena. */
export const sunRashiIndexAt = (jd: number) => Math.floor(norm360(sunLongitude(jd) - lahiriAyanamsa(jd)) / 30);
/** Sidereal (Lahiri) rashi of the Moon at an instant, 0 = Mesha .. 11 = Meena. */
export const moonRashiIndexAt = (jd: number) => Math.floor(norm360(moonLongitude(jd) - lahiriAyanamsa(jd)) / 30);
export const yogaIndexAt = (jd: number) => {
  const ay = lahiriAyanamsa(jd);
  return Math.floor(norm360(sunLongitude(jd) - ay + moonLongitude(jd) - ay) / (360 / 27));
};

/** Finds the moment (JD) after `startJd` when `indexFn` changes value. */
function findTransition(startJd: number, indexFn: (jd: number) => number, maxHours = 36): number {
  const start = indexFn(startJd);
  const step = 1 / 24;
  let lo = startJd;
  let hi = startJd + step;
  let guard = 0;
  while (indexFn(hi) === start && guard < maxHours) {
    lo = hi;
    hi += step;
    guard++;
  }
  // bisect to ~30 seconds
  for (let i = 0; i < 12; i++) {
    const mid = (lo + hi) / 2;
    if (indexFn(mid) === start) lo = mid;
    else hi = mid;
  }
  return hi;
}

function karanaName(index: number): string {
  if (index === 0) return 'Kimstughna';
  if (index === 57) return 'Shakuni';
  if (index === 58) return 'Chatushpada';
  if (index === 59) return 'Naga';
  return MOVABLE_KARANAS[(index - 1) % 7];
}

export interface SunTimes {
  sunrise: Date;
  sunset: Date;
  solarNoon: Date;
}

/**
 * Sunrise / sunset for a civil date in IST at the given coordinates.
 * @param isoDate `YYYY-MM-DD` (Indian civil date)
 */
export function sunTimes(isoDate: string, lat: number, lng: number): SunTimes {
  const [y, m, d] = isoDate.split('-').map(Number);
  const jdNoonUtc = Date.UTC(y, m - 1, d, 12) / 86400000 + 2440587.5;
  const n = Math.round(jdNoonUtc - 2451545.0);
  const Jstar = n - lng / 360;
  const M = norm360(357.5291 + 0.98560028 * Jstar);
  const C = 1.9148 * sinD(M) + 0.02 * sinD(2 * M) + 0.0003 * sinD(3 * M);
  const lambda = norm360(M + C + 180 + 102.9372);
  const Jtransit = 2451545.0 + Jstar + 0.0053 * sinD(M) - 0.0069 * sinD(2 * lambda);
  const sinDelta = sinD(lambda) * sinD(23.4397);
  const cosDelta = Math.cos(Math.asin(sinDelta));
  const cosOmega = (sinD(-0.833) - sinD(lat) * sinDelta) / (Math.cos(lat * RAD) * cosDelta);
  const omega = Math.acos(Math.min(1, Math.max(-1, cosOmega))) / RAD;
  return {
    sunrise: dateFromJulianDay(Jtransit - omega / 360),
    sunset: dateFromJulianDay(Jtransit + omega / 360),
    solarNoon: dateFromJulianDay(Jtransit),
  };
}

export interface TimeWindow {
  start: Date;
  end: Date;
}

export interface PanchangElement {
  index: number; // 1-based
  name: string;
  endsAt: Date;
}

export interface Panchang {
  date: string; // YYYY-MM-DD (IST)
  location: { lat: number; lng: number };
  vara: string;
  weekday: number; // 0 = Sunday
  sunrise: Date;
  sunset: Date;
  tithi: PanchangElement & { paksha: 'Shukla' | 'Krishna'; label: string };
  nakshatra: PanchangElement & { deity: string };
  yoga: PanchangElement & { auspicious: boolean };
  karana: PanchangElement;
  moonRashi: string;
  sunRashi: string;
  rahuKaal: TimeWindow;
  yamaganda: TimeWindow;
  gulikaKaal: TimeWindow;
  abhijitMuhurat: TimeWindow;
  brahmaMuhurat: TimeWindow;
}

function daySegment(sunrise: Date, sunset: Date, segment1Based: number): TimeWindow {
  const part = (sunset.getTime() - sunrise.getTime()) / 8;
  const start = sunrise.getTime() + part * (segment1Based - 1);
  return { start: new Date(start), end: new Date(start + part) };
}

/** Weekday (0 = Sunday) of an IST civil date. */
export function weekdayOf(isoDate: string): number {
  const [y, m, d] = isoDate.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d)).getUTCDay();
}

/** Full Panchang for an IST civil date at a location (defaults: New Delhi). */
export function getPanchang(isoDate: string, lat = 28.6139, lng = 77.209): Panchang {
  const { sunrise, sunset, solarNoon } = sunTimes(isoDate, lat, lng);
  const jd = julianDay(sunrise);
  const weekday = weekdayOf(isoDate);

  const tIdx = tithiIndexAt(jd);
  const nIdx = nakshatraIndexAt(jd);
  const yIdx = yogaIndexAt(jd);
  const kIdx = karanaIndexAt(jd);
  const ay = lahiriAyanamsa(jd);

  const paksha = tIdx < 15 ? 'Shukla' : 'Krishna';
  const tithiName = TITHI_NAMES[tIdx];
  const yogaName = YOGA_NAMES[yIdx];

  const dayMs = sunset.getTime() - sunrise.getTime();
  const muhurta = dayMs / 15;
  const abhijitStart = solarNoon.getTime() - muhurta / 2;

  return {
    date: isoDate,
    location: { lat, lng },
    vara: VARA_NAMES[weekday],
    weekday,
    sunrise,
    sunset,
    tithi: {
      index: tIdx + 1,
      name: tithiName,
      paksha,
      label: tIdx === 14 || tIdx === 29 ? tithiName : `${paksha} ${tithiName}`,
      endsAt: dateFromJulianDay(findTransition(jd, tithiIndexAt)),
    },
    nakshatra: {
      index: nIdx + 1,
      name: NAKSHATRA_NAMES[nIdx],
      deity: NAKSHATRA_DEITIES[nIdx],
      endsAt: dateFromJulianDay(findTransition(jd, nakshatraIndexAt)),
    },
    yoga: {
      index: yIdx + 1,
      name: yogaName,
      auspicious: !INAUSPICIOUS_YOGAS.has(yogaName),
      endsAt: dateFromJulianDay(findTransition(jd, yogaIndexAt)),
    },
    karana: {
      index: kIdx + 1,
      name: karanaName(kIdx),
      endsAt: dateFromJulianDay(findTransition(jd, karanaIndexAt, 18)),
    },
    moonRashi: RASHI_NAMES[Math.floor(norm360(moonLongitude(jd) - ay) / 30)],
    sunRashi: RASHI_NAMES[Math.floor(norm360(sunLongitude(jd) - ay) / 30)],
    rahuKaal: daySegment(sunrise, sunset, RAHU_SEGMENT[weekday]),
    yamaganda: daySegment(sunrise, sunset, YAMAGANDA_SEGMENT[weekday]),
    gulikaKaal: daySegment(sunrise, sunset, GULIKA_SEGMENT[weekday]),
    abhijitMuhurat: { start: new Date(abhijitStart), end: new Date(abhijitStart + muhurta) },
    brahmaMuhurat: {
      start: new Date(sunrise.getTime() - 96 * 60000),
      end: new Date(sunrise.getTime() - 48 * 60000),
    },
  };
}

export interface PoojaRecommendation {
  slug: string;
  /** English reason (kept for compatibility) */
  reason: string;
  /** Reason in each supported language: { en, te, hi } */
  reasons: { en: string; te: string; hi: string };
}

/**
 * Traditional day-level guidance derived from the day's Panchang. Slugs refer to poojas in the
 * catalog (see supabase/seed_catalog_v2.sql). The client should hide slugs that are inactive.
 */
export function recommendPoojas(p: Panchang): PoojaRecommendation[] {
  const recs: PoojaRecommendation[] = [];
  const add = (slug: string, en: string, te: string, hi: string) => recs.push({ slug, reason: en, reasons: { en, te, hi } });
  const t = p.tithi.index; // 1..30
  const tInPaksha = ((t - 1) % 15) + 1;
  const rikta = tInPaksha === 4 || tInPaksha === 9 || tInPaksha === 14;
  const sthiraNakshatras = new Set(['Rohini', 'Uttara Phalguni', 'Uttara Ashadha', 'Uttara Bhadrapada']);
  const mriduNakshatras = new Set(['Mrigashira', 'Chitra', 'Anuradha', 'Revati']);

  if (t === 15) {
    add('satyanarayana-puja', 'Purnima is the most auspicious day for Sri Satyanarayana Swamy Vratham.', 'శ్రీ సత్యనారాయణ స్వామి వ్రతానికి పౌర్ణమి అత్యంత శుభప్రదమైన రోజు.', 'श्री सत्यनारायण व्रत के लिए पूर्णिमा सबसे शुभ दिन है।');
  }
  if (t === 11 || t === 26) {
    add('satyanarayana-puja', 'Ekadashi is sacred to Lord Vishnu.', 'ఏకాదశి శ్రీ మహావిష్ణువుకు ప్రీతికరమైనది.', 'एकादशी भगवान विष्णु को प्रिय है।');
  }
  if (tInPaksha === 4) {
    add('ganapathi-pooja', `${p.tithi.paksha === 'Shukla' ? 'Vinayaka' : 'Sankashti'} Chaturthi is dedicated to Lord Ganesha.`, `${p.tithi.paksha === 'Shukla' ? 'వినాయక' : 'సంకష్టహర'} చవితి గణపతికి అంకితం.`, `${p.tithi.paksha === 'Shukla' ? 'विनायक' : 'संकष्टी'} चतुर्थी भगवान गणेश को समर्पित है।`);
    add('ganapati-homam', 'Chaturthi is ideal for Ganapathi Homam before new beginnings.', 'కొత్త పనుల ముందు గణపతి హోమానికి చవితి అనువైనది.', 'नए कार्य से पहले गणपति होम के लिए चतुर्थी उत्तम है।');
  }
  if (p.weekday === 1) {
    add('rudrabhishekam', 'Somavaram (Monday) is sacred to Lord Shiva.', 'సోమవారం పరమశివునికి ప్రీతికరం.', 'सोमवार भगवान शिव को प्रिय है।');
  }
  if (tInPaksha === 13) {
    add('rudrabhishekam', 'Trayodashi is Pradosha — ideal for Shiva abhishekam.', 'త్రయోదశి ప్రదోషం — శివాభిషేకానికి శ్రేష్ఠం.', 'त्रयोदशी प्रदोष है — शिव अभिषेक के लिए श्रेष्ठ।');
  }
  if (t === 29) {
    add('linga-aaradhana', 'Masa Shivaratri (Krishna Chaturdashi) — ideal for Linga Aaradhana.', 'మాస శివరాత్రి (కృష్ణ చతుర్దశి) — లింగారాధనకు శ్రేష్ఠం.', 'मासिक शिवरात्रि (कृष्ण चतुर्दशी) — लिंग आराधना के लिए श्रेष्ठ।');
  }
  if (p.weekday === 2 || p.weekday === 6) {
    add('anjaneya-swamy-abhishekam', `${p.weekday === 2 ? 'Mangalavaram' : 'Shanivaram'} is dear to Sri Anjaneya Swamy.`, `${p.weekday === 2 ? 'మంగళవారం' : 'శనివారం'} శ్రీ ఆంజనేయ స్వామికి ప్రీతికరం.`, `${p.weekday === 2 ? 'मंगलवार' : 'शनिवार'} श्री हनुमान जी को प्रिय है।`);
  }
  if (p.weekday === 5) {
    add('lakshmi-devi-pooja', 'Shukravaram (Friday) is sacred to Sri Lakshmi Devi.', 'శుక్రవారం శ్రీ లక్ష్మీదేవికి ప్రీతికరం.', 'शुक्रवार श्री लक्ष्मी देवी को प्रिय है।');
  }
  if (tInPaksha === 8 || tInPaksha === 9) {
    add('durga-pooja', `${tInPaksha === 8 ? 'Ashtami' : 'Navami'} is sacred to Sri Durga Devi.`, `${tInPaksha === 8 ? 'అష్టమి' : 'నవమి'} శ్రీ దుర్గాదేవికి ప్రీతికరం.`, `${tInPaksha === 8 ? 'अष्टमी' : 'नवमी'} श्री दुर्गा देवी को प्रिय है।`);
  }
  if (p.weekday === 6) {
    add('navagraha-shanti', 'Shanivaram is favoured for Navagraha pooja and graha shanti.', 'నవగ్రహ పూజ, గ్రహ శాంతికి శనివారం అనుకూలం.', 'नवग्रह पूजा और ग्रह शांति के लिए शनिवार उत्तम है।');
  }
  if (t === 30) {
    add('pitru-tarpanam', 'Amavasya is traditionally observed for Pitru Tarpanam.', 'పితృ తర్పణానికి అమావాస్య సంప్రదాయ దినం.', 'पितृ तर्पण के लिए अमावस्या परंपरागत दिन है।');
  }

  const goodForHome =
    !rikta && t !== 30 && p.tithi.paksha === 'Shukla' && (sthiraNakshatras.has(p.nakshatra.name) || mriduNakshatras.has(p.nakshatra.name));
  if (goodForHome) {
    add('griha-pravesh', `${p.nakshatra.name} nakshatra in Shukla Paksha favours Gruhapravesam.`, `శుక్ల పక్షంలో ఈ నక్షత్రం గృహప్రవేశానికి అనుకూలం.`, `शुक्ल पक्ष में यह नक्षत्र गृह प्रवेश के लिए शुभ है।`);
    add('shankusthapana', `${p.nakshatra.name} is a sthira/mridu nakshatra suited to Shankusthapana (Bhoomi Pooja).`, `ఇది స్థిర/మృదు నక్షత్రం — శంకుస్థాపనకు అనుకూలం.`, `यह स्थिर/मृदु नक्षत्र है — भूमि पूजन (शंकुस्थापना) के लिए उपयुक्त।`);
  }
  return recs;
}
