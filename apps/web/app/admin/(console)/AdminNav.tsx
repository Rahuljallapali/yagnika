'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  BadgePercent,
  BookOpenCheck,
  Boxes,
  Bug,
  CalendarCheck,
  ClipboardList,
  History,
  LifeBuoy,
  LineChart,
  LayoutDashboard,
  ListChecks,
  MapPinOff,
  MessageSquareWarning,
  Package,
  QrCode,
  ReceiptIndianRupee,
  ScrollText,
  Settings,
  ShieldCheck,
  ShieldAlert,
  UserCheck,
  Users,
  Wallet,
} from 'lucide-react';
import { cn } from '@/lib/utils';

const GROUPS = [
  {
    label: 'Operations',
    links: [
      { href: '/admin', label: 'Dashboard', Icon: LayoutDashboard },
      { href: '/admin/bookings', label: 'Bookings', Icon: CalendarCheck },
      { href: '/admin/orders', label: 'Samagri orders', Icon: Package },
      { href: '/admin/stock', label: 'Stock', Icon: Boxes },
      { href: '/admin/support', label: 'Support inbox', Icon: LifeBuoy },
    ],
  },
  {
    label: 'People',
    links: [
      { href: '/admin/priests', label: 'Pandits', Icon: UserCheck },
      { href: '/admin/waitlist', label: 'Waiting for a Pandit', Icon: MapPinOff },
      { href: '/admin/users', label: 'Users', Icon: Users },
      { href: '/admin/reviews', label: 'Reviews', Icon: MessageSquareWarning },
    ],
  },
  {
    label: 'Money',
    links: [
      { href: '/admin/reports', label: 'Reports', Icon: LineChart },
      { href: '/admin/pandits-report', label: 'Pandit report', Icon: ClipboardList },
      { href: '/admin/payouts', label: 'Pandit payouts', Icon: Wallet, full: true },
      { href: '/admin/offers', label: 'Offers & coupons', Icon: BadgePercent, full: true },
      { href: '/admin/payments/upi', label: 'UPI to verify', Icon: QrCode, full: true },
      { href: '/admin/transactions', label: 'Transactions', Icon: ReceiptIndianRupee },
    ],
  },
  {
    label: 'Catalogue & settings',
    links: [
      { href: '/admin/poojas', label: 'Poojas & categories', Icon: BookOpenCheck, full: true },
      { href: '/admin/samagri', label: 'Samagri', Icon: ListChecks, full: true },
      { href: '/admin/stotras', label: 'Stotras & mantras', Icon: ScrollText },
      { href: '/admin/settings', label: 'Platform settings', Icon: Settings, full: true },
      { href: '/admin/activity', label: 'Activity log', Icon: History },
      { href: '/admin/errors', label: 'Errors', Icon: Bug },
      { href: '/admin/security', label: 'Security', Icon: ShieldCheck },
    ],
  },
];

/** Sidebar; secured = this session passed the authenticator step (aal2). */
export function AdminNav({ secured, full = true, supportUnread = 0, upiPending = 0 }: { secured: boolean; full?: boolean; supportUnread?: number; upiPending?: number }) {
  const pathname = usePathname();
  return (
    <nav aria-label="Admin" className="lg:sticky lg:top-24 lg:self-start">
      <p className="eyebrow mb-2 hidden lg:block">Admin console</p>
      <Link
        href="/admin/security"
        className={cn(
          'mb-3 inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold',
          secured ? 'bg-success/10 text-success' : 'bg-sand text-muted hover:text-sandalwood',
        )}
        title={secured ? 'This session passed the authenticator-app step' : 'This session did not use the authenticator app'}
      >
        {secured ? <ShieldCheck className="h-3.5 w-3.5" aria-hidden /> : <ShieldAlert className="h-3.5 w-3.5" aria-hidden />}
        {secured ? 'Signed in with authenticator ✓' : 'Authenticator not used'}
      </Link>
      <ul className="scrollbar-none -mx-4 flex gap-2 overflow-x-auto px-4 pb-1 lg:mx-0 lg:flex-col lg:gap-1 lg:px-0">
        {GROUPS.map((g, gi) => (
          <li key={g.label} className="contents">
            <p className={cn('hidden px-3.5 text-[10px] font-bold tracking-widest text-muted uppercase lg:block', gi > 0 && 'mt-3')}>{g.label}</p>
            <ul className="contents">
              {g.links
                .filter((l) => full || !('full' in l && l.full))
                .map(({ href, label, Icon }) => {
                const active = href === '/admin' ? pathname === href : pathname === href || pathname.startsWith(`${href}/`);
                return (
                  <li key={href} className="shrink-0">
                    <Link
                      href={href}
                      aria-current={active ? 'page' : undefined}
                      className={cn(
                        'flex items-center gap-2.5 rounded-full px-3.5 py-2 text-sm font-semibold transition lg:rounded-xl',
                        active ? 'bg-saffron text-white shadow' : 'text-sandalwood-soft hover:bg-sand hover:text-sandalwood',
                      )}
                    >
                      <Icon className="h-4 w-4" aria-hidden /> {label}
                      {href === '/admin/payments/upi' && upiPending > 0 && (
                        <span className={cn('ml-auto rounded-full px-1.5 text-[11px] font-bold', active ? 'bg-white text-saffron' : 'bg-vermilion text-white')} aria-label={`(${upiPending} to verify)`}>
                          {upiPending}
                        </span>
                      )}
                      {href === '/admin/support' && supportUnread > 0 && (
                        <span className={cn('ml-auto rounded-full px-1.5 text-[11px] font-bold', active ? 'bg-white text-saffron' : 'bg-vermilion text-white')} aria-label={`(${supportUnread} unread)`}>
                          {supportUnread}
                        </span>
                      )}
                    </Link>
                  </li>
                );
              })}
            </ul>
          </li>
        ))}
      </ul>
    </nav>
  );
}
