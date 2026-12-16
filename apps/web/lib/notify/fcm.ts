import 'server-only';
import { createSign } from 'node:crypto';

/**
 * Firebase Cloud Messaging (HTTP v1) with the service-account JSON in FIREBASE_SERVICE_ACCOUNT.
 * Android installs get a data-only message that expo-notifications turns into a notification
 * (so a tap opens the right screen); browsers get a regular notification with a click link.
 */
interface ServiceAccount {
  project_id: string;
  client_email: string;
  private_key: string;
}

export interface PushMessage {
  title: string;
  body: string;
  /** Website path opened when a browser notification is clicked */
  url: string;
  /** App route opened when an app notification is tapped */
  appRoute: string;
  /** Notifications with the same tag replace each other */
  tag?: string;
}

export interface PushTarget {
  token: string;
  platform: string;
}

let account: ServiceAccount | null | undefined;
let cached: { token: string; expires: number } | null = null;

function serviceAccount(): ServiceAccount | null {
  if (account !== undefined) return account;
  try {
    const raw = process.env.FIREBASE_SERVICE_ACCOUNT;
    const parsed = raw ? (JSON.parse(raw) as ServiceAccount) : null;
    account = parsed?.private_key && parsed.client_email && parsed.project_id ? { ...parsed, private_key: parsed.private_key.replace(/\\n/g, '\n') } : null;
  } catch {
    account = null;
  }
  return account;
}

export const pushConfigured = () => serviceAccount() !== null;

const b64url = (v: string | Buffer) => Buffer.from(v).toString('base64url');

async function accessToken(sa: ServiceAccount): Promise<string> {
  if (cached && cached.expires > Date.now() + 60_000) return cached.token;
  const now = Math.floor(Date.now() / 1000);
  const header = b64url(JSON.stringify({ alg: 'RS256', typ: 'JWT' }));
  const claims = b64url(
    JSON.stringify({ iss: sa.client_email, scope: 'https://www.googleapis.com/auth/firebase.messaging', aud: 'https://oauth2.googleapis.com/token', iat: now, exp: now + 3600 }),
  );
  const signer = createSign('RSA-SHA256');
  signer.update(`${header}.${claims}`);
  const jwt = `${header}.${claims}.${b64url(signer.sign(sa.private_key))}`;
  const res = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer', assertion: jwt }),
  });
  if (!res.ok) throw new Error(`FCM auth failed: ${res.status}`);
  const json = (await res.json()) as { access_token: string; expires_in: number };
  cached = { token: json.access_token, expires: Date.now() + json.expires_in * 1000 };
  return json.access_token;
}

function messageFor(t: PushTarget, m: PushMessage, siteOrigin: string) {
  if (t.platform === 'web') {
    return {
      token: t.token,
      notification: { title: m.title, body: m.body },
      // Read by public/push-sw.js (the page's own service worker shows the notification).
      data: { link: `${siteOrigin}${m.url}`, ...(m.tag ? { tag: m.tag } : {}) },
      webpush: {
        notification: { icon: `${siteOrigin}/icon-192.png`, badge: `${siteOrigin}/badge-72.png`, ...(m.tag ? { tag: m.tag } : {}) },
        fcm_options: { link: `${siteOrigin}${m.url}` },
      },
    };
  }
  // Data-only: expo-notifications reads title / message / body (a JSON string of extra data).
  return {
    token: t.token,
    android: { priority: 'HIGH' },
    data: {
      title: m.title,
      message: m.body,
      body: JSON.stringify({ url: m.appRoute }),
      channelId: 'reminders',
      scopeKey: '@anonymous/yagnika',
      experienceId: '@anonymous/yagnika',
      ...(m.tag ? { tag: m.tag } : {}),
    },
  };
}

/** Sends one message to each target. Returns the tokens FCM reports as no longer valid. */
export async function sendPush(targets: PushTarget[], m: PushMessage, siteOrigin: string): Promise<{ sent: number; invalid: string[] }> {
  const sa = serviceAccount();
  if (!sa || targets.length === 0) return { sent: 0, invalid: [] };
  const token = await accessToken(sa);
  const invalid: string[] = [];
  let sent = 0;
  // Small batches keep the number of open connections down.
  for (let i = 0; i < targets.length; i += 20) {
    await Promise.all(
      targets.slice(i, i + 20).map(async (t) => {
        const res = await fetch(`https://fcm.googleapis.com/v1/projects/${sa.project_id}/messages:send`, {
          method: 'POST',
          headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
          body: JSON.stringify({ message: messageFor(t, m, siteOrigin) }),
        }).catch(() => null);
        if (res?.ok) sent++;
        else if (res && (res.status === 404 || res.status === 400)) {
          const text = await res.text().catch(() => '');
          if (res.status === 404 || /UNREGISTERED|registration token is not a valid/i.test(text)) invalid.push(t.token);
        }
      }),
    );
  }
  return { sent, invalid };
}
