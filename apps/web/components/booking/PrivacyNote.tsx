'use client';

import { MessageCircle, ShieldCheck } from 'lucide-react';
import { useI18n } from '@/lib/i18n/client';
import { cn } from '@/lib/utils';

/**
 * Phone numbers are never shared between devotees and Pandits — this note says so and points to the
 * in-app chat (`chatHref`, usually "#chat"; null while the chat is not open yet).
 */
export function PrivacyNote({ text, chatHref, className }: { text: string; chatHref: string | null; className?: string }) {
  const { t } = useI18n();
  return (
    <div className={cn('mt-4 rounded-xl border border-gold/40 bg-sand/60 px-3.5 py-3 text-sm', className)}>
      <p className="flex items-center gap-1.5 font-semibold text-sandalwood">
        <ShieldCheck className="h-4 w-4 shrink-0 text-success" aria-hidden /> {t.privacy.title}
      </p>
      <p className="mt-1 text-xs leading-relaxed text-sandalwood-soft">{text}</p>
      {chatHref && (
        <a href={chatHref} className="btn-primary btn-sm mt-3 w-full">
          <MessageCircle className="h-4 w-4" aria-hidden /> {t.privacy.openChat}
        </a>
      )}
    </div>
  );
}
