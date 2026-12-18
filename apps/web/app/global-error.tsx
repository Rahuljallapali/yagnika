'use client';

import { useEffect } from 'react';
import { reportClientError } from '@/lib/errors/report';

/** Last-resort error screen when the root layout itself fails (no header, fonts or translations). */
export default function GlobalError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => {
    reportClientError(error, 'Root error');
  }, [error]);

  return (
    <html lang="en">
      <body style={{ margin: 0, fontFamily: 'system-ui, sans-serif', background: '#FFFBEB', color: '#3B2A1A' }}>
        <div style={{ maxWidth: 480, margin: '80px auto', padding: '0 16px', textAlign: 'center' }}>
          <div style={{ fontSize: 48, color: '#C9A227' }} aria-hidden>
            ॐ
          </div>
          <h1 style={{ fontSize: 22 }}>Something went wrong</h1>
          <p>Please try again. If it keeps happening, contact Yagnika support.</p>
          {error.digest && <p style={{ fontFamily: 'monospace', fontSize: 12, color: '#78716C' }}>Reference: {error.digest}</p>}
          <button
            type="button"
            onClick={reset}
            style={{ marginTop: 16, padding: '10px 20px', borderRadius: 999, border: 0, background: '#EA580C', color: '#fff', fontWeight: 600, cursor: 'pointer' }}
          >
            Try again
          </button>
        </div>
      </body>
    </html>
  );
}
