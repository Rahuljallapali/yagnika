import type { BookingPaymentStatus, BookingStatus, PaymentPurpose, SamagriOption, VerificationStatus } from './types';

export const BOOKING_FLOW: BookingStatus[] = ['PENDING', 'ACCEPTED', 'PRIEST_EN_ROUTE', 'IN_PROGRESS', 'COMPLETED'];

export const BOOKING_STATUS_META: Record<BookingStatus, { label: string; devoteeHint: string; priestHint: string; tone: 'waiting' | 'active' | 'live' | 'done' | 'cancelled' }> = {
  PENDING: {
    label: 'Finding your Pandit',
    devoteeHint: 'We are matching a verified Pandit near you.',
    priestHint: 'Awaiting acceptance.',
    tone: 'waiting',
  },
  ACCEPTED: {
    label: 'Pandit confirmed',
    devoteeHint: 'Your Pandit has accepted. Keep your arrival OTP ready.',
    priestHint: 'Coordinate muhurat details and start your journey on the day.',
    tone: 'active',
  },
  PRIEST_EN_ROUTE: {
    label: 'Pandit on the way',
    devoteeHint: 'Share the 4-digit OTP only when Panditji arrives.',
    priestHint: 'Ask the devotee for the 4-digit OTP on arrival.',
    tone: 'active',
  },
  IN_PROGRESS: {
    label: 'Pooja in progress',
    devoteeHint: 'The sacred ritual is underway.',
    priestHint: 'Mark complete once the ritual and aarti are done.',
    tone: 'live',
  },
  COMPLETED: {
    label: 'Pooja completed',
    devoteeHint: 'May the blessings be with you. Rate your Pandit and offer Dakshina.',
    priestHint: 'Completed. Dakshina will reflect in your earnings.',
    tone: 'done',
  },
  CANCELLED: {
    label: 'Cancelled',
    devoteeHint: 'This booking was cancelled.',
    priestHint: 'This booking was cancelled.',
    tone: 'cancelled',
  },
};

export function bookingStep(status: BookingStatus): number {
  return status === 'CANCELLED' ? -1 : BOOKING_FLOW.indexOf(status);
}

export const isActiveBooking = (s: BookingStatus) => s === 'PENDING' || s === 'ACCEPTED' || s === 'PRIEST_EN_ROUTE' || s === 'IN_PROGRESS';
export const devoteeCanCancel = (s: BookingStatus) => s === 'PENDING' || s === 'ACCEPTED' || s === 'PRIEST_EN_ROUTE';
export const contactUnlocked = (s: BookingStatus) => s === 'ACCEPTED' || s === 'PRIEST_EN_ROUTE' || s === 'IN_PROGRESS' || s === 'COMPLETED';

export const PAYMENT_STATUS_LABEL: Record<BookingPaymentStatus, string> = {
  UNPAID: 'Unpaid',
  ADVANCE_PAID: 'Advance paid',
  PAID: 'Fully paid',
};

export const PAYMENT_PURPOSE_LABEL: Record<PaymentPurpose, string> = {
  PRIEST_ONBOARDING: 'Pandit onboarding fee',
  BOOKING_ADVANCE: 'Booking advance',
  BOOKING_BALANCE: 'Booking balance',
  DAKSHINA_TIP: 'Dakshina tip',
  SAMAGRI_ORDER: 'Samagri order',
};

export const SAMAGRI_OPTION_LABEL: Record<SamagriOption, string> = {
  SELF: 'Devotee arranges Samagri',
  KIT: 'Pandit brings Samagri Kit',
};

export const VERIFICATION_LABEL: Record<VerificationStatus, string> = {
  PENDING: 'Under review',
  APPROVED: 'Verified',
  REJECTED: 'Rejected',
  SUSPENDED: 'Suspended',
};

/** Maps Postgres `raise exception` codes from the RPCs to friendly copy. */
export const RPC_ERROR_MESSAGES: Record<string, string> = {
  NOT_AUTHENTICATED: 'Please sign in to continue.',
  ROLE_ALREADY_SET: 'Your account type is already set.',
  OPEN_BOOKINGS: 'You still have a pooja booking in progress. Cancel it or wait until it is completed, then switch to Pandit.',
  OPEN_ORDERS: 'You still have a samagri order in progress. Cancel it or wait until it is delivered, then switch to Pandit.',
  INVALID_ROLE: 'Please choose Devotee or Pandit.',
  NOT_A_PRIEST: 'This action is only available to Pandits.',
  NOT_A_DEVOTEE: 'Only devotee accounts can book poojas.',
  PRIEST_NOT_ACTIVE: 'Your Pandit account is not active yet. Complete payment and verification.',
  PRIEST_PROFILE_MISSING: 'Please complete your Pandit profile first.',
  FAMILY_DATES_FULL: 'You can save up to 50 family dates. Remove one to add another.',
  GALLERY_FULL: 'You can show up to 6 photos. Remove one to add another.',
  INVALID_PHOTO: 'That photo could not be saved. Please upload it again.',
  PRIEST_NOT_FOUND: 'This Pandit could not be found.',
  POOJA_NOT_FOUND: 'This pooja is no longer available.',
  INVALID_SCHEDULE: 'Please pick a muhurat at least 2 hours from now.',
  INVALID_PHONE: 'Please enter a valid 10-digit mobile number.',
  INVALID_PINCODE: 'Please enter a valid 6-digit pincode.',
  INVALID_ADDRESS: 'Please enter the full address.',
  PRIEST_UNAVAILABLE: 'This Pandit is not available for your location. Try Auto-Assign.',
  INVALID_SANKALPAM: 'Please check the sankalpam details (at most 15 people).',
  FULL_ADMIN_ONLY: 'Only a full admin can do this.',
  LAST_FULL_ADMIN: 'Yagnika needs at least one full admin. Give someone else full access first.',
  PRIEST_ON_LEAVE: 'This Pandit is away on that day. Pick another date or another Pandit.',
  ON_LEAVE: 'You have marked this day off. Remove the day off to accept this booking.',
  LEAVE_HAS_BOOKINGS: 'You have an accepted booking on one of these days. Release it first, or contact support.',
  INVALID_DATES: 'Check the dates: from today onwards, at most 90 days at a time.',
  NOT_FOUND: 'Not found. Please refresh and try again.',
  RESCHEDULE_LIMIT: 'You have already changed the time once. Contact support to change it again.',
  RESCHEDULE_TOO_LATE: 'The pooja is less than 24 hours away, so the time can’t be changed in the app. Contact support.',
  RELEASE_TOO_LATE: 'The pooja is less than 24 hours away. Contact Yagnika support to drop this job.',
  NO_PANDIT_NEARBY: 'No Pandit serves this address for this pooja yet, so we have not booked it or taken any payment. Tap “Notify me” and we will tell you when one does.',
  TOO_EARLY: 'You can tell us about this from 30 minutes after the pooja’s start time.',
  TOO_LATE: 'This is too long after the pooja. Please contact support.',
  ALREADY_REPORTED: 'You have already reported this. Our team is checking it.',
  BOOKING_NOT_FOUND: 'Booking not found.',
  BOOKING_NOT_AVAILABLE: 'This lead has already been taken or is no longer open.',
  SCHEDULE_CONFLICT: 'You already have a booking that overlaps this time.',
  INVALID_STATUS: 'This action is not allowed at the current booking stage.',
  INVALID_OTP: 'Incorrect OTP. Please ask the devotee again.',
  OTP_LOCKED: 'Too many wrong attempts. Ask the devotee to regenerate the OTP.',
  OTP_MISSING: 'No arrival OTP exists for this booking. Ask the devotee to regenerate it.',
  CONTACT_LOCKED: 'Contact details unlock after the Pandit accepts the booking.',
  ALREADY_REVIEWED: 'You have already reviewed this pooja.',
  INVALID_RATING: 'Rating must be between 1 and 5.',
  FORBIDDEN: 'You do not have permission to do that.',
  INVALID_RADIUS: 'Service radius must be between 1 and 200 km.',
  INVALID_LOCATION: 'Please set a valid location.',
  // samagri shop
  EMPTY_CART: 'Select at least one Samagri item.',
  INVALID_CART: 'Your cart could not be read. Please review the items and try again.',
  ITEM_UNAVAILABLE: 'Some items in your cart are no longer available. Please review your cart.',
  ORDER_NOT_FOUND: 'Order not found.',
  OUT_OF_STOCK: 'Some items are out of stock in the quantity you chose. Please reduce the quantity or remove them.',
  // accounts & admin
  ACCOUNT_BLOCKED: 'This account has been blocked. Please contact Yagnika support.',
  CANNOT_MODIFY_SELF: 'You cannot change your own account here.',
  CANNOT_MODIFY_ADMIN: 'Admin accounts cannot be blocked.',
  USER_NOT_FOUND: 'User not found.',
  ITEM_NOT_FOUND: 'Item not found.',
  REVIEW_NOT_FOUND: 'Review not found.',
  INVALID_QUANTITY: 'Please enter a valid quantity.',
  INVALID_PAYOUT: 'Please enter a valid payout amount.',
  UPI_DISABLED: 'UPI payment is not available right now. Please pay online with Razorpay.',
  RAZORPAY_DISABLED: 'Online card / Razorpay payment is not available right now. Please use “Pay by UPI”.',
  NO_PAYMENT_METHOD: 'Payments are not available right now. Please contact Yagnika support.',
  INVALID_UTR: 'Please enter the UPI transaction ID (UTR) — usually 12 digits, shown in your UPI app after paying.',
  UTR_ALREADY_USED: 'This UPI transaction ID has already been submitted.',
  UPI_ALREADY_SUBMITTED: 'Your UPI payment is already being verified. We’ll confirm it shortly.',
  SUPPORT_LIMIT: 'You already have 5 open conversations with support. Please continue in one of them.',
  KYC_REQUIRED: 'The Pandit must complete KYC (masked Aadhaar and payout account) before approval.',
  INVALID_AADHAAR: 'Enter only the last 4 digits of the Aadhaar number and upload the masked Aadhaar.',
  INVALID_ACCOUNT: 'Please enter a valid bank account number (9–18 digits) with the account holder name.',
  INVALID_IFSC: 'Please enter a valid IFSC code (e.g. SBIN0001234).',
  INVALID_UPI: 'Please enter a valid UPI ID (e.g. name@okaxis).',
  PAYOUT_ACCOUNT_REQUIRED: 'Add a bank account or a UPI ID so Yagnika can pay you.',
  LOCATION_NOT_ALLOWED: 'Live location is shared only while you are on the way to a booking.',
  PAY_PANDIT_DIRECTLY: 'The remaining dakshina is paid to the Pandit directly after the pooja.',  ACCOUNT_DELETE_BLOCKED: 'Your account can’t be deleted yet — please finish or cancel what is still open first.',
  DELETE_FAILED: 'We couldn’t delete your account right now. Please try again or contact support.',
  MFA_REQUIRED: 'Please complete the authenticator-app step to use admin features.',
  INVALID_REFUND: 'That refund amount is not valid — it cannot be more than what is due.',
  REFUND_NOT_ONLINE: 'This amount was not paid online, so it cannot be refunded through Razorpay. Refund it by cash or bank transfer and mark it as refunded.',
  REFUND_FAILED: 'Razorpay could not process the refund. Please try again or refund manually.',
  POOJA_HAS_BOOKINGS:'This pooja has bookings, so it cannot be deleted. Deactivate it instead to hide it from devotees.',
  INVALID_DAKSHINA:'Enter a valid dakshina — the new total cannot be less than what has already been paid.',
  // offers
  OFFER_NOT_FOUND: 'That offer code is not valid. Please check and try again.',
  OFFER_EXPIRED: 'This offer has ended or is not active yet.',
  OFFER_NOT_APPLICABLE: 'This offer does not apply to this pooja or these items.',
  OFFER_MIN_ORDER: 'Add a little more to your order to use this offer.',
  OFFER_LIMIT_REACHED: 'This offer has been fully used up.',
  OFFER_ALREADY_USED: 'You have already used this offer.',
  OFFER_FIRST_ORDER_ONLY: 'This offer is only for your first booking or order.',
  // create-payment edge function codes
  ALREADY_PAID: 'This has already been paid.',
  INVALID_AMOUNT: 'Please enter a Dakshina amount between ₹11 and ₹50,000.',
  INVALID_REQUEST: 'Something was missing from the request. Please try again.',
  PAYMENT_INIT_FAILED: 'Could not start the payment. Please try again in a moment.',
};

export function friendlyError(err: unknown): string {
  const raw =
    typeof err === 'string'
      ? err
      : err && typeof err === 'object' && 'message' in err
        ? String((err as { message: unknown }).message)
        : 'Something went wrong';
  const code = Object.keys(RPC_ERROR_MESSAGES).find((k) => raw.includes(k));
  return code ? RPC_ERROR_MESSAGES[code] : raw;
}

/** Hours after the scheduled end that the devotee ↔ Pandit chat stays open if nobody marked it complete. */
export const CHAT_GRACE_HOURS = 12;

/**
 * Mirrors SQL `booking_chat_open()`: chat is open once a Pandit has accepted, until the pooja is
 * completed or cancelled, or CHAT_GRACE_HOURS after the scheduled end. (The database enforces it.)
 */
export function bookingChatOpen(
  b: { priest_id: string | null; status: string; scheduled_end: string },
  now: Date = new Date(),
): boolean {
  if (!b.priest_id || !['ACCEPTED', 'PRIEST_EN_ROUTE', 'IN_PROGRESS'].includes(b.status)) return false;
  return now.getTime() < new Date(b.scheduled_end).getTime() + CHAT_GRACE_HOURS * 3600_000;
}