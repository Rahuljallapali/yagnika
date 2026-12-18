/**
 * create-payment — creates a `payments` row and the matching Razorpay object.
 *
 *  channel "web"    → Razorpay Order, completed in the browser with Checkout.js
 *  channel "mobile" → Razorpay Payment Link, opened in the in-app browser (works in Expo Go)
 *
 * Amounts are always derived server-side. A payment is marked paid only on Razorpay's word (the
 * signature-verified webhook, or an API lookup with our secret key in settle.ts).
 *
 * No double charges: a payment for the same thing that is still open is reused,
 * so Razorpay lets it be paid only once. If one was in fact paid already (webhook not here yet),
 * it is settled now and the request answers ALREADY_PAID. Older payment links for it are
 * cancelled so they cannot be paid later.
 */
import { corsHeaders, json, HttpError, requireEnv } from '../_shared/http.ts';
import { adminClient, publicSupabaseUrl } from '../_shared/supabase.ts';
import { cancelPaymentLink, createOrder, createPaymentLink, fetchPaymentLink } from '../_shared/razorpay.ts';
import { findCaptured, settlePayment } from '../_shared/settle.ts';

type Purpose = 'PRIEST_ONBOARDING' | 'BOOKING_ADVANCE' | 'BOOKING_BALANCE' | 'DAKSHINA_TIP' | 'SAMAGRI_ORDER';
type Channel = 'web' | 'mobile';

interface Body {
  purpose: Purpose;
  channel: Channel;
  booking_id?: string;
  order_id?: string;
  amount?: number;
  return_url?: string;
}

/**
 * Earlier attempts looked at: payment links stay payable for 30 minutes, and one marked FAILED (a
 * declined try) can still be paid, so all of them are checked (already paid?) and old links cancelled.
 */
const LOOKBACK_MS = 35 * 60 * 1000;

const TIP_MIN = 11;
const TIP_MAX = 50000;

const DEFAULT_RETURN_PREFIXES = ['yagnika://', 'exp://', 'exps://', 'http://localhost', 'http://127.0.0.1'];

function allowedReturn(url: string | undefined): string | undefined {
  if (!url) return undefined;
  const extra = (Deno.env.get('ALLOWED_RETURN_PREFIXES') ?? '').split(',').map((s) => s.trim()).filter(Boolean);
  const site = Deno.env.get('SITE_URL');
  const prefixes = [...DEFAULT_RETURN_PREFIXES, ...extra, ...(site ? [site] : [])];
  return prefixes.some((p) => url.startsWith(p)) ? url : undefined;
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });
  if (req.method !== 'POST') return json({ error: 'METHOD_NOT_ALLOWED' }, 405);

  try {
    const db = adminClient();

    const jwt = (req.headers.get('Authorization') ?? '').replace(/^Bearer\s+/i, '');
    const { data: auth, error: authErr } = await db.auth.getUser(jwt);
    if (authErr || !auth.user) throw new HttpError(401, 'NOT_AUTHENTICATED');
    const user = auth.user;

    const body = (await req.json()) as Body;
    if (!body?.purpose || (body.channel !== 'web' && body.channel !== 'mobile')) throw new HttpError(400, 'INVALID_REQUEST');

    const { data: profile } = await db.from('profiles').select('id, role, full_name, email, phone').eq('id', user.id).single();
    if (!profile) throw new HttpError(403, 'FORBIDDEN');

    // Admin → Settings can switch Razorpay off (e.g. while the account is in TEST mode); customers
    // then pay by UPI only. Checked here too so an old app version can't start a Razorpay payment.
    const { data: switches } = await db.from('platform_settings').select('razorpay_enabled').eq('id', 1).single();
    if (switches && switches.razorpay_enabled === false) throw new HttpError(409, 'RAZORPAY_DISABLED');

    let amountRupees: number;
    let bookingId: string | null = null;
    let samagriOrderId: string | null = null;
    let description: string;

    if (body.purpose === 'SAMAGRI_ORDER') {
      if (!body.order_id) throw new HttpError(400, 'INVALID_REQUEST');
      const { data: order } = await db
        .from('samagri_orders')
        .select('id, order_code, user_id, fulfilment, status, payment_status, total_amount')
        .eq('id', body.order_id)
        .maybeSingle();
      if (!order || order.user_id !== user.id) throw new HttpError(404, 'ORDER_NOT_FOUND');
      if (order.fulfilment !== 'DELIVERY' || order.status !== 'PENDING_PAYMENT') throw new HttpError(409, 'INVALID_STATUS');
      if (order.payment_status === 'PAID') throw new HttpError(409, 'ALREADY_PAID');
      samagriOrderId = order.id;
      amountRupees = order.total_amount;
      description = `Samagri order ${order.order_code}`;
    } else if (body.purpose === 'PRIEST_ONBOARDING') {
      if (profile.role !== 'PRIEST') throw new HttpError(403, 'NOT_A_PRIEST');
      const { data: priest } = await db.from('priests').select('id, is_verified_paid').eq('id', user.id).maybeSingle();
      if (!priest) throw new HttpError(400, 'PRIEST_PROFILE_MISSING');
      if (priest.is_verified_paid) throw new HttpError(409, 'ALREADY_PAID');
      const { data: settings } = await db.from('platform_settings').select('priest_onboarding_fee').eq('id', 1).single();
      amountRupees = settings!.priest_onboarding_fee;
      description = 'Yagnika Pandit onboarding & verification fee';
    } else {
      if (!body.booking_id) throw new HttpError(400, 'INVALID_REQUEST');
      const { data: booking } = await db
        .from('bookings')
        .select('id, booking_code, user_id, status, payment_option, payment_status, advance_amount, total_amount, amount_paid, commission_amount, poojas(name)')
        .eq('id', body.booking_id)
        .maybeSingle();
      if (!booking || booking.user_id !== user.id) throw new HttpError(404, 'BOOKING_NOT_FOUND');
      if (booking.status === 'CANCELLED') throw new HttpError(409, 'INVALID_STATUS');
      bookingId = booking.id;
      const poojaName = (booking.poojas as unknown as { name: string } | null)?.name ?? 'Pooja';

      if (body.purpose === 'BOOKING_ADVANCE') {
        if (booking.payment_option !== 'ADVANCE' || booking.payment_status !== 'UNPAID') throw new HttpError(409, 'INVALID_STATUS');
        amountRupees = booking.advance_amount;
        description = `Advance for ${poojaName} (${booking.booking_code})`;
      } else if (body.purpose === 'BOOKING_BALANCE') {
        // Commission bookings: the rest of the dakshina is paid to the Pandit directly, never online.
        if (booking.commission_amount !== null) throw new HttpError(409, 'PAY_PANDIT_DIRECTLY');
        if (!['ACCEPTED', 'PRIEST_EN_ROUTE', 'IN_PROGRESS', 'COMPLETED'].includes(booking.status)) throw new HttpError(409, 'INVALID_STATUS');
        amountRupees = booking.total_amount - booking.amount_paid;
        if (amountRupees <= 0) throw new HttpError(409, 'ALREADY_PAID');
        description = `Balance for ${poojaName} (${booking.booking_code})`;
      } else if (body.purpose === 'DAKSHINA_TIP') {
        if (booking.status !== 'COMPLETED') throw new HttpError(409, 'INVALID_STATUS');
        const amt = Math.floor(Number(body.amount));
        if (!Number.isFinite(amt) || amt < TIP_MIN || amt > TIP_MAX) throw new HttpError(400, 'INVALID_AMOUNT');
        amountRupees = amt;
        description = `Dakshina for ${poojaName} (${booking.booking_code})`;
      } else {
        throw new HttpError(400, 'INVALID_REQUEST');
      }
    }

    const amountPaise = amountRupees * 100;

    // ---- An open payment for the same thing? --------------------------------------------------
    let openQ = db
      .from('payments')
      .select('id, status, amount_paise, razorpay_order_id, razorpay_payment_link_id')
      .eq('user_id', user.id)
      .eq('purpose', body.purpose)
      .eq('method', 'RAZORPAY')
      .in('status', ['CREATED', 'FAILED'])
      .gte('created_at', new Date(Date.now() - LOOKBACK_MS).toISOString())
      .order('created_at', { ascending: false })
      .limit(5);
    openQ = bookingId ? openQ.eq('booking_id', bookingId) : openQ.is('booking_id', null);
    openQ = samagriOrderId ? openQ.eq('samagri_order_id', samagriOrderId) : openQ.is('samagri_order_id', null);
    const { data: open } = await openQ;
    const openPayments = (open ?? []) as { id: string; status: string; amount_paise: number; razorpay_order_id: string | null; razorpay_payment_link_id: string | null }[];

    for (const o of openPayments) {
      const hit = await findCaptured(o);
      if (hit) {
        await settlePayment(db, o.id, hit.razorpayPaymentId, hit.amountPaise, hit.raw);
        throw new HttpError(409, 'ALREADY_PAID');
      }
    }

    const contact = profile.phone ? String(profile.phone).replace(/\D/g, '').slice(-10) : undefined;
    // Only one still waiting (CREATED) is offered again.
    const sameAmount = openPayments.filter((o) => o.status === 'CREATED' && o.amount_paise === amountPaise);
    if (body.channel === 'web') {
      const reuse = sameAmount.find((o) => o.razorpay_order_id);
      if (reuse) {
        return json({
          channel: 'web',
          payment_id: reuse.id,
          key_id: requireEnv('RAZORPAY_KEY_ID'),
          order_id: reuse.razorpay_order_id,
          amount_paise: amountPaise,
          currency: 'INR',
          name: 'Yagnika',
          description,
          prefill: { name: profile.full_name ?? undefined, email: profile.email ?? user.email ?? undefined, contact },
        });
      }
    } else {
      for (const o of sameAmount) {
        if (!o.razorpay_payment_link_id) continue;
        const link = await fetchPaymentLink(o.razorpay_payment_link_id).catch(() => null);
        // Still payable for at least 3 more minutes: open the same link again.
        if (link?.status === 'created' && (link.expire_by ?? 0) * 1000 > Date.now() + 3 * 60 * 1000) {
          return json({ channel: 'mobile', payment_id: o.id, short_url: link.short_url, amount_paise: amountPaise });
        }
      }
    }
    // Starting afresh: older links must not be payable any more.
    for (const o of openPayments) {
      if (!o.razorpay_payment_link_id) continue;
      await cancelPaymentLink(o.razorpay_payment_link_id).catch(() => null);
      await db.rpc('fail_payment', { p_payment_id: o.id, p_raw: { source: 'superseded' } });
    }

    const { data: payment, error: insErr } = await db
      .from('payments')
      .insert({ user_id: user.id, booking_id: bookingId, samagri_order_id: samagriOrderId, purpose: body.purpose, amount_paise: amountPaise })
      .select('id')
      .single();
    if (insErr || !payment) throw new Error(insErr?.message ?? 'Could not create payment');

    const notes = {
      payment_id: payment.id,
      purpose: body.purpose,
      ...(bookingId ? { booking_id: bookingId } : {}),
      ...(samagriOrderId ? { samagri_order_id: samagriOrderId } : {}),
    };

    if (body.channel === 'web') {
      const order = await createOrder({ amountPaise, receipt: payment.id, notes });
      await db.from('payments').update({ razorpay_order_id: order.id }).eq('id', payment.id);
      return json({
        channel: 'web',
        payment_id: payment.id,
        key_id: requireEnv('RAZORPAY_KEY_ID'),
        order_id: order.id,
        amount_paise: amountPaise,
        currency: 'INR',
        name: 'Yagnika',
        description,
        prefill: { name: profile.full_name ?? undefined, email: profile.email ?? user.email ?? undefined, contact },
      });
    }

    const returnTo = allowedReturn(body.return_url);
    const callbackUrl = returnTo
      ? `${publicSupabaseUrl()}/functions/v1/payment-return?to=${encodeURIComponent(returnTo)}`
      : undefined;
    const linkInput = {
      amountPaise,
      referenceId: payment.id,
      description,
      customer: { name: profile.full_name ?? undefined, email: profile.email ?? user.email ?? undefined, contact },
      callbackUrl,
      notes,
    };
    // Razorpay refuses a link when it dislikes the phone or email (e.g. 9999999999); the customer
    // details only prefill the form, so try once more without them rather than block the payment.
    const link = await createPaymentLink(linkInput).catch((e) => {
      console.warn('[create-payment] link refused, retrying without contact details:', e instanceof Error ? e.message : e);
      return createPaymentLink({ ...linkInput, customer: { name: linkInput.customer.name } });
    });
    await db.from('payments').update({ razorpay_payment_link_id: link.id }).eq('id', payment.id);
    return json({ channel: 'mobile', payment_id: payment.id, short_url: link.short_url, amount_paise: amountPaise });
  } catch (e) {
    if (e instanceof HttpError) return json({ error: e.code }, e.status);
    console.error('[create-payment]', e);
    return json({ error: 'PAYMENT_INIT_FAILED', detail: e instanceof Error ? e.message : String(e) }, 500);
  }
});
