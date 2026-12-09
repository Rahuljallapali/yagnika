import type { Metadata } from 'next';
import { requireRole } from '@/lib/auth';
import { SectionHeading } from '@/components/brand/Ornament';
import { UpiVerifyList, type UpiRow } from './UpiVerifyList';

export const metadata: Metadata = { title: 'UPI payments to verify' };

const SELECT =
  '*, customer:profiles!payments_user_id_fkey(id, full_name, email, phone), verifier:profiles!payments_verified_by_fkey(full_name, email), bookings(id, booking_code), samagri_orders(id, order_code)';

export default async function AdminUpiPaymentsPage() {
  const { supabase } = await requireRole(['ADMIN'], '/admin/payments/upi');
  const [{ data: pending, error }, { data: done, error: doneErr }, { data: settings }] = await Promise.all([
    supabase.from('payments').select(SELECT).eq('method', 'UPI_MANUAL').eq('status', 'CREATED').order('submitted_at', { ascending: true }).limit(200),
    supabase.from('payments').select(SELECT).eq('method', 'UPI_MANUAL').neq('status', 'CREATED').order('verified_at', { ascending: false, nullsFirst: false }).limit(60),
    supabase.from('platform_settings').select('upi_enabled, upi_id, upi_payee_name').eq('id', 1).maybeSingle(),
  ]);
  if (error) throw new Error(`Could not load UPI payments: ${error.message}`);
  if (doneErr) throw new Error(`Could not load UPI history: ${doneErr.message}`);
  const s = settings as { upi_enabled: boolean; upi_id: string | null; upi_payee_name: string | null } | null;

  return (
    <div>
      <SectionHeading
        as="h1"
        eyebrow="Admin"
        title="UPI payments to verify"
        subtitle={`Customers paid ${s?.upi_id ?? 'the UPI ID'}${s?.upi_payee_name ? ` (${s.upi_payee_name})` : ''} and entered the UTR. Check each one in your UPI / bank app, then confirm or reject.`}
      />
      {!s?.upi_enabled && <p className="mt-4 rounded-xl bg-sand/70 px-4 py-2.5 text-sm text-sandalwood-soft">Pay by UPI is switched off in Platform settings — customers don’t see it, but anything already submitted is listed here.</p>}
      <UpiVerifyList pending={(pending ?? []) as unknown as UpiRow[]} history={(done ?? []) as unknown as UpiRow[]} />
    </div>
  );
}
