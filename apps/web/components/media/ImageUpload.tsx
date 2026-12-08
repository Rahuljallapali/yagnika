'use client';

import { useId, useState, type ReactNode } from 'react';
import { ImagePlus, RefreshCw, Trash2 } from 'lucide-react';
import { useI18n } from '@/lib/i18n/client';
import type { Dictionary } from '@/lib/i18n/dictionaries';
import { BUCKET_LIMITS, compressImage, extensionFor, ImageError, IMAGE_TYPES, uploadPublicImage } from '@/lib/images';
import { cn } from '@/lib/utils';
import { Alert, Spinner } from '@/components/ui/Feedback';

export type ImageUploadLabels = Dictionary['media'];

/**
 * Picture picker for a public Storage bucket: preview, upload (resized / compressed in the browser
 * first), replace and remove. Controlled — the parent stores `value` (a public URL) wherever it
 * belongs and decides what "remove" means (usually: fall back to generated artwork / initials).
 */
export function ImageUpload({
  bucket,
  makePath,
  value,
  onChange,
  fallback,
  shape = 'rect',
  maxDim = 1200,
  labels,
  disabled,
  hint,
  className,
}: {
  bucket: string;
  /** Object path for a new upload, given its file extension (e.g. `poojas/<slug>-<ts>.webp`) */
  makePath: (ext: string) => string;
  value: string | null;
  onChange: (url: string | null) => void | Promise<void>;
  /** Shown in the frame while there is no uploaded picture */
  fallback?: ReactNode;
  shape?: 'rect' | 'square' | 'circle';
  maxDim?: number;
  /** Defaults to the active language; the (English) admin console passes English labels */
  labels?: ImageUploadLabels;
  disabled?: boolean;
  /** Overrides the default format hint */
  hint?: string;
  className?: string;
}) {
  const { t, fmt } = useI18n();
  const L = labels ?? t.media;
  const inputId = useId();
  const [busy, setBusy] = useState<'processing' | 'uploading' | 'saving' | null>(null);
  const [error, setError] = useState<string | null>(null);
  const limitMb = Math.round(((BUCKET_LIMITS[bucket] ?? 5 * 1024 * 1024) / 1024 / 1024) * 10) / 10;

  async function pick(file: File | undefined) {
    if (!file) return;
    setError(null);
    if (!(IMAGE_TYPES as readonly string[]).includes(file.type)) return setError(L.errType);
    try {
      setBusy('processing');
      const blob = await compressImage(file, maxDim);
      setBusy('uploading');
      const url = await uploadPublicImage(bucket, makePath(extensionFor(blob)), blob);
      setBusy('saving');
      await onChange(url);
    } catch (e) {
      const code = e instanceof ImageError ? e.code : 'UPLOAD';
      setError(
        code === 'TYPE'
          ? L.errType
          : code === 'SIZE'
            ? fmt(L.errSize, { mb: limitMb })
            : code === 'READ'
              ? L.errRead
              : fmt(L.errUpload, { error: e instanceof Error ? e.message : String(e) }),
      );
    } finally {
      setBusy(null);
    }
  }

  async function remove() {
    setError(null);
    setBusy('saving');
    try {
      await onChange(null);
    } finally {
      setBusy(null);
    }
  }

  const frame = cn(
    'relative flex shrink-0 items-center justify-center overflow-hidden border border-line bg-sand',
    shape === 'rect' && 'aspect-[4/3] w-full max-w-xs rounded-t-[1.75rem] rounded-b-xl',
    shape === 'square' && 'aspect-square w-32 rounded-2xl',
    shape === 'circle' && 'h-28 w-28 rounded-full border-2 border-gold',
  );
  const working = busy !== null;

  return (
    <div className={cn('flex flex-wrap items-start gap-4', className)}>
      <div className={frame}>
        {value ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={value} alt="" className="h-full w-full object-cover" />
        ) : (
          fallback
        )}
        {working && (
          <span className="absolute inset-0 flex items-center justify-center bg-parchment/75 text-sm font-semibold text-sandalwood">
            <Spinner label={busy === 'processing' ? L.processing : L.uploading} />
          </span>
        )}
      </div>
      <div className="min-w-0 flex-1 space-y-2">
        <div className="flex flex-wrap gap-2">
          <label
            htmlFor={inputId}
            className={cn('btn-outline btn-sm cursor-pointer has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-gold', (disabled || working) && 'pointer-events-none opacity-55')}
          >
            {value ? <RefreshCw className="h-4 w-4" aria-hidden /> : <ImagePlus className="h-4 w-4" aria-hidden />}
            {value ? L.replace : L.upload}
            <input
              id={inputId}
              type="file"
              accept={IMAGE_TYPES.join(',')}
              className="sr-only"
              disabled={disabled || working}
              onChange={(e) => {
                const f = e.target.files?.[0];
                e.target.value = '';
                void pick(f);
              }}
            />
          </label>
          {value && (
            <button type="button" className="btn-ghost btn-sm text-danger" onClick={remove} disabled={disabled || working}>
              <Trash2 className="h-4 w-4" aria-hidden /> {L.remove}
            </button>
          )}
        </div>
        <p className="hint">{hint ?? L.hint}</p>
        {error && <Alert tone="error">{error}</Alert>}
      </div>
    </div>
  );
}
