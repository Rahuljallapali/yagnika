/**
 * send-sms — Supabase Auth "Send SMS" hook → the sign-in code on WhatsApp (Meta WhatsApp Cloud API),
 * or by SMS through MSG91 (DLT-approved template) if WhatsApp is not configured.
 *
 * Supabase Auth calls this for every phone OTP (sign-in and phone change) with
 *   { user: { phone: "919845012345", ... }, sms: { otp: "123456" } }
 * signed with the hook secret (Standard Webhooks: webhook-id / webhook-timestamp / webhook-signature).
 *
 * Secrets (supabase secrets set …):
 *   SEND_SMS_HOOK_SECRET   "v1,whsec_…" — generated in Dashboard → Authentication → Hooks → Send SMS
 * WhatsApp (used when both of the first two are set):
 *   WHATSAPP_ACCESS_TOKEN      permanent System User token with whatsapp_business_messaging
 *   WHATSAPP_PHONE_NUMBER_ID   WhatsApp Manager → Phone numbers → Phone number ID (not the number itself)
 *   WHATSAPP_TEMPLATE_NAME     approved Authentication template with a "Copy code" button (default "yagnika_login_code")
 *   WHATSAPP_TEMPLATE_LANG     language code the template was created in (default "en")
 *   WHATSAPP_API_VERSION       Graph API version (default "v23.0")
 * SMS (MSG91, needs DLT):
 *   MSG91_AUTH_KEY         MSG91 → Authkey
 *   MSG91_TEMPLATE_ID      MSG91 Flow / template id linked to the DLT template
 *   MSG91_OTP_VAR          variable name used in that MSG91 template (default "otp", i.e. ##otp##)
 * Local testing only:
 *   MSG91_BASE_URL         override the MSG91 host (e.g. a mock server)
 *   SMS_DEV_MODE=log       no MSG91 keys → print the code to the function log instead of sending
 *
 * Only Indian mobile numbers (+91, starting 6–9) are accepted, so nobody can run up an SMS bill by
 * requesting codes for premium international numbers.
 */

const encoder = new TextEncoder();
const TOLERANCE_SECONDS = 5 * 60;

function hookError(status: number, message: string): Response {
  // Supabase Auth shows `message` to the app as the error text
  return new Response(JSON.stringify({ error: { http_code: status, message } }), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

function base64ToBytes(b64: string): Uint8Array {
  const bin = atob(b64);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

function bytesToBase64(bytes: ArrayBuffer): string {
  let bin = '';
  for (const b of new Uint8Array(bytes)) bin += String.fromCharCode(b);
  return btoa(bin);
}

function timingSafeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

/** Standard Webhooks signature check (what Supabase Auth hooks use). */
async function verifySignature(secret: string, headers: Headers, body: string): Promise<boolean> {
  const id = headers.get('webhook-id');
  const timestamp = headers.get('webhook-timestamp');
  const signatures = headers.get('webhook-signature');
  if (!id || !timestamp || !signatures) return false;
  const ts = Number(timestamp);
  if (!Number.isFinite(ts) || Math.abs(Date.now() / 1000 - ts) > TOLERANCE_SECONDS) return false;

  const raw = secret.replace(/^v1,/, '').replace(/^whsec_/, '');
  const key = await crypto.subtle.importKey('raw', base64ToBytes(raw), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  const expected = bytesToBase64(await crypto.subtle.sign('HMAC', key, encoder.encode(`${id}.${timestamp}.${body}`)));
  return signatures.split(' ').some((part) => {
    const [version, sig] = part.split(',');
    return version === 'v1' && !!sig && timingSafeEqual(sig, expected);
  });
}

/** "919845012345" / "+91 98450 12345" → "919845012345"; anything that is not an Indian mobile → null */
function indianMobile(phone: unknown): string | null {
  const d = String(phone ?? '').replace(/\D/g, '');
  const national = d.length === 12 && d.startsWith('91') ? d.slice(2) : d.length === 10 ? d : null;
  return national && /^[6-9]\d{9}$/.test(national) ? `91${national}` : null;
}

const OK = () => new Response('{}', { status: 200, headers: { 'Content-Type': 'application/json' } });

/**
 * Sends an approved Authentication template. Its body carries the code and its "Copy code" button
 * needs the same code again as the button parameter.
 * Meta accepts a number that has no WhatsApp and only reports the failure later (by webhook), so the
 * app's hint tells people the code arrives on WhatsApp and to use email otherwise.
 */
async function sendWhatsApp(token: string, phoneNumberId: string, mobile: string, otp: string): Promise<Response> {
  const version = Deno.env.get('WHATSAPP_API_VERSION') || 'v23.0';
  const template = Deno.env.get('WHATSAPP_TEMPLATE_NAME') || 'yagnika_login_code';
  const lang = Deno.env.get('WHATSAPP_TEMPLATE_LANG') || 'en';
  const failed = 'Could not send the WhatsApp code right now. Please try again in a minute or sign in with email.';
  try {
    const res = await fetch(`https://graph.facebook.com/${version}/${encodeURIComponent(phoneNumberId)}/messages`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        messaging_product: 'whatsapp',
        recipient_type: 'individual',
        to: mobile,
        type: 'template',
        template: {
          name: template,
          language: { code: lang },
          components: [
            { type: 'body', parameters: [{ type: 'text', text: otp }] },
            { type: 'button', sub_type: 'url', index: '0', parameters: [{ type: 'text', text: otp }] },
          ],
        },
      }),
      signal: AbortSignal.timeout(10_000),
    });
    if (res.ok) return OK();
    const text = await res.text();
    let err: { message?: string; code?: number; error_data?: { details?: string } } = {};
    try {
      err = (JSON.parse(text) as { error?: typeof err }).error ?? {};
    } catch {
      /* non-JSON answer */
    }
    // never log the code itself
    console.error(`send-sms: WhatsApp refused (${res.status}, code ${err.code ?? '?'}): ${err.error_data?.details ?? err.message ?? text.slice(0, 200)}`);
    return hookError(502, failed);
  } catch (e) {
    console.error('send-sms: WhatsApp request failed', e instanceof Error ? e.message : e);
    return hookError(502, failed);
  }
}

Deno.serve(async (req) => {
  if (req.method !== 'POST') return hookError(405, 'Method not allowed');

  const secret = Deno.env.get('SEND_SMS_HOOK_SECRET');
  if (!secret) {
    console.error('send-sms: SEND_SMS_HOOK_SECRET is not set');
    return hookError(500, 'Mobile sign-in is not configured yet. Please sign in with email.');
  }

  const body = await req.text();
  if (!(await verifySignature(secret, req.headers, body))) return hookError(401, 'Invalid signature');

  let payload: { user?: { phone?: string }; sms?: { otp?: string } };
  try {
    payload = JSON.parse(body);
  } catch {
    return hookError(400, 'Invalid payload');
  }

  const mobile = indianMobile(payload.user?.phone);
  const otp = String(payload.sms?.otp ?? '');
  if (!mobile) return hookError(400, 'Only Indian mobile numbers (+91) are supported.');
  if (!/^\d{4,10}$/.test(otp)) return hookError(400, 'Invalid code');

  const waToken = Deno.env.get('WHATSAPP_ACCESS_TOKEN');
  const waPhoneId = Deno.env.get('WHATSAPP_PHONE_NUMBER_ID');
  if (waToken && waPhoneId) return sendWhatsApp(waToken, waPhoneId, mobile, otp);

  const authKey = Deno.env.get('MSG91_AUTH_KEY');
  const templateId = Deno.env.get('MSG91_TEMPLATE_ID');
  if (!authKey || !templateId) {
    if (Deno.env.get('SMS_DEV_MODE') === 'log') {
      // local development only — never set SMS_DEV_MODE on the hosted project
      console.log(`send-sms [dev]: code ${otp} for +${mobile}`);
      return OK();
    }
    console.error('send-sms: MSG91_AUTH_KEY / MSG91_TEMPLATE_ID not set');
    return hookError(500, 'Mobile sign-in is not configured yet. Please sign in with email.');
  }

  const base = (Deno.env.get('MSG91_BASE_URL') ?? 'https://control.msg91.com').replace(/\/$/, '');
  const otpVar = Deno.env.get('MSG91_OTP_VAR') || 'otp';
  try {
    const res = await fetch(`${base}/api/v5/flow`, {
      method: 'POST',
      headers: { authkey: authKey, 'Content-Type': 'application/json', accept: 'application/json' },
      body: JSON.stringify({ template_id: templateId, short_url: '0', recipients: [{ mobiles: mobile, [otpVar]: otp }] }),
      signal: AbortSignal.timeout(10_000),
    });
    const text = await res.text();
    let result: { type?: string; message?: string } = {};
    try {
      result = JSON.parse(text);
    } catch {
      /* non-JSON answer */
    }
    if (!res.ok || result.type === 'error') {
      // never log the code itself
      console.error(`send-sms: MSG91 refused (${res.status}): ${result.message ?? text.slice(0, 200)}`);
      return hookError(502, 'Could not send the SMS right now. Please try again in a minute or sign in with email.');
    }
    return OK();
  } catch (e) {
    console.error('send-sms: MSG91 request failed', e instanceof Error ? e.message : e);
    return hookError(502, 'Could not send the SMS right now. Please try again in a minute or sign in with email.');
  }
});
