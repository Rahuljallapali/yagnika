'use client';

import { useEffect, useState } from 'react';
import { ExternalLink } from 'lucide-react';
import { createClient } from '@/lib/supabase/client';
import { Alert, Spinner } from '@/components/ui/Feedback';
/** Mounted with `key={path}`, so each document starts from a clean loading state. */
export function DocumentViewer({ path, label = 'ID proof' }: { path: string; label?: string }) {
  const [url, setUrl] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const isPdf = path.toLowerCase().endsWith('.pdf');

  useEffect(() => {
    let cancelled = false;
    createClient()
      .storage.from('priest-documents')
      .createSignedUrl(path, 600)
      .then(({ data, error: err }) => {
        if (cancelled) return;
        if (err || !data) setError(err?.message ?? 'Could not open the document.');
        else setUrl(data.signedUrl);
      });
    return () => {
      cancelled = true;
    };
  }, [path]);

  if (error) return <Alert tone="error">{error}</Alert>;
  if (!url)
    return (
      <p className="py-8 text-center text-sm text-muted">
        <Spinner label="Opening document…" />
      </p>
    );
  return (
    <div>
      {isPdf ? (
        <iframe src={url} title={`${label} (PDF)`} className="h-[60vh] w-full rounded-xl border border-line bg-white" />
      ) : (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={url} alt={label} className="max-h-[60vh] w-full rounded-xl border border-line bg-white object-contain" />
      )}
      <a href={url} target="_blank" rel="noopener noreferrer" className="mt-2 inline-flex items-center gap-1 text-sm font-semibold text-saffron hover:underline">
        <ExternalLink className="h-3.5 w-3.5" aria-hidden /> Open in new tab (link valid 10 minutes)
      </a>
    </div>
  );
}
