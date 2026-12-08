import type { ReactNode } from 'react';
import { Logo } from '@/components/brand/Logo';
import { supportEmailText } from '@/components/legal/PolicyPage';
import { getPlatformSettings } from '@/lib/data';
import { getI18n } from '@/lib/i18n/server';
import { cn } from '@/lib/utils';

/**
 * A printable receipt sheet (A4-friendly; site chrome is hidden when printing). The issuer block
 * (legal name, registered address, GSTIN) and support email come from Admin → Platform settings.
 */
export async function ReceiptSheet({ title, code, issued, children, footer }: { title: string; code: string; issued: string; children: ReactNode; footer: string }) {
  const [s, { locale }] = await Promise.all([getPlatformSettings().catch(() => null), getI18n()]);
  const email = supportEmailText(s, locale);
  const legalName = s?.legal_name?.trim();
  const address = s?.business_address?.trim();
  const gstin = s?.gstin?.trim();
  return (
    <article className="receipt mx-auto max-w-3xl rounded-2xl border border-line bg-white px-6 py-7 shadow-sm print:max-w-none print:rounded-none print:border-0 print:px-0 print:py-0 print:shadow-none sm:px-10">
      <header className="flex flex-wrap items-start justify-between gap-4 border-b-2 border-gold pb-4">
        <div>
          <Logo size={44} showTagline />
          {(legalName || address || gstin) && (
            <div className="mt-2 max-w-xs text-[11px] leading-snug text-muted">
              {legalName && <p className="font-semibold text-sandalwood-soft">{legalName}</p>}
              {address && <p className="whitespace-pre-line">{address}</p>}
              {gstin && <p className="font-mono">GSTIN {gstin}</p>}
            </div>
          )}
        </div>
        <div className="text-right">
          <h1 className="text-xl font-bold">{title}</h1>
          <p className="font-mono text-sm font-semibold text-sandalwood">{code}</p>
          <p className="text-xs text-muted">{issued}</p>
        </div>
      </header>
      <div className="mt-5 space-y-5 text-sm">{children}</div>
      <footer className="mt-8 border-t border-dashed border-line pt-3 text-center text-[11px] text-muted">
        {footer.replace('{email}', email)}
      </footer>
    </article>
  );
}

export function ReceiptRows({ rows }: { rows: { label: ReactNode; value: string; strong?: boolean; tone?: 'success' | 'muted' }[] }) {
  return (
    <dl className="space-y-1.5">
      {rows.map((r, i) => (
        <div
          key={i}
          className={cn(
            'flex justify-between gap-4',
            r.strong && 'border-t border-dashed border-line pt-1.5 text-base font-bold text-sandalwood',
            r.tone === 'success' && 'text-success',
            r.tone === 'muted' && 'text-muted',
          )}
        >
          <dt>{r.label}</dt>
          <dd className="font-semibold tabular-nums">{r.value}</dd>
        </div>
      ))}
    </dl>
  );
}

export function ReceiptFacts({ facts }: { facts: [string, ReactNode][] }) {
  return (
    <dl className="grid gap-x-6 gap-y-2 sm:grid-cols-2">
      {facts.map(([k, v]) => (
        <div key={k}>
          <dt className="text-[11px] font-semibold tracking-wide text-gold-deep uppercase">{k}</dt>
          <dd className="text-sandalwood">{v}</dd>
        </div>
      ))}
    </dl>
  );
}
