'use client';

import Link from 'next/link';
import { MessageCircle, Phone, PhoneCall } from 'lucide-react';
import { telLink, whatsappLink } from '@yagnika/shared';
import { useI18n } from '@/lib/i18n/client';
import { cn } from '@/lib/utils';
import { displayPhone } from '@/lib/phone';

export interface HelplineInfo {
  phone: string;
  whatsapp: boolean;
  /** Hours in the active language (English fallback), or null */
  hours: string | null;
}

/**
 * Yagnika's own helpline (Admin → Settings). Hidden when no number is set. Variants:
 *  - block  : "Don't see your pooja?" card (poojas listing, empty search)
 *  - inline : one-line prompt on a pooja's page ("Questions about the rituals?")
 *  - footer : compact line for the site footer
 */
export function Helpline({ info, variant, pooja, className }: { info: HelplineInfo | null; variant: 'block' | 'inline' | 'footer'; pooja?: string; className?: string }) {
  const { t, fmt } = useI18n();
  if (!info?.phone) return null;
  const H = t.helpline;
  const shown = displayPhone(info.phone);
  const message = pooja ? fmt(H.waMessagePooja, { pooja }) : H.waMessage;

  if (variant === 'footer') {
    return (
      <p className={cn('text-sm', className)}>
        <span className="font-semibold">{H.footer}:</span>{' '}
        <a href={telLink(info.phone)} className="hover:text-saffron">
          {shown}
        </a>
        {info.whatsapp && (
          <>
            {' · '}
            <a href={whatsappLink(info.phone, H.waMessage)} target="_blank" rel="noopener noreferrer" className="hover:text-saffron">
              {H.whatsapp}
            </a>
          </>
        )}
        {info.hours && <span className="block text-xs text-muted">{fmt(H.hours, { hours: info.hours })}</span>}
      </p>
    );
  }

  const buttons = (
    <div className="flex flex-wrap gap-2">
      <a href={telLink(info.phone)} className={variant === 'block' ? 'btn-primary btn-sm' : 'btn-outline btn-sm'}>
        <Phone className="h-4 w-4" aria-hidden /> {fmt(H.call, { phone: shown })}
      </a>
      {info.whatsapp && (
        <a href={whatsappLink(info.phone, message)} target="_blank" rel="noopener noreferrer" className="btn-outline btn-sm">
          <MessageCircle className="h-4 w-4" aria-hidden /> {H.whatsapp}
        </a>
      )}
    </div>
  );

  if (variant === 'inline') {
    return (
      <div className={cn('flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-gold/50 bg-sand/60 px-4 py-3', className)}>
        <p className="flex items-center gap-2 text-sm font-semibold text-sandalwood">
          <PhoneCall className="h-4 w-4 shrink-0 text-saffron" aria-hidden /> {H.questions}
          {info.hours && <span className="font-normal text-muted">· {fmt(H.hours, { hours: info.hours })}</span>}
        </p>
        {buttons}
      </div>
    );
  }

  return (
    <section aria-label={H.title} className={cn('card-arch flex flex-col items-center gap-3 px-6 pt-8 pb-6 text-center sm:flex-row sm:text-left', className)}>
      <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-full bg-linear-to-br from-saffron to-vermilion text-white shadow">
        <PhoneCall className="h-6 w-6" aria-hidden />
      </span>
      <div className="min-w-0 flex-1">
        <h2 className="text-lg font-bold">{H.title}</h2>
        <p className="mt-0.5 text-sm text-sandalwood-soft">{H.text}</p>
        {info.hours && <p className="mt-0.5 text-xs text-muted">{fmt(H.hours, { hours: info.hours })}</p>}
        <Link href="/support" className="mt-1 inline-block text-xs font-semibold text-saffron hover:underline">
          {t.support.chatInstead}
        </Link>
      </div>
      {buttons}
    </section>
  );
}
