import type { Metadata } from 'next';
import Link from 'next/link';
import { ArrowRight } from 'lucide-react';
import type { BusinessReportRow, PoojaReportRow } from '@yagnika/shared';
import { requireRole } from '@/lib/auth';
import { SectionHeading } from '@/components/brand/Ornament';
import { RangeControls } from '../_ui/RangeControls';
import { resolveRange } from '../_ui/range';
import { ReportsView } from './ReportsView';

export const metadata: Metadata = { title: 'Reports' };

type SP = { range?: string; from?: string; to?: string; bucket?: string };

export default async function AdminReportsPage({ searchParams }: { searchParams: Promise<SP> }) {
  const sp = await searchParams;
  const { supabase } = await requireRole(['ADMIN'], '/admin/reports');
  const range = resolveRange(sp, 'month');
  const [{ data: rows, error }, { data: prev, error: prevErr }, { data: poojas, error: poojaErr }] = await Promise.all([
    supabase.rpc('admin_business_report', { p_from: range.from, p_to: range.to, p_bucket: range.bucket }),
    supabase.rpc('admin_business_report', { p_from: range.prevFrom, p_to: range.prevTo, p_bucket: 'month' }),
    supabase.rpc('admin_pooja_report', { p_from: range.from, p_to: range.to }),
  ]);
  if (error || prevErr || poojaErr) throw new Error(`Could not load the report: ${(error ?? prevErr ?? poojaErr)?.message}`);

  return (
    <div>
      <div className="flex flex-wrap items-end justify-between gap-3">
        <SectionHeading as="h1" eyebrow="Admin" title="Reports" subtitle="Bookings and Yagnika’s earnings over time, and how each pooja is doing." />
        <Link href={`/admin/pandits-report?range=${range.preset}${range.preset === 'custom' ? `&from=${range.from}&to=${range.to}` : ''}`} className="btn-outline btn-sm">
          Pandit report <ArrowRight className="h-4 w-4" aria-hidden />
        </Link>
      </div>
      <RangeControls basePath="/admin/reports" range={range} />
      <ReportsView
        range={range}
        rows={(rows ?? []) as BusinessReportRow[]}
        previous={(prev ?? []) as BusinessReportRow[]}
        poojas={(poojas ?? []) as PoojaReportRow[]}
      />
    </div>
  );
}
