import type { Locale } from './i18n';

/** Stotra library categories, in display order. Mirrors the CHECK constraint on public.stotras. */
export const STOTRA_CATEGORIES = ['SLOKA', 'VEDA_MANTRA', 'STOTRAM', 'KATHA', 'ASHTOTTARAM', 'SAHASRANAMAM', 'MOOLA_MANTRA'] as const;
export type StotraCategory = (typeof STOTRA_CATEGORIES)[number];

export const STOTRA_CATEGORY_LABELS: Record<StotraCategory, Record<Locale, string>> = {
  SLOKA: { en: 'Slokas', te: 'శ్లోకాలు', hi: 'श्लोक' },
  VEDA_MANTRA: { en: 'Veda mantras', te: 'వేద మంత్రాలు', hi: 'वेद मन्त्र' },
  STOTRAM: { en: 'Stotras', te: 'స్తోత్రాలు', hi: 'स्तोत्र' },
  KATHA: { en: 'Kathas', te: 'కథలు', hi: 'कथाएँ' },
  ASHTOTTARAM: { en: 'Ashtottarams', te: 'అష్టోత్తరాలు', hi: 'अष्टोत्तर' },
  SAHASRANAMAM: { en: 'Sahasranamams', te: 'సహస్రనామాలు', hi: 'सहस्रनाम' },
  MOOLA_MANTRA: { en: 'Moola mantras', te: 'మూల మంత్రాలు', hi: 'मूल मन्त्र' },
};

/** Scripts a text can be read in: Telugu, Devanagari (Sanskrit), Roman transliteration. */
export const STOTRA_SCRIPTS = ['te', 'sa', 'en'] as const;
export type StotraScript = (typeof STOTRA_SCRIPTS)[number];

export const STOTRA_SCRIPT_LABELS: Record<StotraScript, string> = { te: 'తెలుగు', sa: 'देवनागरी', en: 'English' };

export interface Stotra {
  id: string;
  slug: string;
  category: StotraCategory;
  deity: string | null;
  title: string;
  titles: Partial<Record<'te' | 'hi', string>>;
  text_te: string | null;
  text_sa: string | null;
  text_en: string | null;
  meaning: Partial<Record<Locale, string>>;
  sort_order: number;
  is_published: boolean;
  reviewed: boolean;
  /** Where the text comes from (shown under it), e.g. "Sanskrit Wikisource"; null = typed for Yagnika */
  source?: string | null;
  source_url?: string | null;
  /** e.g. "CC BY-SA 4.0" */
  source_license?: string | null;
  created_at: string;
  updated_at: string;
}

/** Columns for lists (no long texts). */
export const STOTRA_LIST_COLUMNS = 'id, slug, category, deity, title, titles, sort_order, reviewed';
export type StotraListItem = Pick<Stotra, 'id' | 'slug' | 'category' | 'deity' | 'title' | 'titles' | 'sort_order' | 'reviewed'>;

export function stotraTitle(s: Pick<Stotra, 'title' | 'titles'>, locale: Locale): string {
  return (locale !== 'en' && s.titles?.[locale]?.trim()) || s.title;
}

/** Scripts this stotra has text in. */
export function stotraScripts(s: Pick<Stotra, 'text_te' | 'text_sa' | 'text_en'>): StotraScript[] {
  return STOTRA_SCRIPTS.filter((k) => !!s[`text_${k}`]?.trim());
}

/** The script to open first for a UI language (Telugu → Telugu, Hindi → Devanagari, English → Roman). */
export function defaultStotraScript(s: Pick<Stotra, 'text_te' | 'text_sa' | 'text_en'>, locale: Locale): StotraScript {
  const available = stotraScripts(s);
  const preferred: StotraScript[] = locale === 'te' ? ['te', 'sa', 'en'] : locale === 'hi' ? ['sa', 'te', 'en'] : ['en', 'te', 'sa'];
  return preferred.find((k) => available.includes(k)) ?? 'te';
}

export function stotraMeaning(s: Pick<Stotra, 'meaning'>, locale: Locale): string | null {
  return s.meaning?.[locale]?.trim() || s.meaning?.en?.trim() || null;
}
