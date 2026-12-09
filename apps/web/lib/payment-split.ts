import type { Booking } from '@yagnika/shared';

type B = Pick<Booking, 'commission_amount' | 'direct_balance' | 'advance_amount' | 'amount_paid' | 'payment_status' | 'total_amount'>;

export interface PaymentSplit {
  /** Booking made under the commission model (null commission = older booking, old display) */
  commission: boolean;
  /** Online part: commission + kit + fee − offer */
  online: number;
  /** The online part has been paid (or was ₹0) */
  onlinePaid: boolean;
  /** What the devotee pays the Pandit directly after the pooja */
  direct: number;
  /** The Pandit recorded receiving the direct balance (booking fully paid) */
  directSettled: boolean;
}

/** How a booking's money splits between Yagnika (online) and the Pandit (direct). */
export function paymentSplit(b: B): PaymentSplit {
  if (b.commission_amount == null) {
    return { commission: false, online: b.amount_paid, onlinePaid: b.payment_status !== 'UNPAID', direct: Math.max(0, b.total_amount - b.amount_paid), directSettled: b.payment_status === 'PAID' };
  }
  return {
    commission: true,
    online: b.advance_amount,
    onlinePaid: b.payment_status !== 'UNPAID',
    direct: b.direct_balance ?? 0,
    directSettled: b.payment_status === 'PAID',
  };
}
