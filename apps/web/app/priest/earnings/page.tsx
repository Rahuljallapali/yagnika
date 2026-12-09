import type { Metadata } from 'next';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { ArrowDownLeft, ArrowRight, ArrowUpRight, Info } from 'lucide-react';
import { formatINR, type PriestBalance, type PriestPayout } from '@yagnika/shared';
import { getMyPriest, requireRole } from '@/lib/auth';
import { getI18n } from '@/lib/i18n/server';
import { formatDateL, formatDateTimeL } from '@/lib/i18n/format';
import { priestStage, priestStagePath } from '@/lib/roles';
import { cn } from '@/lib/utils';
import { SectionHeading } from '@/components/brand/Ornament';

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getI18n();
  return { title: t.meta.earnings };
}

export default async function PriestEarningsPage() {
  const { supabase, user } = await requireRole(['PRIEST'], '/priest/earnings');
  const priest = await getMyPriest();
  const stage = priestStage(priest);
  // Active Pandits, and suspended ones (read-only), can see what they earned and were paid.
  if (stage !== 'ACTIVE' && stage !== 'SUSPENDED') redirect(priestStagePath(stage));

  const [{ locale, t, fmt }, { data: balanceRows, error }, { data: payoutRows, error: payoutErr }] = await Promise.all([
    getI18n(),
    supabase.rpc('my_priest_balance'),
    supabase.from('priest_payouts').select('*').eq('priest_id', user.id).order('paid_at', { ascending: false }).limit(200),
  ]);
  if (error) throw new Error(`Could not load your balance: ${error.message}`);
  if (payoutErr) throw new Error(`Could not load your payouts: ${payoutErr.message}`);
  const E = t.earnings;
  const b = ((balanceRows ?? []) as PriestBalance[])[0] ?? {
    priest_id: user.id,
    full_name: priest?.full_name ?? '',
    completed_bookings: 0,
    earned: 0,
    cash_collected: 0,
    paid_to_priest: 0,
    received_from_priest: 0,
    balance: 0,
    last_payout_at: null,
  };
  const payouts = (payoutRows ?? []) as PriestPayout[];

  const tiles = [
    { label: E.completed, value: String(b.completed_bookings), hint: null },
    { label: E.earned, value: formatINR(b.earned), hint: E.earnedHint },
    { label: E.cash, value: `− ${formatINR(b.cash_collected)}`, hint: E.cashHint },
    { label: E.paidToYou, value: `− ${formatINR(b.paid_to_priest)}`, hint: E.paidToYouHint },
    { label: E.paidByYou, value: `+ ${formatINR(b.received_from_priest)}`, hint: E.paidByYouHint },
  ];

  return (
    <div className="mx-auto max-w-5xl px-4 py-10 sm:px-6">
      <SectionHeading as="h1" eyebrow={E.eyebrow} title={E.title} subtitle={E.subtitle} />
      <p className="mt-4 max-w-3xl rounded-xl border border-gold/50 bg-sand/60 px-4 py-3 text-sm text-sandalwood-soft">{t.commission.earningsNote}</p>

      <section aria-labelledby="bal-h" className="mt-8 grid gap-6 lg:grid-cols-[1fr_340px]">
        <dl className="grid grid-cols-2 gap-3 sm:grid-cols-3">
          {tiles.map((s) => (
            <div key={s.label} className="card px-4 py-3">
              <dt className="text-xs font-semibold text-muted">{s.label}</dt>
              <dd className="mt-1 font-heading text-xl font-bold text-sandalwood">{s.value}</dd>
              {s.hint && <dd className="text-[11px] leading-snug text-muted">{s.hint}</dd>}
            </div>
          ))}
        </dl>
        <div
          className={cn(
            'card-arch flex flex-col justify-center px-5 pt-7 pb-5',
            b.balance > 0 ? 'border-success/40' : b.balance < 0 ? 'border-danger/40' : '',
          )}
        >
          <h2 id="bal-h" className="eyebrow">
            {E.balance}
          </h2>
          <p className={cn('mt-1 font-heading text-3xl font-bold', b.balance > 0 ? 'text-success' : b.balance < 0 ? 'text-danger' : 'text-sandalwood')}>
            {b.balance < 0 ? `− ${formatINR(-b.balance)}` : formatINR(b.balance)}
          </p>
          <p className="mt-1 text-sm font-semibold text-sandalwood">
            {b.balance > 0 ? fmt(E.owedToYou, { amount: formatINR(b.balance) }) : b.balance < 0 ? fmt(E.youOwe, { amount: formatINR(-b.balance) }) : E.settled}
          </p>
          {b.last_payout_at && <p className="mt-1 text-xs text-muted">{fmt(E.lastPayout, { date: formatDateL(b.last_payout_at, locale) })}</p>}
        </div>
      </section>

      <div className="mt-4 flex gap-3 rounded-xl border border-gold/40 bg-sand/60 px-4 py-3 text-sm text-sandalwood">
        <Info className="mt-0.5 h-4 w-4 shrink-0 text-gold-deep" aria-hidden />
        <div className="space-y-1">
          <p className="font-semibold">{E.formula}</p>
          <p>{E.explainPositive}</p>
          <p>{E.explainNegative}</p>
        </div>
      </div>

      <section aria-labelledby="hist-h" className="mt-10">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 id="hist-h" className="text-xl font-bold">
            {E.history}
          </h2>
          {stage === 'ACTIVE' && (
            <Link href="/priest/jobs" className="btn-ghost btn-sm">
              {E.jobsLink} <ArrowRight className="h-4 w-4" aria-hidden />
            </Link>
          )}
        </div>
        {payouts.length === 0 ? (
          <p className="mt-4 rounded-2xl border border-dashed border-line bg-white/60 px-4 py-6 text-center text-sm text-muted">{E.empty}</p>
        ) : (
          <div className="card mt-4 overflow-x-auto">
            <table className="w-full min-w-[560px] text-left text-sm">
              <thead className="bg-sand/60 text-xs tracking-wider text-gold-deep uppercase">
                <tr>
                  <th className="px-4 py-3">{E.date}</th>
                  <th className="px-4 py-3">{E.type}</th>
                  <th className="px-4 py-3">{E.method}</th>
                  <th className="px-4 py-3">{E.reference}</th>
                  <th className="px-4 py-3 text-right">{E.amount}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {payouts.map((p) => {
                  const toMe = p.direction === 'TO_PRIEST';
                  return (
                    <tr key={p.id}>
                      <td className="px-4 py-2.5 whitespace-nowrap">{formatDateTimeL(p.paid_at, locale)}</td>
                      <td className="px-4 py-2.5">
                        <span className={cn('inline-flex items-center gap-1 font-semibold', toMe ? 'text-success' : 'text-saffron-dark')}>
                          {toMe ? <ArrowDownLeft className="h-4 w-4" aria-hidden /> : <ArrowUpRight className="h-4 w-4" aria-hidden />}
                          {toMe ? E.toPriest : E.fromPriest}
                        </span>
                        {p.note && <span className="block text-xs text-muted">{p.note}</span>}
                      </td>
                      <td className="px-4 py-2.5">{E.methods[p.method] ?? p.method}</td>
                      <td className="px-4 py-2.5 font-mono text-xs text-muted">{p.reference ?? '—'}</td>
                      <td className={cn('px-4 py-2.5 text-right font-semibold', toMe ? 'text-success' : 'text-saffron-dark')}>{formatINR(p.amount)}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
        <p className="mt-3 text-xs text-muted">{E.help}</p>
      </section>
    </div>
  );
}
