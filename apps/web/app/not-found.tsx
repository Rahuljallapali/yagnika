import Link from 'next/link';
import { Mandala } from '@/components/brand/Ornament';
import { getI18n } from '@/lib/i18n/server';

export default async function NotFound() {
  const { t } = await getI18n();
  return (
    <div className="relative mx-auto flex max-w-lg flex-col items-center overflow-hidden px-4 py-20 text-center">
      <Mandala className="pointer-events-none absolute top-0 h-96 w-96 opacity-10" />
      <p className="relative font-heading text-6xl font-bold text-gold">404</p>
      <h1 className="relative mt-3 text-2xl font-bold">{t.errors.notFoundTitle}</h1>
      <p className="relative mt-2 text-sandalwood-soft">{t.errors.notFoundText}</p>
      <div className="relative mt-6 flex gap-3">
        <Link href="/" className="btn-primary">
          {t.common.goHome}
        </Link>
        <Link href="/poojas" className="btn-outline">
          {t.errors.browse}
        </Link>
      </div>
    </div>
  );
}
