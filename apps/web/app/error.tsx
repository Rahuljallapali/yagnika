'use client';

import Link from 'next/link';
import { useEffect } from 'react';
import { RotateCcw } from 'lucide-react';

export default function ErrorPage({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  const notConfigured = error.message.includes('Supabase is not configured');

  return (
    <div className="mx-auto flex max-w-lg flex-col items-center px-4 py-20 text-center">
      <span className="font-deva text-5xl text-gold" aria-hidden>
        ॐ
      </span>
      <h1 className="mt-4 text-2xl font-bold">Something interrupted the ritual</h1>
      <p className="mt-2 text-sandalwood-soft">
        {notConfigured ? 'The app is not connected to its database yet. Set the Supabase environment variables and restart.' : 'We could not load this page. Please try again in a moment.'}
      </p>
      {error.digest && <p className="mt-2 font-mono text-xs text-muted">Reference: {error.digest}</p>}
      <div className="mt-6 flex gap-3">
        <button type="button" className="btn-primary" onClick={reset}>
          <RotateCcw className="h-4 w-4" aria-hidden /> Try again
        </button>
        <Link href="/" className="btn-outline">
          Go home
        </Link>
      </div>
    </div>
  );
}
