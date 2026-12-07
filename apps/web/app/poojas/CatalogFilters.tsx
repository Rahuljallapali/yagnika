'use client';

import { usePathname, useRouter } from 'next/navigation';
import { useEffect, useState, useTransition } from 'react';
import { Search, SlidersHorizontal, X } from 'lucide-react';
import { formatINR } from '@yagnika/shared';
import { Spinner } from '@/components/ui/Feedback';
import { DURATION_BUCKETS, type DurationBucket } from '@/lib/catalog';
import { useI18n } from '@/lib/i18n/client';

interface Current {
  q: string;
  category: string;
  deity: string;
  occasion: string;
  duration: DurationBucket | '';
  max: number | null;
}

export function CatalogFilters({
  categories,
  deities,
  occasions,
  priceMin,
  priceMax,
  current,
}: {
  categories: { slug: string; name: string }[];
  deities: { value: string; label: string }[];
  occasions: { value: string; label: string }[];
  priceMin: number;
  priceMax: number;
  current: Current;
}) {
  const router = useRouter();
  const { t } = useI18n();
  const pathname = usePathname();
  const [pending, startTransition] = useTransition();
  const [q, setQ] = useState(current.q);
  const [max, setMax] = useState<number>(current.max ?? priceMax);
  const [open, setOpen] = useState(false);

  function push(patch: Partial<Record<keyof Current, string | number | null>>) {
    const next: Record<string, string> = {};
    const merged = { ...current, ...patch };
    for (const [k, v] of Object.entries(merged)) {
      if (v === null || v === '' || v === undefined) continue;
      if (k === 'max' && Number(v) >= priceMax) continue;
      next[k] = String(v);
    }
    const qs = new URLSearchParams(next).toString();
    startTransition(() => router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false }));
  }

  // Debounced search box → URL
  const [pushedQ, setPushedQ] = useState(current.q);
  useEffect(() => {
    const value = q.trim();
    if (value === current.q) return;
    const t = window.setTimeout(() => {
      setPushedQ(value);
      push({ q: value });
    }, 350);
    return () => window.clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [q]);

  // Adopt URL changes made elsewhere (back/forward, "Clear filters") without clobbering what the
  // user is typing: our own debounced pushes are recognised and ignored.
  const [seenQ, setSeenQ] = useState(current.q);
  if (current.q !== seenQ) {
    setSeenQ(current.q);
    if (current.q !== pushedQ) setQ(current.q);
  }
  const [seenMax, setSeenMax] = useState(current.max);
  if (current.max !== seenMax) {
    setSeenMax(current.max);
    setMax(current.max ?? priceMax);
  }

  const active = [current.category, current.deity, current.occasion, current.duration, current.max !== null ? 'x' : ''].filter(Boolean).length;

  const select = (id: keyof Current, label: string, options: { value: string; label: string }[]) => (
    <div>
      <label htmlFor={`f-${id}`} className="label">
        {label}
      </label>
      <select id={`f-${id}`} className="input" value={String(current[id] ?? '')} onChange={(e) => push({ [id]: e.target.value })}>
        <option value="">{t.catalog.all}</option>
        {options.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>
    </div>
  );

  return (
    <aside aria-label={t.catalog.filters} className="lg:sticky lg:top-24 lg:self-start">
      <div className="relative">
        <label htmlFor="f-q" className="sr-only">
          {t.catalog.search}
        </label>
        <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-muted" aria-hidden />
        <input
          id="f-q"
          type="search"
          className="input pl-10"
          placeholder={t.catalog.searchPlaceholder}
          value={q}
          onChange={(e) => setQ(e.target.value)}
        />
        {pending && (
          <span className="absolute top-1/2 right-3 -translate-y-1/2 text-saffron">
            <Spinner />
          </span>
        )}
      </div>

      <button type="button" className="btn-outline btn-sm mt-3 w-full lg:hidden" aria-expanded={open} onClick={() => setOpen((v) => !v)}>
        <SlidersHorizontal className="h-4 w-4" aria-hidden /> {t.catalog.filters}{active ? ` (${active})` : ''}
      </button>

      <div className={`${open ? 'block' : 'hidden'} mt-4 space-y-4 rounded-2xl border border-line bg-white/70 p-4 lg:block`}>
        {select(
          'category',
          t.catalog.category,
          categories.map((c) => ({ value: c.slug, label: c.name })),
        )}
        {select(
          'deity',
          t.catalog.deity,
          deities,
        )}
        {select(
          'occasion',
          t.catalog.occasion,
          occasions,
        )}
        <fieldset>
          <legend className="label">{t.catalog.duration}</legend>
          <div className="flex flex-wrap gap-2">
            {DURATION_BUCKETS.map((b) => (
              <button
                key={b.id}
                type="button"
                className="chip"
                aria-pressed={current.duration === b.id}
                onClick={() => push({ duration: current.duration === b.id ? '' : b.id })}
              >
                {t.catalog[b.id]}
              </button>
            ))}
          </div>
        </fieldset>
        {priceMax > priceMin && (
          <div>
            <label htmlFor="f-max" className="label flex justify-between">
              <span>{t.catalog.dakshinaUpTo}</span>
              <span className="text-saffron-dark">{formatINR(max)}</span>
            </label>
            <input
              id="f-max"
              type="range"
              min={priceMin}
              max={priceMax}
              step={100}
              value={max}
              onChange={(e) => setMax(Number(e.target.value))}
              onPointerUp={() => push({ max })}
              onKeyUp={() => push({ max })}
              className="w-full accent-saffron"
            />
            <div className="flex justify-between text-xs text-muted">
              <span>{formatINR(priceMin)}</span>
              <span>{formatINR(priceMax)}</span>
            </div>
          </div>
        )}
        {active > 0 && (
          <button
            type="button"
            className="btn-ghost btn-sm w-full"
            onClick={() => startTransition(() => router.replace(current.q ? `${pathname}?q=${encodeURIComponent(current.q)}` : pathname, { scroll: false }))}
          >
            <X className="h-4 w-4" aria-hidden /> {t.catalog.clear}
          </button>
        )}
      </div>
    </aside>
  );
}
