/**
 * Receipts for a pooja booking or a Samagri order, rendered to PDF with expo-print and handed to
 * the system share sheet (save to Files, WhatsApp, email…). Labels follow the app language.
 */
import {
  BOOKING_STATUS_META_I18N,
  brand,
  colors,
  formatINR,
  LOCALE_TAGS,
  localized,
  logoMarkSvg,
  PAYMENT_PURPOSE_LABEL_I18N,
  SAMAGRI_ORDER_STATUS_META_I18N,
  type Locale,
  type PlatformSettings,
  type Refund,
} from '@yagnika/shared';
import * as Print from 'expo-print';
import * as Sharing from 'expo-sharing';

import { dictionaries } from '@/i18n';
import { formatDateL, formatDateTimeL, fmt, muhuratLabelL } from '@/i18n/format';
import type { BookingReceiptData, OrderItemRow, OrderReceiptData, PaymentRow } from './api';

const esc = (s: string | number | null | undefined) =>
  String(s ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');

/** Business details from Admin → Settings (each line is omitted when not set). */
export type ReceiptBusiness = Pick<PlatformSettings, 'legal_name' | 'support_email' | 'business_address' | 'gstin'> | null;

function shell(locale: Locale, title: string, body: string, business: ReceiptBusiness): string {
  const sub = [business?.legal_name?.trim() || brand.name, brand.tagline, business?.support_email?.trim()].filter(Boolean).join(' · ');
  const address = business?.business_address?.trim();
  const gstin = business?.gstin?.trim();
  const t = dictionaries[locale];
  return `<!doctype html><html lang="${LOCALE_TAGS[locale]}"><head><meta charset="utf-8"><title>${esc(title)}</title>
<style>
  @page { margin: 16mm; }
  body { font-family: 'Plus Jakarta Sans', 'Noto Sans Telugu', 'Noto Sans Devanagari', 'Nirmala UI', Helvetica, Arial, sans-serif; color: ${colors.sandalwood}; margin: 0; padding: 20px; font-size: 13px; }
  header { display: flex; align-items: center; gap: 14px; border-bottom: 2px solid ${colors.gold}; padding-bottom: 12px; margin-bottom: 14px; }
  header svg { width: 54px; height: 54px; }
  h1 { font-family: Cinzel, Georgia, serif; margin: 0; font-size: 20px; color: ${colors.vermilion}; }
  .sub { font-size: 12px; color: ${colors.sandalwoodSoft}; margin-top: 2px; }
  h2 { font-size: 12px; color: ${colors.saffronDark}; margin: 18px 0 6px; text-transform: uppercase; letter-spacing: 1px; }
  table { width: 100%; border-collapse: collapse; }
  td, th { padding: 6px 4px; vertical-align: top; text-align: left; }
  th { font-size: 11px; color: ${colors.goldDeep}; border-bottom: 1px solid ${colors.line}; }
  tr.line td { border-bottom: 1px dashed ${colors.line}; }
  td.num, th.num { text-align: right; white-space: nowrap; }
  tr.total td { border-top: 2px solid ${colors.gold}; font-weight: 700; font-size: 14px; }
  .good { color: ${colors.success}; }
  .muted { color: ${colors.muted}; font-size: 11px; }
  .meta td:first-child { color: ${colors.sandalwoodSoft}; width: 34%; }
  footer { margin-top: 26px; font-size: 11px; text-align: center; color: ${colors.muted}; }
</style></head><body>
<header>${logoMarkSvg}<div><h1>${esc(title)}</h1><div class="sub">${esc(sub)}</div>${address ? `<div class="sub">${esc(address)}</div>` : ''}${gstin ? `<div class="sub">GSTIN ${esc(gstin)}</div>` : ''}</div></header>
${body}
<footer>${esc(t.receipt.footer)}<br>${esc(fmt(t.receipt.generated, { date: formatDateTimeL(new Date(), locale) }))}</footer>
</body></html>`;
}

const meta = (rows: [string, string | null | undefined][]) =>
  `<table class="meta">${rows
    .filter(([, v]) => v)
    .map(([k, v]) => `<tr class="line"><td>${esc(k)}</td><td>${esc(v)}</td></tr>`)
    .join('')}</table>`;

const money = (rows: { label: string; value: string; cls?: string }[], total: { label: string; value: string }) =>
  `<table>${rows.map((r) => `<tr class="line ${r.cls ?? ''}"><td>${esc(r.label)}</td><td class="num">${esc(r.value)}</td></tr>`).join('')}
   <tr class="total"><td>${esc(total.label)}</td><td class="num">${esc(total.value)}</td></tr></table>`;

function itemsTable(items: OrderItemRow[], locale: Locale): string {
  const t = dictionaries[locale];
  const rows = items
    .map((i) => {
      const name = i.samagri_items ? localized(i.samagri_items, 'name', locale) : i.item_name;
      return `<tr class="line"><td>${esc(name)}<div class="muted">${esc(i.pack_label)} · ${esc(fmt(t.samagri.each, { price: formatINR(i.unit_price) }))}</div></td><td class="num">× ${i.qty}</td><td class="num">${esc(formatINR(i.line_total))}</td></tr>`;
    })
    .join('');
  return `<table><tr><th>${esc(t.receipt.item)}</th><th class="num">${esc(t.receipt.qty)}</th><th class="num">${esc(t.receipt.amount)}</th></tr>${rows}</table>`;
}

function paymentsTable(payments: PaymentRow[], locale: Locale): string {
  const t = dictionaries[locale];
  if (!payments.length) return `<p class="muted">${esc(t.receipt.noPayments)}</p>`;
  const rows = payments
    .map(
      (p) =>
        `<tr class="line"><td>${esc(formatDateTimeL(p.captured_at ?? p.created_at, locale))}<div class="muted">${esc(PAYMENT_PURPOSE_LABEL_I18N[locale][p.purpose])}</div></td>
         <td>${esc(p.method === 'CASH' ? t.receipt.cash : p.method === 'UPI_MANUAL' ? fmt(t.upiApp.receipt, { utr: p.utr ?? '—' }) : t.receipt.online)}${p.status === 'REFUNDED' ? ` <span class="muted">(${esc(t.receipt.refunded)})</span>` : ''}</td>
         <td class="muted">${esc(p.razorpay_payment_id ?? p.razorpay_payment_link_id ?? p.utr ?? '—')}</td>
         <td class="num">${esc(formatINR(Math.round(p.amount_paise / 100)))}</td></tr>`,
    )
    .join('');
  return `<table><tr><th>${esc(t.receipt.date)}</th><th>${esc(t.receipt.method)}</th><th>${esc(t.receipt.reference)}</th><th class="num">${esc(t.receipt.amount)}</th></tr>${rows}</table>`;
}

function refundsTable(refunds: Refund[], locale: Locale): string {
  const t = dictionaries[locale];
  const shown = refunds.filter((r) => r.status !== 'FAILED');
  if (!shown.length) return '';
  const status = (r: Refund) =>
    r.status === 'PENDING'
      ? fmt(t.refund.pending, { amount: formatINR(r.amount) })
      : r.status === 'PROCESSED'
        ? fmt(t.refund.processed, { amount: formatINR(r.amount), date: formatDateL(r.processed_at ?? r.created_at, locale) })
        : fmt(t.refund.manual, { amount: formatINR(r.amount) });
  const rows = shown
    .map(
      (r) =>
        `<tr class="line"><td>${esc(formatDateTimeL(r.created_at, locale))}</td><td>${esc(status(r))}</td><td class="muted">${esc(r.razorpay_refund_id ?? '—')}</td><td class="num">${esc(formatINR(r.amount))}</td></tr>`,
    )
    .join('');
  return `<h2>${esc(t.refund.refunds)}</h2><table><tr><th>${esc(t.receipt.date)}</th><th>${esc(t.receipt.status)}</th><th>${esc(t.receipt.reference)}</th><th class="num">${esc(t.receipt.amount)}</th></tr>${rows}</table>`;
}

export function bookingReceiptHtml(d: BookingReceiptData, locale: Locale, business: ReceiptBusiness = null): string {
  const t = dictionaries[locale];
  const R = t.receipt;
  const b = d.booking;
  const poojaName = b.poojas ? localized(b.poojas, 'name', locale) : t.app.pooja;
  const due = Math.max(0, b.total_amount - b.amount_paid);
  const rows: { label: string; value: string; cls?: string }[] = [
    { label: R.dakshina, value: formatINR(b.dakshina_amount) },
    { label: R.samagri, value: b.samagri_amount ? formatINR(b.samagri_amount) : t.price.arrangedByYou },
  ];
  if (b.platform_fee > 0) rows.push({ label: R.platformFee, value: formatINR(b.platform_fee) });
  if (b.discount_amount > 0) rows.push({ label: `${R.discount}${b.coupon_code ? ` (${b.coupon_code})` : ''}`, value: `−${formatINR(b.discount_amount)}`, cls: 'good' });
  const line = (label: string, value: string, cls = '') => `<tr class="line ${cls}"><td>${esc(label)}</td><td class="num">${esc(value)}</td></tr>`;
  const C = t.commission;
  const direct = b.direct_balance ?? 0;
  // Commission bookings: the online part (commission + kit + fee − offer) and the Dakshina balance
  // paid to the Pandit directly are shown separately; legacy bookings keep paid / balance due.
  const paidLines =
    b.commission_amount != null
      ? [
          line(b.payment_status === 'UNPAID' ? C.payNow : C.paidOnline, formatINR(b.payment_status === 'UNPAID' ? b.advance_amount : Math.min(b.amount_paid, b.advance_amount))),
          `<tr><td colspan="2" class="muted">${esc(C.commissionPaid)}: ${esc(formatINR(b.commission_amount))}</td></tr>`,
          b.status !== 'CANCELLED' && direct > 0 ? line(b.payment_status === 'PAID' ? C.paidToPandit : C.payPandit, formatINR(direct)) : '',
        ].join('')
      : [line(R.paid, formatINR(b.amount_paid)), b.status !== 'CANCELLED' && due > 0 ? line(R.balance, formatINR(due)) : ''].join('');
  const after = [
    paidLines,
    b.cancellation_fee > 0 ? `<tr class="line"><td>${esc(t.cancelApp.fee)}</td><td class="num">${esc(formatINR(b.cancellation_fee))}</td></tr>` : '',
    b.tip_amount > 0 ? `<tr class="line"><td>${esc(R.tips)}</td><td class="num">${esc(formatINR(b.tip_amount))}</td></tr>` : '',
  ].join('');
  const body = `
${meta([
  [R.booking, b.booking_code],
  [R.date, formatDateL(b.created_at, locale)],
  [R.status, BOOKING_STATUS_META_I18N[locale][b.status].label],
  [R.pooja, poojaName],
  [R.muhurat, `${formatDateL(b.scheduled_start, locale)} · ${muhuratLabelL(b.muhurat_label, locale)}`],
  [R.pandit, d.priestName],
  [R.billedTo, d.place?.contact_name],
  [R.address, [d.place?.address_line, b.locality, b.city, b.pincode].filter(Boolean).join(', ')],
])}
<h2>${esc(R.amount)}</h2>
${money(rows, { label: R.total, value: formatINR(b.total_amount) })}
<table>${after}</table>
${d.kit && d.kit.samagri_order_items.length ? `<h2>${esc(R.items)} · ${esc(d.kit.order_code)}</h2>${itemsTable(d.kit.samagri_order_items, locale)}` : ''}
<h2>${esc(R.payments)}</h2>
${paymentsTable(d.payments.filter((p) => p.purpose !== 'PRIEST_ONBOARDING'), locale)}
${refundsTable(d.refunds, locale)}`;
  return shell(locale, `${R.bookingTitle} · ${b.booking_code}`, body, business);
}

export function orderReceiptHtml(d: OrderReceiptData, locale: Locale, business: ReceiptBusiness = null): string {
  const t = dictionaries[locale];
  const R = t.receipt;
  const o = d.order;
  const rows: { label: string; value: string; cls?: string }[] = [{ label: R.items, value: formatINR(o.items_subtotal) }];
  if (o.fulfilment === 'DELIVERY') rows.push({ label: R.delivery, value: o.delivery_fee > 0 ? formatINR(o.delivery_fee) : R.free });
  if (o.discount_amount > 0) rows.push({ label: `${R.discount}${o.coupon_code ? ` (${o.coupon_code})` : ''}`, value: `−${formatINR(o.discount_amount)}`, cls: 'good' });
  const body = `
${meta([
  [R.order, o.order_code],
  [R.date, formatDateL(o.created_at, locale)],
  [R.status, SAMAGRI_ORDER_STATUS_META_I18N[locale][o.status].label],
  [R.pooja, o.poojas ? localized(o.poojas, 'name', locale) : null],
  [R.billedTo, o.contact_name],
  [R.address, [o.address_line, o.locality, o.city, o.pincode].filter(Boolean).join(', ')],
])}
<h2>${esc(R.items)}</h2>
${itemsTable(o.samagri_order_items, locale)}
<h2>${esc(R.amount)}</h2>
${money(rows, { label: R.total, value: formatINR(o.total_amount) })}
<table><tr class="line"><td>${esc(R.paid)}</td><td class="num">${esc(o.payment_status === 'PAID' ? formatINR(o.total_amount) : formatINR(0))}</td></tr></table>
<h2>${esc(R.payments)}</h2>
${paymentsTable(d.payments, locale)}
${refundsTable(d.refunds, locale)}`;
  return shell(locale, `${R.orderTitle} · ${o.order_code}`, body, business);
}

/** Renders the receipt to a PDF and opens the system share / save sheet. */
export async function shareReceiptPdf(html: string, title: string) {
  const { uri } = await Print.printToFileAsync({ html });
  if (await Sharing.isAvailableAsync()) {
    await Sharing.shareAsync(uri, { mimeType: 'application/pdf', UTI: 'com.adobe.pdf', dialogTitle: title });
  } else {
    await Print.printAsync({ uri });
  }
}
