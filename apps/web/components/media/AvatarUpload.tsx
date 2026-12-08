'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { useI18n } from '@/lib/i18n/client';
import { AVATAR_BUCKET, removePublicImage } from '@/lib/images';
import { createClient } from '@/lib/supabase/client';
import { initials } from '@/lib/utils';
import { ImageUpload } from '@/components/media/ImageUpload';
import { Alert } from '@/components/ui/Feedback';

/**
 * The signed-in user's own profile photo (bucket `avatars`, path `<uid>/photo-<ts>.<ext>`). Saved to
 * `profiles.avatar_url` straight away — independent of any surrounding form's Save button.
 */
export function AvatarUpload({ userId, name, initialUrl, hint }: { userId: string; name: string; initialUrl: string | null; hint?: string }) {
  const router = useRouter();
  const { t, err: errText } = useI18n();
  const [url, setUrl] = useState<string | null>(initialUrl);
  const [notice, setNotice] = useState<{ tone: 'success' | 'error'; text: string } | null>(null);

  async function save(next: string | null) {
    setNotice(null);
    const previous = url;
    const { error } = await createClient().from('profiles').update({ avatar_url: next }).eq('id', userId);
    if (error) {
      // the new file is not referenced anywhere — tidy it up
      if (next) await removePublicImage(AVATAR_BUCKET, next);
      setNotice({ tone: 'error', text: errText(error) });
      return;
    }
    setUrl(next);
    if (previous && previous !== next) await removePublicImage(AVATAR_BUCKET, previous);
    setNotice({ tone: 'success', text: next ? t.media.saved : t.media.removed });
    router.refresh();
  }

  return (
    <div>
      <ImageUpload
        bucket={AVATAR_BUCKET}
        shape="circle"
        maxDim={640}
        value={url}
        onChange={save}
        makePath={(ext) => `${userId}/photo-${Date.now()}.${ext}`}
        hint={hint}
        fallback={
          <span aria-hidden className="flex h-full w-full items-center justify-center bg-linear-to-br from-saffron to-vermilion font-heading text-3xl font-bold text-white">
            {initials(name)}
          </span>
        }
      />
      {notice && (
        <Alert tone={notice.tone} className="mt-3">
          {notice.text}
        </Alert>
      )}
    </div>
  );
}
