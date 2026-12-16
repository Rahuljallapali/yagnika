import 'server-only';

/** Transactional email through Brevo (BREVO_API_KEY). A no-op when the key is not configured. */
export const emailConfigured = () => !!process.env.BREVO_API_KEY;

export const EMAIL_SENDER = { name: 'Yagnika', email: 'reminders@yagnika.co.in' };

export async function sendEmail(to: { email: string; name?: string | null }, subject: string, html: string, unsubscribeUrl: string): Promise<boolean> {
  const key = process.env.BREVO_API_KEY;
  if (!key) return false;
  const res = await fetch('https://api.brevo.com/v3/smtp/email', {
    method: 'POST',
    headers: { 'api-key': key, 'Content-Type': 'application/json', Accept: 'application/json' },
    body: JSON.stringify({
      sender: EMAIL_SENDER,
      to: [{ email: to.email, ...(to.name ? { name: to.name } : {}) }],
      subject,
      htmlContent: html,
      headers: { 'List-Unsubscribe': `<${unsubscribeUrl}>` },
    }),
  }).catch(() => null);
  return !!res?.ok;
}
