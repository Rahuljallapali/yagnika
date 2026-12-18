'use client';

import Link from 'next/link';
import { useEffect } from 'react';
import { RotateCcw } from 'lucide-react';
import { useI18n } from '@/lib/i18n/client';
import { reportClientError } from '@/lib/errors/report';

export default function ErrorPage({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  const { t, fmt } = useI18n();
  useEffect(() => {
    console.error(error);
    reportClientError(error, 'Page error');
  }, [error]);

  const notConfigured = error.message.includes('Supabase is not configured');

  return (
    <div className="mx-auto flex max-w-lg flex-col items-center px-4 py-20 text-center">
      <span className="font-deva text-5xl text-gold" aria-hidden>
        ॐ
      </span>
      <h1 className="mt-4 text-2xl font-bold">{t.errors.title}</h1>
      <p className="mt-2 text-sandalwood-soft">
        {notConfigured ? t.errors.notConfigured : t.errors.generic}
      </p>
      {error.digest && <p className="mt-2 font-mono text-xs text-muted">{fmt(t.errors.reference, { digest: error.digest })}</p>}
      <div className="mt-6 flex gap-3">
        <button type="button" className="btn-primary" onClick={reset}>
          <RotateCcw className="h-4 w-4" aria-hidden /> {t.common.tryAgain}
        </button>
        <Link href="/" className="btn-outline">
          {t.common.goHome}
        </Link>
      </div>
    </div>
  );
}
