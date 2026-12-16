/**
 * Printable Jathakam and marriage-matching reports (one HTML document, A4). The website prints it
 * (Save as PDF); the app renders it to a PDF with expo-print. Labels come from the app/site
 * dictionaries (`t.jathakam`, `t.matching`), dates already formatted by the caller.
 */
import { brand, colors, logoMarkSvg } from './brand';
import { BRAND_NAME, LOCALE_TAGS, type Locale } from './i18n';
import { localizeJathakam, type Jathakam } from './jathakam';
import { GANA_NAMES, GRAHA_NAMES, gunaText, KOOTA_INFO, kootaValues, NADI_NAMES, YONI_NAMES, GUNA_TOTAL, type MatchResult, type MatchVerdict } from './porutham';
import { SHARE_SITE } from './share-card';

const esc = (s: string | number | null | undefined) =>
  String(s ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');

const fill = (s: string, vars: Record<string, string | number>) => s.replace(/\{(\w+)\}/g, (m, k: string) => (k in vars ? String(vars[k]) : m));

/** One person's birth details, formatted by the caller. */
export interface ReportPerson {
  name: string;
  /** e.g. "Sun, 14 Jan 1990" */
  date: string;
  /** e.g. "6:45 AM" */
  time: string;
  place: string;
  j: Jathakam;
}

export interface JathakamReportLabels {
  result: string;
  resultFor: string;
  born: string;
  nakshatra: string;
  pada: string;
  rashi: string;
  lagna: string;
  sunRashi: string;
  tithi: string;
  vara: string;
  yoga: string;
  karana: string;
  namaAksharalu: string;
  padaAkshara: string;
  lagnaNearEdge: string;
  disclaimer: string;
  /** "Prepared on {date} at {site}" */
  prepared: string;
}

export interface MatchingReportLabels {
  pdfTitle: string;
  bride: string;
  groom: string;
  name: string;
  born: string;
  koota: string;
  area: string;
  points: string;
  /** "{n} out of 36" */
  score: string;
  total: string;
  gana: string;
  nadi: string;
  yoni: string;
  rashiLord: string;
  verdict: Record<MatchVerdict, string>;
  verdictText: Record<MatchVerdict, string>;
  nadiDosha: string;
  bhakootDosha: string;
  cancel: { sameRashi: string; sameNakshatra: string; sameLord: string; friendlyLords: string };
  kujaNote: string;
  disclaimer: string;
}

function shell(locale: Locale, title: string, sub: string, body: string, footer: string): string {
  const serif = `Cinzel, 'Noto Serif Telugu', 'Noto Serif Devanagari', Georgia, serif`;
  return `<!doctype html><html lang="${LOCALE_TAGS[locale]}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>${esc(title)}</title>
<style>
  @page { size: A4; margin: 14mm; }
  * { box-sizing: border-box; }
  body { font-family: 'Plus Jakarta Sans', 'Noto Sans Telugu', 'Noto Sans Devanagari', 'Nirmala UI', Gautami, Mangal, Helvetica, Arial, sans-serif; color: ${colors.sandalwood}; background: ${colors.parchment}; margin: 0; padding: 22px; font-size: 13px; line-height: 1.45; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
  header { display: flex; align-items: center; gap: 14px; border-bottom: 2px solid ${colors.gold}; padding-bottom: 12px; margin-bottom: 16px; }
  header svg { width: 54px; height: 54px; flex-shrink: 0; }
  h1 { font-family: ${serif}; margin: 0; font-size: 21px; color: ${colors.vermilion}; line-height: 1.3; }
  .sub { font-size: 12px; color: ${colors.sandalwoodSoft}; margin-top: 2px; }
  h2 { font-family: ${serif}; font-size: 14px; color: ${colors.saffronDark}; margin: 18px 0 6px; line-height: 1.5;${locale === 'en' ? ' letter-spacing: 1px; text-transform: uppercase;' : ''} }
  table { width: 100%; border-collapse: collapse; background: #fff; border: 1px solid ${colors.line}; border-radius: 8px; }
  th, td { padding: 7px 8px; text-align: left; vertical-align: top; }
  th { font-size: 11px; color: ${colors.goldDeep}; background: ${colors.sand}; font-weight: 700; }
  tr + tr td { border-top: 1px dashed ${colors.line}; }
  tr { page-break-inside: avoid; }
  td.k { color: ${colors.sandalwoodSoft}; width: 34%; }
  td.num, th.num { text-align: right; white-space: nowrap; font-weight: 700; }
  td.zero { color: ${colors.danger}; }
  tr.total td { border-top: 2px solid ${colors.gold}; font-weight: 700; font-size: 14px; }
  .facts { display: grid; grid-template-columns: 1fr 1fr; gap: 8px; }
  .fact { background: #fff; border: 1px solid ${colors.line}; border-radius: 8px; padding: 8px 10px; }
  .fact .l { font-size: 10px; font-weight: 700; color: ${colors.goldDeep}; text-transform: uppercase; letter-spacing: .5px; }
  .fact .v { font-family: ${serif}; font-size: 16px; }
  .fact .s { font-size: 12px; color: ${colors.saffronDark}; font-weight: 600; }
  .letters { text-align: center; background: #fff; border: 1px solid ${colors.line}; border-radius: 8px; padding: 10px; margin-top: 10px; }
  .letters span { display: inline-block; margin: 3px; padding: 3px 12px; border-radius: 999px; border: 1px solid ${colors.line}; font-size: 15px; font-weight: 700; }
  .letters span.on { background: ${colors.saffron}; border-color: ${colors.saffron}; color: #fff; }
  .score { text-align: center; background: #fff; border: 2px solid ${colors.gold}; border-radius: 12px; padding: 12px; margin: 6px 0 4px; }
  .score .n { font-family: ${serif}; font-size: 34px; color: ${colors.vermilion}; font-weight: 700; }
  .score .v { font-size: 15px; font-weight: 700; }
  .note { border-left: 3px solid ${colors.gold}; background: #fff; padding: 7px 10px; margin: 8px 0; font-size: 12px; }
  .note.warn { border-color: ${colors.danger}; }
  .muted { color: ${colors.muted}; font-size: 11px; }
  footer { margin-top: 22px; font-size: 11px; text-align: center; color: ${colors.muted}; }
</style></head><body>
<header>${logoMarkSvg}<div><h1>${esc(title)}</h1><div class="sub">${esc(sub)}</div></div></header>
${body}
<footer>${esc(footer)}<br>${esc(brand.mantra)} — ${esc(BRAND_NAME[locale])}</footer>
</body></html>`;
}

const bornLine = (p: ReportPerson, born: string) => fill(born, { date: p.date, time: p.time, place: p.place });

/** A one-person Jathakam report. `preparedOn` is today's date, formatted. */
export function jathakamReportHtml(p: ReportPerson, locale: Locale, L: JathakamReportLabels, preparedOn: string): string {
  const l = localizeJathakam(p.j, locale);
  const fact = (label: string, value: string, sub?: string) =>
    `<div class="fact"><div class="l">${esc(label)}</div><div class="v">${esc(value)}${sub ? ` <span class="s">· ${esc(sub)}</span>` : ''}</div></div>`;
  const nearEdge = p.j.lagnaDegree < 1 || p.j.lagnaDegree > 29;
  const body = `
<div class="facts">
  ${fact(L.nakshatra, l.nakshatra, fill(L.pada, { n: p.j.pada }))}
  ${fact(L.rashi, l.rashi)}
  ${fact(L.lagna, l.lagna)}
  ${fact(L.sunRashi, l.sunRashi)}
  ${fact(L.tithi, l.tithi)}
  ${fact(L.vara, l.vara)}
  ${fact(L.yoga, l.yoga)}
  ${fact(L.karana, l.karana)}
</div>
<div class="letters"><div class="l"><strong>${esc(L.namaAksharalu)}</strong></div>
  ${l.namaAksharalu.map((a, i) => `<span class="${i === p.j.pada - 1 ? 'on' : ''}">${esc(a)}</span>`).join('')}
  <div class="muted">${esc(fill(L.padaAkshara, { n: p.j.pada }))}: <strong>${esc(l.padaAkshara)}</strong></div>
</div>
${nearEdge ? `<p class="note warn">${esc(L.lagnaNearEdge)}</p>` : ''}
<p class="muted">${esc(L.disclaimer)}</p>`;
  const title = p.name ? fill(L.resultFor, { name: p.name }) : L.result;
  return shell(locale, title, bornLine(p, L.born), body, fill(L.prepared, { date: preparedOn, site: SHARE_SITE }));
}

/** The bride-and-groom matching report. */
export function matchingReportHtml(
  bride: ReportPerson,
  groom: ReportPerson,
  r: MatchResult,
  locale: Locale,
  L: MatchingReportLabels,
  J: Pick<JathakamReportLabels, 'nakshatra' | 'pada' | 'rashi' | 'prepared'>,
  preparedOn: string,
): string {
  const lb = localizeJathakam(bride.j, locale);
  const lg = localizeJathakam(groom.j, locale);
  const values = kootaValues(r, bride.j, groom.j, locale);
  const row = (k: string, b: string, g: string) => `<tr><td class="k">${esc(k)}</td><td>${esc(b)}</td><td>${esc(g)}</td></tr>`;
  const people = `<table>
  <tr><th></th><th>${esc(L.bride)}</th><th>${esc(L.groom)}</th></tr>
  ${row(L.name, bride.name || '—', groom.name || '—')}
  ${row(L.born, `${bride.date}, ${bride.time} · ${bride.place}`, `${groom.date}, ${groom.time} · ${groom.place}`)}
  ${row(J.nakshatra, `${lb.nakshatra} · ${fill(J.pada, { n: bride.j.pada })}`, `${lg.nakshatra} · ${fill(J.pada, { n: groom.j.pada })}`)}
  ${row(J.rashi, lb.rashi, lg.rashi)}
  ${row(L.rashiLord, GRAHA_NAMES[locale][r.bride.lord], GRAHA_NAMES[locale][r.groom.lord])}
  ${row(L.gana, GANA_NAMES[locale][r.bride.gana], GANA_NAMES[locale][r.groom.gana])}
  ${row(L.yoni, YONI_NAMES[locale][r.bride.yoni], YONI_NAMES[locale][r.groom.yoni])}
  ${row(L.nadi, NADI_NAMES[locale][r.bride.nadi], NADI_NAMES[locale][r.groom.nadi])}
</table>`;
  const kootas = `<table>
  <tr><th>${esc(L.koota)}</th><th>${esc(L.area)}</th><th>${esc(L.bride)}</th><th>${esc(L.groom)}</th><th class="num">${esc(L.points)}</th></tr>
  ${r.kootas
    .map((k) => {
      const info = KOOTA_INFO[locale][k.id];
      return `<tr><td><strong>${esc(info.name)}</strong></td><td>${esc(info.area)}</td><td>${esc(values[k.id][0])}</td><td>${esc(values[k.id][1])}</td><td class="num${k.score === 0 ? ' zero' : ''}">${esc(gunaText(k.score))} / ${k.max}</td></tr>`;
    })
    .join('')}
  <tr class="total"><td colspan="4">${esc(L.total)}</td><td class="num">${esc(gunaText(r.total))} / ${GUNA_TOTAL}</td></tr>
</table>`;
  const notes = [
    r.nadiDosha ? `<p class="note warn">${esc(fill(L.nadiDosha, { nadi: NADI_NAMES[locale][r.bride.nadi] }))}${r.nadiCancel ? ` ${esc(L.cancel[r.nadiCancel])}` : ''}</p>` : '',
    r.bhakootDosha ? `<p class="note warn">${esc(fill(L.bhakootDosha, { pair: r.bhakootPair ?? '' }))}${r.bhakootCancel ? ` ${esc(L.cancel[r.bhakootCancel])}` : ''}</p>` : '',
    `<p class="note">${esc(L.kujaNote)}</p>`,
  ].join('');
  const body = `
<div class="score"><div class="n">${esc(fill(L.score, { n: gunaText(r.total) }))}</div><div class="v">${esc(L.verdict[r.verdict])}</div><div class="muted">${esc(L.verdictText[r.verdict])}</div></div>
<h2>${esc(L.koota)}</h2>${kootas}
${notes}
<h2>${esc(L.born)}</h2>${people}
<p class="muted">${esc(L.disclaimer)}</p>`;
  const names = [bride.name, groom.name].filter(Boolean).join(' & ');
  return shell(locale, L.pdfTitle, names || `${L.bride} & ${L.groom}`, body, fill(J.prepared, { date: preparedOn, site: SHARE_SITE }));
}
