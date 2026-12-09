import type { Metadata } from 'next';
import type { PriestBalance, PriestKyc, PriestPayout } from '@yagnika/shared';
import { requireRole } from '@/lib/auth';
import { SectionHeading } from '@/components/brand/Ornament';
import { PayoutsManager, type PayoutRow } from './PayoutsManager';

export const metadata: Metadata = { title: 'Pandit payouts' };

export default async function AdminPayoutsPage({ searchParams }: { searchParams: Promise<{ priest?: string }> }) {
  const sp = await searchParams;
  const { supabase } = await requireRole(['ADMIN'], '/admin/payouts');
  const [{ data: balances, error }, { data: payouts, error: payoutErr }, { data: priests, error: priestErr }, { data: kycs }] = await Promise.all([
    supabase.rpc('admin_priest_balances'),
    supabase
      .from('priest_payouts')
      .select('*, priests(full_name), creator:profiles!priest_payouts_created_by_fkey(full_name, email)')
      .order('paid_at', { ascending: false })
      .limit(300),
    supabase.from('priests').select('id, full_name, base_city').order('full_name').limit(1000),
    supabase.from('priest_kyc').select('*').limit(1000),
  ]);
  if (error) throw new Error(`Could not load balances: ${error.message}`);
  if (payoutErr) throw new Error(`Could not load payouts: ${payoutErr.message}`);
  if (priestErr) throw new Error(`Could not load Pandits: ${priestErr.message}`);

  return (
    <div>
      <SectionHeading
        as="h1"
        eyebrow="Admin"
        title="Pandit payouts"
        subtitle="What each Pandit has earned, the cash they collected, and every settlement between Yagnika and the Pandit."
      />
      <PayoutsManager
        balances={(balances ?? []) as PriestBalance[]}
        payouts={(payouts ?? []) as unknown as (PriestPayout & PayoutRow)[]}
        priests={(priests ?? []) as { id: string; full_name: string; base_city: string }[]}
        kycs={(kycs ?? []) as PriestKyc[]}
        recordFor={sp.priest && /^[0-9a-f-]{36}$/i.test(sp.priest) ? sp.priest : null}
      />
    </div>
  );
}
