'use client';

import { useState, type FormEvent } from 'react';
import { BadgePercent, Tag, X } from 'lucide-react';
import { formatINR, localized, type OfferPreview } from '@yagnika/shared';
import { useI18n } from '@/lib/i18n/client';
import { cn } from '@/lib/utils';
import { Alert, Spinner } from '@/components/ui/Feedback';

/**
 * Offer code entry for a checkout, driven by useOfferPreview(): shows the applied / automatic
 * offer with the saving, or a field to type a code.
 */
export function OfferCodeBox({
  idPrefix,
  code,
  preview,
  error,
  busy,
  onApply,
  onRemove,
  className,
}: {
  idPrefix: string;
  code: string | null;
  preview: OfferPreview | null;
  error: string | null;
  busy: boolean;
  onApply: (code: string) => Promise<boolean>;
  onRemove: () => void;
  className?: string;
}) {
  const { locale, t, fmt } = useI18n();
  const O = t.offers;
  const [text, setText] = useState('');
  const title = preview ? localized({ title: preview.title ?? '', translations: preview.translations ?? {} }, 'title', locale) : '';

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (await onApply(text)) setText('');
  }

  return (
    <div className={cn('rounded-2xl border border-dashed border-gold/70 bg-white/70 p-4', className)}>
      {preview && (
        <div className="flex items-start gap-3 rounded-xl bg-green-50 px-3 py-2.5 text-sm text-green-900 ring-1 ring-success/30">
          <BadgePercent className="mt-0.5 h-5 w-5 shrink-0 text-success" aria-hidden />
          <div className="min-w-0 flex-1">
            <p className="font-semibold">{fmt(code ? O.applied : O.appliedAuto, { title })}</p>
            <p className="text-xs">
              {fmt(O.youSave, { amount: formatINR(preview.discount) })}
              {preview.code && (
                <>
                  {' · '}
                  <span className="font-mono font-semibold tracking-wider">{preview.code}</span>
                </>
              )}
            </p>
          </div>
          {code && (
            <button type="button" className="btn-ghost btn-sm !min-h-8 shrink-0 !px-2 text-green-900" onClick={onRemove} aria-label={`${O.remove} ${code}`}>
              <X className="h-4 w-4" aria-hidden /> {O.remove}
            </button>
          )}
        </div>
      )}
      {!code && (
        <form onSubmit={submit} className={cn('flex flex-wrap items-end gap-2', preview && 'mt-3')} noValidate>
          <div className="min-w-40 flex-1">
            <label htmlFor={`${idPrefix}-code`} className="label flex items-center gap-1.5">
              <Tag className="h-4 w-4 text-saffron" aria-hidden /> {preview ? O.haveCode : O.codeLabel}
            </label>
            <input
              id={`${idPrefix}-code`}
              className="input font-mono uppercase tracking-wider"
              value={text}
              maxLength={24}
              autoComplete="off"
              autoCapitalize="characters"
              spellCheck={false}
              placeholder={O.codePlaceholder}
              onChange={(e) => setText(e.target.value.replace(/[^A-Za-z0-9_-]/g, '').toUpperCase())}
              aria-describedby={error ? `${idPrefix}-code-err` : undefined}
              aria-invalid={!!error}
            />
          </div>
          <button type="submit" className="btn-outline" disabled={busy || text.trim().length < 3}>
            {busy ? <Spinner label={O.checking} /> : O.apply}
          </button>
        </form>
      )}
      {error && (
        <Alert tone="error" className="mt-3">
          <span id={`${idPrefix}-code-err`}>{error}</span>
        </Alert>
      )}
    </div>
  );
}
