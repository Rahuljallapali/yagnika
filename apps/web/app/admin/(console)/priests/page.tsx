import type { Metadata } from 'next';
import Link from 'next/link';
import { ArrowRight } from 'lucide-react';
import type { Priest } from '@yagnika/shared';
import { requireRole } from '@/lib/auth';
import { SectionHeading } from '@/components/brand/Ornament';
import { PriestQueue, type AdminPriest } from './PriestQueue';

export const metadata: Metadata = { title: 'Pandits' };

type SP = { status?: string; paid?: string; q?: string; doc?: string; kyc?: string; id?: string };

export default async function AdminPriestsPage({ searchParams }: { searchParams: Promise<SP> }) {
  const sp = await searchParams;
  const { supabase } = await requireRole(['ADMIN'], '/admin/priests');
  const byId = sp.id && /^[0-9a-f-]{36}$/i.test(sp.id) ? sp.id : null;
  // A direct link to one Pandit shows them whatever their status.
  const status = sp.status === undefined ? (byId ? '' : 'PENDING') : sp.status;

  let query = supabase.from('priests').select(`*, profiles!priests_id_fkey(email, avatar_url, is_blocked), priest_kyc${sp.kyc === 'yes' ? '!inner' : ''}(*)`).order('updated_at', { ascending: false }).limit(300);
  if (byId) query = query.eq('id', byId);
  if (status && ['PENDING', 'APPROVED', 'REJECTED', 'SUSPENDED'].includes(status)) query = query.eq('verification_status', status);
  if (sp.paid === 'yes') query = query.eq('is_verified_paid', true);
  if (sp.paid === 'no') query = query.eq('is_verified_paid', false);
  if (sp.doc === 'yes') query = query.not('id_proof_path', 'is', null);
  if (sp.doc === 'no') query = query.is('id_proof_path', null);
  if (sp.kyc === 'no') query = query.is('priest_kyc', null);
  const q = (sp.q ?? '').trim().replace(/[%,()]/g, ' ');
  if (q) query = query.or(`full_name.ilike.%${q}%,base_city.ilike.%${q}%,phone.ilike.%${q}%`);

  const { data, error } = await query;
  if (error) throw new Error(`Could not load Pandits: ${error.message}`);

  return (
    <div>
      <div className="flex flex-wrap items-end justify-between gap-3">
        <SectionHeading
          as="h1"
          eyebrow="Admin"
          title="Pandits"
          subtitle="Review ID proofs, KYC and credentials, approve or reject with notes, and suspend or reinstate active Pandits. Click a name for their full history."
        />
        <Link href="/admin/pandits-report" className="btn-outline btn-sm">
          Pandit report <ArrowRight className="h-4 w-4" aria-hidden />
        </Link>
      </div>

      <form method="get" className="card mt-6 grid gap-3 p-4 sm:grid-cols-[1fr_auto_auto_auto_auto_auto] sm:items-end">
        <div>
          <label htmlFor="q" className="label">
            Search
          </label>
          <input id="q" name="q" defaultValue={sp.q ?? ''} className="input" placeholder="Name, city or phone" />
        </div>
        <div>
          <label htmlFor="status" className="label">
            Status
          </label>
          <select id="status" name="status" defaultValue={status} className="input">
            <option value="">All</option>
            <option value="PENDING">Pending</option>
            <option value="APPROVED">Approved</option>
            <option value="REJECTED">Rejected</option>
            <option value="SUSPENDED">Suspended</option>
          </select>
        </div>
        <div>
          <label htmlFor="paid" className="label">
            Fee
          </label>
          <select id="paid" name="paid" defaultValue={sp.paid ?? ''} className="input">
            <option value="">Any</option>
            <option value="yes">Paid</option>
            <option value="no">Unpaid</option>
          </select>
        </div>
        <div>
          <label htmlFor="doc" className="label">
            ID proof
          </label>
          <select id="doc" name="doc" defaultValue={sp.doc ?? ''} className="input">
            <option value="">Any</option>
            <option value="yes">Uploaded</option>
            <option value="no">Missing</option>
          </select>
        </div>
        <div>
          <label htmlFor="kyc" className="label">
            KYC
          </label>
          <select id="kyc" name="kyc" defaultValue={sp.kyc ?? ''} className="input">
            <option value="">Any</option>
            <option value="yes">Complete</option>
            <option value="no">Missing</option>
          </select>
        </div>
        <button type="submit" className="btn-primary">
          Apply
        </button>
      </form>

      <PriestQueue priests={(data ?? []) as (Priest & AdminPriest)[]} />
    </div>
  );
}
