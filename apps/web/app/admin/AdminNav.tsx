'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { BookOpenCheck, LayoutDashboard, ListChecks, Package, ReceiptIndianRupee, Settings, UserCheck } from 'lucide-react';
import { cn } from '@/lib/utils';

const LINKS = [
  { href: '/admin', label: 'Dashboard', Icon: LayoutDashboard },
  { href: '/admin/priests', label: 'Pandit verification', Icon: UserCheck },
  { href: '/admin/poojas', label: 'Poojas & categories', Icon: BookOpenCheck },
  { href: '/admin/samagri', label: 'Samagri', Icon: ListChecks },
  { href: '/admin/orders', label: 'Samagri orders', Icon: Package },
  { href: '/admin/transactions', label: 'Transactions', Icon: ReceiptIndianRupee },
  { href: '/admin/settings', label: 'Platform settings', Icon: Settings },
];

export function AdminNav() {
  const pathname = usePathname();
  return (
    <nav aria-label="Admin" className="lg:sticky lg:top-24 lg:self-start">
      <p className="eyebrow mb-3 hidden lg:block">Admin console</p>
      <ul className="scrollbar-none -mx-4 flex gap-2 overflow-x-auto px-4 pb-1 lg:mx-0 lg:flex-col lg:gap-1 lg:px-0">
        {LINKS.map(({ href, label, Icon }) => {
          const active = href === '/admin' ? pathname === href : pathname.startsWith(href);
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
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
