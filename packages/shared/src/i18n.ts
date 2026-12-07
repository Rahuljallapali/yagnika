/**
 * Language support shared by web and mobile: English (base), Telugu, Hindi.
 * - `localized()` reads a translated column from a row's `translations` jsonb, falling back to English.
 * - Panchang element names in every supported language.
 */
import type { Panchang } from './panchang';
import { brand } from './brand';

export const LOCALES = ['en', 'te', 'hi'] as const;
export type Locale = (typeof LOCALES)[number];
export const DEFAULT_LOCALE: Locale = 'en';

/** Native-script labels for a language switcher. */
export const LOCALE_LABELS: Record<Locale, { native: string; english: string; short: string }> = {
  en: { native: 'English', english: 'English', short: 'EN' },
  te: { native: 'తెలుగు', english: 'Telugu', short: 'తె' },
  hi: { native: 'हिन्दी', english: 'Hindi', short: 'हि' },
};

/** BCP-47 tags for <html lang> and Intl. */
export const LOCALE_TAGS: Record<Locale, string> = { en: 'en-IN', te: 'te-IN', hi: 'hi-IN' };

export const isLocale = (v: unknown): v is Locale => typeof v === 'string' && (LOCALES as readonly string[]).includes(v);

/** Picks the best supported locale from an Accept-Language header / device locale list. */
export function negotiateLocale(preferred: string | null | undefined): Locale {
  if (!preferred) return DEFAULT_LOCALE;
  for (const part of preferred.split(',')) {
    const tag = part.split(';')[0].trim().toLowerCase().slice(0, 2);
    if (isLocale(tag)) return tag;
  }
  return DEFAULT_LOCALE;
}

export type Translations = Partial<Record<Exclude<Locale, 'en'>, Record<string, unknown>>>;

/**
 * Localised value of `field`, e.g. `localized(pooja, 'name', 'te')`.
 * Reads `row.translations[locale][field]`; falls back to the English column.
 */
export function localized<T extends { translations?: Translations | null }, K extends keyof T & string>(
  row: T,
  field: K,
  locale: Locale,
): T[K] {
  if (locale !== 'en') {
    const v = row.translations?.[locale]?.[field];
    if (v !== undefined && v !== null && v !== '') return v as T[K];
  }
  return row[field];
}

/** Brand name per script. */
export const BRAND_NAME: Record<Locale, string> = { en: brand.name, te: 'యాజ్ఞిక', hi: 'याज्ञिक' };

// -------------------------------------------------------------------------------------
// Panchang names
// -------------------------------------------------------------------------------------
interface PanchangNameSet {
  tithi: readonly string[]; // 15 names; index 14 = Purnima, plus Amavasya below
  amavasya: string;
  paksha: { Shukla: string; Krishna: string };
  nakshatra: readonly string[];
  yoga: readonly string[];
  karana: { movable: readonly string[]; Kimstughna: string; Shakuni: string; Chatushpada: string; Naga: string };
  vara: readonly string[];
  rashi: readonly string[];
}

const EN: PanchangNameSet = {
  tithi: ['Pratipada', 'Dwitiya', 'Tritiya', 'Chaturthi', 'Panchami', 'Shashthi', 'Saptami', 'Ashtami', 'Navami', 'Dashami', 'Ekadashi', 'Dwadashi', 'Trayodashi', 'Chaturdashi', 'Purnima'],
  amavasya: 'Amavasya',
  paksha: { Shukla: 'Shukla Paksha', Krishna: 'Krishna Paksha' },
  nakshatra: ['Ashwini', 'Bharani', 'Krittika', 'Rohini', 'Mrigashira', 'Ardra', 'Punarvasu', 'Pushya', 'Ashlesha', 'Magha', 'Purva Phalguni', 'Uttara Phalguni', 'Hasta', 'Chitra', 'Swati', 'Vishakha', 'Anuradha', 'Jyeshtha', 'Mula', 'Purva Ashadha', 'Uttara Ashadha', 'Shravana', 'Dhanishta', 'Shatabhisha', 'Purva Bhadrapada', 'Uttara Bhadrapada', 'Revati'],
  yoga: ['Vishkambha', 'Priti', 'Ayushman', 'Saubhagya', 'Shobhana', 'Atiganda', 'Sukarma', 'Dhriti', 'Shula', 'Ganda', 'Vriddhi', 'Dhruva', 'Vyaghata', 'Harshana', 'Vajra', 'Siddhi', 'Vyatipata', 'Variyana', 'Parigha', 'Shiva', 'Siddha', 'Sadhya', 'Shubha', 'Shukla', 'Brahma', 'Indra', 'Vaidhriti'],
  karana: { movable: ['Bava', 'Balava', 'Kaulava', 'Taitila', 'Garaja', 'Vanija', 'Vishti (Bhadra)'], Kimstughna: 'Kimstughna', Shakuni: 'Shakuni', Chatushpada: 'Chatushpada', Naga: 'Naga' },
  vara: ['Ravivara', 'Somavara', 'Mangalavara', 'Budhavara', 'Guruvara', 'Shukravara', 'Shanivara'],
  rashi: ['Mesha', 'Vrishabha', 'Mithuna', 'Karka', 'Simha', 'Kanya', 'Tula', 'Vrishchika', 'Dhanu', 'Makara', 'Kumbha', 'Meena'],
};

const TE: PanchangNameSet = {
  tithi: ['పాడ్యమి', 'విదియ', 'తదియ', 'చవితి', 'పంచమి', 'షష్ఠి', 'సప్తమి', 'అష్టమి', 'నవమి', 'దశమి', 'ఏకాదశి', 'ద్వాదశి', 'త్రయోదశి', 'చతుర్దశి', 'పౌర్ణమి'],
  amavasya: 'అమావాస్య',
  paksha: { Shukla: 'శుక్ల పక్షం', Krishna: 'కృష్ణ పక్షం' },
  nakshatra: ['అశ్విని', 'భరణి', 'కృత్తిక', 'రోహిణి', 'మృగశిర', 'ఆర్ద్ర', 'పునర్వసు', 'పుష్యమి', 'ఆశ్లేష', 'మఖ', 'పుబ్బ', 'ఉత్తర', 'హస్త', 'చిత్త', 'స్వాతి', 'విశాఖ', 'అనూరాధ', 'జ్యేష్ఠ', 'మూల', 'పూర్వాషాఢ', 'ఉత్తరాషాఢ', 'శ్రవణం', 'ధనిష్ఠ', 'శతభిషం', 'పూర్వాభాద్ర', 'ఉత్తరాభాద్ర', 'రేవతి'],
  yoga: ['విష్కంభం', 'ప్రీతి', 'ఆయుష్మాన్', 'సౌభాగ్యం', 'శోభనం', 'అతిగండం', 'సుకర్మ', 'ధృతి', 'శూలం', 'గండం', 'వృద్ధి', 'ధ్రువం', 'వ్యాఘాతం', 'హర్షణం', 'వజ్రం', 'సిద్ధి', 'వ్యతీపాతం', 'వరీయాన్', 'పరిఘం', 'శివం', 'సిద్ధం', 'సాధ్యం', 'శుభం', 'శుక్లం', 'బ్రహ్మ', 'ఐంద్రం', 'వైధృతి'],
  karana: { movable: ['బవ', 'బాలవ', 'కౌలవ', 'తైతుల', 'గరజ', 'వణిజ', 'విష్టి (భద్ర)'], Kimstughna: 'కింస్తుఘ్నం', Shakuni: 'శకుని', Chatushpada: 'చతుష్పాత్', Naga: 'నాగవం' },
  vara: ['ఆదివారం', 'సోమవారం', 'మంగళవారం', 'బుధవారం', 'గురువారం', 'శుక్రవారం', 'శనివారం'],
  rashi: ['మేషం', 'వృషభం', 'మిథునం', 'కర్కాటకం', 'సింహం', 'కన్య', 'తుల', 'వృశ్చికం', 'ధనుస్సు', 'మకరం', 'కుంభం', 'మీనం'],
};

const HI: PanchangNameSet = {
  tithi: ['प्रतिपदा', 'द्वितीया', 'तृतीया', 'चतुर्थी', 'पंचमी', 'षष्ठी', 'सप्तमी', 'अष्टमी', 'नवमी', 'दशमी', 'एकादशी', 'द्वादशी', 'त्रयोदशी', 'चतुर्दशी', 'पूर्णिमा'],
  amavasya: 'अमावस्या',
  paksha: { Shukla: 'शुक्ल पक्ष', Krishna: 'कृष्ण पक्ष' },
  nakshatra: ['अश्विनी', 'भरणी', 'कृत्तिका', 'रोहिणी', 'मृगशिरा', 'आर्द्रा', 'पुनर्वसु', 'पुष्य', 'आश्लेषा', 'मघा', 'पूर्वा फाल्गुनी', 'उत्तरा फाल्गुनी', 'हस्त', 'चित्रा', 'स्वाति', 'विशाखा', 'अनुराधा', 'ज्येष्ठा', 'मूल', 'पूर्वाषाढ़ा', 'उत्तराषाढ़ा', 'श्रवण', 'धनिष्ठा', 'शतभिषा', 'पूर्वा भाद्रपद', 'उत्तरा भाद्रपद', 'रेवती'],
  yoga: ['विष्कुम्भ', 'प्रीति', 'आयुष्मान', 'सौभाग्य', 'शोभन', 'अतिगण्ड', 'सुकर्मा', 'धृति', 'शूल', 'गण्ड', 'वृद्धि', 'ध्रुव', 'व्याघात', 'हर्षण', 'वज्र', 'सिद्धि', 'व्यतीपात', 'वरीयान', 'परिघ', 'शिव', 'सिद्ध', 'साध्य', 'शुभ', 'शुक्ल', 'ब्रह्म', 'इन्द्र', 'वैधृति'],
  karana: { movable: ['बव', 'बालव', 'कौलव', 'तैतिल', 'गर', 'वणिज', 'विष्टि (भद्रा)'], Kimstughna: 'किंस्तुघ्न', Shakuni: 'शकुनि', Chatushpada: 'चतुष्पद', Naga: 'नाग' },
  vara: ['रविवार', 'सोमवार', 'मंगलवार', 'बुधवार', 'गुरुवार', 'शुक्रवार', 'शनिवार'],
  rashi: ['मेष', 'वृषभ', 'मिथुन', 'कर्क', 'सिंह', 'कन्या', 'तुला', 'वृश्चिक', 'धनु', 'मकर', 'कुम्भ', 'मीन'],
};

export const PANCHANG_NAMES: Record<Locale, PanchangNameSet> = { en: EN, te: TE, hi: HI };

function karanaFor(set: PanchangNameSet, index1: number): string {
  const i = index1 - 1; // 0..59
  if (i === 0) return set.karana.Kimstughna;
  if (i === 57) return set.karana.Shakuni;
  if (i === 58) return set.karana.Chatushpada;
  if (i === 59) return set.karana.Naga;
  return set.karana.movable[(i - 1) % 7];
}

export interface LocalizedPanchangNames {
  vara: string;
  paksha: string;
  tithi: string;
  /** e.g. "శుక్ల పక్షం చవితి" / "Shukla Paksha Chaturthi"; Purnima/Amavasya alone */
  tithiLabel: string;
  nakshatra: string;
  yoga: string;
  karana: string;
  moonRashi: string;
  sunRashi: string;
}

/** Localised names for a computed Panchang (times are unchanged). */
export function localizePanchang(p: Panchang, locale: Locale): LocalizedPanchangNames {
  const set = PANCHANG_NAMES[locale];
  const t = p.tithi.index; // 1..30
  const tithi = t === 30 ? set.amavasya : set.tithi[(t - 1) % 15];
  const paksha = set.paksha[p.tithi.paksha];
  const rashiIndex = (name: string) => EN.rashi.indexOf(name);
  return {
    vara: set.vara[p.weekday],
    paksha,
    tithi,
    tithiLabel: t === 15 || t === 30 ? tithi : `${paksha} ${tithi}`,
    nakshatra: set.nakshatra[p.nakshatra.index - 1],
    yoga: set.yoga[p.yoga.index - 1],
    karana: karanaFor(set, p.karana.index),
    moonRashi: set.rashi[rashiIndex(p.moonRashi)] ?? p.moonRashi,
    sunRashi: set.rashi[rashiIndex(p.sunRashi)] ?? p.sunRashi,
  };
}

/** Samagri category labels (the category is stored as its English name on each item). */
export const SAMAGRI_CATEGORY_LABELS: Record<string, Record<Locale, string>> = {
  'Puja Essentials': { en: 'Puja Essentials', te: 'పూజా ద్రవ్యాలు', hi: 'पूजा सामग्री' },
  'Flowers & Leaves': { en: 'Flowers & Leaves', te: 'పూలు & పత్రాలు', hi: 'फूल और पत्ते' },
  'Grains & Pulses': { en: 'Grains & Pulses', te: 'ధాన్యాలు & పప్పులు', hi: 'अनाज और दालें' },
  'Fruits, Sweets & Prasad': { en: 'Fruits, Sweets & Prasad', te: 'పండ్లు, స్వీట్లు & ప్రసాదం', hi: 'फल, मिठाई और प्रसाद' },
  'Abhishekam Dravya': { en: 'Abhishekam Dravya', te: 'అభిషేక ద్రవ్యాలు', hi: 'अभिषेक द्रव्य' },
  'Havan Materials': { en: 'Havan Materials', te: 'హోమ సామగ్రి', hi: 'हवन सामग्री' },
  'Vessels, Cloth & Idols': { en: 'Vessels, Cloth & Idols', te: 'పాత్రలు, వస్త్రాలు & విగ్రహాలు', hi: 'पात्र, वस्त्र और मूर्तियाँ' },
  'Books & Stationery': { en: 'Books & Stationery', te: 'పుస్తకాలు & లేఖన సామగ్రి', hi: 'पुस्तकें और लेखन सामग्री' },
  'Groceries (Swayampakam)': { en: 'Groceries (Swayampakam)', te: 'వంట సరుకులు (స్వయంపాకం)', hi: 'राशन (स्वयंपाक)' },
  'Keep Ready at Home': { en: 'Keep Ready at Home', te: 'ఇంట్లో సిద్ధంగా ఉంచుకోవలసినవి', hi: 'घर पर तैयार रखें' },
};

export function samagriCategoryLabel(category: string, locale: Locale): string {
  return SAMAGRI_CATEGORY_LABELS[category]?.[locale] ?? category;
}
