/**
 * Typed data access for every table / RPC the app touches. All writes to protected tables go
 * through the security-definer RPCs in supabase/migrations; RLS guards every read.
 */
import type {
  Address,
  AssignmentMode,
  Booking,
  BookingContact,
  BookingOtp,
  Lead,
  Message,
  NearbyPriest,
  PaymentOption,
  PlatformSettings,
  Pooja,
  PoojaCategory,
  PoojaSamagri,
  Priest,
  PriestPublic,
  Profile,
  Review,
  SamagriItem,
  SamagriOption,
  StartRitualResult,
  UserRole,
} from '@yagnika/shared';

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

/** Only full_name / phone / avatar_url are client-updatable (column grants). */
export async function updateMyProfile(userId: string, patch: { full_name: string | null; phone: string | null }): Promise<Profile> {
  return unwrap<Profile>(await supabase.from('profiles').update(patch).eq('id', userId).select('*').single());
}

// ------------------------------------------------------------------------------------------
// Catalog
// ------------------------------------------------------------------------------------------
export type PoojaWithCategory = Pooja & { pooja_categories: Pick<PoojaCategory, 'slug' | 'name'> | null };
export type SamagriRow = PoojaSamagri & { samagri_items: SamagriItem };

export async function fetchSettings(): Promise<PlatformSettings> {
  return unwrap<PlatformSettings>(await supabase.from('platform_settings').select('*').eq('id', 1).single());
}

export async function fetchCategories(): Promise<PoojaCategory[]> {
  return unwrap<PoojaCategory[]>(await supabase.from('pooja_categories').select('*').order('sort_order'));
}

export async function fetchPoojas(): Promise<PoojaWithCategory[]> {
  return unwrap<PoojaWithCategory[]>(
    await supabase.from('poojas').select('*, pooja_categories(slug, name)').eq('is_active', true).order('sort_order'),
  );
}

export async function fetchPoojaBySlug(slug: string): Promise<PoojaWithCategory | null> {
  return unwrap<PoojaWithCategory | null>(
    await supabase.from('poojas').select('*, pooja_categories(slug, name)').eq('slug', slug).maybeSingle(),
  );
}

export async function fetchSamagri(poojaId: string): Promise<SamagriRow[]> {
  return unwrap<SamagriRow[]>(
    await supabase.from('pooja_samagri_map').select('*, samagri_items(*)').eq('pooja_id', poojaId).order('sort_order'),
  );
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

export async function nearbyPriests(lat: number, lng: number, poojaSlug: string | null): Promise<NearbyPriest[]> {
  const rows = unwrap<NearbyPriest[]>(
    await supabase.rpc('nearby_priests', { p_lat: lat, p_lng: lng, p_pooja_slug: poojaSlug, p_limit: 30 }),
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
export type BookingPooja = Pick<Pooja, 'id' | 'name' | 'slug' | 'deity' | 'name_sanskrit' | 'duration_minutes'>;
export type BookingWithPooja = Booking & { poojas: BookingPooja | null };

const BOOKING_SELECT = '*, poojas(id, name, slug, deity, name_sanskrit, duration_minutes)';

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
    }),
  );
}

export async function fetchMyBookings(userId: string): Promise<BookingWithPooja[]> {
  return unwrap<BookingWithPooja[]>(
    await supabase.from('bookings').select(BOOKING_SELECT).eq('user_id', userId).order('created_at', { ascending: false }),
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

export async function cancelBooking(bookingId: string, reason: string): Promise<Booking> {
  return unwrap<Booking>(await supabase.rpc('cancel_booking', { p_booking_id: bookingId, p_reason: reason }));
}

/** Set-returning RPC — the single counterparty row for the caller. */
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
  if (buffer.byteLength > ID_PROOF_MAX_BYTES) throw new Error('ID proof must be 5 MB or smaller.');
  const path = `${userId}/id-proof-${Date.now()}.${ext === 'jpeg' ? 'jpg' : ext}`;
  const { error } = await supabase.storage.from('priest-documents').upload(path, buffer, { contentType, upsert: false });
  if (error) throw error;
  return path;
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

export async function fetchPriestJobs(priestId: string): Promise<BookingWithPooja[]> {
  return unwrap<BookingWithPooja[]>(
    await supabase.from('bookings').select(BOOKING_SELECT).eq('priest_id', priestId).order('scheduled_start', { ascending: true }),
  );
}
