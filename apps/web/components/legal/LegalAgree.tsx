'use client';

import Link from 'next/link';
import { Fragment } from 'react';
import { useI18n } from '@/lib/i18n/client';
import { cn } from '@/lib/utils';

/** "By continuing you agree to our Terms, Privacy policy and Cancellation & refunds." */
export function LegalAgree({ className }: { className?: string }) {
  const { t } = useI18n();
  const L = t.legal;
  const links: Record<string, [string, string]> = { terms: ['/terms', L.terms], privacy: ['/privacy', L.privacy], refund: ['/refund-policy', L.refund] };
  const parts = L.agree.split(/(\{terms\}|\{privacy\}|\{refund\})/);
  return (
    <p className={cn('text-xs text-muted', className)}>
      {parts.map((part, i) => {
        const key = part.replace(/[{}]/g, '');
        const link = links[key];
        return link ? (
          <Link key={i} href={link[0]} className="font-semibold text-sandalwood-soft underline decoration-dotted underline-offset-2 hover:text-saffron" target="_blank">
            {link[1]}
          </Link>
        ) : (
          <Fragment key={i}>{part}</Fragment>
        );
      })}
    </p>
  );
}
