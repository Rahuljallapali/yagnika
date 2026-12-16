/**
 * Pandit pooja-photo gallery (supabase/migrations/20261224000000_priest_gallery.sql).
 * Photos live in the public `avatars` bucket at `<uid>/gallery-<ts>.<ext>`; `priests.gallery`
 * holds their paths in display order, set through the `set_my_priest_gallery` RPC.
 */
export const PRIEST_GALLERY_MAX = 6;
export const PRIEST_GALLERY_BUCKET = 'avatars';

/** Storage path for a new gallery photo — must match the RPC's `^<uid>/gallery-…$` check. */
export const priestGalleryPath = (userId: string, ext: string) => `${userId}/gallery-${Date.now()}.${ext}`;

/** Public URL of a gallery photo, from the project URL (NEXT_PUBLIC_SUPABASE_URL / EXPO_PUBLIC_SUPABASE_URL). */
export function priestGalleryUrl(supabaseUrl: string, path: string): string {
  const base = supabaseUrl.replace(/\/+$/, '');
  return `${base}/storage/v1/object/public/${PRIEST_GALLERY_BUCKET}/${path.split('/').map(encodeURIComponent).join('/')}`;
}

/** Gallery paths from a row that may predate the migration (column absent → no photos). */
export const priestGallery = (row: { gallery?: string[] | null } | null | undefined): string[] =>
  Array.isArray(row?.gallery) ? row.gallery.filter((p) => typeof p === 'string' && p.length > 0) : [];
