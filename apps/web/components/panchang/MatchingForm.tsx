'use client';

import Link from 'next/link';
import { useMemo, useRef, useState, type FormEvent, type Ref } from 'react';
import { AlertTriangle, FileDown, HeartHandshake, Info } from 'lucide-react';
import {
  ashtakoota,
  computeJathakam,
  GUNA_TOTAL,
  gunaText,
  KOOTA_INFO,
  kootaValues,
  localizeJathakam,
  matchingReportHtml,
  NADI_NAMES,
  todayIST,
  type MatchResult,
  type MatchVerdict,
  type ReportPerson,
} from '@yagnika/shared';
import { useI18n } from '@/lib/i18n/client';
import { formatDateL, formatTimeL } from '@/lib/i18n/format';
import { printHtml } from '@/lib/printHtml';
import { Alert } from '@/components/ui/Feedback';
import { cn } from '@/lib/utils';
import { BirthFields, emptyBirth, resolveBirth, type BirthValue } from './BirthFields';

interface Result {
  bride: ReportPerson;
  groom: ReportPerson;
  match: MatchResult;
}

const VERDICT_COLOR: Record<MatchVerdict, string> = { excellent: '#15803D', good: '#EA580C', average: '#B45309', low: '#991B1B' };

/** Ashtakoota (36 guna) marriage matching from the bride's and groom's birth details. */
export function MatchingForm() {
  const { locale, t } = useI18n();
  const M = t.matching;
  const J = t.jathakam;
  const today = useMemo(() => todayIST(), []);
  const [bride, setBride] = useState<BirthValue>(emptyBirth);
  const [groom, setGroom] = useState<BirthValue>(emptyBirth);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<Result | null>(null);
  const resultRef = useRef<HTMLElement>(null);

  function person(v: BirthValue, invalid: string): ReportPerson | string {
    const b = resolveBirth(v, locale, today);
    if (b === 'invalid') return invalid;
    if (b === 'future') return J.future;
    const j = computeJathakam(b.date, b.time, b.lat, b.lng);
    return { name: b.name, date: formatDateL(`${b.date}T12:00:00+05:30`, locale), time: formatTimeL(j.birth), place: b.place, j };
  }

  function submit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    const b = person(bride, M.invalidBride);
    if (typeof b === 'string') return setError(b);
    const g = person(groom, M.invalidGroom);
    if (typeof g === 'string') return setError(g);
    setResult({ bride: b, groom: g, match: ashtakoota(b.j, g.j) });
    window.requestAnimationFrame(() => resultRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }));
  }

  function downloadPdf() {
    if (!result) return;
    printHtml(matchingReportHtml(result.bride, result.groom, result.match, locale, M, J, formatDateL(new Date(), locale)));
  }

  return (
    <div className="space-y-8">
      <form onSubmit={submit} noValidate className="space-y-5">
        <div className="grid gap-5 lg:grid-cols-2">
          {(
            [
              ['mb', M.bride, bride, setBride],
              ['mg', M.groom, groom, setGroom],
            ] as const
          ).map(([id, title, value, set]) => (
            <fieldset key={id} className="card space-y-4 p-5">
              <legend className="sr-only">{title}</legend>
              <h2 className="font-heading text-lg font-bold text-vermilion" aria-hidden>
                {title}
              </h2>
              <BirthFields idPrefix={id} value={value} onChange={set} today={today} />
            </fieldset>
          ))}
        </div>
        {error && <Alert tone="error">{error}</Alert>}
        <button type="submit" className="btn-primary w-full sm:mx-auto sm:flex sm:w-auto sm:px-10">
          <HeartHandshake className="h-4 w-4" aria-hidden /> {M.calculate}
        </button>
      </form>

      {result && <MatchResultView ref={resultRef} result={result} onPdf={downloadPdf} />}
      {!result && (
        <p className="flex items-start justify-center gap-2 text-center text-xs text-muted">
          <Info className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden /> {M.disclaimer}
        </p>
      )}
    </div>
  );

}

function MatchResultView({ ref, result: r, onPdf }: { ref: Ref<HTMLElement>; result: Result; onPdf: () => void }) {
  const { locale, t, fmt } = useI18n();
  const M = t.matching;
  const m = r.match;
  const values = kootaValues(m, r.bride.j, r.groom.j, locale);
  const lb = localizeJathakam(r.bride.j, locale);
  const lg = localizeJathakam(r.groom.j, locale);
  const color = VERDICT_COLOR[m.verdict];
  const pct = m.total / GUNA_TOTAL;
  const C = 2 * Math.PI * 52;
  return (
    <section ref={ref} className="card-arch scroll-mt-24 space-y-6 px-5 pt-8 pb-6 sm:px-8" aria-labelledby="mt-result" aria-live="polite">
      <h2 id="mt-result" className="text-center font-heading text-xl font-bold text-vermilion">
        {M.result}
      </h2>
      <div className="flex flex-col items-center gap-5 sm:flex-row sm:justify-center">
        <svg viewBox="0 0 120 120" className="h-36 w-36 shrink-0" role="img" aria-label={fmt(M.score, { n: gunaText(m.total) })}>
          <circle cx="60" cy="60" r="52" fill="none" stroke="#F3E8D2" strokeWidth="10" />
          <circle cx="60" cy="60" r="52" fill="none" stroke={color} strokeWidth="10" strokeLinecap="round" strokeDasharray={`${(C * pct).toFixed(1)} ${C.toFixed(1)}`} transform="rotate(-90 60 60)" />
          <text x="60" y="62" textAnchor="middle" className="fill-sandalwood font-heading" fontSize="30" fontWeight="700">
            {gunaText(m.total)}
          </text>
          <text x="60" y="82" textAnchor="middle" className="fill-muted" fontSize="12">
            / {GUNA_TOTAL}
          </text>
        </svg>
        <div className="max-w-sm text-center sm:text-left">
          <p className="font-heading text-2xl font-bold" style={{ color }}>
            {M.verdict[m.verdict]}
          </p>
          <p className="mt-1 text-sm text-sandalwood-soft">{M.verdictText[m.verdict]}</p>
          <p className="mt-2 text-sm text-sandalwood">
            <strong>{r.bride.name || M.bride}</strong> · {lb.nakshatra}, {lb.rashi}
            <br />
            <strong>{r.groom.name || M.groom}</strong> · {lg.nakshatra}, {lg.rashi}
          </p>
        </div>
      </div>

      <div className="overflow-x-auto rounded-xl border border-line bg-white/80">
        <table className="w-full min-w-[560px] text-sm">
          <thead className="bg-sand/70 text-left text-xs font-semibold text-gold-deep">
            <tr>
              <th scope="col" className="px-3 py-2">
                {M.koota}
              </th>
              <th scope="col" className="px-3 py-2">
                {M.bride}
              </th>
              <th scope="col" className="px-3 py-2">
                {M.groom}
              </th>
              <th scope="col" className="w-40 px-3 py-2 text-right">
                {M.points}
              </th>
            </tr>
          </thead>
          <tbody>
            {m.kootas.map((k) => (
              <tr key={k.id} className="border-t border-line/70 align-top">
                <th scope="row" className="px-3 py-2.5 text-left font-normal">
                  <span className="block font-semibold text-sandalwood">{KOOTA_INFO[locale][k.id].name}</span>
                  <span className="block text-xs text-muted">{KOOTA_INFO[locale][k.id].area}</span>
                </th>
                <td className="px-3 py-2.5 text-sandalwood-soft">{values[k.id][0]}</td>
                <td className="px-3 py-2.5 text-sandalwood-soft">{values[k.id][1]}</td>
                <td className="px-3 py-2.5">
                  <span className={cn('block text-right font-semibold', k.score === 0 ? 'text-danger' : 'text-sandalwood')}>
                    {gunaText(k.score)} / {k.max}
                  </span>
                  <span className="mt-1 block h-1.5 overflow-hidden rounded-full bg-sand" aria-hidden>
                    <span className={cn('block h-full rounded-full', k.score === 0 ? 'bg-danger' : 'bg-gold')} style={{ width: `${(k.score / k.max) * 100}%` }} />
                  </span>
                </td>
              </tr>
            ))}
          </tbody>
          <tfoot>
            <tr className="border-t-2 border-gold font-bold text-sandalwood">
              <th scope="row" colSpan={3} className="px-3 py-2.5 text-left">
                {M.total}
              </th>
              <td className="px-3 py-2.5 text-right">
                {gunaText(m.total)} / {GUNA_TOTAL}
              </td>
            </tr>
          </tfoot>
        </table>
      </div>

      <div className="space-y-2">
        {m.nadiDosha && (
          <Alert tone={m.nadiCancel ? 'info' : 'warning'}>
            {fmt(M.nadiDosha, { nadi: NADI_NAMES[locale][m.bride.nadi] })}
            {m.nadiCancel && ` ${M.cancel[m.nadiCancel]}`}
          </Alert>
        )}
        {m.bhakootDosha && (
          <Alert tone={m.bhakootCancel ? 'info' : 'warning'}>
            {fmt(M.bhakootDosha, { pair: m.bhakootPair ?? '' })}
            {m.bhakootCancel && ` ${M.cancel[m.bhakootCancel]}`}
          </Alert>
        )}
        <p className="flex items-start gap-2 text-sm text-sandalwood-soft">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-gold-deep" aria-hidden /> {M.kujaNote}
        </p>
        <p className="flex items-start gap-2 text-xs text-muted">
          <Info className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden /> {M.disclaimer}
        </p>
      </div>

      <div className="flex flex-wrap gap-2">
        <button type="button" className="btn-primary btn-sm" onClick={onPdf}>
          <FileDown className="h-4 w-4" aria-hidden /> {M.downloadPdf}
        </button>
        <Link href="/poojas" className="btn-outline btn-sm">
          {M.bookPandit}
        </Link>
      </div>
    </section>
  );
}
