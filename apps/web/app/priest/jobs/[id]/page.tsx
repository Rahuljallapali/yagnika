import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ChevronLeft } from 'lucide-react';
import { groupSamagri } from '@yagnika/shared';
import { requireActivePriest } from '@/lib/auth';
import { getPoojaSamagri } from '@/lib/data';
import type { BookingWithPooja } from '@/components/booking/BookingListItem';
import { JobDetail } from './JobDetail';

export const metadata: Metadata = { title: 'Job details' };

export default async function JobPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { supabase, user } = await requireActivePriest(`/priest/jobs/${id}`);
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const { data } = await supabase.from('bookings').select('*, poojas(name, slug, deity)').eq('id', id).eq('priest_id', user.id).maybeSingle();
  if (!data) notFound();
  const booking = data as BookingWithPooja;
  const groups = groupSamagri(await getPoojaSamagri(booking.pooja_id));

  return (
    <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
      <Link href="/priest/jobs" className="inline-flex items-center gap-1 text-sm font-semibold text-sandalwood-soft hover:text-saffron">
        <ChevronLeft className="h-4 w-4" aria-hidden /> My jobs
      </Link>
      <JobDetail meId={user.id} initialBooking={booking} samagriGroups={groups} />
    </div>
  );
}
