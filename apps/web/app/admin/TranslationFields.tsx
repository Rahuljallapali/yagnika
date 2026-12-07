'use client';

import { useState } from 'react';
import { LOCALE_LABELS, LOCALE_TAGS, type Translations } from '@yagnika/shared';
import { cn } from '@/lib/utils';

export const TRANSLATED_LOCALES = ['te', 'hi'] as const;
export type TranslatedLocale = (typeof TRANSLATED_LOCALES)[number];

export interface TranslationFieldSpec {
  key: string;
  label: string;
  multiline?: boolean;
  /** Stored as a string[]; edited as a comma-separated list */
  list?: boolean;
}

/** Editable form of a row's `translations` jsonb: every field as a string, per language. */
export type TranslationDraft = Record<TranslatedLocale, Record<string, string>>;

export function toTranslationDraft(tr: Translations | null | undefined, fields: TranslationFieldSpec[]): TranslationDraft {
  const out = { te: {}, hi: {} } as TranslationDraft;
  for (const l of TRANSLATED_LOCALES) {
    for (const f of fields) {
      const v = tr?.[l]?.[f.key];
      out[l][f.key] = Array.isArray(v) ? v.join(', ') : typeof v === 'string' ? v : '';
    }
  }
  return out;
}

/**
 * Builds the jsonb to save. Keys this editor doesn't know about are preserved; empty fields are
 * removed so the English column is used as the fallback.
 */
export function fromTranslationDraft(existing: Translations | null | undefined, draft: TranslationDraft, fields: TranslationFieldSpec[]): Translations {
  const out: Record<string, Record<string, unknown>> = JSON.parse(JSON.stringify(existing ?? {}));
  for (const l of TRANSLATED_LOCALES) {
    const lang: Record<string, unknown> = { ...(out[l] ?? {}) };
    for (const f of fields) {
      const raw = (draft[l][f.key] ?? '').trim();
      if (!raw) delete lang[f.key];
      else
        lang[f.key] = f.list
          ? raw
              .split(',')
              .map((s) => s.trim())
              .filter(Boolean)
          : raw;
    }
    if (Object.keys(lang).length) out[l] = lang;
    else delete out[l];
  }
  return out as Translations;
}

/** Count of filled translation fields per language, for table badges. */
export function translationCoverage(tr: Translations | null | undefined, fields: TranslationFieldSpec[]) {
  return TRANSLATED_LOCALES.map((l) => ({
    locale: l,
    filled: fields.filter((f) => {
      const v = tr?.[l]?.[f.key];
      return Array.isArray(v) ? v.length > 0 : typeof v === 'string' && v.trim() !== '';
    }).length,
    total: fields.length,
  }));
}

export function CoverageBadges({ tr, fields }: { tr: Translations | null | undefined; fields: TranslationFieldSpec[] }) {
  return (
    <span className="inline-flex gap-1">
      {translationCoverage(tr, fields).map((c) => (
        <span
          key={c.locale}
          title={`${LOCALE_LABELS[c.locale].english}: ${c.filled}/${c.total}`}
          className={cn(
            'badge',
            c.filled === c.total ? 'bg-green-50 text-success ring-1 ring-success/30' : c.filled ? 'bg-sand text-gold-deep' : 'bg-stone-100 text-muted',
          )}
        >
          {LOCALE_LABELS[c.locale].short} {c.filled}/{c.total}
        </span>
      ))}
    </span>
  );
}

/** Telugu / Hindi translation inputs with a language tab switcher (admin only, English chrome). */
export function TranslationFields({
  idPrefix,
  fields,
  value,
  onChange,
}: {
  idPrefix: string;
  fields: TranslationFieldSpec[];
  value: TranslationDraft;
  onChange: (next: TranslationDraft) => void;
}) {
  const [tab, setTab] = useState<TranslatedLocale>('te');
  return (
    <fieldset className="rounded-2xl border border-line bg-sand/40 p-4">
      <legend className="px-1 text-sm font-bold text-sandalwood">Translations</legend>
      <p className="text-xs text-muted">Leave a field empty to show the English text in that language.</p>
      <div role="tablist" aria-label="Translation language" className="mt-3 inline-flex gap-1 rounded-full bg-white p-1">
        {TRANSLATED_LOCALES.map((l) => (
          <button
            key={l}
            type="button"
            role="tab"
            aria-selected={tab === l}
            onClick={() => setTab(l)}
            className={cn('rounded-full px-3 py-1 text-sm font-semibold', tab === l ? 'bg-saffron text-white' : 'text-sandalwood-soft hover:bg-sand')}
          >
            {LOCALE_LABELS[l].english} · <span lang={LOCALE_TAGS[l]}>{LOCALE_LABELS[l].native}</span>
          </button>
        ))}
      </div>
      <div className="mt-3 grid gap-3 sm:grid-cols-2" lang={LOCALE_TAGS[tab]}>
        {fields.map((f) => {
          const id = `${idPrefix}-${tab}-${f.key}`;
          const v = value[tab][f.key] ?? '';
          const set = (next: string) => onChange({ ...value, [tab]: { ...value[tab], [f.key]: next } });
          return (
            <div key={f.key} className={cn(f.multiline && 'sm:col-span-2')}>
              <label htmlFor={id} className="label" lang="en">
                {f.label} ({LOCALE_LABELS[tab].english}){f.list ? ' — comma-separated' : ''}
              </label>
              {f.multiline ? (
                <textarea id={id} rows={3} className="input" value={v} onChange={(e) => set(e.target.value)} />
              ) : (
                <input id={id} className="input" value={v} onChange={(e) => set(e.target.value)} />
              )}
            </div>
          );
        })}
      </div>
    </fieldset>
  );
}
