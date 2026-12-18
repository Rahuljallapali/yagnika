import { formatDateTimeIST, formatINR, type AdminAuditEntry } from '@yagnika/shared';

const STATUS: Record<string, string> = {
  PENDING: 'Requested',
  ACCEPTED: 'Accepted',
  PRIEST_EN_ROUTE: 'On the way',
  IN_PROGRESS: 'In progress',
  COMPLETED: 'Completed',
  CANCELLED: 'Cancelled',
  APPROVED: 'Approved',
  REJECTED: 'Rejected',
};

/** Human-readable label for an audit action code. */
export const ACTION_LABEL: Record<string, string> = {
  'booking.assign': 'Assigned a Pandit',
  'booking.reassign': 'Reassigned the Pandit',
  'booking.unassign': 'Released the Pandit',
  'booking.auto_match': 'Re-ran auto-match',
  'booking.status': 'Moved the booking forward',
  'booking.reschedule': 'Changed the date & time',
  'booking.cancel': 'Cancelled the booking',
  'booking.auto_cancel': 'Cancelled automatically: no Pandit accepted in time',
  'booking.no_show_confirmed': 'Confirmed a Pandit no-show (booking cancelled)',
  'booking.no_show_dismissed': 'Dismissed a no-show report',
  'priest.strike_removed': 'Removed a no-show / drop-out from a Pandit’s record',
  'priest.review': 'Reviewed a Pandit',
  'priest.suspend': 'Suspended a Pandit',
  'priest.reinstate': 'Reinstated a Pandit',
  'priest.photo_remove': 'Removed a Pandit’s pooja photo',
  'priest.activate': 'Activated a Pandit',
  'priest.activate_waived': 'Activated a Pandit without the joining fee',
  'user.block': 'Blocked a user',
  'user.unblock': 'Unblocked a user',
  'user.role': 'Changed a user’s role',
  'user.admin_access': 'Changed an admin’s access',
  'user.self_delete': 'User deleted their own account',
  'priest.payout_account_changed': 'Pandit changed their payout account',
  'support.close': 'Closed a support conversation',
  'payment.upi_confirm': 'Confirmed a UPI payment',
  'payment.upi_reject': 'Rejected a UPI payment',
  'support.reopen': 'Reopened a support conversation',
  'stock.adjust': 'Adjusted stock',
  'stock.set': 'Stock count',
  'payout.record': 'Recorded a payout',
  'review.hide': 'Hid a review',
  'review.unhide': 'Restored a review',
  'booking.dakshina': 'Set the final Dakshina',
  'offer.insert': 'Created an offer',
  'offer.update': 'Edited an offer',
  'offer.delete': 'Deleted an offer',
  'pooja.delete': 'Deleted a pooja',
};

const str = (v: unknown) => (typeof v === 'string' && v.trim() ? v : null);

/** One-line summary of an audit entry; `names` maps profile ids to names. */
export function auditSummary(a: Pick<AdminAuditEntry, 'action' | 'details'>, names: Record<string, string> = {}): string {
  const d = a.details ?? {};
  const who = (k: string) => {
    const id = str(d[k]);
    return id ? (names[id] ?? 'a Pandit') : null;
  };
  const note = str(d.note) ?? str(d.reason);
  const tail = note ? ` — “${note}”` : '';
  switch (a.action) {
    case 'booking.assign':
      return `Assigned ${who('priest_id') ?? 'a Pandit'}${d.forced ? ' (despite a schedule clash)' : ''}${tail}`;
    case 'booking.reassign':
      return `Reassigned from ${who('previous_priest_id') ?? 'a Pandit'} to ${who('priest_id') ?? 'a Pandit'}${d.forced ? ' (despite a schedule clash)' : ''}${tail}`;
    case 'booking.unassign':
      return `Released ${who('previous_priest_id') ?? 'the Pandit'}${d.auto_match ? ' and re-ran auto-match' : ''}${d.strike === 'LATE_DROP_OUT' ? ' · counted as a late drop-out' : d.strike === 'DROP_OUT' ? ' · counted as a drop-out' : ''}${tail}`;
    case 'booking.auto_match':
      return who('requested_priest_id') ? `Auto-match sent a request to ${who('requested_priest_id')}` : 'Auto-match found no Pandit — open to nearby Pandits';
    case 'booking.status':
      return `Moved ${STATUS[String(d.from)] ?? d.from} → ${STATUS[String(d.to)] ?? d.to}${tail}`;
    case 'booking.reschedule':
      return `Changed ${str(d.from) ? formatDateTimeIST(String(d.from)) : '?'} → ${str(d.to) ? formatDateTimeIST(String(d.to)) : '?'}${d.kept === false ? ` · ${who('previous_priest_id') ?? 'the Pandit'} was busy, booking reopened` : ''}${tail}`;
    case 'booking.cancel':
      return `Cancelled${tail}`;
    case 'priest.review':
      return `Marked ${STATUS[String(d.status)] ?? d.status}${str(d.notes) ? ` — “${d.notes}”` : ''}`;
    case 'priest.suspend':
      return `Suspended${tail}${typeof d.bookings_released === 'number' && d.bookings_released > 0 ? ` · ${d.bookings_released} booking(s) handed to others` : ''}`;
    case 'priest.reinstate':
      return 'Reinstated';
    case 'priest.photo_remove':
      return 'Removed a pooja photo from the public profile';
    case 'priest.activate':
    case 'priest.activate_waived':
      return `${d.fee_waived ? 'Activated — joining fee waived' : 'Activated'}${str(d.note) ? ` — “${d.note}”` : ''}`;
    case 'user.block':
      return `Blocked${tail}`;
    case 'user.unblock':
      return 'Unblocked';
    case 'user.self_delete':
      return 'Personal details removed; bookings and payments kept anonymised';
    case 'user.admin_access':
      return d.access === 'FULL' ? 'Gave full admin access' : 'Set to support staff (no money, prices or settings)';
    case 'user.role':
      return `Role set to ${d.role === 'ADMIN' ? 'Admin' : 'Devotee'}`;
    case 'stock.adjust':
      return `${Number(d.delta) > 0 ? 'Received' : 'Wrote off'} ${Math.abs(Number(d.delta))} · now ${d.stock_after}${tail}`;
    case 'stock.set':
      return d.track_stock ? `Counted ${d.stock_qty} on hand (alert at ${d.low_stock_at})` : 'Stock tracking turned off';
    case 'payout.record':
      return `${d.direction === 'FROM_PRIEST' ? 'Received from Pandit' : 'Paid to Pandit'} ${formatINR(Number(d.amount) || 0)} via ${d.method}`;
    case 'review.hide':
      return `Hidden${tail}`;
    case 'review.unhide':
      return 'Made visible again';
    case 'booking.dakshina':
      return `Dakshina ${formatINR(Number(d.from) || 0)} → ${formatINR(Number(d.to) || 0)} · total ${formatINR(Number(d.total) || 0)}${tail}`;
    case 'offer.insert':
    case 'offer.update':
      return `${str(d.title) ?? 'Offer'}${str(d.code) ? ` (${d.code})` : ''}${d.is_active === false ? ' · paused' : ''}`;
    case 'offer.delete':
      return `${str(d.title) ?? 'Offer'}${str(d.code) ? ` (${d.code})` : ''}`;
    case 'pooja.delete':
      return `${str(d.name) ?? 'Pooja'} (/${d.slug})`;
    default:
      return ACTION_LABEL[a.action] ?? a.action;
  }
}

/** Admin console link for an audited entity (null when there is no page for it). */
export function entityHref(entity: string, id: string | null): string | null {
  if (!id) return null;
  switch (entity) {
    case 'booking':
      return `/admin/bookings/${id}`;
    case 'priest':
      return `/admin/pandits/${id}`;
    case 'user':
      return `/admin/users?id=${id}`;
    case 'samagri_item':
      return `/admin/stock?item=${id}`;
    case 'review':
      return `/admin/reviews?id=${id}`;
    case 'offer':
      return '/admin/offers';
    case 'support':
      return `/admin/support/${id}`;
    case 'payment':
      return '/admin/payments/upi';
    default:
      return null;
  }
}
