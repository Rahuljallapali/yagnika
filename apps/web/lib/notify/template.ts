import 'server-only';

const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

export interface EmailContent {
  greeting: string;
  intro?: string;
  title: string;
  lines: string[];
  cta?: { label: string; url: string };
  secondary?: { label: string; url: string };
  footer: string;
  unsubscribe: { label: string; url: string };
  lang: string;
}

/** A simple, client-safe HTML email (tables + inline styles) in the Yagnika colours. */
export function emailHtml(c: EmailContent): string {
  const button = (b: { label: string; url: string }, primary: boolean) =>
    `<a href="${esc(b.url)}" style="display:inline-block;margin:6px 8px 0 0;padding:11px 20px;border-radius:999px;font-weight:600;font-size:14px;text-decoration:none;${
      primary ? 'background:#EA580C;color:#ffffff;' : 'background:#ffffff;color:#C2410C;border:1px solid #F5C99A;'
    }">${esc(b.label)}</a>`;
  return `<!DOCTYPE html><html lang="${c.lang}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc(c.title)}</title></head>
<body style="margin:0;padding:0;background:#FFFBEB;font-family:'Segoe UI',Roboto,'Noto Sans','Noto Sans Telugu','Noto Sans Devanagari',Arial,sans-serif;color:#3B2A1A;">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#FFFBEB;padding:24px 12px;"><tr><td align="center">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;background:#ffffff;border:1px solid #F3E3C3;border-radius:16px;overflow:hidden;">
<tr><td style="background:#EA580C;padding:16px 24px;color:#ffffff;font-size:20px;font-weight:700;letter-spacing:3px;">🪔 YAGNIKA</td></tr>
<tr><td style="padding:24px;">
<p style="margin:0 0 12px;font-size:15px;">${esc(c.greeting)}</p>
${c.intro ? `<p style="margin:0 0 8px;font-size:15px;color:#6B5640;">${esc(c.intro)}</p>` : ''}
<p style="margin:0 0 8px;font-size:19px;font-weight:700;color:#B91C1C;">${esc(c.title)}</p>
${c.lines.map((l) => `<p style="margin:0 0 4px;font-size:15px;">${esc(l)}</p>`).join('')}
<div style="margin-top:16px;">${c.cta ? button(c.cta, true) : ''}${c.secondary ? button(c.secondary, false) : ''}</div>
</td></tr>
<tr><td style="padding:16px 24px;border-top:1px solid #F3E3C3;font-size:12px;color:#8A7560;">
${esc(c.footer)}<br><a href="${esc(c.unsubscribe.url)}" style="color:#8A7560;">${esc(c.unsubscribe.label)}</a> · <a href="https://www.yagnika.co.in" style="color:#8A7560;">yagnika.co.in</a>
</td></tr></table></td></tr></table></body></html>`;
}
