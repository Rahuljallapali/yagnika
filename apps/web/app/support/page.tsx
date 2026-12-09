import type { Metadata } from 'next';
import Link from 'next/link';
import { ChevronRight, MessageSquare } from 'lucide-react';
import { localized, type SupportThread, type Translations } from '@yagnika/shared';
import { requireRole } from '@/lib/auth';
import { getHelpline } from '@/lib/data';
import { getI18n } from '@/lib/i18n/server';
import { formatDateL, timeAgoL } from '@/lib/i18n/format';
import { SectionHeading } from '@/components/brand/Ornament';
import { Helpline } from '@/components/layout/Helpline';
import { NewConversation, type AboutOption } from './NewConversation';

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getI18n();
  return { title: t.support.title };
}

type PoojaRef = { name: string; translations: Translations | null } | null;

/** Help & support for devotees and Pandits: their conversations with the Yagnika team. */
export default async function SupportPage({ searchParams }: { searchParams: Promise<{ booking?: string; order?: string }> }) {
  const sp = await searchParams;
  const { supabase, user } = await requireRole(['USER', 'PRIEST'], '/support');
  const [{ locale, t, fmt }, { data: threadRows }, { data: bookingRows }, { data: orderRows }] = await Promise.all([
    getI18n(),
    supabase.from('support_threads').select('*').eq('user_id', user.id).order('last_message_at', { ascending: false }).limit(100),
    supabase
      .from('bookings')
      .select('id, booking_code, scheduled_start, poojas(name, translations)')
      .or(`user_id.eq.${user.id},priest_id.eq.${user.id}`)
      .order('scheduled_start', { ascending: false })
      .limit(30),
    supabase.from('samagri_orders').select('id, order_code, created_at').eq('user_id', user.id).order('created_at', { ascending: false }).limit(20),
  ]);
  const helpline = await getHelpline(locale);
  const S = t.support;
  const threads = (threadRows ?? []) as SupportThread[];
  const bookings = (bookingRows ?? []) as unknown as { id: string; booking_code: string; scheduled_start: string; poojas: PoojaRef }[];
  const orders = (orderRows ?? []) as { id: string; order_code: string; created_at: string }[];
  const options: AboutOption[] = [
    ...bookings.map((b) => ({
      value: `b:${b.id}`,
      label: `${fmt(S.bookingOption, { code: b.booking_code, name: b.poojas ? localized(b.poojas, 'name', locale) : t.history.retiredPooja })} · ${formatDateL(b.scheduled_start, locale)}`,
      subject: fmt(S.subjectBooking, { code: b.booking_code }),
    })),
    ...orders.map((o) => ({ value: `o:${o.id}`, label: fmt(S.orderOption, { code: o.order_code }), subject: fmt(S.subjectOrder, { code: o.order_code }) })),
  ];
  const initialAbout = sp.booking && options.some((o) => o.value === `b:${sp.booking}`) ? `b:${sp.booking}` : sp.order && options.some((o) => o.value === `o:${sp.order}`) ? `o:${sp.order}` : '';
  const code = (id: string | null, kind: 'b' | 'o') => (id ? (kind === 'b' ? bookings.find((b) => b.id === id)?.booking_code : orders.find((o) => o.id === id)?.order_code) : undefined);

  return (
    <div className="mx-auto max-w-3xl px-4 py-10 sm:px-6">
      <SectionHeading as="h1" eyebrow={S.eyebrow} title={S.title} subtitle={S.subtitle} />
      <div className="mt-6">
        <NewConversation options={options} initialAbout={initialAbout} startOpen={!!initialAbout || threads.length === 0} />
      </div>

      <section className="mt-8" aria-label={S.title}>
        {threads.length === 0 ? (
          <p className="card px-5 py-6 text-center text-sm text-muted">{S.empty}</p>
        ) : (
          <ul className="card divide-y divide-line overflow-hidden" data-testid="support-list">
            {threads.map((th) => {
              const unread = th.last_message_by === 'ADMIN' && new Date(th.user_last_read_at) < new Date(th.last_message_at);
              const linked = th.booking_id ? fmt(S.linkedBooking, { code: code(th.booking_id, 'b') ?? '' }) : th.samagri_order_id ? fmt(S.linkedOrder, { code: code(th.samagri_order_id, 'o') ?? '' }) : null;
              return (
                <li key={th.id}>
                  <Link href={`/support/${th.id}`} className="flex items-center gap-3 px-4 py-3.5 hover:bg-sand/40">
                    <span className="relative">
                      <MessageSquare className="h-5 w-5 text-saffron" aria-hidden />
                      {unread && <span className="absolute -top-1 -right-1 h-2.5 w-2.5 rounded-full bg-vermilion ring-2 ring-white" aria-hidden />}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className={unread ? 'block truncate font-bold text-sandalwood' : 'block truncate font-semibold text-sandalwood'}>{th.subject}</span>
                      <span className="block text-xs text-muted">
                        {fmt(S.lastMessage, { ago: timeAgoL(th.last_message_at, locale) })}
                        {linked ? ` · ${linked}` : ''}
                      </span>
                    </span>
                    {unread && <span className="badge bg-vermilion text-white">{S.newReply}</span>}
                    <span className={th.status === 'OPEN' ? 'badge bg-sand text-gold-deep' : 'badge bg-white text-muted ring-1 ring-line'}>{th.status === 'OPEN' ? S.open : S.closed}</span>
                    <ChevronRight className="h-4 w-4 text-muted" aria-hidden />
                  </Link>
                </li>
              );
            })}
          </ul>
        )}
      </section>
      <Helpline info={helpline} variant="inline" className="mt-8" />
    </div>
  );
}
