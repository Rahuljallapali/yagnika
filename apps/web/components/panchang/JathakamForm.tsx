'use client';

import Link from 'next/link';
import { useMemo, useState, type FormEvent } from 'react';
import { FileDown, HeartHandshake, Info, Sparkles } from 'lucide-react';
import { computeJathakam, jathakamReportHtml, localizeJathakam, todayIST, type Jathakam } from '@yagnika/shared';
import { useI18n } from '@/lib/i18n/client';
import { formatDateL, formatTimeL } from '@/lib/i18n/format';
import { printHtml } from '@/lib/printHtml';
import { Alert } from '@/components/ui/Feedback';
import { cn } from '@/lib/utils';
import { BirthFields, emptyBirth, resolveBirth, type BirthValue } from './BirthFields';

interface Result {
  name: string;
  date: string;
  place: string;
  j: Jathakam;
}

/** Basic Jathakam: birth date, time (IST) and place → nakshatra, pada, rashi, lagna, naming letters. */
export function JathakamForm() {
  const { locale, t, fmt } = useI18n();
  const j = t.jathakam;
  const today = useMemo(() => todayIST(), []);
  const [birth, setBirth] = useState<BirthValue>(emptyBirth);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<Result | null>(null);

  function submit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    const b = resolveBirth(birth, locale, today);
    if (b === 'invalid') return setError(j.invalid);
    if (b === 'future') return setError(j.future);
    setResult({ name: b.name, date: b.date, place: b.place, j: computeJathakam(b.date, b.time, b.lat, b.lng) });
  }

  function downloadPdf() {
    if (!result) return;
    const person = { name: result.name, date: formatDateL(`${result.date}T12:00:00+05:30`, locale), time: formatTimeL(result.j.birth), place: result.place, j: result.j };
    printHtml(jathakamReportHtml(person, locale, j, formatDateL(new Date(), locale)));
  }

  const l = result ? localizeJathakam(result.j, locale) : null;
  const nearEdge = result ? result.j.lagnaDegree < 1 || result.j.lagnaDegree > 29 : false;

  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_1.1fr]">
      <form onSubmit={submit} noValidate className="card space-y-4 p-5">
        <BirthFields idPrefix="jk" value={birth} onChange={setBirth} today={today} />
        {error && <Alert tone="error">{error}</Alert>}
        <button type="submit" className="btn-primary w-full">
          <Sparkles className="h-4 w-4" aria-hidden /> {j.calculate}
        </button>
        <Link href="/panchangam/matching" className="flex items-center justify-center gap-1.5 text-sm font-semibold text-saffron hover:underline">
          <HeartHandshake className="h-4 w-4" aria-hidden /> {t.matching.openLink}
        </Link>
      </form>

      <div aria-live="polite">
        {result && l && (
          <section className="card-arch space-y-4 p-6" aria-labelledby="jk-result">
            <div className="text-center">
              <h2 id="jk-result" className="font-heading text-xl font-bold text-vermilion">
                {result.name ? fmt(j.resultFor, { name: result.name }) : j.result}
              </h2>
              <p className="mt-1 text-sm text-sandalwood-soft">
                {fmt(j.born, { date: formatDateL(`${result.date}T12:00:00+05:30`, locale), time: formatTimeL(result.j.birth), place: result.place })}
              </p>
            </div>
            <dl className="grid grid-cols-2 gap-3">
              <Fact label={j.nakshatra} value={l.nakshatra} sub={fmt(j.pada, { n: result.j.pada })} big />
              <Fact label={j.rashi} value={l.rashi} big />
              <Fact label={j.lagna} value={l.lagna} big />
              <Fact label={j.sunRashi} value={l.sunRashi} />
              <Fact label={j.tithi} value={l.tithi} />
              <Fact label={j.vara} value={l.vara} />
              <Fact label={j.yoga} value={l.yoga} />
              <Fact label={j.karana} value={l.karana} />
            </dl>
            <div className="surface p-4 text-center">
              <p className="text-sm font-semibold text-sandalwood">{j.namaAksharalu}</p>
              <p className="mt-2 flex flex-wrap justify-center gap-2">
                {l.namaAksharalu.map((a, i) => (
                  <span
                    key={i}
                    className={cn('badge px-3 py-1 text-base', i === result.j.pada - 1 ? 'bg-linear-to-r from-gold to-saffron text-white' : 'bg-white text-sandalwood')}
                    title={fmt(j.padaAkshara, { n: i + 1 })}
                  >
                    {a}
                  </span>
                ))}
              </p>
              <p className="mt-2 text-xs text-muted">
                {fmt(j.padaAkshara, { n: result.j.pada })}: <strong>{l.padaAkshara}</strong>
              </p>
            </div>
            {nearEdge && <Alert tone="warning">{j.lagnaNearEdge}</Alert>}
            <p className="flex items-start gap-2 text-xs text-muted">
              <Info className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden /> {j.disclaimer}
            </p>
            <div className="flex flex-wrap gap-2">
              <button type="button" className="btn-primary btn-sm" onClick={downloadPdf}>
                <FileDown className="h-4 w-4" aria-hidden /> {j.downloadPdf}
              </button>
              <Link href="/poojas" className="btn-outline btn-sm">
                {j.bookPooja}
              </Link>
            </div>
          </section>
        )}
      </div>
    </div>
  );
}

function Fact({ label, value, sub, big }: { label: string; value: string; sub?: string; big?: boolean }) {
  return (
    <div className={cn('rounded-xl border border-line bg-white/80 p-3', big && 'col-span-2 sm:col-span-1')}>
      <dt className="text-xs font-semibold text-muted">{label}</dt>
      <dd className={cn('font-heading font-bold text-sandalwood', big ? 'text-lg' : 'text-base')}>
        {value}
        {sub && <span className="ml-1 text-sm font-semibold text-gold-deep">· {sub}</span>}
      </dd>
    </div>
  );
}
