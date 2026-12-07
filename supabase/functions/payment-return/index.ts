/**
 * payment-return — Razorpay Payment Link callback_url. Bounces the in-app browser back to the
 * mobile app (yagnika:// or exp://) so expo-web-browser's auth session closes automatically.
 * It does NOT mark anything paid; the app waits for the webhook-driven `payments` row update.
 */
const DEFAULT_PREFIXES = ['yagnika://', 'exp://', 'exps://', 'http://localhost', 'http://127.0.0.1'];

Deno.serve((req) => {
  const url = new URL(req.url);
  const to = url.searchParams.get('to') ?? '';
  const extra = (Deno.env.get('ALLOWED_RETURN_PREFIXES') ?? '').split(',').map((s) => s.trim()).filter(Boolean);
  const site = Deno.env.get('SITE_URL');
  const allowed = [...DEFAULT_PREFIXES, ...extra, ...(site ? [site] : [])].some((p) => to.startsWith(p));
  if (!allowed) return new Response('Invalid return target', { status: 400 });

  const status = url.searchParams.get('razorpay_payment_link_status') ?? 'unknown';
  const sep = to.includes('?') ? '&' : '?';
  return new Response(null, {
    status: 302,
    headers: { Location: `${to}${sep}status=${encodeURIComponent(status)}` },
  });
});
