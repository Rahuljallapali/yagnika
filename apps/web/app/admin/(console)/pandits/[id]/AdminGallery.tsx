'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { Trash2 } from 'lucide-react';
import { friendlyError } from '@yagnika/shared';
import { AVATAR_BUCKET } from '@/lib/images';
import { createClient } from '@/lib/supabase/client';
import { Alert } from '@/components/ui/Feedback';

/** The Pandit's public pooja photos, with a take-down for anything unsuitable (logged). */
export function AdminGallery({ priestId, name, paths }: { priestId: string; name: string; paths: string[] }) {
  const router = useRouter();
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const url = (path: string) => createClient().storage.from(AVATAR_BUCKET).getPublicUrl(path).data.publicUrl;

  async function remove(path: string) {
    if (!window.confirm(`Remove this photo from ${name}’s public profile? The file is deleted.`)) return;
    setBusy(path);
    setError(null);
    const supabase = createClient();
    const { error: err } = await supabase.rpc('admin_remove_priest_photo', { p_priest_id: priestId, p_path: path });
    if (err) {
      setBusy(null);
      return setError(friendlyError(err));
    }
    await supabase.storage.from(AVATAR_BUCKET).remove([path]).catch(() => undefined);
    setBusy(null);
    router.refresh();
  }

  return (
    <div>
      <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
        {paths.map((path, i) => (
          <li key={path} className="relative aspect-[4/3] overflow-hidden rounded-lg border border-line bg-sand">
            <a href={url(path)} target="_blank" rel="noopener noreferrer">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={url(path)} alt={`Photo ${i + 1}`} loading="lazy" className="h-full w-full object-cover" />
            </a>
            <button
              type="button"
              onClick={() => void remove(path)}
              disabled={busy !== null}
              aria-label={`Remove photo ${i + 1}`}
              className="absolute top-1 right-1 flex h-7 w-7 items-center justify-center rounded-full bg-white/90 text-danger shadow hover:bg-danger hover:text-white disabled:opacity-50"
            >
              <Trash2 className="h-3.5 w-3.5" aria-hidden />
            </button>
          </li>
        ))}
      </ul>
      {error && (
        <Alert tone="error" className="mt-3">
          {error}
        </Alert>
      )}
    </div>
  );
}
