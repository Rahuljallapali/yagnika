/**
 * Basic Jathakam (birth details) from date, time and place of birth: Janma nakshatra + pada,
 * Janma rashi (Moon sign), Lagna (ascendant), Sun sign, and the Panchangam at birth (tithi, vara,
 * yoga, karana), plus the traditional name syllables (nama aksharalu) of the nakshatra pada.
 *
 * Positions are sidereal (Lahiri). Birth time is taken as IST. The Vedic day (vara) starts at
 * sunrise, so a birth before sunrise belongs to the previous weekday.
 */
import type { Locale } from './i18n';
import { PANCHANG_NAMES } from './i18n';
import { elongation, julianDay, lahiriAyanamsa, moonLongitude, sunLongitude, sunTimes, weekdayOf } from './panchang';
import { addDaysISO, istDateTime } from './time';

const RAD = Math.PI / 180;
const norm360 = (x: number) => ((x % 360) + 360) % 360;

/** Tropical ascendant (degrees) for a JD at latitude/longitude (east +). */
export function ascendantTropical(jd: number, lat: number, lng: number): number {
  const T = (jd - 2451545.0) / 36525;
  const gmst = 280.46061837 + 360.98564736629 * (jd - 2451545.0) + 0.000387933 * T * T - (T * T * T) / 38710000;
  const lst = norm360(gmst + lng) * RAD;
  const eps = (23.439291 - 0.0130042 * T) * RAD;
  const asc = Math.atan2(Math.cos(lst), -(Math.sin(lst) * Math.cos(eps) + Math.tan(lat * RAD) * Math.sin(eps)));
  return norm360(asc / RAD);
}

/** Name syllables per nakshatra pada (27 × 4), traditional Avakahada table. */
export const NAMA_AKSHARALU: Record<Locale, readonly (readonly [string, string, string, string])[]> = {
  en: [
    ['Chu', 'Che', 'Cho', 'La'], ['Li', 'Lu', 'Le', 'Lo'], ['A', 'I', 'U', 'E'], ['O', 'Va', 'Vi', 'Vu'], ['Ve', 'Vo', 'Ka', 'Ki'],
    ['Ku', 'Gha', 'Nga', 'Chha'], ['Ke', 'Ko', 'Ha', 'Hi'], ['Hu', 'He', 'Ho', 'Da'], ['Di', 'Du', 'De', 'Do'], ['Ma', 'Mi', 'Mu', 'Me'],
    ['Mo', 'Ta', 'Ti', 'Tu'], ['Te', 'To', 'Pa', 'Pi'], ['Pu', 'Sha', 'Na', 'Tha'], ['Pe', 'Po', 'Ra', 'Ri'], ['Ru', 'Re', 'Ro', 'Ta'],
    ['Ti', 'Tu', 'Te', 'To'], ['Na', 'Ni', 'Nu', 'Ne'], ['No', 'Ya', 'Yi', 'Yu'], ['Ye', 'Yo', 'Bha', 'Bhi'], ['Bhu', 'Dha', 'Pha', 'Dha'],
    ['Bhe', 'Bho', 'Ja', 'Ji'], ['Ju', 'Je', 'Jo', 'Kha'], ['Ga', 'Gi', 'Gu', 'Ge'], ['Go', 'Sa', 'Si', 'Su'], ['Se', 'So', 'Da', 'Di'],
    ['Du', 'Tha', 'Jha', 'Nya'], ['De', 'Do', 'Cha', 'Chi'],
  ],
  te: [
    ['చు', 'చే', 'చో', 'ల'], ['లి', 'లు', 'లే', 'లో'], ['అ', 'ఇ', 'ఉ', 'ఎ'], ['ఒ', 'వ', 'వి', 'వు'], ['వే', 'వో', 'క', 'కి'],
    ['కు', 'ఘ', 'ఙ', 'ఛ'], ['కే', 'కో', 'హ', 'హి'], ['హు', 'హే', 'హో', 'డ'], ['డి', 'డు', 'డే', 'డో'], ['మ', 'మి', 'ము', 'మే'],
    ['మో', 'ట', 'టి', 'టు'], ['టే', 'టో', 'ప', 'పి'], ['పు', 'ష', 'ణ', 'ఠ'], ['పే', 'పో', 'ర', 'రి'], ['రు', 'రే', 'రో', 'త'],
    ['తి', 'తు', 'తే', 'తో'], ['న', 'ని', 'ను', 'నే'], ['నో', 'య', 'యి', 'యు'], ['యే', 'యో', 'భ', 'భి'], ['భు', 'ధ', 'ఫ', 'ఢ'],
    ['భే', 'భో', 'జ', 'జి'], ['జు', 'జే', 'జో', 'ఖ'], ['గ', 'గి', 'గు', 'గే'], ['గో', 'స', 'సి', 'సు'], ['సే', 'సో', 'ద', 'ది'],
    ['దు', 'థ', 'ఝ', 'ఞ'], ['దే', 'దో', 'చ', 'చి'],
  ],
  hi: [
    ['चू', 'चे', 'चो', 'ला'], ['ली', 'लू', 'ले', 'लो'], ['अ', 'ई', 'उ', 'ए'], ['ओ', 'वा', 'वी', 'वू'], ['वे', 'वो', 'का', 'की'],
    ['कू', 'घ', 'ङ', 'छ'], ['के', 'को', 'हा', 'ही'], ['हू', 'हे', 'हो', 'डा'], ['डी', 'डू', 'डे', 'डो'], ['मा', 'मी', 'मू', 'मे'],
    ['मो', 'टा', 'टी', 'टू'], ['टे', 'टो', 'पा', 'पी'], ['पू', 'ष', 'ण', 'ठ'], ['पे', 'पो', 'रा', 'री'], ['रू', 'रे', 'रो', 'ता'],
    ['ती', 'तू', 'ते', 'तो'], ['ना', 'नी', 'नू', 'ने'], ['नो', 'या', 'यी', 'यू'], ['ये', 'यो', 'भा', 'भी'], ['भू', 'धा', 'फा', 'ढा'],
    ['भे', 'भो', 'जा', 'जी'], ['खी', 'खू', 'खे', 'खो'], ['गा', 'गी', 'गू', 'गे'], ['गो', 'सा', 'सी', 'सू'], ['से', 'सो', 'दा', 'दी'],
    ['दू', 'थ', 'झ', 'ञ'], ['दे', 'दो', 'चा', 'ची'],
  ],
};

export interface Jathakam {
  /** Birth instant */
  birth: Date;
  /** 0..26 */
  nakshatra: number;
  /** 1..4 */
  pada: number;
  /** Janma rashi (Moon), 0 = Mesha */
  moonRashi: number;
  /** Lagna (ascendant), 0 = Mesha */
  lagna: number;
  /** Degrees within the lagna rashi, 0..30 */
  lagnaDegree: number;
  /** Sun sign (sidereal), 0 = Mesha */
  sunRashi: number;
  /** Tithi at birth, 0..29 */
  tithi: number;
  /** Vedic weekday (from sunrise), 0 = Sunday */
  vara: number;
  /** 0..26 */
  yoga: number;
  /** 1..60 (as in Panchang.karana.index) */
  karana: number;
  /** Sidereal longitudes, degrees */
  moonLongitude: number;
  sunLongitude: number;
}

/**
 * Basic Jathakam for a birth on `isoDate` at `time` ("HH:MM", IST) at `lat`/`lng`.
 */
export function computeJathakam(isoDate: string, time: string, lat: number, lng: number): Jathakam {
  const birth = istDateTime(isoDate, time);
  const jd = julianDay(birth);
  const ay = lahiriAyanamsa(jd);
  const moon = norm360(moonLongitude(jd) - ay);
  const sun = norm360(sunLongitude(jd) - ay);
  const nakSpan = 360 / 27;
  const nakshatra = Math.floor(moon / nakSpan);
  const pada = Math.floor((moon - nakshatra * nakSpan) / (nakSpan / 4)) + 1;
  const lagnaLon = norm360(ascendantTropical(jd, lat, lng) - ay);
  const el = elongation(jd);
  const sunrise = sunTimes(isoDate, lat, lng).sunrise;
  const vara = birth < sunrise ? weekdayOf(addDaysISO(isoDate, -1)) : weekdayOf(isoDate);
  return {
    birth,
    nakshatra,
    pada: Math.min(4, pada),
    moonRashi: Math.floor(moon / 30),
    lagna: Math.floor(lagnaLon / 30),
    lagnaDegree: lagnaLon % 30,
    sunRashi: Math.floor(sun / 30),
    tithi: Math.floor(el / 12),
    vara,
    yoga: Math.floor(norm360(sun + moon) / nakSpan),
    karana: Math.floor(el / 6) + 1,
    moonLongitude: moon,
    sunLongitude: sun,
  };
}

/** Localised names for a Jathakam. */
export function localizeJathakam(j: Jathakam, locale: Locale) {
  const set = PANCHANG_NAMES[locale];
  const tithi = j.tithi === 29 ? set.amavasya : set.tithi[j.tithi % 15];
  const paksha = j.tithi < 15 ? set.paksha.Shukla : set.paksha.Krishna;
  const k = j.karana - 1;
  const karana = k === 0 ? set.karana.Kimstughna : k === 57 ? set.karana.Shakuni : k === 58 ? set.karana.Chatushpada : k === 59 ? set.karana.Naga : set.karana.movable[(k - 1) % 7];
  return {
    nakshatra: set.nakshatra[j.nakshatra],
    rashi: set.rashi[j.moonRashi],
    lagna: set.rashi[j.lagna],
    sunRashi: set.rashi[j.sunRashi],
    tithi: j.tithi === 14 || j.tithi === 29 ? tithi : `${paksha} ${tithi}`,
    vara: set.vara[j.vara],
    yoga: set.yoga[j.yoga],
    karana,
    namaAksharalu: NAMA_AKSHARALU[locale][j.nakshatra],
    padaAkshara: NAMA_AKSHARALU[locale][j.nakshatra][j.pada - 1],
  };
}

/** Common birthplaces (Telugu states first, then major cities) for the Jathakam form. */
export const BIRTH_PLACES: readonly { id: string; lat: number; lng: number; names: Record<Locale, string> }[] = [
  { id: 'hyderabad', lat: 17.385, lng: 78.4867, names: { en: 'Hyderabad', te: 'హైదరాబాద్', hi: 'हैदराबाद' } },
  { id: 'warangal', lat: 17.9689, lng: 79.5941, names: { en: 'Warangal', te: 'వరంగల్', hi: 'वरंगल' } },
  { id: 'karimnagar', lat: 18.4386, lng: 79.1288, names: { en: 'Karimnagar', te: 'కరీంనగర్', hi: 'करीमनगर' } },
  { id: 'nizamabad', lat: 18.6725, lng: 78.094, names: { en: 'Nizamabad', te: 'నిజామాబాద్', hi: 'निज़ामाबाद' } },
  { id: 'khammam', lat: 17.2473, lng: 80.1514, names: { en: 'Khammam', te: 'ఖమ్మం', hi: 'खम्मम' } },
  { id: 'mahbubnagar', lat: 16.7488, lng: 78.0035, names: { en: 'Mahabubnagar', te: 'మహబూబ్‌నగర్', hi: 'महबूबनगर' } },
  { id: 'nalgonda', lat: 17.0575, lng: 79.2671, names: { en: 'Nalgonda', te: 'నల్గొండ', hi: 'नलगोंडा' } },
  { id: 'adilabad', lat: 19.6641, lng: 78.532, names: { en: 'Adilabad', te: 'ఆదిలాబాద్', hi: 'आदिलाबाद' } },
  { id: 'vijayawada', lat: 16.5062, lng: 80.648, names: { en: 'Vijayawada', te: 'విజయవాడ', hi: 'विजयवाड़ा' } },
  { id: 'visakhapatnam', lat: 17.6868, lng: 83.2185, names: { en: 'Visakhapatnam', te: 'విశాఖపట్నం', hi: 'विशाखापत्तनम' } },
  { id: 'guntur', lat: 16.3067, lng: 80.4365, names: { en: 'Guntur', te: 'గుంటూరు', hi: 'गुंटूर' } },
  { id: 'tirupati', lat: 13.6288, lng: 79.4192, names: { en: 'Tirupati', te: 'తిరుపతి', hi: 'तिरुपति' } },
  { id: 'nellore', lat: 14.4426, lng: 79.9865, names: { en: 'Nellore', te: 'నెల్లూరు', hi: 'नेल्लोर' } },
  { id: 'kurnool', lat: 15.8281, lng: 78.0373, names: { en: 'Kurnool', te: 'కర్నూలు', hi: 'कुरनूल' } },
  { id: 'kadapa', lat: 14.4673, lng: 78.8242, names: { en: 'Kadapa', te: 'కడప', hi: 'कडपा' } },
  { id: 'anantapur', lat: 14.6819, lng: 77.6006, names: { en: 'Anantapur', te: 'అనంతపురం', hi: 'अनंतपुर' } },
  { id: 'rajahmundry', lat: 17.0005, lng: 81.804, names: { en: 'Rajahmundry', te: 'రాజమహేంద్రవరం', hi: 'राजमुंदरी' } },
  { id: 'kakinada', lat: 16.9891, lng: 82.2475, names: { en: 'Kakinada', te: 'కాకినాడ', hi: 'काकीनाडा' } },
  { id: 'eluru', lat: 16.7107, lng: 81.0952, names: { en: 'Eluru', te: 'ఏలూరు', hi: 'एलुरु' } },
  { id: 'ongole', lat: 15.5057, lng: 80.0499, names: { en: 'Ongole', te: 'ఒంగోలు', hi: 'ओंगोल' } },
  { id: 'srikakulam', lat: 18.2949, lng: 83.8938, names: { en: 'Srikakulam', te: 'శ్రీకాకుళం', hi: 'श्रीकाकुलम' } },
  { id: 'vizianagaram', lat: 18.1067, lng: 83.3956, names: { en: 'Vizianagaram', te: 'విజయనగరం', hi: 'विजयनगरम' } },
  { id: 'bengaluru', lat: 12.9716, lng: 77.5946, names: { en: 'Bengaluru', te: 'బెంగళూరు', hi: 'बेंगलुरु' } },
  { id: 'chennai', lat: 13.0827, lng: 80.2707, names: { en: 'Chennai', te: 'చెన్నై', hi: 'चेन्नई' } },
  { id: 'mumbai', lat: 19.076, lng: 72.8777, names: { en: 'Mumbai', te: 'ముంబై', hi: 'मुंबई' } },
  { id: 'pune', lat: 18.5204, lng: 73.8567, names: { en: 'Pune', te: 'పుణె', hi: 'पुणे' } },
  { id: 'delhi', lat: 28.6139, lng: 77.209, names: { en: 'New Delhi', te: 'న్యూ ఢిల్లీ', hi: 'नई दिल्ली' } },
  { id: 'kolkata', lat: 22.5726, lng: 88.3639, names: { en: 'Kolkata', te: 'కోల్‌కతా', hi: 'कोलकाता' } },
  { id: 'ahmedabad', lat: 23.0225, lng: 72.5714, names: { en: 'Ahmedabad', te: 'అహ్మదాబాద్', hi: 'अहमदाबाद' } },
  { id: 'varanasi', lat: 25.3176, lng: 82.9739, names: { en: 'Varanasi', te: 'వారణాసి', hi: 'वाराणसी' } },
];
