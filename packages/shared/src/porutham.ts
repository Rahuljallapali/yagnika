/**
 * Marriage matching by the Ashtakoota (guna milan) method: eight kootas worth 36 points, from the
 * Moon's nakshatra and rashi of the bride and the groom (see ./jathakam). Kuja (Mangal) dosha needs
 * the full horoscope and is not part of this score.
 *
 * Tables follow the commonly used Ashtakoota rules; families traditionally have a pandit review
 * the full horoscopes as well.
 */
import type { Locale } from './i18n';
import type { Jathakam } from './jathakam';
import { PANCHANG_NAMES } from './i18n';

export type KootaId = 'varna' | 'vashya' | 'tara' | 'yoni' | 'maitri' | 'gana' | 'bhakoot' | 'nadi';

export const KOOTA_MAX: Record<KootaId, number> = { varna: 1, vashya: 2, tara: 3, yoni: 4, maitri: 5, gana: 6, bhakoot: 7, nadi: 8 };
export const KOOTA_ORDER: readonly KootaId[] = ['varna', 'vashya', 'tara', 'yoni', 'maitri', 'gana', 'bhakoot', 'nadi'];
export const GUNA_TOTAL = 36;

/** Koota names and what each one is read for. */
export const KOOTA_INFO: Record<Locale, Record<KootaId, { name: string; area: string }>> = {
  en: {
    varna: { name: 'Varna', area: 'Spiritual outlook' },
    vashya: { name: 'Vashya', area: 'Mutual attraction' },
    tara: { name: 'Tara', area: 'Well-being and fortune' },
    yoni: { name: 'Yoni', area: 'Nature and intimacy' },
    maitri: { name: 'Graha Maitri', area: 'Friendship of minds' },
    gana: { name: 'Gana', area: 'Temperament' },
    bhakoot: { name: 'Bhakoot', area: 'Family welfare and prosperity' },
    nadi: { name: 'Nadi', area: 'Health and children' },
  },
  te: {
    varna: { name: 'వర్ణ', area: 'ఆధ్యాత్మిక దృక్పథం' },
    vashya: { name: 'వశ్య', area: 'పరస్పర ఆకర్షణ' },
    tara: { name: 'తారా', area: 'క్షేమం, అదృష్టం' },
    yoni: { name: 'యోని', area: 'స్వభావం, సాన్నిహిత్యం' },
    maitri: { name: 'గ్రహ మైత్రి', area: 'మనసుల స్నేహం' },
    gana: { name: 'గణ', area: 'స్వభావం' },
    bhakoot: { name: 'రాశి (భకూట)', area: 'కుటుంబ క్షేమం, సంపద' },
    nadi: { name: 'నాడి', area: 'ఆరోగ్యం, సంతానం' },
  },
  hi: {
    varna: { name: 'वर्ण', area: 'आध्यात्मिक दृष्टि' },
    vashya: { name: 'वश्य', area: 'परस्पर आकर्षण' },
    tara: { name: 'तारा', area: 'कुशलता और भाग्य' },
    yoni: { name: 'योनि', area: 'स्वभाव और निकटता' },
    maitri: { name: 'ग्रह मैत्री', area: 'मन की मित्रता' },
    gana: { name: 'गण', area: 'स्वभाव' },
    bhakoot: { name: 'भकूट', area: 'परिवार का कल्याण और समृद्धि' },
    nadi: { name: 'नाड़ी', area: 'स्वास्थ्य और संतान' },
  },
};

// ---------------------------------------------------------------- tables

/** Varna by Moon rashi (3 = highest … 0): water signs 3, fire 2, earth 1, air 0. */
const VARNA_OF_RASHI = [2, 1, 0, 3, 2, 1, 0, 3, 2, 1, 0, 3] as const;

/** Vashya groups: 0 Chatushpada, 1 Manava, 2 Jalachara, 3 Vanachara, 4 Keeta. */
export const VASHYA_NAMES: Record<Locale, readonly string[]> = {
  en: ['Chatushpada (four-footed)', 'Manava (human)', 'Jalachara (water)', 'Vanachara (wild)', 'Keeta (insect)'],
  te: ['చతుష్పాద', 'మానవ', 'జలచర', 'వనచర', 'కీటక'],
  hi: ['चतुष्पद', 'मानव', 'जलचर', 'वनचर', 'कीट'],
};
/** Dhanu and Makara change group at 15°. */
function vashyaOf(rashi: number, moonLongitude: number): number {
  const firstHalf = moonLongitude % 30 < 15;
  switch (rashi) {
    case 0:
    case 1:
      return 0;
    case 3:
    case 11:
      return 2;
    case 4:
      return 3;
    case 7:
      return 4;
    case 8:
      return firstHalf ? 1 : 0;
    case 9:
      return firstHalf ? 0 : 2;
    default:
      return 1; // Mithuna, Kanya, Tula, Kumbha
  }
}
/** [groom group][bride group] */
const VASHYA_POINTS = [
  [2, 1, 1, 0.5, 1],
  [1, 2, 0.5, 0, 1],
  [1, 0.5, 2, 1, 1],
  [0.5, 0, 1, 2, 0],
  [1, 1, 1, 0, 2],
] as const;

/** Yoni animal of each nakshatra. */
const YONI_OF_NAKSHATRA = [0, 1, 2, 3, 3, 4, 5, 2, 5, 6, 6, 7, 8, 9, 8, 9, 10, 10, 4, 11, 12, 11, 13, 0, 13, 7, 1] as const;
export const YONI_NAMES: Record<Locale, readonly string[]> = {
  en: ['Horse', 'Elephant', 'Sheep', 'Serpent', 'Dog', 'Cat', 'Rat', 'Cow', 'Buffalo', 'Tiger', 'Deer', 'Monkey', 'Mongoose', 'Lion'],
  te: ['అశ్వం', 'గజం', 'మేషం', 'సర్పం', 'శునకం', 'మార్జాలం', 'మూషికం', 'గోవు', 'మహిషం', 'వ్యాఘ్రం', 'మృగం', 'వానరం', 'నకులం', 'సింహం'],
  hi: ['अश्व', 'गज', 'मेष', 'सर्प', 'श्वान', 'मार्जार', 'मूषक', 'गौ', 'महिष', 'व्याघ्र', 'मृग', 'वानर', 'नकुल', 'सिंह'],
};
/** Symmetric; 0 marks the sworn-enemy pairs. */
const YONI_POINTS = [
  [4, 2, 2, 3, 2, 2, 2, 1, 0, 1, 3, 3, 2, 1],
  [2, 4, 3, 3, 2, 2, 2, 2, 3, 1, 2, 3, 2, 0],
  [2, 3, 4, 2, 1, 2, 1, 3, 3, 1, 2, 0, 3, 1],
  [3, 3, 2, 4, 2, 1, 1, 1, 1, 2, 2, 2, 0, 2],
  [2, 2, 1, 2, 4, 2, 1, 2, 2, 1, 0, 2, 1, 1],
  [2, 2, 2, 1, 2, 4, 0, 2, 2, 1, 3, 3, 2, 1],
  [2, 2, 1, 1, 1, 0, 4, 2, 2, 2, 2, 2, 1, 2],
  [1, 2, 3, 1, 2, 2, 2, 4, 3, 0, 3, 2, 2, 1],
  [0, 3, 3, 1, 2, 2, 2, 3, 4, 1, 2, 2, 2, 1],
  [1, 1, 1, 2, 1, 1, 2, 0, 1, 4, 1, 1, 2, 1],
  [3, 2, 2, 2, 0, 3, 2, 3, 2, 1, 4, 2, 2, 1],
  [3, 3, 0, 2, 2, 3, 2, 2, 2, 1, 2, 4, 3, 2],
  [2, 2, 3, 0, 1, 2, 1, 2, 2, 2, 2, 3, 4, 2],
  [1, 0, 1, 2, 1, 1, 2, 1, 1, 1, 1, 2, 2, 4],
] as const;

/** Grahas: 0 Sun, 1 Moon, 2 Mars, 3 Mercury, 4 Jupiter, 5 Venus, 6 Saturn. */
export const GRAHA_NAMES: Record<Locale, readonly string[]> = {
  en: ['Surya (Sun)', 'Chandra (Moon)', 'Kuja (Mars)', 'Budha (Mercury)', 'Guru (Jupiter)', 'Shukra (Venus)', 'Shani (Saturn)'],
  te: ['సూర్యుడు', 'చంద్రుడు', 'కుజుడు', 'బుధుడు', 'గురువు', 'శుక్రుడు', 'శని'],
  hi: ['सूर्य', 'चंद्र', 'मंगल', 'बुध', 'गुरु', 'शुक्र', 'शनि'],
};
export const RASHI_LORD = [2, 5, 3, 1, 0, 3, 5, 2, 4, 6, 6, 4] as const;
/** Natural relationship of graha [a] towards [b]: 2 friend, 1 neutral, 0 enemy. */
const GRAHA_RELATION = [
  [2, 2, 2, 1, 2, 0, 0],
  [2, 2, 1, 2, 1, 1, 1],
  [2, 2, 2, 0, 2, 1, 1],
  [2, 0, 1, 2, 1, 2, 1],
  [2, 2, 2, 0, 2, 0, 1],
  [0, 0, 1, 2, 1, 2, 2],
  [0, 0, 0, 2, 1, 2, 2],
] as const;

/** Gana: 0 Deva, 1 Manushya, 2 Rakshasa. */
const GANA_OF_NAKSHATRA = [0, 1, 2, 1, 0, 1, 0, 0, 2, 2, 1, 1, 0, 2, 0, 2, 0, 2, 2, 1, 1, 0, 2, 2, 1, 1, 0] as const;
export const GANA_NAMES: Record<Locale, readonly string[]> = {
  en: ['Deva', 'Manushya', 'Rakshasa'],
  te: ['దేవ గణం', 'మనుష్య గణం', 'రాక్షస గణం'],
  hi: ['देव गण', 'मनुष्य गण', 'राक्षस गण'],
};
/** [groom gana][bride gana] */
const GANA_POINTS = [
  [6, 6, 1],
  [5, 6, 0],
  [1, 0, 6],
] as const;

/** Nadi: 0 Adi, 1 Madhya, 2 Antya — repeats Adi, Madhya, Antya, Antya, Madhya, Adi. */
const nadiOf = (nakshatra: number) => [0, 1, 2, 2, 1, 0][nakshatra % 6];
export const NADI_NAMES: Record<Locale, readonly string[]> = {
  en: ['Adi', 'Madhya', 'Antya'],
  te: ['ఆది నాడి', 'మధ్య నాడి', 'అంత్య నాడి'],
  hi: ['आदि नाड़ी', 'मध्य नाड़ी', 'अन्त्य नाड़ी'],
};

// ---------------------------------------------------------------- matching

/** What matching needs from a Jathakam. */
export type MatchInput = Pick<Jathakam, 'nakshatra' | 'pada' | 'moonRashi' | 'moonLongitude'>;

export interface PersonKoota {
  vashya: number;
  /** 1..9 — Tara counted from the other person's nakshatra */
  tara: number;
  yoni: number;
  /** Lord of the Moon rashi */
  lord: number;
  gana: number;
  nadi: number;
}

export interface KootaResult {
  id: KootaId;
  score: number;
  max: number;
}

export type MatchVerdict = 'excellent' | 'good' | 'average' | 'low';

export interface MatchResult {
  kootas: KootaResult[];
  total: number;
  verdict: MatchVerdict;
  bride: PersonKoota;
  groom: PersonKoota;
  /** Same Nadi (0 of 8) */
  nadiDosha: boolean;
  /** Traditional exception that cancels the Nadi dosha */
  nadiCancel: 'sameRashi' | 'sameNakshatra' | null;
  /** Rashis 2/12, 5/9 or 6/8 apart (0 of 7) */
  bhakootDosha: boolean;
  /** "2/12", "5/9" or "6/8" — positions counted from the bride's rashi to the groom's and back */
  bhakootPair: string | null;
  /** Traditional exception that cancels the Bhakoot dosha */
  bhakootCancel: 'sameLord' | 'friendlyLords' | null;
}

/** Tara count from nakshatra `from` to `to`, 1..9 (9 when the count is a multiple of 9). */
function taraCount(from: number, to: number): number {
  const n = ((to - from + 27) % 27) + 1;
  return n % 9 === 0 ? 9 : n % 9;
}
const taraGood = (t: number) => t !== 3 && t !== 5 && t !== 7;

/** Graha Maitri points for two rashi lords. */
function maitriPoints(a: number, b: number): number {
  if (a === b) return 5;
  const ab = GRAHA_RELATION[a][b];
  const ba = GRAHA_RELATION[b][a];
  const key = `${Math.max(ab, ba)}${Math.min(ab, ba)}`;
  return ({ '22': 5, '21': 4, '11': 3, '20': 1, '10': 0.5, '00': 0 } as Record<string, number>)[key];
}

export function matchVerdict(total: number): MatchVerdict {
  return total >= 33 ? 'excellent' : total >= 25 ? 'good' : total >= 18 ? 'average' : 'low';
}

/** Ashtakoota match of a bride and a groom (36 points). */
export function ashtakoota(bride: MatchInput, groom: MatchInput): MatchResult {
  const person = (self: MatchInput, other: MatchInput): PersonKoota => ({
    vashya: vashyaOf(self.moonRashi, self.moonLongitude),
    tara: taraCount(other.nakshatra, self.nakshatra),
    yoni: YONI_OF_NAKSHATRA[self.nakshatra],
    lord: RASHI_LORD[self.moonRashi],
    gana: GANA_OF_NAKSHATRA[self.nakshatra],
    nadi: nadiOf(self.nakshatra),
  });
  const b = person(bride, groom);
  const g = person(groom, bride);

  const varna = VARNA_OF_RASHI[groom.moonRashi] >= VARNA_OF_RASHI[bride.moonRashi] ? 1 : 0;
  const vashya = VASHYA_POINTS[g.vashya][b.vashya];
  const tara = (taraGood(b.tara) ? 1.5 : 0) + (taraGood(g.tara) ? 1.5 : 0);
  const yoni = YONI_POINTS[g.yoni][b.yoni];
  const maitri = maitriPoints(g.lord, b.lord);
  const gana = GANA_POINTS[g.gana][b.gana];

  const fromBride = ((groom.moonRashi - bride.moonRashi + 12) % 12) + 1;
  const back = ((bride.moonRashi - groom.moonRashi + 12) % 12) + 1;
  const bhakootDosha = [2, 12, 5, 9, 6, 8].includes(fromBride);
  const bhakoot = bhakootDosha ? 0 : 7;
  const bhakootCancel = !bhakootDosha ? null : b.lord === g.lord ? 'sameLord' : GRAHA_RELATION[b.lord][g.lord] === 2 && GRAHA_RELATION[g.lord][b.lord] === 2 ? 'friendlyLords' : null;

  const nadiDosha = b.nadi === g.nadi;
  const nadi = nadiDosha ? 0 : 8;
  const nadiCancel = !nadiDosha
    ? null
    : bride.moonRashi === groom.moonRashi && bride.nakshatra !== groom.nakshatra
      ? 'sameRashi'
      : bride.nakshatra === groom.nakshatra && (bride.moonRashi !== groom.moonRashi || bride.pada !== groom.pada)
        ? 'sameNakshatra'
        : null;

  const scores: Record<KootaId, number> = { varna, vashya, tara, yoni, maitri, gana, bhakoot, nadi };
  const kootas = KOOTA_ORDER.map((id) => ({ id, score: scores[id], max: KOOTA_MAX[id] }));
  const total = kootas.reduce((s, k) => s + k.score, 0);
  return {
    kootas,
    total,
    verdict: matchVerdict(total),
    bride: b,
    groom: g,
    nadiDosha,
    nadiCancel,
    bhakootDosha,
    bhakootPair: bhakootDosha ? `${Math.min(fromBride, back)}/${Math.max(fromBride, back)}` : null,
    bhakootCancel,
  };
}

/** "28½" style score text. */
export const gunaText = (n: number) => (Number.isInteger(n) ? String(n) : Math.floor(n) === 0 ? '½' : `${Math.floor(n)}½`);

/** Tara names, 1..9 (index = count − 1). */
export const TARA_NAMES: Record<Locale, readonly string[]> = {
  en: ['Janma', 'Sampat', 'Vipat', 'Kshema', 'Pratyak', 'Sadhana', 'Naidhana', 'Mitra', 'Parama Mitra'],
  te: ['జన్మ', 'సంపత్', 'విపత్', 'క్షేమ', 'ప్రత్యక్', 'సాధన', 'నైధన', 'మిత్ర', 'పరమ మిత్ర'],
  hi: ['जन्म', 'सम्पत्', 'विपत्', 'क्षेम', 'प्रत्यरि', 'साधक', 'वध', 'मित्र', 'अतिमित्र'],
};

/** What each koota compares, for the bride and the groom (Varna shows no value). */
export function kootaValues(r: MatchResult, bride: MatchInput, groom: MatchInput, locale: Locale): Record<KootaId, [string, string]> {
  const rashi = PANCHANG_NAMES[locale].rashi;
  const pair = (f: (p: PersonKoota, m: MatchInput) => string): [string, string] => [f(r.bride, bride), f(r.groom, groom)];
  return {
    varna: ['—', '—'],
    vashya: pair((p) => VASHYA_NAMES[locale][p.vashya]),
    tara: pair((p) => TARA_NAMES[locale][p.tara - 1]),
    yoni: pair((p) => YONI_NAMES[locale][p.yoni]),
    maitri: pair((p) => GRAHA_NAMES[locale][p.lord]),
    gana: pair((p) => GANA_NAMES[locale][p.gana]),
    bhakoot: pair((_, m) => rashi[m.moonRashi]),
    nadi: pair((p) => NADI_NAMES[locale][p.nadi]),
  };
}
