'use client';

import { Ban } from 'lucide-react';
import { useI18n } from '@/lib/i18n/client';
import { cn } from '@/lib/utils';

/** Shown to a blocked account instead of letting it run into ACCOUNT_BLOCKED errors. */
export function BlockedNotice({ reason, compact, className }: { reason: string | null; compact?: boolean; className?: string }) {
  const { t, fmt } = useI18n();
  const A = t.account;
  if (compact) {
    return (
      <div role="status" className={cn('border-b border-danger/30 bg-red-50 text-red-900', className)}>
        <p className="mx-auto flex max-w-6xl items-start gap-2 px-4 py-2.5 text-sm sm:px-6">
          <Ban className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
          <span>
            <strong className="font-semibold">{A.blockedTitle}.</strong> {A.blockedText}
            {reason ? ` ${fmt(A.blockedReason, { reason })}` : ''}
          </span>
        </p>
      </div>
    );
  }
  return (
    <section className={cn('card-arch mx-auto max-w-xl px-6 pt-8 pb-6 text-center', className)} aria-labelledby="blocked-h">
      <Ban className="mx-auto h-12 w-12 text-danger" aria-hidden />
      <h1 id="blocked-h" className="mt-3 text-2xl font-bold">
        {A.blockedTitle}
      </h1>
      <p className="mx-auto mt-2 max-w-md text-sandalwood-soft">{A.blockedText}</p>
      {reason && <p className="mx-auto mt-4 max-w-md rounded-xl border border-danger/30 bg-red-50 px-4 py-3 text-sm text-red-900">{fmt(A.blockedReason, { reason })}</p>}
    </section>
  );
}
