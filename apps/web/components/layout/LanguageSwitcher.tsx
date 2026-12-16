'use client';

import { useRouter } from 'next/navigation';
import { useTransition } from 'react';
import { Languages } from 'lucide-react';
import { LOCALE_LABELS, LOCALE_TAGS, LOCALES, type Locale } from '@yagnika/shared';
import { createClient } from '@/lib/supabase/client';
import { writeLocaleCookie } from '@/lib/i18n/config';
import { useI18n } from '@/lib/i18n/client';
import { cn } from '@/lib/utils';

/**
 * English / తెలుగు / हिन्दी. Pins the choice in a cookie, remembers it on the signed-in profile,
 * then re-renders the server components in the new language.
 */
export function LanguageSwitcher({ className, compact = false }: { className?: string; compact?: boolean }) {
  const router = useRouter();
  const { locale, t } = useI18n();
  const [pending, startTransition] = useTransition();

  async function choose(next: Locale) {
    if (next === locale) return;
    writeLocaleCookie(next);
    try {
      const supabase = createClient();
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (user) await supabase.from('profiles').update({ preferred_language: next }).eq('id', user.id);
    } catch {
      // the cookie alone is enough for this browser
    }
    // A `?lang=` link (festival pages) would pin the old language again, so drop it from the URL.
    const url = new URL(window.location.href);
    if (url.searchParams.has('lang')) {
      url.searchParams.delete('lang');
      startTransition(() => router.replace(`${url.pathname}${url.search}${url.hash}`, { scroll: false }));
    } else {
      startTransition(() => router.refresh());
    }
  }

  return (
    <div role="group" aria-label={t.common.chooseLanguage} className={cn('inline-flex items-center gap-1 rounded-full border border-line bg-white/70 p-0.5', pending && 'opacity-70', className)}>
      {!compact && <Languages className="ml-1.5 h-4 w-4 text-gold-deep" aria-hidden />}
      {LOCALES.map((l) => (
        <button
          key={l}
          type="button"
          lang={LOCALE_TAGS[l]}
          aria-pressed={l === locale}
          title={LOCALE_LABELS[l].english}
          onClick={() => choose(l)}
          disabled={pending}
          className={cn(
            'rounded-full px-2.5 py-1 text-xs font-semibold transition',
            l === locale ? 'bg-saffron text-white shadow' : 'text-sandalwood-soft hover:bg-sand hover:text-sandalwood',
          )}
        >
          {compact ? LOCALE_LABELS[l].short : LOCALE_LABELS[l].native}
        </button>
      ))}
    </div>
  );
}
