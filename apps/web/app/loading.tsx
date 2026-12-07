'use client';

import { Diya } from '@/components/brand/Diya';
import { useI18n } from '@/lib/i18n/client';

export default function Loading() {
  const { t } = useI18n();
  return (
    <div className="flex min-h-[50vh] flex-col items-center justify-center gap-3" role="status" aria-live="polite">
      <Diya size={56} />
      <p className="font-heading text-sm tracking-[0.2em] text-gold-deep uppercase">{t.errors.lamp}</p>
    </div>
  );
}
