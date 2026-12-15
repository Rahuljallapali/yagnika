'use client';

import { LampLoading } from '@/components/brand/Diya';
import { useI18n } from '@/lib/i18n/client';

/** Shown by every loading.tsx while a page's data loads: a diya being lit. */
export function PageLoading() {
  const { t } = useI18n();
  return <LampLoading label={t.errors.lamp} />;
}
