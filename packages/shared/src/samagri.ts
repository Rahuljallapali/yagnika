import { brand, colors, logoMarkSvg } from './brand';
import type { Pooja, PoojaSamagri, SamagriItem } from './types';

export const SAMAGRI_CATEGORY_ORDER = [
  'Puja Essentials',
  'Flowers & Leaves',
  'Grains & Pulses',
  'Fruits, Sweets & Prasad',
  'Abhishekam Dravya',
  'Havan Materials',
  'Vessels, Cloth & Idols',
] as const;

export interface SamagriLine {
  id: string;
  name: string;
  nameHindi: string | null;
  quantity: string;
  optional: boolean;
  note: string | null;
}

export interface SamagriGroup {
  category: string;
  items: SamagriLine[];
}

type Row = PoojaSamagri & { samagri_items: SamagriItem };

export function groupSamagri(rows: Row[]): SamagriGroup[] {
  const map = new Map<string, SamagriLine[]>();
  for (const r of [...rows].sort((a, b) => a.sort_order - b.sort_order)) {
    const cat = r.samagri_items.category;
    if (!map.has(cat)) map.set(cat, []);
    map.get(cat)!.push({
      id: r.samagri_item_id,
      name: r.samagri_items.name,
      nameHindi: r.samagri_items.name_hindi,
      quantity: r.quantity,
      optional: r.is_optional,
      note: r.note,
    });
  }
  const order = (c: string) => {
    const i = (SAMAGRI_CATEGORY_ORDER as readonly string[]).indexOf(c);
    return i === -1 ? 99 : i;
  };
  return [...map.entries()].sort((a, b) => order(a[0]) - order(b[0])).map(([category, items]) => ({ category, items }));
}

/** Plain-text checklist for Share sheets / WhatsApp. */
export function samagriChecklistText(pooja: Pick<Pooja, 'name'>, groups: SamagriGroup[]): string {
  const lines = [`🪔 ${pooja.name} — Samagri Checklist`, `via ${brand.name}`, ''];
  for (const g of groups) {
    lines.push(`▸ ${g.category}`);
    for (const i of g.items) {
      lines.push(`  ☐ ${i.name}${i.nameHindi ? ` (${i.nameHindi})` : ''} — ${i.quantity}${i.optional ? ' [optional]' : ''}${i.note ? ` · ${i.note}` : ''}`);
    }
    lines.push('');
  }
  return lines.join('\n');
}

const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

/** Print-ready HTML (used by expo-print on mobile and a print window on web) → PDF. */
export function samagriChecklistHtml(pooja: Pick<Pooja, 'name' | 'name_sanskrit' | 'deity' | 'duration_minutes'>, groups: SamagriGroup[]): string {
  const sections = groups
    .map(
      (g) => `
      <section>
        <h2>${esc(g.category)}</h2>
        <table>
          ${g.items
            .map(
              (i) => `<tr>
                <td class="box">&#9744;</td>
                <td class="name">${esc(i.name)}${i.nameHindi ? ` <span class="hi">${esc(i.nameHindi)}</span>` : ''}${i.optional ? ' <em>(optional)</em>' : ''}${i.note ? `<div class="note">${esc(i.note)}</div>` : ''}</td>
                <td class="qty">${esc(i.quantity)}</td>
              </tr>`,
            )
            .join('')}
        </table>
      </section>`,
    )
    .join('');
  return `<!doctype html><html><head><meta charset="utf-8"><title>${esc(pooja.name)} — Samagri Checklist</title>
<style>
  @page { margin: 18mm; }
  body { font-family: 'Plus Jakarta Sans', Helvetica, Arial, sans-serif; color: ${colors.sandalwood}; background: ${colors.parchment}; margin: 0; padding: 24px; }
  header { display: flex; align-items: center; gap: 14px; border-bottom: 2px solid ${colors.gold}; padding-bottom: 12px; margin-bottom: 16px; }
  header svg { width: 56px; height: 56px; }
  h1 { font-family: Cinzel, Georgia, serif; margin: 0; font-size: 22px; color: ${colors.vermilion}; }
  .sub { font-size: 12px; color: ${colors.sandalwoodSoft}; margin-top: 2px; }
  h2 { font-family: Cinzel, Georgia, serif; font-size: 14px; color: ${colors.saffronDark}; margin: 18px 0 6px; letter-spacing: 1px; text-transform: uppercase; }
  table { width: 100%; border-collapse: collapse; }
  tr { border-bottom: 1px dashed ${colors.line}; page-break-inside: avoid; }
  td { padding: 7px 4px; font-size: 13px; vertical-align: top; }
  td.box { width: 22px; font-size: 16px; color: ${colors.saffron}; }
  td.qty { text-align: right; white-space: nowrap; font-weight: 600; }
  .hi { color: ${colors.sandalwoodSoft}; font-size: 12px; }
  .note { font-size: 11px; color: ${colors.muted}; }
  footer { margin-top: 24px; font-size: 11px; text-align: center; color: ${colors.muted}; }
</style></head><body>
<header>${logoMarkSvg}<div><h1>${esc(pooja.name)}</h1><div class="sub">${pooja.name_sanskrit ? `${esc(pooja.name_sanskrit)} · ` : ''}${esc(pooja.deity)} · Samagri Checklist</div></div></header>
${sections}
<footer>${esc(brand.mantra)} — ${esc(brand.tagline)} · ${esc(brand.name)}</footer>
</body></html>`;
}
