'use client';

import { createClient } from '@/lib/supabase/client';

/** Public Storage buckets for pictures (see supabase/migrations/20261210000100_admin_console.sql). */
export const CATALOG_BUCKET = 'catalog-images';
export const AVATAR_BUCKET = 'avatars';

/** Bucket upload limits (bytes) — mirror `storage.buckets.file_size_limit`. */
export const BUCKET_LIMITS: Record<string, number> = {
  [CATALOG_BUCKET]: 5 * 1024 * 1024,
  [AVATAR_BUCKET]: 2 * 1024 * 1024,
};

export const IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp'] as const;
/** Originals larger than this are refused before we even try to decode them. */
export const MAX_SOURCE_BYTES = 25 * 1024 * 1024;

export type ImageErrorCode = 'TYPE' | 'SIZE' | 'READ' | 'UPLOAD';

export class ImageError extends Error {
  constructor(
    public code: ImageErrorCode,
    message: string = code,
  ) {
    super(message);
  }
}

async function decode(file: File): Promise<{ source: CanvasImageSource; width: number; height: number; close: () => void }> {
  if (typeof createImageBitmap === 'function') {
    try {
      const bitmap = await createImageBitmap(file, { imageOrientation: 'from-image' });
      return { source: bitmap, width: bitmap.width, height: bitmap.height, close: () => bitmap.close() };
    } catch {
      // fall back to an <img> element below (older Safari)
    }
  }
  const url = URL.createObjectURL(file);
  try {
    const img = new Image();
    img.decoding = 'async';
    img.src = url;
    await img.decode();
    return { source: img, width: img.naturalWidth, height: img.naturalHeight, close: () => URL.revokeObjectURL(url) };
  } catch {
    URL.revokeObjectURL(url);
    throw new ImageError('READ');
  }
}

function toBlob(canvas: HTMLCanvasElement, type: string, quality: number): Promise<Blob | null> {
  return new Promise((resolve) => canvas.toBlob(resolve, type, quality));
}

/**
 * Resizes an image so its longer side is at most `maxDim` px and re-encodes it as WebP (JPEG where
 * the browser cannot encode WebP). EXIF orientation is applied, metadata (GPS etc.) is dropped.
 */
export async function compressImage(file: File, maxDim = 1200, quality = 0.84): Promise<Blob> {
  if (!(IMAGE_TYPES as readonly string[]).includes(file.type)) throw new ImageError('TYPE');
  if (file.size > MAX_SOURCE_BYTES) throw new ImageError('SIZE');
  const img = await decode(file);
  try {
    if (!img.width || !img.height) throw new ImageError('READ');
    const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
    const width = Math.max(1, Math.round(img.width * scale));
    const height = Math.max(1, Math.round(img.height * scale));
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new ImageError('READ');
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(img.source, 0, 0, width, height);

    const webp = await toBlob(canvas, 'image/webp', quality);
    if (webp && webp.type === 'image/webp') return webp;

    // JPEG has no transparency: paint the image over a white background.
    const flat = document.createElement('canvas');
    flat.width = width;
    flat.height = height;
    const fctx = flat.getContext('2d');
    if (!fctx) throw new ImageError('READ');
    fctx.fillStyle = '#ffffff';
    fctx.fillRect(0, 0, width, height);
    fctx.drawImage(canvas, 0, 0);
    const jpeg = await toBlob(flat, 'image/jpeg', quality);
    if (!jpeg) throw new ImageError('READ');
    return jpeg;
  } finally {
    img.close();
  }
}

export const extensionFor = (blob: Blob) => (blob.type === 'image/webp' ? 'webp' : blob.type === 'image/png' ? 'png' : 'jpg');

/** Uploads a prepared image and returns its public URL. */
export async function uploadPublicImage(bucket: string, path: string, blob: Blob): Promise<string> {
  const limit = BUCKET_LIMITS[bucket];
  if (limit && blob.size > limit) throw new ImageError('SIZE');
  const storage = createClient().storage.from(bucket);
  const { error } = await storage.upload(path, blob, { contentType: blob.type, cacheControl: '31536000', upsert: false });
  if (error) throw new ImageError('UPLOAD', error.message);
  return storage.getPublicUrl(path).data.publicUrl;
}

/** Object path inside `bucket` for one of its public URLs (null for any other URL). */
export function storagePathFromPublicUrl(bucket: string, url: string | null | undefined): string | null {
  if (!url) return null;
  const marker = `/storage/v1/object/public/${bucket}/`;
  const i = url.indexOf(marker);
  if (i === -1) return null;
  const path = decodeURIComponent(url.slice(i + marker.length).split('?')[0]);
  return path || null;
}

/** Best-effort removal of a replaced / removed picture (a leftover file is harmless). */
export async function removePublicImage(bucket: string, url: string | null | undefined): Promise<void> {
  const path = storagePathFromPublicUrl(bucket, url);
  if (!path) return;
  try {
    await createClient().storage.from(bucket).remove([path]);
  } catch {
    // ignore — the file is simply left behind
  }
}

/** URL-safe file-name stem from a slug / name. */
export const fileStem = (s: string) =>
  s
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 60) || 'image';
