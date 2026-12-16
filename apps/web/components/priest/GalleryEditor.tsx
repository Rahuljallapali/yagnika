'use client';

import { useId, useState } from 'react';
import { ImagePlus, X } from 'lucide-react';
import { PRIEST_GALLERY_MAX, priestGalleryPath } from '@yagnika/shared';
import { useI18n } from '@/lib/i18n/client';
import { AVATAR_BUCKET, BUCKET_LIMITS, compressImage, extensionFor, ImageError, IMAGE_TYPES, uploadPublicImage } from '@/lib/images';
import { createClient } from '@/lib/supabase/client';
import { cn } from '@/lib/utils';
import { Alert, Spinner } from '@/components/ui/Feedback';

const publicUrl = (path: string) => createClient().storage.from(AVATAR_BUCKET).getPublicUrl(path).data.publicUrl;

/**
 * The Pandit's own pooja photos (up to 6) — shown to devotees on their profile. Each upload or
 * removal is saved straight away through `set_my_priest_gallery`, like the profile photo.
 */
export function GalleryEditor({ userId, initial }: { userId: string; initial: string[] }) {
  const { t, fmt, err: errText } = useI18n();
  const F = t.priestForm;
  const M = t.media;
  const inputId = useId();
  const [paths, setPaths] = useState<string[]>(initial);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const full = paths.length >= PRIEST_GALLERY_MAX;
  const limitMb = Math.round(((BUCKET_LIMITS[AVATAR_BUCKET] ?? 2 * 1024 * 1024) / 1024 / 1024) * 10) / 10;

  async function save(next: string[]) {
    const { data, error: rpcError } = await createClient().rpc('set_my_priest_gallery', { p_paths: next });
    if (rpcError) throw rpcError;
    setPaths(Array.isArray(data) ? (data as string[]) : next);
  }

  async function add(file: File | undefined) {
    if (!file || full) return;
    setError(null);
    if (!(IMAGE_TYPES as readonly string[]).includes(file.type)) return setError(M.errType);
    let uploaded: string | null = null;
    try {
      setBusy(M.processing);
      const blob = await compressImage(file, 1600);
      setBusy(F.galleryUploading);
      const path = priestGalleryPath(userId, extensionFor(blob));
      await uploadPublicImage(AVATAR_BUCKET, path, blob);
      uploaded = path;
      await save([...paths, path]);
    } catch (e) {
      // a file that did not make it into the gallery is not shown anywhere — tidy it up
      if (uploaded) await createClient().storage.from(AVATAR_BUCKET).remove([uploaded]).catch(() => undefined);
      if (e instanceof ImageError) {
        setError(e.code === 'TYPE' ? M.errType : e.code === 'SIZE' ? fmt(M.errSize, { mb: limitMb }) : e.code === 'READ' ? M.errRead : fmt(M.errUpload, { error: e.message }));
      } else {
        setError(errText(e));
      }
    } finally {
      setBusy(null);
    }
  }

  async function remove(path: string) {
    setError(null);
    setBusy(M.processing);
    try {
      await save(paths.filter((p) => p !== path));
      await createClient().storage.from(AVATAR_BUCKET).remove([path]).catch(() => undefined);
    } catch (e) {
      setError(errText(e));
    } finally {
      setBusy(null);
    }
  }

  return (
    <div className="space-y-3">
      <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3">
        {paths.map((path, i) => (
          <li key={path} className="relative aspect-[4/3] overflow-hidden rounded-xl border border-line bg-sand">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={publicUrl(path)} alt="" loading="lazy" className="h-full w-full object-cover" />
            <button
              type="button"
              onClick={() => void remove(path)}
              disabled={busy !== null}
              aria-label={`${F.removePhoto} ${i + 1}`}
              title={F.removePhoto}
              className="absolute top-1.5 right-1.5 flex h-8 w-8 items-center justify-center rounded-full bg-sandalwood/80 text-white shadow hover:bg-danger focus-visible:ring-2 focus-visible:ring-gold focus-visible:outline-none disabled:opacity-50"
            >
              <X className="h-4 w-4" aria-hidden />
            </button>
          </li>
        ))}
        {!full && (
          <li className="aspect-[4/3]">
            <label
              htmlFor={inputId}
              className={cn(
                'flex h-full w-full cursor-pointer flex-col items-center justify-center gap-1.5 rounded-xl border-2 border-dashed border-gold/60 bg-parchment text-sm font-semibold text-sandalwood hover:bg-sand has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-gold',
                busy !== null && 'pointer-events-none opacity-70',
              )}
            >
              {busy ? (
                <Spinner label={busy} />
              ) : (
                <>
                  <ImagePlus className="h-6 w-6 text-saffron" aria-hidden />
                  {F.addPhoto}
                </>
              )}
              <input
                id={inputId}
                type="file"
                accept={IMAGE_TYPES.join(',')}
                className="sr-only"
                disabled={busy !== null}
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  e.target.value = '';
                  void add(f);
                }}
              />
            </label>
          </li>
        )}
      </ul>
      <p className="hint">{fmt(F.galleryCount, { n: paths.length })}</p>
      {error && <Alert tone="error">{error}</Alert>}
    </div>
  );
}
