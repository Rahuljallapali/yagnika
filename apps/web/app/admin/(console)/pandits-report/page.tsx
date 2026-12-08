import type { Metadata } from 'next';
import type { PriestReportRow } from '@yagnika/shared';
import { requireRole } from '@/lib/auth';
import { SectionHeading } from '@/components/brand/Ornament';
import { RangeControls } from '../_ui/RangeControls';
import { resolveRange } from '../_ui/range';
import { PanditReportTable } from './PanditReportTable';

export const metadata: Metadata = { title: 'Pandit report' };

type SP = { range?: string; from?: string; to?: string };

export default async function PanditReportPage({ searchParams }: { searchParams: Promise<SP> }) {
  const sp = await searchParams;
  const { supabase } = await requireRole(['ADMIN'], '/admin/pandits-report');
  const range = resolveRange(sp, 'month');
  const { data, error } = await supabase.rpc('admin_priest_report', { p_from: range.from, p_to: range.to });
  if (error) throw new Error(`Could not load the Pandit report: ${error.message}`);

  return (
    <div>
      <SectionHeading
        as="h1"
        eyebrow="Admin"
        title="Pandit report"
        subtitle="Every Pandit’s work and earnings for the selected dates. Balance is all-time: positive = Yagnika owes the Pandit."
      />
      <RangeControls basePath="/admin/pandits-report" range={range} showBucket={false} />
      <PanditReportTable rows={(data ?? []) as PriestReportRow[]} from={range.from} to={range.to} />
    </div>
  );
}
