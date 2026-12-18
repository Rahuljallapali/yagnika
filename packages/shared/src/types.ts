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
export type PaymentMethod = 'RAZORPAY' | 'CASH' | 'UPI_MANUAL';

export interface Profile {
  id: string;
  role: UserRole | null;
  full_name: string | null;
  email: string | null;
  phone: string | null;
  avatar_url: string | null;
  preferred_language: 'en' | 'te' | 'hi';
  /** Admins only: FULL (everything) or SUPPORT (day-to-day work, no money, prices or settings) */
  admin_access?: 'FULL' | 'SUPPORT';
  /** Set when the user deleted their account (details anonymised, sign-in removed) */
  deleted_at: string | null;
  /** Set by Admin; a blocked account can't book, order, chat or review */
  is_blocked: boolean;
  blocked_reason: string | null;
  /** Family-date and booking reminder emails (absent before the notifications migration) */
  reminder_emails?: boolean;
  /** Push notification the day before major festivals */
  festival_push?: boolean;
  /** Vratam / tithi reminders chosen (DEVOTIONAL_ALERTS); absent before that migration */
  devotional_alerts?: string[];
  /** IST hour for the daily reminders (default 8), birth star 1..27, 6 AM Panchangam, japa hour */
  reminder_hour?: number;
  janma_nakshatra?: number | null;
  morning_panchangam?: boolean;
  japa_reminder_hour?: number | null;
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
  /** Activated by Admin without the joining fee */
  fee_waived: boolean;
  fee_waived_by: string | null;
  fee_waived_at: string | null;
  is_available: boolean;
  rating_avg: number;
  rating_count: number;
  completed_count: number;
  /** Storage paths (avatars bucket) of up to 6 pooja photos */
  gallery: string[];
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
  /** Storage paths (avatars bucket) of up to 6 pooja photos — on priest_directory, not on nearby_priests results */
  gallery?: string[];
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
  /** Set when the length depends on the rituals (e.g. 60–180 min); bookings reserve the Pandit for this */
  duration_max_minutes: number | null;
  base_dakshina: number;
  /** true = base_dakshina is a starting price ("₹5,000 onwards"); the Pandit confirms the final dakshina */
  price_varies: boolean;
  /** How many Pandits perform it: a lead Pandit accepts and brings the rest (1 = one Pandit) */
  pandits_needed: number;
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
  /** Yagnika's commission: % of the dakshina paid online at booking */
  commission_percent: number;
  /** Pay by UPI (manual verification) offered next to Razorpay */
  upi_enabled: boolean;
  upi_id: string | null;
  upi_payee_name: string | null;
  /** Razorpay checkout offered (off → Pay by UPI only, e.g. while Razorpay is in test mode) */
  razorpay_enabled: boolean;
  /** "Sign in with mobile number" shown (needs the SMS provider live) */
  sms_login_enabled: boolean;
  /** Home-page banner text per language */
  announcement: Partial<Record<Locale, string>>;
  announcement_active: boolean;
  /** Yagnika customer helpline (shown for poojas not listed); null = hidden */
  helpline_phone: string | null;
  /** The helpline number also takes WhatsApp messages */
  helpline_whatsapp: boolean;
  /** Helpline hours per language, e.g. { en: '9 am – 8 pm' } */
  helpline_hours: Partial<Record<Locale, string>>;
  /** Cancellation policy: free until this many hours before the muhurat */
  free_cancel_hours: number;
  /** Under this many hours (or Pandit on the way) the last-minute fee applies */
  last_minute_hours: number;
  /** Fee % of the booking value between last_minute_hours and free_cancel_hours */
  late_cancel_fee_percent: number;
  /** Fee % of the booking value inside last_minute_hours */
  last_minute_fee_percent: number;
  /** Business details for the Contact / policy pages and receipts */
  legal_name: string | null;
  support_email: string | null;
  business_address: string | null;
  gstin: string | null;
  /** Bookings still without a Pandit this many hours before the pooja are cancelled and refunded in full */
  auto_cancel_hours: number;
  /** Admin pages need the authenticator-app step (false only on local demo data) */
  admin_mfa_required: boolean;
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
  /** Offer discount on the items (Yagnika bears it); total = items + delivery − discount */
  discount_amount: number;
  /** Code typed by the devotee (null for automatic offers) */
  coupon_code: string | null;
  offer_id: string | null;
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
  /** Offer discount (Yagnika bears it — dakshina_amount is never reduced) */
  discount_amount: number;
  /** Code typed by the devotee (null for automatic offers) */
  coupon_code: string | null;
  offer_id: string | null;
  /** Yagnika's commission (% of dakshina, paid online at booking); null = older booking made before the commission model */
  commission_amount: number | null;
  /** What the devotee pays the Pandit directly after the pooja (dakshina − commission); null for older bookings */
  direct_balance: number | null;
  /** dakshina + samagri + platform fee − discount */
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
  /** Kept under the cancellation policy when the devotee cancelled late (credited to the Pandit) */
  cancellation_fee: number;
  refunded_at: string | null;
  /** Cancelled automatically (with a full refund) if no Pandit has accepted by then; null for older bookings */
  accept_by: string | null;
  /** Cancelled by Yagnika because no Pandit accepted in time */
  auto_cancelled: boolean;
  /** Times the devotee changed the date and time (once allowed, 24h+ before) */
  reschedule_count: number;
  /** Pandits for this pooja (copied from the pooja when booked): the lead brings the others */
  pandits_needed: number;
  /** The start time before the last change, if moved */
  rescheduled_from: string | null;
  /** Language the devotee asked the Pandit to speak (auto-matched bookings); null = any */
  preferred_language: string | null;
  created_at: string;
  updated_at: string;
}

/** One person named in the sankalpam */
export interface SankalpamMember {
  name: string;
  /** 1–27 (Ashwini … Revati); null = not known */
  nakshatra: number | null;
}

/** Table `booking_sankalpam`: what the Pandit says in the sankalpam */
export interface BookingSankalpam {
  booking_id: string;
  gotra: string | null;
  members: SankalpamMember[];
  purpose: string | null;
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
  commission_amount: number | null;
  /** What the Pandit collects from the devotee directly */
  direct_balance: number | null;
  /** Language the devotee prefers; null = any */
  preferred_language: string | null;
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
  /** Amount refunded so far (paise) */
  refunded_paise: number;
  /** Paid for something already paid or cancelled: not counted, refunded automatically */
  surplus: boolean;
  /** UPI_MANUAL: transaction reference the customer entered (status CREATED = being verified) */
  utr: string | null;
  submitted_at: string | null;
  verified_by: string | null;
  verified_at: string | null;
  /** Admin's note when confirming / reason when rejecting */
  review_note: string | null;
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

// -------------------------------------------------------------------------------------
// Offers
// -------------------------------------------------------------------------------------
export type OfferScope = 'ANY' | 'BOOKING' | 'SAMAGRI';
export type OfferDiscountType = 'PERCENT' | 'FLAT';

export interface Offer {
  id: string;
  /** Upper-case code devotees type; null = automatic-only offer */
  code: string | null;
  title: string;
  description: string | null;
  /** { te: { title, description }, hi: {...} } */
  translations: Translations;
  discount_type: OfferDiscountType;
  /** % (1–100) or ₹ */
  discount_value: number;
  /** Cap in ₹ for % offers */
  max_discount: number | null;
  scope: OfferScope;
  /** Empty = every pooja */
  pooja_ids: string[];
  /** Empty = whole order; else only these Samagri items' lines */
  item_ids: string[];
  min_order_amount: number;
  first_order_only: boolean;
  /** Applied without a code when it is the best offer */
  auto_apply: boolean;
  /** Listed on the site */
  is_public: boolean;
  is_active: boolean;
  starts_at: string | null;
  ends_at: string | null;
  /** Total uses allowed (null = unlimited) */
  usage_limit: number | null;
  per_user_limit: number;
  created_by: string | null;
  created_at: string;
  updated_at: string;
}

export interface OfferRedemption {
  id: string;
  offer_id: string;
  user_id: string;
  booking_id: string | null;
  samagri_order_id: string | null;
  discount_amount: number;
  /** Set when the booking / order was cancelled (the use was given back) */
  released_at: string | null;
  created_at: string;
}

/** RPC `preview_booking_offer` / `preview_samagri_offer` */
export interface OfferPreview {
  /** null = no offer applies */
  offer_id: string | null;
  code?: string | null;
  title?: string;
  description?: string | null;
  translations?: Translations;
  /** true when no code was typed and the best automatic offer was picked */
  auto_applied?: boolean;
  /** ₹ off */
  discount: number;
  /** Bookings: Yagnika's online part before the discount (commission + kit + fee). Samagri orders: items subtotal */
  order_amount: number;
  /** Booking previews only: what is paid online now (order_amount − discount) */
  pay_now?: number;
  /** Booking previews only: everything the devotee pays incl. the direct balance to the Pandit, after the discount */
  total?: number;
}

/** RPC `admin_offer_stats` */
export interface AdminOfferStats {
  offer_id: string;
  /** Uses that still count (not cancelled) */
  uses: number;
  /** Uses given back by cancellations */
  released: number;
  devotees: number;
  /** ₹ given away (Yagnika's cost) */
  discount_total: number;
  last_used_at: string | null;
}
// -------------------------------------------------------------------------------------
// Admin reports (₹, IST dates)
// -------------------------------------------------------------------------------------
export type ReportBucket = 'day' | 'week' | 'month';

/** RPC `admin_business_report` — one row per day / week / month */
export interface BusinessReportRow {
  /** First day of the period (YYYY-MM-DD) */
  period: string;
  bookings_created: number;
  bookings_completed: number;
  bookings_cancelled: number;
  /** Earned by Pandits on completed bookings */
  dakshina: number;
  tips: number;
  platform_fees: number;
  /** Gross Samagri sales: kits on completed bookings + paid delivery orders */
  samagri_sales: number;
  delivery_fees: number;
  joining_fees: number;
  /** Offer discounts Yagnika gave */
  discounts: number;
  refunds: number;
  collected_online: number;
  /** Cash Pandits collected from devotees */
  cash_with_pandits: number;
  samagri_orders: number;
  new_devotees: number;
  new_pandits: number;
  /** platform fees + Samagri sales + delivery fees + joining fees − discounts */
  yagnika_earnings: number;
}

/** RPC `admin_pooja_report` */
export interface PoojaReportRow {
  pooja_id: string;
  slug: string;
  name: string;
  is_active: boolean;
  bookings: number;
  completed: number;
  cancelled: number;
  dakshina: number;
  /** platform fee + Samagri − discount on completed bookings */
  yagnika_earnings: number;
  avg_rating: number | null;
  reviews: number;
}

/** RPC `admin_priest_report` */
export interface PriestReportRow {
  priest_id: string;
  full_name: string;
  avatar_url: string | null;
  base_city: string;
  verification_status: VerificationStatus;
  is_verified_paid: boolean;
  is_available: boolean;
  joined_at: string;
  accepted: number;
  completed: number;
  cancelled: number;
  declined_or_released: number;
  dakshina: number;
  tips: number;
  cash_collected: number;
  paid_out: number;
  received: number;
  rating_avg: number;
  rating_count: number;
  last_completed_at: string | null;
  /** All-time: positive = Yagnika owes the Pandit */
  balance: number;
}
// -------------------------------------------------------------------------------------
// Cancellations & refunds
// -------------------------------------------------------------------------------------
export type CancellationRule = 'FREE' | 'LATE' | 'LAST_MINUTE';

/** RPC `preview_cancellation` — shown before the devotee confirms a cancellation */
export interface CancellationPreview {
  can_cancel: boolean;
  /** ₹ paid so far */
  paid: number;
  /** ₹ kept as the cancellation fee (credited to the Pandit) */
  fee: number;
  /** ₹ that will be refunded */
  refund: number;
  rule: CancellationRule | null;
  hours_before?: number;
  free_cancel_hours?: number;
  last_minute_hours?: number;
  late_cancel_fee_percent?: number;
  last_minute_fee_percent?: number;
}

export type RefundKind = 'BOOKING' | 'ORDER' | 'ONBOARDING';
export type RefundStatus = 'PENDING' | 'PROCESSED' | 'FAILED' | 'MANUAL';

export interface Refund {
  id: string;
  kind: RefundKind;
  user_id: string;
  booking_id: string | null;
  samagri_order_id: string | null;
  payment_id: string | null;
  /** ₹ */
  amount: number;
  status: RefundStatus;
  razorpay_refund_id: string | null;
  reason: string | null;
  error: string | null;
  created_by: string | null;
  created_at: string;
  processed_at: string | null;
}

/** RPC `admin_refund_status` (₹) */
export interface AdminRefundStatus {
  /** Due under the policy (or the refundable joining fee) */
  due: number;
  /** Still refundable through Razorpay (online payments) */
  online: number;
  refunded: number;
  pending: number;
}

/** Edge function `admin-refund` */
export interface AdminRefundRequest {
  kind: RefundKind;
  id: string;
  /** ₹; omit for the policy amount. Required for damaged / missing items on a delivered order */
  amount?: number;
  reason?: string;
}
/** RPC `my_admin_security` — drives the admin sign-in / gate */
export interface AdminSecurity {
  is_admin_role: boolean;
  /** 'aal1' = password or email code only; 'aal2' = authenticator step done */
  aal: 'aal1' | 'aal2';
  mfa_required: boolean;
  /** Verified authenticator apps on the account (0 = must set one up) */
  verified_factors: number;
  has_password: boolean;
}
/** Reasons `my_account_deletion_blockers()` / the delete-account function return */
export type AccountDeletionBlocker = 'ADMIN_ACCOUNT' | 'ACTIVE_BOOKINGS' | 'ACTIVE_ORDERS' | 'REFUND_DUE' | 'PAYOUT_DUE';
/** Pandit KYC & payout account (own row + admin only). Full Aadhaar numbers are never stored. */
export interface PriestKyc {
  priest_id: string;
  aadhaar_last4: string;
  /** Masked Aadhaar document in the priest-documents bucket ("<uid>/…") */
  aadhaar_doc_path: string;
  account_holder_name: string | null;
  account_number: string | null;
  ifsc: string | null;
  bank_name: string | null;
  upi_id: string | null;
  /** When the bank / UPI details last changed (check before paying) */
  payout_changed_at: string;
  updated_at: string;
}

/** The Pandit's live position while a booking is "On the way" (realtime) */
export interface BookingLiveLocation {
  booking_id: string;
  priest_id: string;
  lat: number;
  lng: number;
  accuracy_m: number | null;
  heading: number | null;
  speed_mps: number | null;
  updated_at: string;
}
// -------------------------------------------------------------------------------------
// Help & support chat (user ↔ Yagnika admins)
// -------------------------------------------------------------------------------------
export type SupportStatus = 'OPEN' | 'CLOSED';

export interface SupportThread {
  id: string;
  user_id: string;
  subject: string;
  booking_id: string | null;
  samagri_order_id: string | null;
  status: SupportStatus;
  last_message_at: string;
  last_message_by: 'USER' | 'ADMIN';
  user_last_read_at: string;
  admin_last_read_at: string | null;
  closed_at: string | null;
  closed_by: string | null;
  created_at: string;
}

export interface SupportMessage {
  id: number;
  thread_id: string;
  sender_id: string | null;
  /** true = written by the Yagnika team */
  from_admin: boolean;
  body: string;
  created_at: string;
}