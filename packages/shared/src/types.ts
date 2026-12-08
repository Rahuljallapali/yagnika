/** Row types mirroring supabase/migrations/*.sql */
import type { Locale, Translations } from './i18n';

export type UserRole = 'USER' | 'PRIEST' | 'ADMIN';
export type VerificationStatus = 'PENDING' | 'APPROVED' | 'REJECTED' | 'SUSPENDED';
export type BookingStatus = 'PENDING' | 'ACCEPTED' | 'PRIEST_EN_ROUTE' | 'IN_PROGRESS' | 'COMPLETED' | 'CANCELLED';
export type SamagriOption = 'SELF' | 'KIT';
export type PaymentOption = 'ADVANCE' | 'PAY_AFTER';
export type BookingPaymentStatus = 'UNPAID' | 'ADVANCE_PAID' | 'PAID';
export type AssignmentMode = 'AUTO' | 'MANUAL';
export type PaymentPurpose = 'PRIEST_ONBOARDING' | 'BOOKING_ADVANCE' | 'BOOKING_BALANCE' | 'DAKSHINA_TIP' | 'SAMAGRI_ORDER';
export type SamagriFulfilment = 'WITH_PRIEST' | 'DELIVERY';
export type SamagriOrderStatus = 'PENDING_PAYMENT' | 'PLACED' | 'PACKED' | 'OUT_FOR_DELIVERY' | 'DELIVERED' | 'CANCELLED';
export type PaymentStatus = 'CREATED' | 'CAPTURED' | 'FAILED' | 'REFUNDED';
export type PaymentMethod = 'RAZORPAY' | 'CASH';

export interface Profile {
  id: string;
  role: UserRole | null;
  full_name: string | null;
  email: string | null;
  phone: string | null;
  avatar_url: string | null;
  preferred_language: 'en' | 'te' | 'hi';
  /** Set by Admin; a blocked account can't book, order, chat or review */
  is_blocked: boolean;
  blocked_reason: string | null;
  blocked_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface Priest {
  id: string;
  full_name: string;
  phone: string;
  gotra: string | null;
  vedic_school: string | null;
  vedic_qualification: string | null;
  languages: string[];
  specializations: string[];
  years_experience: number;
  bio: string | null;
  base_city: string;
  base_lat: number;
  base_lng: number;
  service_radius_km: number;
  id_proof_path: string | null;
  verification_status: VerificationStatus;
  verification_notes: string | null;
  verified_at: string | null;
  is_verified_paid: boolean;
  paid_at: string | null;
  is_available: boolean;
  rating_avg: number;
  rating_count: number;
  completed_count: number;
  created_at: string;
  updated_at: string;
}

/** Public projection — view `priest_directory` */
export interface PriestPublic {
  id: string;
  full_name: string;
  avatar_url: string | null;
  gotra: string | null;
  vedic_school: string | null;
  vedic_qualification: string | null;
  languages: string[];
  specializations: string[];
  years_experience: number;
  bio: string | null;
  base_city: string;
  service_radius_km: number;
  rating_avg: number;
  rating_count: number;
  completed_count: number;
}

/** RPC `nearby_priests` */
export interface NearbyPriest extends PriestPublic {
  distance_km: number;
}

export interface PoojaCategory {
  id: string;
  slug: string;
  name: string;
  description: string | null;
  sort_order: number;
  /** { te: { name, description }, hi: {...} } */
  translations: Translations;
}

export interface Pooja {
  id: string;
  slug: string;
  name: string;
  name_sanskrit: string | null;
  category_id: string;
  deity: string;
  occasions: string[];
  short_description: string;
  description: string;
  significance: string | null;
  duration_minutes: number;
  base_dakshina: number;
  samagri_kit_price: number;
  image_url: string | null;
  is_active: boolean;
  sort_order: number;
  created_at: string;
  /** { te: { name, deity, short_description, description, significance, occasions[] }, hi: {...} } */
  translations: Translations;
}

export interface SamagriItem {
  id: string;
  slug: string;
  name: string;
  name_hindi: string | null;
  category: string;
  description: string | null;
  /** ₹ per pack; 0 = not sold */
  price: number;
  /** What one pack is, e.g. "100 g pack" */
  pack_label: string;
  is_available: boolean;
  sort_order: number;
  /** Uploaded photo (public URL); null = show the generated artwork */
  image_url: string | null;
  /** false = always available; true = limited to stock_qty */
  track_stock: boolean;
  /** Packs on hand (may be negative if oversold) */
  stock_qty: number;
  /** Low-stock alert level */
  low_stock_at: number;
  /** { te: { name, pack_label }, hi: {...} } */
  translations: Translations;
}

export interface PoojaSamagri {
  pooja_id: string;
  samagri_item_id: string;
  quantity: string;
  is_optional: boolean;
  note: string | null;
  sort_order: number;
  /** Packs of the item needed for this pooja (cart default) */
  default_qty: number;
  samagri_items?: SamagriItem;
}

export interface PlatformSettings {
  id: number;
  priest_onboarding_fee: number;
  platform_fee: number;
  advance_percent: number;
  min_advance: number;
  delivery_fee: number;
  free_delivery_min: number;
  /** Home-page banner text per language */
  announcement: Partial<Record<Locale, string>>;
  announcement_active: boolean;
  updated_at: string;
}

export interface SamagriOrder {
  id: string;
  order_code: string;
  user_id: string;
  booking_id: string | null;
  pooja_id: string | null;
  fulfilment: SamagriFulfilment;
  status: SamagriOrderStatus;
  items_subtotal: number;
  delivery_fee: number;
  /** Reserved for offers / coupons */
  discount_amount: number;
  coupon_code: string | null;
  total_amount: number;
  payment_status: BookingPaymentStatus;
  contact_name: string | null;
  contact_phone: string | null;
  address_line: string | null;
  locality: string | null;
  city: string | null;
  pincode: string | null;
  lat: number | null;
  lng: number | null;
  notes: string | null;
  paid_at: string | null;
  packed_at: string | null;
  shipped_at: string | null;
  delivered_at: string | null;
  cancelled_at: string | null;
  cancel_reason: string | null;
  refunded_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface SamagriOrderItem {
  order_id: string;
  samagri_item_id: string;
  item_name: string;
  pack_label: string;
  unit_price: number;
  qty: number;
  line_total: number;
}

/** A cart line as sent to `create_booking(p_samagri_items)` / `create_samagri_order(p_items)` */
export interface CartLineInput {
  item_id: string;
  qty: number;
}

export interface Booking {
  id: string;
  booking_code: string;
  user_id: string;
  pooja_id: string;
  requested_priest_id: string | null;
  requested_at: string | null;
  priest_id: string | null;
  assignment_mode: AssignmentMode;
  status: BookingStatus;
  scheduled_start: string;
  scheduled_end: string;
  muhurat_label: string;
  samagri_option: SamagriOption;
  dakshina_amount: number;
  samagri_amount: number;
  platform_fee: number;
  total_amount: number;
  payment_option: PaymentOption;
  advance_amount: number;
  amount_paid: number;
  tip_amount: number;
  payment_status: BookingPaymentStatus;
  locality: string;
  city: string;
  pincode: string;
  notes: string | null;
  accepted_at: string | null;
  en_route_at: string | null;
  started_at: string | null;
  completed_at: string | null;
  cancelled_at: string | null;
  cancel_reason: string | null;
  cancelled_by: string | null;
  refunded_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface BookingOtp {
  booking_id: string;
  otp: string;
  failed_attempts: number;
}

/** RPC `nearby_leads` */
export interface Lead {
  booking_id: string;
  booking_code: string;
  pooja_id: string;
  pooja_name: string;
  pooja_slug: string;
  deity: string;
  duration_minutes: number;
  scheduled_start: string;
  scheduled_end: string;
  muhurat_label: string;
  samagri_option: SamagriOption;
  dakshina_amount: number;
  samagri_amount: number;
  total_amount: number;
  payment_option: PaymentOption;
  payment_status: BookingPaymentStatus;
  locality: string;
  city: string;
  pincode: string;
  distance_km: number;
  is_direct_request: boolean;
  created_at: string;
}

/** RPC `start_ritual` */
export type StartRitualResult =
  | { ok: true; booking: Booking }
  | { ok: false; error: 'INVALID_OTP' | 'OTP_LOCKED'; attempts_left: number };

/** RPC `booking_contact` — the counterparty for the caller */
export interface BookingContact {
  counterparty: 'PRIEST' | 'DEVOTEE';
  name: string;
  /** Always null: phone numbers are never shared between devotee and Pandit (use in-app chat) */
  phone: string | null;
  address_line: string | null;
  locality: string | null;
  city: string | null;
  pincode: string | null;
  lat: number | null;
  lng: number | null;
}

export interface Payment {
  id: string;
  user_id: string;
  booking_id: string | null;
  purpose: PaymentPurpose;
  method: PaymentMethod;
  amount_paise: number;
  currency: string;
  status: PaymentStatus;
  razorpay_order_id: string | null;
  razorpay_payment_link_id: string | null;
  razorpay_payment_id: string | null;
  created_at: string;
  captured_at: string | null;
}

export interface Review {
  id: string;
  booking_id: string;
  user_id: string;
  priest_id: string;
  reviewer_name: string;
  rating: number;
  comment: string | null;
  /** Hidden by Admin: not shown publicly, not counted in the rating */
  is_hidden: boolean;
  hidden_reason: string | null;
  created_at: string;
}

export interface Message {
  id: string;
  booking_id: string;
  sender_id: string;
  body: string;
  created_at: string;
}

export interface Address {
  id: string;
  user_id: string;
  label: string;
  contact_name: string;
  contact_phone: string;
  address_line: string;
  locality: string;
  city: string;
  pincode: string;
  lat: number;
  lng: number;
  is_default: boolean;
  created_at: string;
}

/** RPC `admin_dashboard_stats` */
export interface AdminStats {
  total_users: number;
  total_priests: number;
  active_priests: number;
  pending_verifications: number;
  total_bookings: number;
  open_bookings: number;
  completed_bookings: number;
  cancelled_bookings: number;
  gross_collected: number;
  onboarding_revenue: number;
  platform_fee_revenue: number;
  tips_total: number;
  refunds_due: number;
  samagri_orders_open: number;
  samagri_sales: number;
  suspended_priests: number;
  blocked_users: number;
  /** Open bookings with no Pandit yet */
  unassigned_bookings: number;
  /** …of which start within 24 hours */
  urgent_unassigned: number;
  low_stock_items: number;
  out_of_stock_items: number;
  /** Total owed to Pandits (positive balances) */
  payouts_due: number;
  hidden_reviews: number;
}

/** RPC `admin_booking_candidates` */
export interface AdminBookingCandidate {
  priest_id: string;
  full_name: string;
  avatar_url: string | null;
  base_city: string;
  distance_km: number | null;
  within_radius: boolean;
  specialization_match: boolean;
  is_available: boolean;
  /** Already booked within an hour of this slot */
  has_conflict: boolean;
  /** Declined / released this booking before */
  declined: boolean;
  rating_avg: number;
  rating_count: number;
  completed_count: number;
  years_experience: number;
  languages: string[];
}

export interface SamagriStockMovement {
  id: number;
  samagri_item_id: string;
  delta: number;
  stock_after: number;
  reason: string;
  order_id: string | null;
  actor_id: string | null;
  created_at: string;
}

export type PayoutDirection = 'TO_PRIEST' | 'FROM_PRIEST';
export type PayoutMethod = 'UPI' | 'BANK' | 'CASH' | 'OTHER';

export interface PriestPayout {
  id: string;
  priest_id: string;
  /** TO_PRIEST = Yagnika paid the Pandit; FROM_PRIEST = Pandit paid Yagnika (e.g. its share of cash collected) */
  direction: PayoutDirection;
  amount: number;
  method: PayoutMethod;
  reference: string | null;
  note: string | null;
  paid_at: string;
  created_by: string | null;
  created_at: string;
}

/** RPC `admin_priest_balances` / `my_priest_balance` (₹) */
export interface PriestBalance {
  priest_id: string;
  full_name: string;
  completed_bookings: number;
  /** Dakshina + tips on completed bookings */
  earned: number;
  /** Cash the Pandit collected from devotees (includes Yagnika's share) */
  cash_collected: number;
  paid_to_priest: number;
  received_from_priest: number;
  /** Positive = Yagnika owes the Pandit; negative = Pandit owes Yagnika */
  balance: number;
  last_payout_at: string | null;
}

export interface AdminAuditEntry {
  id: number;
  admin_id: string | null;
  action: string;
  entity: string;
  entity_id: string | null;
  details: Record<string, unknown>;
  created_at: string;
}

/** Edge function `create-payment` responses */
export type CreatePaymentRequest =
  | { purpose: 'PRIEST_ONBOARDING'; channel: PaymentChannel; return_url?: string }
  | { purpose: 'SAMAGRI_ORDER'; order_id: string; channel: PaymentChannel; return_url?: string }
  | { purpose: 'BOOKING_ADVANCE' | 'BOOKING_BALANCE'; booking_id: string; channel: PaymentChannel; return_url?: string }
  | { purpose: 'DAKSHINA_TIP'; booking_id: string; amount: number; channel: PaymentChannel; return_url?: string };

export type PaymentChannel = 'web' | 'mobile';

export type CreatePaymentResponse =
  | {
      channel: 'web';
      payment_id: string;
      key_id: string;
      order_id: string;
      amount_paise: number;
      currency: 'INR';
      name: string;
      description: string;
      prefill: { name?: string; email?: string; contact?: string };
    }
  | {
      channel: 'mobile';
      payment_id: string;
      short_url: string;
      amount_paise: number;
    };
