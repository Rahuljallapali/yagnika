/**
 * Typed data access for every table / RPC the app touches. All writes to protected tables go
 * through the security-definer RPCs in supabase/migrations; RLS guards every read.
 */
import type {
  Address,
  AssignmentMode,
  Booking,
  BookingContact,
  BookingSankalpam,
  BookingLiveLocation,
  BookingOtp,
  BookingStatus,
  CancellationPreview,
  CartLineInput,
  FamilyDate,
  FamilyDateInput,
  NotifyPrefs,
  Lead,
  Locale,
  Message,
  NearbyPriest,
  Offer,
  OfferPreview,
  Payment,
  PaymentOption,
  PlatformSettings,
  Pooja,
  PoojaCategory,
  PoojaSamagri,
  Priest,
  PriestBalance,
  PriestKyc,
  PriestPayout,
  PriestPublic,
  Profile,
  Refund,
  Review,
  SamagriItem,
  SamagriOption,
  SamagriOrder,
  SamagriOrderItem,
  StartRitualResult,
  Stotra,
  StotraListItem,
  SupportMessage,
  SupportThread,
  Translations,
  UserRole,
} from '@yagnika/shared';
import { STOTRA_LIST_COLUMNS, priestGalleryPath, todayIST } from '@yagnika/shared';

import { supabase } from './supabase';

function unwrap<T>(res: { data: unknown; error: { message: string } | null }): T {
  if (res.error) throw res.error;
  return res.data as T;
}

const num = (v: unknown) => (typeof v === 'number' ? v : Number(v ?? 0));

// ------------------------------------------------------------------------------------------
// Profiles
// ------------------------------------------------------------------------------------------
export async function fetchProfile(userId: string): Promise<Profile | null> {
  return unwrap<Profile | null>(await supabase.from('profiles').select('*').eq('id', userId).maybeSingle());
}

export async function setMyRole(role: Extract<UserRole, 'USER' | 'PRIEST'>): Promise<Profile> {
  return unwrap<Profile>(await supabase.rpc('set_my_role', { p_role: role }));
}

/** Devotee → Pandit (one-way). Refused with OPEN_BOOKINGS / OPEN_ORDERS while something is still in progress. */
export async function becomePriest(): Promise<Profile> {
  return unwrap<Profile>(await supabase.rpc('become_priest'));
}

/** Only full_name / phone / avatar_url / preferred_language are client-updatable (column grants). */
export async function updateMyProfile(userId: string, patch: { full_name: string | null; phone: string | null }): Promise<Profile> {
  return unwrap<Profile>(await supabase.from('profiles').update(patch).eq('id', userId).select('*').single());
}

export async function updateMyNotificationPrefs(userId: string, patch: Partial<NotifyPrefs>): Promise<Profile> {
  return unwrap<Profile>(await supabase.from('profiles').update(patch).eq('id', userId).select('*').single());
}

export async function updateMyLanguage(userId: string, locale: Locale): Promise<Profile> {
  return unwrap<Profile>(await supabase.from('profiles').update({ preferred_language: locale }).eq('id', userId).select('*').single());
}

export async function setMyAvatar(userId: string, url: string | null): Promise<Profile> {
  return unwrap<Profile>(await supabase.from('profiles').update({ avatar_url: url }).eq('id', userId).select('*').single());
}

export const AVATAR_BUCKET = 'avatars';
/** Mirrors storage.buckets.file_size_limit for `avatars`. */
export const AVATAR_MAX_BYTES = 2 * 1024 * 1024;

const AVATAR_TYPES: Record<string, string> = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp' };

/** Uploads a prepared photo to `avatars/<uid>/photo-<ts>.<ext>` and returns its public URL. */
export async function uploadAvatar(userId: string, file: { uri: string; mimeType: string }): Promise<string> {
  const ext = AVATAR_TYPES[file.mimeType] ?? 'jpg';
  const contentType = AVATAR_TYPES[file.mimeType] ? file.mimeType : 'image/jpeg';
  const buffer = await (await fetch(file.uri)).arrayBuffer();
  if (buffer.byteLength > AVATAR_MAX_BYTES) throw new Error('AVATAR_TOO_LARGE');
  const path = `${userId}/photo-${Date.now()}.${ext}`;
  const storage = supabase.storage.from(AVATAR_BUCKET);
  const { error } = await storage.upload(path, buffer, { contentType, cacheControl: '31536000', upsert: false });
  if (error) throw error;
  return storage.getPublicUrl(path).data.publicUrl;
}

/** Public URL of a file in the `avatars` bucket (Pandit gallery photos are stored by path). */
export const avatarFileUrl = (path: string) => supabase.storage.from(AVATAR_BUCKET).getPublicUrl(path).data.publicUrl;

/** Uploads a prepared pooja photo to `avatars/<uid>/gallery-<ts>.<ext>` and returns its path. */
export async function uploadGalleryPhoto(userId: string, file: { uri: string; mimeType: string }): Promise<string> {
  const ext = AVATAR_TYPES[file.mimeType] ?? 'jpg';
  const contentType = AVATAR_TYPES[file.mimeType] ? file.mimeType : 'image/jpeg';
  const buffer = await (await fetch(file.uri)).arrayBuffer();
  if (buffer.byteLength > AVATAR_MAX_BYTES) throw new Error('AVATAR_TOO_LARGE');
  const path = priestGalleryPath(userId, ext);
  const { error } = await supabase.storage.from(AVATAR_BUCKET).upload(path, buffer, { contentType, cacheControl: '31536000', upsert: false });
  if (error) throw error;
  return path;
}

/** Saves the Pandit's whole gallery (paths in display order); returns what was stored. */
export async function setMyGallery(paths: string[]): Promise<string[]> {
  const saved = unwrap<string[] | null>(await supabase.rpc('set_my_priest_gallery', { p_paths: paths }));
  return Array.isArray(saved) ? saved : paths;
}

/** Best-effort removal of a gallery file that is no longer listed. */
export async function removeGalleryFile(path: string): Promise<void> {
  try {
    await supabase.storage.from(AVATAR_BUCKET).remove([path]);
  } catch {
    // ignore — the file is simply left behind
  }
}

/** Best-effort removal of a replaced photo (a leftover file is harmless). */
export async function removeAvatarFile(url: string | null | undefined): Promise<void> {
  if (!url) return;
  const marker = `/storage/v1/object/public/${AVATAR_BUCKET}/`;
  const i = url.indexOf(marker);
  if (i === -1) return;
  const path = decodeURIComponent(url.slice(i + marker.length).split('?')[0]);
  if (!path) return;
  try {
    await supabase.storage.from(AVATAR_BUCKET).remove([path]);
  } catch {
    // ignore — the file is simply left behind
  }
}

// ------------------------------------------------------------------------------------------
// Catalog
// ------------------------------------------------------------------------------------------
export type PoojaWithCategory = Pooja & { pooja_categories: Pick<PoojaCategory, 'slug' | 'name' | 'translations'> | null };
export type SamagriRow = PoojaSamagri & { samagri_items: SamagriItem };

export async function fetchSettings(): Promise<PlatformSettings> {
  return unwrap<PlatformSettings>(await supabase.from('platform_settings').select('*').eq('id', 1).single());
}

export async function fetchCategories(): Promise<PoojaCategory[]> {
  return unwrap<PoojaCategory[]>(await supabase.from('pooja_categories').select('*').order('sort_order').order('name'));
}

const POOJA_SELECT = '*, pooja_categories(slug, name, translations)';

export async function fetchPoojas(): Promise<PoojaWithCategory[]> {
  return unwrap<PoojaWithCategory[]>(
    await supabase.from('poojas').select(POOJA_SELECT).eq('is_active', true).order('sort_order').order('name'),
  );
}

export async function fetchPoojaBySlug(slug: string): Promise<PoojaWithCategory | null> {
  return unwrap<PoojaWithCategory | null>(await supabase.from('poojas').select(POOJA_SELECT).eq('slug', slug).maybeSingle());
}

/** The pooja's checklist with each item's catalog row (price, stock, picture, translations). */
export async function fetchSamagri(poojaId: string): Promise<SamagriRow[]> {
  const rows = unwrap<SamagriRow[]>(
    await supabase.from('pooja_samagri_map').select('*, samagri_items(*)').eq('pooja_id', poojaId).order('sort_order'),
  );
  return (rows ?? []).filter((r) => r.samagri_items);
}

/** Everything the shop sells right now (available and priced), in catalog order. */
export async function fetchSamagriCatalog(): Promise<SamagriItem[]> {
  return unwrap<SamagriItem[]>(
    await supabase.from('samagri_items').select('*').eq('is_available', true).gt('price', 0).order('category').order('sort_order').order('name'),
  );
}

// ------------------------------------------------------------------------------------------
// Offers
// ------------------------------------------------------------------------------------------
export type PublicOffer = Pick<
  Offer,
  | 'id'
  | 'code'
  | 'title'
  | 'description'
  | 'translations'
  | 'discount_type'
  | 'discount_value'
  | 'max_discount'
  | 'scope'
  | 'pooja_ids'
  | 'item_ids'
  | 'min_order_amount'
  | 'first_order_only'
  | 'auto_apply'
  | 'is_public'
  | 'is_active'
  | 'starts_at'
  | 'ends_at'
  | 'usage_limit'
>;

const PUBLIC_OFFER_SELECT =
  'id, code, title, description, translations, discount_type, discount_value, max_discount, scope, pooja_ids, item_ids, min_order_amount, first_order_only, auto_apply, is_public, is_active, starts_at, ends_at, usage_limit';

/** Live public offers (RLS returns only those to non-admins). Offers are decoration: never throws. */
export async function fetchPublicOffers(): Promise<PublicOffer[]> {
  const { data, error } = await supabase
    .from('offers')
    .select(PUBLIC_OFFER_SELECT)
    .eq('is_public', true)
    .eq('is_active', true)
    .order('created_at', { ascending: false })
    .limit(50);
  if (error) return [];
  return (data ?? []) as PublicOffer[];
}

export async function previewBookingOffer(
  poojaId: string,
  samagriOption: SamagriOption,
  items: CartLineInput[] | null,
  code: string | null,
): Promise<OfferPreview> {
  return unwrap<OfferPreview>(
    await supabase.rpc('preview_booking_offer', {
      p_pooja_id: poojaId,
      p_samagri_option: samagriOption,
      p_samagri_items: items && items.length ? items : null,
      p_coupon_code: code,
    }),
  );
}

export async function previewSamagriOffer(items: CartLineInput[], poojaId: string | null, code: string | null): Promise<OfferPreview> {
  return unwrap<OfferPreview>(await supabase.rpc('preview_samagri_offer', { p_items: items, p_pooja_id: poojaId, p_coupon_code: code }));
}

// ------------------------------------------------------------------------------------------
// Addresses
// ------------------------------------------------------------------------------------------
export type AddressInput = Omit<Address, 'id' | 'user_id' | 'created_at'>;

export async function fetchAddresses(): Promise<Address[]> {
  return unwrap<Address[]>(
    await supabase.from('addresses').select('*').order('is_default', { ascending: false }).order('created_at', { ascending: false }),
  );
}

export async function createAddress(userId: string, input: AddressInput): Promise<Address> {
  if (input.is_default) {
    unwrap(await supabase.from('addresses').update({ is_default: false }).eq('user_id', userId));
  }
  return unwrap<Address>(await supabase.from('addresses').insert({ ...input, user_id: userId }).select('*').single());
}

export async function setDefaultAddress(userId: string, id: string): Promise<void> {
  unwrap(await supabase.from('addresses').update({ is_default: false }).eq('user_id', userId));
  unwrap(await supabase.from('addresses').update({ is_default: true }).eq('id', id));
}

export async function deleteAddress(id: string): Promise<void> {
  unwrap(await supabase.from('addresses').delete().eq('id', id));
}

// ------------------------------------------------------------------------------------------
// Family dates (birthdays, Taddinam… by tithi)
// ------------------------------------------------------------------------------------------
export async function fetchFamilyDates(): Promise<FamilyDate[]> {
  return unwrap<FamilyDate[]>(await supabase.from('family_dates').select('*').order('created_at'));
}

export async function saveFamilyDate(id: string | null, input: FamilyDateInput): Promise<void> {
  unwrap(id ? await supabase.from('family_dates').update(input).eq('id', id) : await supabase.from('family_dates').insert(input));
}

export async function deleteFamilyDate(id: string): Promise<void> {
  unwrap(await supabase.from('family_dates').delete().eq('id', id));
}

// ------------------------------------------------------------------------------------------
// Priests (public)
// ------------------------------------------------------------------------------------------
const normalizePriest = <T extends PriestPublic>(p: T): T => ({
  ...p,
  rating_avg: num(p.rating_avg),
  rating_count: num(p.rating_count),
  completed_count: num(p.completed_count),
  languages: p.languages ?? [],
  specializations: p.specializations ?? [],
});

/** How many active Pandits serve a place for a pooja (0 → no booking or payment; offer "Notify me"). */
export async function panditCoverage(lat: number, lng: number, poojaSlug: string): Promise<number> {
  return Number(unwrap<number>(await supabase.rpc('pandit_coverage', { p_lat: lat, p_lng: lng, p_pooja_slug: poojaSlug })) ?? 0);
}

/** "Notify me when a Pandit serves this place for this pooja." */
export async function joinPanditWaitlist(i: { poojaId: string; lat: number; lng: number; locality: string; city: string; pincode: string }): Promise<void> {
  unwrap(
    await supabase.rpc('join_pandit_waitlist', { p_pooja_id: i.poojaId, p_lat: i.lat, p_lng: i.lng, p_locality: i.locality, p_city: i.city, p_pincode: i.pincode }),
  );
}

/** A Pandit's coming days off (IST dates). */
export async function priestDaysOff(priestId: string): Promise<{ starts_on: string; ends_on: string }[]> {
  return unwrap<{ starts_on: string; ends_on: string }[]>(await supabase.rpc('priest_days_off', { p_priest_id: priestId })) ?? [];
}

/** The signed-in Pandit's days off from today. */
export async function myDaysOff(priestId: string): Promise<{ id: string; starts_on: string; ends_on: string; note: string | null }[]> {
  const { data, error } = await supabase
    .from('priest_leaves')
    .select('id, starts_on, ends_on, note')
    .eq('priest_id', priestId)
    .gte('ends_on', todayIST())
    .order('starts_on');
  if (error) throw error;
  return data ?? [];
}

export async function addDaysOff(from: string, to: string, note: string | null): Promise<void> {
  unwrap(await supabase.rpc('add_priest_leave', { p_starts: from, p_ends: to, p_note: note }));
}

export async function removeDaysOff(id: string): Promise<void> {
  unwrap(await supabase.rpc('remove_priest_leave', { p_id: id }));
}

export async function nearbyPriests(lat: number, lng: number, poojaSlug: string | null): Promise<NearbyPriest[]> {
  const rows = unwrap<NearbyPriest[]>(
    await supabase.rpc('nearby_priests', { p_lat: lat, p_lng: lng, p_pooja_slug: poojaSlug, p_limit: 50 }),
  );
  return (rows ?? []).map((r) => ({ ...normalizePriest(r), distance_km: num(r.distance_km) }));
}

export async function fetchPriestPublic(id: string): Promise<PriestPublic | null> {
  const row = unwrap<PriestPublic | null>(await supabase.from('priest_directory').select('*').eq('id', id).maybeSingle());
  return row ? normalizePriest(row) : null;
}

export async function fetchPriestReviews(priestId: string): Promise<Review[]> {
  return unwrap<Review[]>(
    await supabase.from('reviews').select('*').eq('priest_id', priestId).order('created_at', { ascending: false }).limit(50),
  );
}

// ------------------------------------------------------------------------------------------
// Bookings (devotee)
// ------------------------------------------------------------------------------------------
export type BookingPooja = Pick<
  Pooja,
  'id' | 'name' | 'slug' | 'deity' | 'name_sanskrit' | 'duration_minutes' | 'duration_max_minutes' | 'translations' | 'image_url' | 'price_varies' | 'base_dakshina'
>;
export type BookingWithPooja = Booking & { poojas: BookingPooja | null };

const POOJA_REF = 'poojas(id, name, slug, deity, name_sanskrit, duration_minutes, duration_max_minutes, translations, image_url, price_varies, base_dakshina)';
const BOOKING_SELECT = `*, ${POOJA_REF}`;

export interface CreateBookingInput {
  poojaId: string;
  scheduledStart: Date;
  muhuratLabel: string;
  samagriOption: SamagriOption;
  paymentOption: PaymentOption;
  assignmentMode: AssignmentMode;
  priestId: string | null;
  contactName: string;
  contactPhone: string;
  addressLine: string;
  locality: string;
  city: string;
  pincode: string;
  lat: number;
  lng: number;
  notes: string | null;
  /** KIT only: the ticked cart lines (null = the pooja's default kit) */
  samagriItems: CartLineInput[] | null;
  /** Typed offer code; null = the server applies the best automatic offer */
  couponCode: string | null;
  /** AUTO only: offer the booking first to Pandits who speak this language (null = any) */
  language?: string | null;
}

export async function createBooking(i: CreateBookingInput): Promise<Booking> {
  return unwrap<Booking>(
    await supabase.rpc('create_booking', {
      p_pooja_id: i.poojaId,
      p_scheduled_start: i.scheduledStart.toISOString(),
      p_muhurat_label: i.muhuratLabel,
      p_samagri_option: i.samagriOption,
      p_payment_option: i.paymentOption,
      p_assignment_mode: i.assignmentMode,
      p_priest_id: i.assignmentMode === 'MANUAL' ? i.priestId : null,
      p_contact_name: i.contactName,
      p_contact_phone: i.contactPhone,
      p_address_line: i.addressLine,
      p_locality: i.locality,
      p_city: i.city,
      p_pincode: i.pincode,
      p_lat: i.lat,
      p_lng: i.lng,
      p_notes: i.notes,
      p_samagri_items: i.samagriOption === 'KIT' ? i.samagriItems : null,
      p_coupon_code: i.couponCode,
      p_language: i.assignmentMode === 'AUTO' ? (i.language ?? null) : null,
    }),
  );
}

export async function fetchMyBookings(userId: string): Promise<BookingWithPooja[]> {
  return unwrap<BookingWithPooja[]>(
    await supabase.from('bookings').select(BOOKING_SELECT).eq('user_id', userId).order('created_at', { ascending: false }).limit(200),
  );
}

export async function fetchBooking(id: string): Promise<BookingWithPooja | null> {
  return unwrap<BookingWithPooja | null>(await supabase.from('bookings').select(BOOKING_SELECT).eq('id', id).maybeSingle());
}

export async function fetchBookingOtp(bookingId: string): Promise<BookingOtp | null> {
  return unwrap<BookingOtp | null>(
    await supabase.from('booking_otps').select('booking_id, otp, failed_attempts').eq('booking_id', bookingId).maybeSingle(),
  );
}

export async function regenerateOtp(bookingId: string): Promise<string> {
  return unwrap<string>(await supabase.rpc('regenerate_booking_otp', { p_booking_id: bookingId }));
}

/** Change the date and time once, more than 24 hours before the pooja. */
export async function rescheduleBooking(bookingId: string, newStart: string, muhuratLabel: string): Promise<Booking> {
  return unwrap<Booking>(await supabase.rpc('reschedule_booking', { p_booking_id: bookingId, p_new_start: newStart, p_muhurat_label: muhuratLabel }));
}

/** Sankalpam details of a booking (devotee, or the Pandit once he has accepted); null if none yet. */
export async function fetchSankalpam(bookingId: string): Promise<BookingSankalpam | null> {
  const { data, error } = await supabase.from('booking_sankalpam').select('*').eq('booking_id', bookingId).maybeSingle();
  if (error) throw error;
  return (data as BookingSankalpam | null) ?? null;
}

/** The devotee's most recent sankalpam on another booking, to start a new one from. */
export async function lastSankalpam(userId: string, exceptBookingId: string): Promise<Pick<BookingSankalpam, 'gotra' | 'members'> | null> {
  const { data } = await supabase
    .from('booking_sankalpam')
    .select('gotra, members, bookings!inner(user_id)')
    .eq('bookings.user_id', userId)
    .neq('booking_id', exceptBookingId)
    .order('updated_at', { ascending: false })
    .limit(1)
    .maybeSingle();
  if (!data) return null;
  const row = data as unknown as Pick<BookingSankalpam, 'gotra' | 'members'>;
  return { gotra: row.gotra, members: row.members };
}

export async function saveSankalpam(bookingId: string, gotra: string, members: BookingSankalpam['members'], purpose: string): Promise<BookingSankalpam> {
  return unwrap<BookingSankalpam>(
    await supabase.rpc('set_booking_sankalpam', { p_booking_id: bookingId, p_gotra: gotra, p_members: members, p_purpose: purpose }),
  );
}

export async function cancelBooking(bookingId: string, reason: string): Promise<Booking> {
  return unwrap<Booking>(await supabase.rpc('cancel_booking', { p_booking_id: bookingId, p_reason: reason }));
}

/** What the devotee would pay / get back if they cancelled now (cancellation policy). */
export async function previewCancellation(bookingId: string): Promise<CancellationPreview> {
  const p = unwrap<CancellationPreview>(await supabase.rpc('preview_cancellation', { p_booking_id: bookingId }));
  return { ...p, paid: num(p.paid), fee: num(p.fee), refund: num(p.refund) };
}

/** The signed-in devotee's refunds for a booking or a Samagri order (RLS: own rows only). */
export async function fetchRefunds(target: { bookingIds?: string[]; orderIds?: string[] }): Promise<Refund[]> {
  const ids = target.bookingIds ?? target.orderIds ?? [];
  if (!ids.length) return [];
  const column = target.bookingIds ? 'booking_id' : 'samagri_order_id';
  return unwrap<Refund[]>(
    await supabase
      .from('refunds')
      .select('id, kind, user_id, booking_id, samagri_order_id, payment_id, amount, status, razorpay_refund_id, reason, error, created_by, created_at, processed_at')
      .in(column, ids)
      .order('created_at'),
  );
}

/** Set-returning RPC — the single counterparty row for the caller (never a phone number). */
export async function fetchBookingContact(bookingId: string): Promise<BookingContact | null> {
  const rows = unwrap<BookingContact[] | null>(await supabase.rpc('booking_contact', { p_booking_id: bookingId }));
  const first = rows?.[0];
  if (!first) return null;
  return { ...first, lat: first.lat == null ? null : num(first.lat), lng: first.lng == null ? null : num(first.lng) };
}

export async function fetchReviewForBooking(bookingId: string): Promise<Review | null> {
  return unwrap<Review | null>(await supabase.from('reviews').select('*').eq('booking_id', bookingId).maybeSingle());
}

export async function submitReview(bookingId: string, rating: number, comment: string): Promise<Review> {
  return unwrap<Review>(
    await supabase.rpc('submit_review', { p_booking_id: bookingId, p_rating: rating, p_comment: comment.trim() || null }),
  );
}

// ------------------------------------------------------------------------------------------
// Samagri orders
// ------------------------------------------------------------------------------------------
/** Order line with the catalog item (its name in every language and its picture). */
export type OrderItemRow = SamagriOrderItem & {
  samagri_items: Pick<SamagriItem, 'name' | 'pack_label' | 'translations' | 'slug' | 'category' | 'image_url'> | null;
};
export type OrderWithItems = SamagriOrder & { samagri_order_items: OrderItemRow[] };
export type OrderPooja = { name: string; slug: string; deity: string; translations: Translations | null; image_url: string | null };
export type OrderDetail = OrderWithItems & { poojas: OrderPooja | null };
export type OrderListRow = SamagriOrder & { poojas: Pick<OrderPooja, 'name' | 'slug' | 'translations'> | null; samagri_order_items: { qty: number }[] };

const ORDER_ITEMS_EMBED = 'samagri_order_items(*, samagri_items(name, pack_label, translations, slug, category, image_url))';

export interface CreateOrderInput {
  items: CartLineInput[];
  poojaId: string | null;
  contactName: string;
  contactPhone: string;
  addressLine: string;
  locality: string;
  city: string;
  pincode: string;
  lat: number | null;
  lng: number | null;
  notes: string | null;
  couponCode: string | null;
}

export async function createSamagriOrder(i: CreateOrderInput): Promise<SamagriOrder> {
  return unwrap<SamagriOrder>(
    await supabase.rpc('create_samagri_order', {
      p_items: i.items,
      p_pooja_id: i.poojaId,
      p_contact_name: i.contactName,
      p_contact_phone: i.contactPhone,
      p_address_line: i.addressLine,
      p_locality: i.locality,
      p_city: i.city,
      p_pincode: i.pincode,
      p_lat: i.lat,
      p_lng: i.lng,
      p_notes: i.notes,
      p_coupon_code: i.couponCode,
    }),
  );
}

export async function cancelSamagriOrder(orderId: string, reason: string | null): Promise<SamagriOrder> {
  return unwrap<SamagriOrder>(await supabase.rpc('cancel_samagri_order', { p_order_id: orderId, p_reason: reason }));
}

export async function fetchMyOrders(userId: string): Promise<OrderListRow[]> {
  return unwrap<OrderListRow[]>(
    await supabase
      .from('samagri_orders')
      .select('*, poojas(name, slug, translations), samagri_order_items(qty)')
      .eq('user_id', userId)
      .eq('fulfilment', 'DELIVERY')
      .order('created_at', { ascending: false })
      .limit(100),
  );
}

export async function fetchOrder(id: string): Promise<OrderDetail | null> {
  return unwrap<OrderDetail | null>(
    await supabase.from('samagri_orders').select(`*, ${ORDER_ITEMS_EMBED}, poojas(name, slug, deity, translations, image_url)`).eq('id', id).maybeSingle(),
  );
}

/** The itemised kit attached to a booking (WITH_PRIEST order), if the kit was itemised. */
export async function fetchKitOrder(bookingId: string): Promise<OrderWithItems | null> {
  return unwrap<OrderWithItems | null>(
    await supabase.from('samagri_orders').select(`*, ${ORDER_ITEMS_EMBED}`).eq('booking_id', bookingId).eq('fulfilment', 'WITH_PRIEST').maybeSingle(),
  );
}

// ------------------------------------------------------------------------------------------
// History (devotee)
// ------------------------------------------------------------------------------------------
export interface HistoryFilter {
  year: number | null;
  /** 0–11, only with a year */
  month: number | null;
  poojaId: string | null;
  /** Free text: matched against the booking / order code and (via `searchPoojaIds`) pooja names */
  search: string;
  /** Pooja ids whose name in any language matches `search` (resolved from the catalog) */
  searchPoojaIds: string[];
}

/** [from, to) in IST for a year / month filter. */
export function istRange(year: number, month: number | null): [string, string] {
  const pad = (n: number) => String(n).padStart(2, '0');
  if (month == null) return [`${year}-01-01T00:00:00+05:30`, `${year + 1}-01-01T00:00:00+05:30`];
  const nextY = month === 11 ? year + 1 : year;
  const nextM = month === 11 ? 0 : month + 1;
  return [`${year}-${pad(month + 1)}-01T00:00:00+05:30`, `${nextY}-${pad(nextM + 1)}-01T00:00:00+05:30`];
}

/** PostgREST `or` filter for a search box, or null when the text can match nothing. */
function searchClause(f: HistoryFilter, codeColumn: string): string | null | undefined {
  const text = f.search.trim();
  if (!text) return undefined;
  const code = text.replace(/[^A-Za-z0-9-]/g, '');
  const parts: string[] = [];
  if (code.length >= 2) parts.push(`${codeColumn}.ilike.*${code}*`);
  if (f.searchPoojaIds.length) parts.push(`pooja_id.in.(${f.searchPoojaIds.join(',')})`);
  return parts.length ? parts.join(',') : null;
}

// A narrow structural view of the PostgREST builder, so one helper can filter several selects.
interface Filterable<Q> {
  gte(column: string, value: string): Q;
  lt(column: string, value: string): Q;
  eq(column: string, value: string): Q;
  or(filters: string): Q;
}

function applyFilter<Q extends Filterable<Q>>(q: Q, f: HistoryFilter, dateColumn: string, codeColumn: string): Q | null {
  let out = q;
  if (f.year != null) {
    const [from, to] = istRange(f.year, f.month);
    out = out.gte(dateColumn, from).lt(dateColumn, to);
  }
  if (f.poojaId) out = out.eq('pooja_id', f.poojaId);
  const clause = searchClause(f, codeColumn);
  if (clause === null) return null;
  if (clause) out = out.or(clause);
  return out;
}

export interface Page<T> {
  rows: T[];
  count: number;
}

/**
 * A page from a ranged, counted select. When rows disappear between pages (e.g. a booking was
 * cancelled meanwhile) the requested range can lie past the end — PostgREST answers 416 / PGRST103;
 * that simply means "no more rows".
 */
function pageOf<T>(res: { data: unknown; error: { message: string; code?: string } | null; count: number | null }, offset: number): Page<T> {
  if (res.error) {
    if (res.error.code === 'PGRST103') return { rows: [], count: offset };
    throw res.error;
  }
  return { rows: (res.data ?? []) as T[], count: res.count ?? 0 };
}

export async function fetchBookingHistory(userId: string, statuses: BookingStatus[], f: HistoryFilter, offset: number, limit: number): Promise<Page<BookingWithPooja>> {
  const base = supabase.from('bookings').select(BOOKING_SELECT, { count: 'exact' }).eq('user_id', userId).in('status', statuses);
  const q = applyFilter(base, f, 'scheduled_start', 'booking_code');
  if (!q) return { rows: [], count: 0 };
  return pageOf<BookingWithPooja>(await q.order('scheduled_start', { ascending: false }).range(offset, offset + limit - 1), offset);
}

export interface BookingTotals {
  count: number;
  spent: number;
  tips: number;
  saved: number;
}

/** Sums over every booking matching the filters (not just the loaded page). */
export async function fetchBookingTotals(userId: string, statuses: BookingStatus[], f: HistoryFilter): Promise<BookingTotals> {
  const base = supabase
    .from('bookings')
    .select('status, amount_paid, total_amount, tip_amount, discount_amount, commission_amount')
    .eq('user_id', userId)
    .in('status', statuses);
  const q = applyFilter(base, f, 'scheduled_start', 'booking_code');
  if (!q) return { count: 0, spent: 0, tips: 0, saved: 0 };
  type Row = { status: BookingStatus; amount_paid: number; total_amount: number; tip_amount: number; discount_amount: number; commission_amount: number | null };
  const rows = unwrap<Row[]>(await q.limit(1000));
  // Commission bookings: the rest of the Dakshina was paid to the Pandit directly, so a completed
  // one cost its full total even when the Pandit didn't mark the cash in the app.
  const paid = (r: Row) => (r.commission_amount != null && r.status === 'COMPLETED' ? Math.max(r.amount_paid, r.total_amount) : r.amount_paid);
  return rows.reduce(
    (t, r) => ({ count: t.count + 1, spent: t.spent + paid(r) + r.tip_amount, tips: t.tips + r.tip_amount, saved: t.saved + r.discount_amount }),
    { count: 0, spent: 0, tips: 0, saved: 0 },
  );
}

export async function fetchOrderHistory(userId: string, f: HistoryFilter, offset: number, limit: number): Promise<Page<OrderListRow>> {
  const base = supabase
    .from('samagri_orders')
    .select('*, poojas(name, slug, translations), samagri_order_items(qty)', { count: 'exact' })
    .eq('user_id', userId)
    .eq('fulfilment', 'DELIVERY');
  const q = applyFilter(base, f, 'created_at', 'order_code');
  if (!q) return { rows: [], count: 0 };
  return pageOf<OrderListRow>(await q.order('created_at', { ascending: false }).range(offset, offset + limit - 1), offset);
}

export async function fetchOrderTotals(userId: string, f: HistoryFilter): Promise<BookingTotals> {
  const base = supabase
    .from('samagri_orders')
    .select('total_amount, discount_amount, payment_status, status')
    .eq('user_id', userId)
    .eq('fulfilment', 'DELIVERY');
  const q = applyFilter(base, f, 'created_at', 'order_code');
  if (!q) return { count: 0, spent: 0, tips: 0, saved: 0 };
  const rows = unwrap<{ total_amount: number; discount_amount: number; payment_status: string; status: string }[]>(await q.limit(1000));
  return rows.reduce(
    (t, r) => {
      const counts = r.payment_status === 'PAID' && r.status !== 'CANCELLED';
      return { count: t.count + 1, spent: t.spent + (counts ? r.total_amount : 0), tips: 0, saved: t.saved + (counts ? r.discount_amount : 0) };
    },
    { count: 0, spent: 0, tips: 0, saved: 0 },
  );
}

/** Booking ids (of those given) that the signed-in devotee has already reviewed. */
export async function fetchReviewedBookingIds(bookingIds: string[]): Promise<Set<string>> {
  if (!bookingIds.length) return new Set();
  const rows = unwrap<{ booking_id: string }[]>(await supabase.from('reviews').select('booking_id').in('booking_id', bookingIds));
  return new Set(rows.map((r) => r.booking_id));
}

// ------------------------------------------------------------------------------------------
// Receipts
// ------------------------------------------------------------------------------------------
export type PaymentRow = Pick<
  Payment,
  'id' | 'purpose' | 'method' | 'amount_paise' | 'status' | 'razorpay_payment_id' | 'razorpay_payment_link_id' | 'captured_at' | 'created_at' | 'utr'
>;

const PAYMENT_COLUMNS = 'id, purpose, method, amount_paise, status, razorpay_payment_id, razorpay_payment_link_id, captured_at, created_at, utr';

export interface BookingReceiptData {
  booking: BookingWithPooja;
  place: { contact_name: string; address_line: string } | null;
  kit: OrderWithItems | null;
  payments: PaymentRow[];
  refunds: Refund[];
  priestName: string | null;
}

export async function fetchBookingReceiptData(bookingId: string): Promise<BookingReceiptData> {
  const booking = await fetchBooking(bookingId);
  if (!booking) throw new Error('BOOKING_NOT_FOUND');
  const [place, kit, payments, refunds, priest] = await Promise.all([
    supabase.from('booking_private').select('contact_name, address_line').eq('booking_id', bookingId).maybeSingle(),
    fetchKitOrder(bookingId),
    supabase.from('payments').select(PAYMENT_COLUMNS).eq('booking_id', bookingId).in('status', ['CAPTURED', 'REFUNDED']).order('created_at'),
    fetchRefunds({ bookingIds: [bookingId] }),
    booking.priest_id ? fetchPriestPublic(booking.priest_id) : Promise.resolve(null),
  ]);
  return {
    booking,
    place: (place.data as BookingReceiptData['place']) ?? null,
    kit,
    payments: unwrap<PaymentRow[]>(payments) ?? [],
    refunds,
    priestName: priest?.full_name ?? null,
  };
}

export interface OrderReceiptData {
  order: OrderDetail;
  payments: PaymentRow[];
  refunds: Refund[];
}

export async function fetchOrderReceiptData(orderId: string): Promise<OrderReceiptData> {
  const [order, payments, refunds] = await Promise.all([
    fetchOrder(orderId),
    supabase.from('payments').select(PAYMENT_COLUMNS).eq('samagri_order_id', orderId).in('status', ['CAPTURED', 'REFUNDED']).order('created_at'),
    fetchRefunds({ orderIds: [orderId] }),
  ]);
  if (!order) throw new Error('ORDER_NOT_FOUND');
  return { order, payments: unwrap<PaymentRow[]>(payments) ?? [], refunds };
}

// ------------------------------------------------------------------------------------------
// Messages
// ------------------------------------------------------------------------------------------
export async function fetchMessages(bookingId: string): Promise<Message[]> {
  return unwrap<Message[]>(
    await supabase.from('messages').select('*').eq('booking_id', bookingId).order('created_at', { ascending: true }).limit(500),
  );
}

export async function sendMessage(bookingId: string, senderId: string, body: string): Promise<Message> {
  return unwrap<Message>(
    await supabase.from('messages').insert({ booking_id: bookingId, sender_id: senderId, body: body.trim() }).select('*').single(),
  );
}

// ------------------------------------------------------------------------------------------
// Priest self-service
// ------------------------------------------------------------------------------------------
export async function fetchMyPriest(userId: string): Promise<Priest | null> {
  const row = unwrap<Priest | null>(await supabase.from('priests').select('*').eq('id', userId).maybeSingle());
  return row ? { ...row, rating_avg: num(row.rating_avg), base_lat: num(row.base_lat), base_lng: num(row.base_lng) } : null;
}

export interface PriestProfileInput {
  fullName: string;
  phone: string;
  gotra: string;
  vedicSchool: string;
  vedicQualification: string;
  languages: string[];
  specializations: string[];
  yearsExperience: number;
  bio: string;
  baseCity: string;
  lat: number;
  lng: number;
  serviceRadiusKm: number;
  idProofPath: string | null;
}

export async function upsertMyPriestProfile(i: PriestProfileInput): Promise<Priest> {
  return unwrap<Priest>(
    await supabase.rpc('upsert_my_priest_profile', {
      p_full_name: i.fullName,
      p_phone: i.phone,
      p_gotra: i.gotra,
      p_vedic_school: i.vedicSchool,
      p_vedic_qualification: i.vedicQualification,
      p_languages: i.languages,
      p_specializations: i.specializations,
      p_years_experience: i.yearsExperience,
      p_bio: i.bio,
      p_base_city: i.baseCity,
      p_lat: i.lat,
      p_lng: i.lng,
      p_service_radius_km: i.serviceRadiusKm,
      p_id_proof_path: i.idProofPath,
    }),
  );
}

export async function setPriestAvailability(available: boolean): Promise<Priest> {
  return unwrap<Priest>(await supabase.rpc('set_priest_availability', { p_available: available }));
}

const ID_PROOF_TYPES: Record<string, string> = {
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  png: 'image/png',
  webp: 'image/webp',
  pdf: 'application/pdf',
};

export const ID_PROOF_MAX_BYTES = 5 * 1024 * 1024;

/** Uploads a local file URI to the private `priest-documents` bucket; returns the object path. */
export async function uploadIdProof(userId: string, file: { uri: string; name?: string | null; mimeType?: string | null }): Promise<string> {
  const fromName = file.name?.split('.').pop()?.toLowerCase();
  const fromMime = Object.entries(ID_PROOF_TYPES).find(([, m]) => m === file.mimeType)?.[0];
  const ext = fromName && ID_PROOF_TYPES[fromName] ? fromName : (fromMime ?? 'jpg');
  const contentType = ID_PROOF_TYPES[ext];
  const response = await fetch(file.uri);
  const buffer = await response.arrayBuffer();
  if (buffer.byteLength > ID_PROOF_MAX_BYTES) throw new Error('ID_PROOF_TOO_LARGE');
  const path = `${userId}/id-proof-${Date.now()}.${ext === 'jpeg' ? 'jpg' : ext}`;
  const { error } = await supabase.storage.from('priest-documents').upload(path, buffer, { contentType, upsert: false });
  if (error) throw error;
  return path;
}

/** What Yagnika owes the Pandit (or the reverse) — see priest_balance_rows() in SQL. */
export async function fetchMyBalance(): Promise<PriestBalance | null> {
  const rows = unwrap<PriestBalance[] | null>(await supabase.rpc('my_priest_balance'));
  const r = rows?.[0];
  if (!r) return null;
  return {
    ...r,
    completed_bookings: num(r.completed_bookings),
    earned: num(r.earned),
    cash_collected: num(r.cash_collected),
    paid_to_priest: num(r.paid_to_priest),
    received_from_priest: num(r.received_from_priest),
    balance: num(r.balance),
  };
}

export async function fetchMyPayouts(priestId: string): Promise<PriestPayout[]> {
  return unwrap<PriestPayout[]>(
    await supabase.from('priest_payouts').select('*').eq('priest_id', priestId).order('paid_at', { ascending: false }).limit(200),
  );
}

// ------------------------------------------------------------------------------------------
// Priest leads & job lifecycle
// ------------------------------------------------------------------------------------------
export async function fetchNearbyLeads(): Promise<Lead[]> {
  const rows = unwrap<Lead[] | null>(await supabase.rpc('nearby_leads'));
  return (rows ?? []).map((l) => ({ ...l, distance_km: num(l.distance_km) }));
}

export async function acceptBooking(id: string): Promise<Booking> {
  return unwrap<Booking>(await supabase.rpc('accept_booking', { p_booking_id: id }));
}

export async function declineBooking(id: string): Promise<void> {
  unwrap(await supabase.rpc('decline_booking', { p_booking_id: id }));
}

export async function releaseBooking(id: string): Promise<void> {
  unwrap(await supabase.rpc('release_booking', { p_booking_id: id }));
}

export async function markEnRoute(id: string): Promise<Booking> {
  return unwrap<Booking>(await supabase.rpc('mark_en_route', { p_booking_id: id }));
}

export async function startRitual(id: string, otp: string): Promise<StartRitualResult> {
  return unwrap<StartRitualResult>(await supabase.rpc('start_ritual', { p_booking_id: id, p_otp: otp }));
}

export async function completeBooking(id: string): Promise<Booking> {
  return unwrap<Booking>(await supabase.rpc('complete_booking', { p_booking_id: id }));
}

export async function recordCashPayment(id: string): Promise<Booking> {
  return unwrap<Booking>(await supabase.rpc('record_cash_payment', { p_booking_id: id }));
}

/**
 * A booking as its Pandit sees it: the devotee's offer discount is Yagnika's business, so it is
 * blanked out (dakshina_amount is never reduced by an offer).
 */
export const forPriest = <T extends Booking>(b: T): T => ({ ...b, discount_amount: 0, coupon_code: null, offer_id: null });

export async function fetchPriestJobs(priestId: string): Promise<BookingWithPooja[]> {
  const rows = unwrap<BookingWithPooja[]>(
    await supabase.from('bookings').select(BOOKING_SELECT).eq('priest_id', priestId).order('scheduled_start', { ascending: true }).limit(500),
  );
  return rows.map(forPriest);
}

// ------------------------------------------------------------------------------------------
// Priest history & reviews
// ------------------------------------------------------------------------------------------
/** Pandit-safe columns: no discount, coupon, offer or devotee total. */
const PRIEST_HISTORY_COLUMNS = `id, booking_code, pooja_id, status, scheduled_start, scheduled_end, samagri_option, dakshina_amount, samagri_amount, tip_amount, payment_status, payment_option, commission_amount, direct_balance, cancellation_fee, locality, city, pincode, completed_at, cancelled_at, cancel_reason, ${POOJA_REF}`;

export type PriestHistoryRow = Pick<
  Booking,
  | 'id'
  | 'booking_code'
  | 'pooja_id'
  | 'status'
  | 'scheduled_start'
  | 'scheduled_end'
  | 'samagri_option'
  | 'dakshina_amount'
  | 'samagri_amount'
  | 'tip_amount'
  | 'payment_status'
  | 'payment_option'
  | 'commission_amount'
  | 'direct_balance'
  | 'cancellation_fee'
  | 'locality'
  | 'city'
  | 'pincode'
  | 'completed_at'
  | 'cancelled_at'
  | 'cancel_reason'
> & { poojas: BookingPooja | null };

export async function fetchPriestHistory(priestId: string, statuses: BookingStatus[], f: HistoryFilter, offset: number, limit: number): Promise<Page<PriestHistoryRow>> {
  const base = supabase.from('bookings').select(PRIEST_HISTORY_COLUMNS, { count: 'exact' }).eq('priest_id', priestId).in('status', statuses);
  const q = applyFilter(base, f, 'scheduled_start', 'booking_code');
  if (!q) return { rows: [], count: 0 };
  return pageOf<PriestHistoryRow>(await q.order('scheduled_start', { ascending: false }).range(offset, offset + limit - 1), offset);
}

/**
 * What the Pandit earned on one booking: the Dakshina (minus Yagnika's commission on commission
 * bookings — that part was paid to Yagnika) plus tips; late-cancellation fees on cancelled ones.
 */
export const priestEarning = (r: Pick<Booking, 'status' | 'dakshina_amount' | 'tip_amount' | 'commission_amount' | 'cancellation_fee'>): number =>
  r.status === 'COMPLETED' ? r.dakshina_amount - (r.commission_amount ?? 0) + r.tip_amount : r.status === 'CANCELLED' ? (r.cancellation_fee ?? 0) : 0;

/** Month ("YYYY-MM" IST, by scheduled start) → what the Pandit earned (see priestEarning). */
export async function fetchPriestMonthTotals(priestId: string, statuses: BookingStatus[], f: HistoryFilter): Promise<{ months: Record<string, number>; earned: number; count: number }> {
  const base = supabase
    .from('bookings')
    .select('scheduled_start, dakshina_amount, tip_amount, status, commission_amount, cancellation_fee')
    .eq('priest_id', priestId)
    .in('status', statuses);
  const q = applyFilter(base, f, 'scheduled_start', 'booking_code');
  if (!q) return { months: {}, earned: 0, count: 0 };
  const rows = unwrap<
    { scheduled_start: string; dakshina_amount: number; tip_amount: number; status: BookingStatus; commission_amount: number | null; cancellation_fee: number }[]
  >(await q.limit(1000));
  const months: Record<string, number> = {};
  let earned = 0;
  for (const r of rows) {
    const d = new Date(new Date(r.scheduled_start).getTime() + 330 * 60000);
    const key = `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}`;
    const amount = priestEarning(r);
    months[key] = (months[key] ?? 0) + amount;
    earned += amount;
  }
  return { months, earned, count: rows.length };
}

/** Cash the Pandit collected (₹) per booking id, from the booking payments the Pandit can read. */
export async function fetchCashByBooking(bookingIds: string[]): Promise<Record<string, number>> {
  if (!bookingIds.length) return {};
  const rows = unwrap<{ booking_id: string; amount_paise: number }[]>(
    await supabase.from('payments').select('booking_id, amount_paise').in('booking_id', bookingIds).eq('method', 'CASH').eq('status', 'CAPTURED'),
  );
  const out: Record<string, number> = {};
  for (const r of rows) out[r.booking_id] = (out[r.booking_id] ?? 0) + Math.round(r.amount_paise / 100);
  return out;
}

export async function fetchReviewsForBookings(bookingIds: string[]): Promise<Record<string, Pick<Review, 'rating' | 'comment'>>> {
  if (!bookingIds.length) return {};
  const rows = unwrap<{ booking_id: string; rating: number; comment: string | null }[]>(
    await supabase.from('reviews').select('booking_id, rating, comment').in('booking_id', bookingIds),
  );
  return Object.fromEntries(rows.map((r) => [r.booking_id, { rating: r.rating, comment: r.comment }]));
}

export type PriestReviewRow = Review & {
  bookings: { booking_code: string; scheduled_start: string; poojas: Pick<Pooja, 'name' | 'slug' | 'translations'> | null } | null;
};

export async function fetchMyReviews(priestId: string, offset: number, limit: number): Promise<Page<PriestReviewRow>> {
  return pageOf<PriestReviewRow>(
    await supabase
      .from('reviews')
      .select('*, bookings(booking_code, scheduled_start, poojas(name, slug, translations))', { count: 'exact' })
      .eq('priest_id', priestId)
      .order('created_at', { ascending: false })
      .range(offset, offset + limit - 1),
    offset,
  );
}

// ------------------------------------------------------------------------------------------
// Pandit KYC & payout account
// ------------------------------------------------------------------------------------------
export async function fetchMyKyc(priestId: string): Promise<PriestKyc | null> {
  return unwrap<PriestKyc | null>(await supabase.from('priest_kyc').select('*').eq('priest_id', priestId).maybeSingle());
}

/** Uploads the masked Aadhaar to `priest-documents/<uid>/aadhaar-masked-<ts>.<ext>` (≤ 5 MB). */
export async function uploadMaskedAadhaar(userId: string, file: { uri: string; name?: string | null; mimeType?: string | null }): Promise<string> {
  const fromName = file.name?.split('.').pop()?.toLowerCase();
  const fromMime = Object.entries(ID_PROOF_TYPES).find(([, m]) => m === file.mimeType)?.[0];
  const ext = fromName && ID_PROOF_TYPES[fromName] ? fromName : (fromMime ?? 'jpg');
  const response = await fetch(file.uri);
  const buffer = await response.arrayBuffer();
  if (buffer.byteLength > ID_PROOF_MAX_BYTES) throw new Error('ID_PROOF_TOO_LARGE');
  const path = `${userId}/aadhaar-masked-${Date.now()}.${ext === 'jpeg' ? 'jpg' : ext}`;
  const { error } = await supabase.storage.from('priest-documents').upload(path, buffer, { contentType: ID_PROOF_TYPES[ext], upsert: false });
  if (error) throw error;
  return path;
}

export interface KycInput {
  aadhaarLast4: string;
  aadhaarDocPath: string;
  accountHolderName: string | null;
  accountNumber: string | null;
  ifsc: string | null;
  bankName: string | null;
  upiId: string | null;
}

export async function upsertMyKyc(i: KycInput): Promise<PriestKyc> {
  return unwrap<PriestKyc>(
    await supabase.rpc('upsert_my_priest_kyc', {
      p_aadhaar_last4: i.aadhaarLast4,
      p_aadhaar_doc_path: i.aadhaarDocPath,
      p_account_holder_name: i.accountHolderName,
      p_account_number: i.accountNumber,
      p_ifsc: i.ifsc,
      p_bank_name: i.bankName,
      p_upi_id: i.upiId,
    }),
  );
}

export interface IfscInfo {
  bank: string;
  branch: string;
  city: string | null;
}

/** Bank / branch for an IFSC from Razorpay's free IFSC API; null when the code doesn't exist. */
export async function lookupIfsc(ifsc: string): Promise<IfscInfo | null> {
  const res = await fetch(`https://ifsc.razorpay.com/${encodeURIComponent(ifsc)}`);
  if (res.status === 404) return null;
  if (!res.ok) throw new Error(`IFSC_LOOKUP_${res.status}`);
  const j = (await res.json()) as { BANK?: string; BRANCH?: string; CITY?: string };
  return j.BANK ? { bank: j.BANK, branch: j.BRANCH ?? '', city: j.CITY ?? null } : null;
}

// ------------------------------------------------------------------------------------------
// Live location while the Pandit is "On the way"
// ------------------------------------------------------------------------------------------
/** The devotee's pin for their own booking (exact location, from booking_private). */
export async function fetchBookingPin(bookingId: string): Promise<{ lat: number; lng: number } | null> {
  const row = unwrap<{ lat: number; lng: number } | null>(await supabase.from('booking_private').select('lat, lng').eq('booking_id', bookingId).maybeSingle());
  return row && Number.isFinite(num(row.lat)) && !(num(row.lat) === 0 && num(row.lng) === 0) ? { lat: num(row.lat), lng: num(row.lng) } : null;
}

export async function fetchLiveLocation(bookingId: string): Promise<BookingLiveLocation | null> {
  const row = unwrap<BookingLiveLocation | null>(await supabase.from('booking_live_locations').select('*').eq('booking_id', bookingId).maybeSingle());
  return row ? { ...row, lat: num(row.lat), lng: num(row.lng) } : null;
}

/** Pandit only, while PRIEST_EN_ROUTE; the server keeps at most one point per 4 s. */
export async function updateMyLiveLocation(
  bookingId: string,
  p: { lat: number; lng: number; accuracy: number | null; heading: number | null; speed: number | null },
): Promise<string> {
  return unwrap<string>(
    await supabase.rpc('update_my_live_location', {
      p_booking_id: bookingId,
      p_lat: p.lat,
      p_lng: p.lng,
      p_accuracy: p.accuracy,
      p_heading: p.heading,
      p_speed: p.speed,
    }),
  );
}

// ------------------------------------------------------------------------------------------
// Help & support chat (user ↔ Yagnika team)
// ------------------------------------------------------------------------------------------
export type SupportThreadRow = SupportThread & {
  bookings: { booking_code: string } | null;
  samagri_orders: { order_code: string } | null;
};

const SUPPORT_THREAD_SELECT = '*, bookings(booking_code), samagri_orders(order_code)';

export async function fetchSupportThreads(userId: string): Promise<SupportThreadRow[]> {
  return unwrap<SupportThreadRow[]>(
    await supabase.from('support_threads').select(SUPPORT_THREAD_SELECT).eq('user_id', userId).order('last_message_at', { ascending: false }).limit(100),
  );
}

export async function fetchSupportThread(id: string): Promise<SupportThreadRow | null> {
  return unwrap<SupportThreadRow | null>(await supabase.from('support_threads').select(SUPPORT_THREAD_SELECT).eq('id', id).maybeSingle());
}

export async function fetchSupportMessages(threadId: string): Promise<SupportMessage[]> {
  return unwrap<SupportMessage[]>(
    await supabase.from('support_messages').select('*').eq('thread_id', threadId).order('created_at', { ascending: true }).limit(500),
  );
}

export async function startSupportThread(i: { subject: string; body: string; bookingId: string | null; orderId: string | null }): Promise<SupportThread> {
  return unwrap<SupportThread>(
    await supabase.rpc('start_support_thread', { p_subject: i.subject, p_body: i.body, p_booking_id: i.bookingId, p_order_id: i.orderId }),
  );
}

export async function sendSupportMessage(threadId: string, body: string): Promise<SupportMessage> {
  return unwrap<SupportMessage>(await supabase.rpc('send_support_message', { p_thread_id: threadId, p_body: body }));
}

export async function markSupportRead(threadId: string): Promise<void> {
  unwrap(await supabase.rpc('mark_support_read', { p_thread_id: threadId }));
}

export async function fetchSupportUnread(): Promise<number> {
  return num(unwrap<number | null>(await supabase.rpc('support_unread_count')));
}

/** Recent bookings / orders the user can attach to a new support conversation. */
export async function fetchSupportTopics(userId: string, asPriest: boolean): Promise<{
  bookings: { id: string; booking_code: string; scheduled_start: string; poojas: Pick<Pooja, 'name' | 'translations'> | null }[];
  orders: { id: string; order_code: string; created_at: string }[];
}> {
  const [bookings, orders] = await Promise.all([
    supabase
      .from('bookings')
      .select('id, booking_code, scheduled_start, poojas(name, translations)')
      .eq(asPriest ? 'priest_id' : 'user_id', userId)
      .order('scheduled_start', { ascending: false })
      .limit(20),
    asPriest
      ? Promise.resolve({ data: [], error: null })
      : supabase.from('samagri_orders').select('id, order_code, created_at').eq('user_id', userId).eq('fulfilment', 'DELIVERY').order('created_at', { ascending: false }).limit(20),
  ]);
  return {
    bookings: unwrap(bookings) ?? [],
    orders: unwrap(orders) ?? [],
  };
}

// ------------------------------------------------------------------------------------------
// Pay by UPI (manual verification by the Yagnika team)
// ------------------------------------------------------------------------------------------
export interface UpiSettings {
  upiId: string;
  payeeName: string;
  /** Pandit joining fee (for the fee's amount) */
  onboardingFee: number;
}

/** Fresh read of the UPI switch (never cached, so turning it off in Admin takes effect at once). */
export async function fetchUpiSettings(): Promise<UpiSettings | null> {
  const s = unwrap<{ upi_enabled: boolean; upi_id: string | null; upi_payee_name: string | null; priest_onboarding_fee: number } | null>(
    await supabase.from('platform_settings').select('upi_enabled, upi_id, upi_payee_name, priest_onboarding_fee').eq('id', 1).maybeSingle(),
  );
  return s?.upi_enabled && s.upi_id && s.upi_payee_name ? { upiId: s.upi_id, payeeName: s.upi_payee_name, onboardingFee: num(s.priest_onboarding_fee) } : null;
}

/** Admin → Settings switch: false while Razorpay is off (then only Pay by UPI). Fresh read, like UPI. */
export async function fetchRazorpayEnabled(): Promise<boolean> {
  const s = unwrap<{ razorpay_enabled?: boolean } | null>(
    await supabase.from('platform_settings').select('razorpay_enabled').eq('id', 1).maybeSingle(),
  );
  return s?.razorpay_enabled !== false;
}

export type UpiPurpose ='BOOKING_ADVANCE' | 'SAMAGRI_ORDER' | 'PRIEST_ONBOARDING' | 'DAKSHINA_TIP';

/** Submits the UTR; the amount is computed by the server (p_amount only for tips). */
export async function submitUpiPayment(i: { purpose: UpiPurpose; utr: string; bookingId?: string | null; orderId?: string | null; amount?: number | null }): Promise<Payment> {
  return unwrap<Payment>(
    await supabase.rpc('submit_upi_payment', {
      p_purpose: i.purpose,
      p_utr: i.utr,
      p_booking_id: i.bookingId ?? null,
      p_order_id: i.orderId ?? null,
      p_amount: i.purpose === 'DAKSHINA_TIP' ? (i.amount ?? null) : null,
    }),
  );
}

/** The latest manual-UPI payment for a booking / order / the Pandit fee. */
export async function fetchLatestUpiPayment(t: { purpose: UpiPurpose; bookingId?: string; orderId?: string; userId?: string }): Promise<Payment | null> {
  let q = supabase.from('payments').select('*').eq('method', 'UPI_MANUAL').eq('purpose', t.purpose);
  if (t.bookingId) q = q.eq('booking_id', t.bookingId);
  if (t.orderId) q = q.eq('samagri_order_id', t.orderId);
  if (t.userId) q = q.eq('user_id', t.userId);
  const rows = unwrap<Payment[]>(await q.order('created_at', { ascending: false }).limit(1));
  return rows[0] ?? null;
}
// ------------------------------------------------------------------------------------------
// Stotras (published texts only; admins edit them on the website)
// ------------------------------------------------------------------------------------------
export async function fetchStotraList(): Promise<StotraListItem[]> {
  return unwrap<StotraListItem[]>(
    await supabase.from('stotras').select(STOTRA_LIST_COLUMNS).eq('is_published', true).order('category').order('sort_order').order('title'),
  );
}

export async function fetchStotra(slug: string): Promise<Stotra | null> {
  return unwrap<Stotra | null>(await supabase.from('stotras').select('*').eq('slug', slug).eq('is_published', true).maybeSingle());
}
