import { brand, colors, logoMarkSvg } from './brand';
import { BRAND_NAME, LOCALE_TAGS, localized, samagriCategoryLabel, type Locale } from './i18n';
import type { Pooja, PoojaSamagri, SamagriItem } from './types';

export const SAMAGRI_CATEGORY_ORDER = [
  'Puja Essentials',
  'Flowers & Leaves',
  'Grains & Pulses',
  'Fruits, Sweets & Prasad',
  'Abhishekam Dravya',
  'Havan Materials',
  'Vessels, Cloth & Idols',
  'Books & Stationery',
  'Groceries (Swayampakam)',
  'Keep Ready at Home',
] as const;

export interface SamagriLine {
  id: string;
  /** Name in the requested locale (English fallback) */
  name: string;
  /** English name — shown as a secondary line when the locale is not English */
  nameEnglish: string;
  nameHindi: string | null;
  quantity: string;
  optional: boolean;
  note: string | null;
  /** ₹ per pack; 0 = not sold by Yagnika (arrange at home) */
  price: number;
}

export interface SamagriGroup {
  /** English category key */
  category: string;
  /** Category label in the requested locale */
  label: string;
  items: SamagriLine[];
}

type Row = PoojaSamagri & { samagri_items: SamagriItem };

export function groupSamagri(rows: Row[], locale: Locale = 'en'): SamagriGroup[] {
  const map = new Map<string, SamagriLine[]>();
  for (const r of [...rows].sort((a, b) => a.sort_order - b.sort_order)) {
    const cat = r.samagri_items.category;
    if (!map.has(cat)) map.set(cat, []);
    map.get(cat)!.push({
      id: r.samagri_item_id,
      name: localized(r.samagri_items, 'name', locale),
      nameEnglish: r.samagri_items.name,
      nameHindi: r.samagri_items.name_hindi,
      quantity: r.quantity,
      optional: r.is_optional,
      note: r.note,
      price: r.samagri_items.price ?? 0,
    });
  }
  const order = (c: string) => {
    const i = (SAMAGRI_CATEGORY_ORDER as readonly string[]).indexOf(c);
    return i === -1 ? 99 : i;
  };
  return [...map.entries()]
    .sort((a, b) => order(a[0]) - order(b[0]))
    .map(([category, items]) => ({ category, label: samagriCategoryLabel(category, locale), items }));
}

const CHECKLIST_TEXT: Record<Locale, { title: string; optional: string; via: string; keepReady: string }> = {
  en: { title: 'Samagri Checklist', optional: 'optional', via: 'via', keepReady: 'arrange at home' },
  te: { title: 'సామగ్రి జాబితా', optional: 'ఐచ్ఛికం', via: '', keepReady: 'ఇంట్లో ఏర్పాటు చేసుకోండి' },
  hi: { title: 'सामग्री सूची', optional: 'वैकल्पिक', via: '', keepReady: 'घर पर व्यवस्था करें' },
};

/** Plain-text checklist for Share sheets / WhatsApp. Pass the pooja name already localised. */
export function samagriChecklistText(pooja: Pick<Pooja, 'name'>, groups: SamagriGroup[], locale: Locale = 'en'): string {
  const t = CHECKLIST_TEXT[locale];
  const lines = [`🪔 ${pooja.name} — ${t.title}`, locale === 'en' ? `${t.via} ${brand.name}` : BRAND_NAME[locale], ''];
  for (const g of groups) {
    lines.push(`▸ ${g.label}`);
    for (const i of g.items) {
      const alt = locale === 'en' ? (i.nameHindi ? ` (${i.nameHindi})` : '') : i.name !== i.nameEnglish ? ` (${i.nameEnglish})` : '';
      lines.push(`  ☐ ${i.name}${alt} — ${i.quantity}${i.optional ? ` [${t.optional}]` : ''}${i.note ? ` · ${i.note}` : ''}`);
    }
    lines.push('');
  }
  return lines.join('\n');
}

const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

/**
 * Print-ready HTML (expo-print on mobile, a print window on web) → PDF.
 * Pass `pooja.name` / `pooja.deity` already localised.
 */
export function samagriChecklistHtml(
  pooja: Pick<Pooja, 'name' | 'name_sanskrit' | 'deity' | 'duration_minutes'>,
  groups: SamagriGroup[],
  locale: Locale = 'en',
): string {
  const t = CHECKLIST_TEXT[locale];
  const sections = groups
    .map(
      (g) => `
      <section>
        <h2>${esc(g.label)}</h2>
        <table>
          ${g.items
            .map((i) => {
              const alt = locale === 'en' ? i.nameHindi : i.name !== i.nameEnglish ? i.nameEnglish : null;
              return `<tr>
                <td class="box">&#9744;</td>
                <td class="name">${esc(i.name)}${alt ? ` <span class="alt">${esc(alt)}</span>` : ''}${i.optional ? ` <em>(${esc(t.optional)})</em>` : ''}${i.note ? `<div class="note">${esc(i.note)}</div>` : ''}</td>
                <td class="qty">${esc(i.quantity)}</td>
              </tr>`;
            })
            .join('')}
        </table>
      </section>`,
    )
    .join('');
  return `<!doctype html><html lang="${LOCALE_TAGS[locale]}"><head><meta charset="utf-8"><title>${esc(pooja.name)} — ${esc(t.title)}</title>
<style>
  @page { margin: 18mm; }
  body { font-family: 'Plus Jakarta Sans', 'Noto Sans Telugu', 'Noto Sans Devanagari', 'Nirmala UI', Helvetica, Arial, sans-serif; color: ${colors.sandalwood}; background: ${colors.parchment}; margin: 0; padding: 24px; }
  header { display: flex; align-items: center; gap: 14px; border-bottom: 2px solid ${colors.gold}; padding-bottom: 12px; margin-bottom: 16px; }
  header svg { width: 56px; height: 56px; }
  h1 { font-family: Cinzel, 'Noto Serif Telugu', 'Noto Serif Devanagari', Georgia, serif; margin: 0; font-size: 22px; color: ${colors.vermilion}; }
  .sub { font-size: 12px; color: ${colors.sandalwoodSoft}; margin-top: 2px; }
  h2 { font-family: Cinzel, 'Noto Serif Telugu', 'Noto Serif Devanagari', Georgia, serif; font-size: 14px; color: ${colors.saffronDark}; margin: 18px 0 6px;${locale === 'en' ? ' letter-spacing: 1px; text-transform: uppercase;' : ' line-height: 1.5;'} }
  table { width: 100%; border-collapse: collapse; }
  tr { border-bottom: 1px dashed ${colors.line}; page-break-inside: avoid; }
  td { padding: 7px 4px; font-size: 13px; vertical-align: top; }
  td.box { width: 22px; font-size: 16px; color: ${colors.saffron}; }
  td.qty { text-align: right; white-space: nowrap; font-weight: 600; }
  .alt { color: ${colors.sandalwoodSoft}; font-size: 12px; }
  .note { font-size: 11px; color: ${colors.muted}; }
  footer { margin-top: 24px; font-size: 11px; text-align: center; color: ${colors.muted}; }
</style></head><body>
<header>${logoMarkSvg}<div><h1>${esc(pooja.name)}</h1><div class="sub">${pooja.name_sanskrit ? `${esc(pooja.name_sanskrit)} · ` : ''}${esc(pooja.deity)} · ${esc(t.title)}</div></div></header>
${sections}
<footer>${esc(brand.mantra)} — ${esc(brand.tagline)} · ${esc(BRAND_NAME[locale])}</footer>
</body></html>`;
}
