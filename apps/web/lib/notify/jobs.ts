import 'server-only';
import type { SupabaseClient } from '@supabase/supabase-js';
import {
  addDaysISO,
  daysBetweenISO,
  FAMILY_DATE_POOJA,
  familyLunarLabel,
  familyObservance,
  FESTIVAL_NAMES,
  isLocale,
  localized,
  nextFamilyDate,
  teluguCalendarDays,
  todayIST,
  validBookingDate,
  type FamilyDate,
  type Locale,
  type Translations,
} from '@yagnika/shared';
import { dictionaries } from '@/lib/i18n/dictionaries';
import { fmt, plural } from '@/lib/i18n/config';
import { formatDateL, formatDayLongL, formatTimeL } from '@/lib/i18n/format';
import { festivalsPath, localizedPath } from '@/lib/festivals';
import { emailConfigured, sendEmail } from './email';
import { sendPush, type PushMessage, type PushTarget } from './fcm';
import { emailHtml } from './template';
import { unsubscribePath } from './unsubscribe';

interface Recipient {
  id: string;
  email: string | null;
  full_name: string | null;
  locale: Locale;
  reminder_emails: boolean;
  tokens: PushTarget[];
}

export interface RunSummary {
  push: number;
  email: number;
  invalidTokens: number;
  [k: string]: number;
}

export const loc = (v: unknown): Locale => (isLocale(v) ? v : 'en');

export class Sender {
  summary: RunSummary = { push: 0, email: 0, invalidTokens: 0 };
  private invalid = new Set<string>();
  constructor(
    private db: SupabaseClient,
    readonly origin: string,
  ) {}

  /** Profiles + push tokens for a set of users (blocked users are left out). */
  async recipients(userIds: string[]): Promise<Map<string, Recipient>> {
    const out = new Map<string, Recipient>();
    const ids = [...new Set(userIds)];
    for (let i = 0; i < ids.length; i += 200) {
      const chunk = ids.slice(i, i + 200);
      const [{ data: profiles }, { data: tokens }] = await Promise.all([
        this.db.from('profiles').select('id, email, full_name, preferred_language, reminder_emails, is_blocked').in('id', chunk),
        this.db.from('push_tokens').select('token, platform, user_id').in('user_id', chunk),
      ]);
      for (const p of profiles ?? []) {
        if (p.is_blocked) continue;
        out.set(p.id, { id: p.id, email: p.email, full_name: p.full_name, locale: loc(p.preferred_language), reminder_emails: p.reminder_emails, tokens: [] });
      }
      for (const t of tokens ?? []) out.get(t.user_id)?.tokens.push({ token: t.token, platform: t.platform });
    }
    return out;
  }

  async push(targets: PushTarget[], m: PushMessage) {
    const live = targets.filter((t) => !this.invalid.has(t.token));
    if (!live.length) return;
    const r = await sendPush(live, m, this.origin);
    this.summary.push += r.sent;
    for (const t of r.invalid) this.invalid.add(t);
  }

  async email(r: Recipient, subject: string, content: Omit<Parameters<typeof emailHtml>[0], 'greeting' | 'footer' | 'unsubscribe' | 'lang'>) {
    if (!r.email || !r.reminder_emails || !emailConfigured()) return;
    const N = dictionaries[r.locale].notify;
    const first = r.full_name?.trim().split(/\s+/)[0];
    const unsubscribeUrl = `${this.origin}${unsubscribePath(r.id)}`;
    const html = emailHtml({
      ...content,
      greeting: first ? fmt(N.greeting, { name: first }) : N.greetingNoName,
      footer: N.emailFooter,
      unsubscribe: { label: N.unsubscribe, url: unsubscribeUrl },
      lang: r.locale,
    });
    if (await sendEmail({ email: r.email, name: r.full_name }, subject, html, unsubscribeUrl)) this.summary.email++;
  }

  /** Removes tokens FCM said are gone (app uninstalled, browser permission revoked…). */
  async finish(): Promise<RunSummary> {
    const gone = [...this.invalid];
    for (let i = 0; i < gone.length; i += 200) await this.db.from('push_tokens').delete().in('token', gone.slice(i, i + 200));
    this.summary.invalidTokens = gone.length;
    return this.summary;
  }
}

const whenText = (n: number, locale: Locale) => {
  const N = dictionaries[locale].notify;
  return n === 0 ? N.today : n === 1 ? N.tomorrow : plural(locale, n, N.inDays);
};

// -------------------------------------------------------------------------------------
// Family dates
// -------------------------------------------------------------------------------------
type FamilyRow = Pick<FamilyDate, 'id' | 'user_id' | 'name' | 'kind' | 'lunar_month' | 'tithi' | 'remind_days_before'>;

async function familyReminders(db: SupabaseClient, s: Sender, today: string) {
  const rows: FamilyRow[] = [];
  for (let from = 0; ; from += 1000) {
    const { data, error } = await db
      .from('family_dates')
      .select('id, user_id, name, kind, lunar_month, tithi, remind_days_before')
      .eq('reminders_on', true)
      .order('id')
      .range(from, from + 999);
    if (error) throw new Error(`family_dates: ${error.message}`);
    rows.push(...((data ?? []) as FamilyRow[]));
    if (!data || data.length < 1000) break;
  }
  // Many rows share a lunar date: work each one out once.
  const nextOf = new Map<string, string | null>();
  const due: { row: FamilyRow; date: string; inDays: number }[] = [];
  for (const row of rows) {
    const k = `${familyObservance(row.kind)}:${row.lunar_month}:${row.tithi}`;
    if (!nextOf.has(k)) nextOf.set(k, nextFamilyDate(row, today));
    const date = nextOf.get(k);
    if (!date) continue;
    const inDays = daysBetweenISO(today, date);
    if (inDays === row.remind_days_before) due.push({ row, date, inDays });
  }
  if (!due.length) return 0;

  const { data: claimed } = await db.rpc('claim_notification_keys', { p_keys: due.map((d) => `FAMILY:${d.row.id}:${d.date}`) });
  const ok = new Set((claimed ?? []) as string[]);
  const send = due.filter((d) => ok.has(`FAMILY:${d.row.id}:${d.date}`));
  const people = await s.recipients(send.map((d) => d.row.user_id));
  for (const { row, date, inDays } of send) {
    const r = people.get(row.user_id);
    if (!r) continue;
    const t = dictionaries[r.locale];
    const N = t.notify;
    const title = fmt(N.familyTitle, { name: row.name, kind: t.family.kindShort[row.kind], when: whenText(inDays, r.locale) });
    const lunar = familyLunarLabel(row, r.locale);
    const day = formatDayLongL(date, r.locale);
    await s.push(r.tokens, { title, body: `${lunar} · ${day}`, url: '/user/family', appRoute: '/family', tag: `family-${row.id}` });
    const pooja = FAMILY_DATE_POOJA[row.kind];
    await s.email(r, title, {
      intro: N.familyIntro,
      title,
      lines: [day, lunar],
      cta: { label: N.familyCta, url: `${s.origin}/user/family` },
      secondary: pooja && validBookingDate(date, today) ? { label: N.bookCta, url: `${s.origin}/poojas/${pooja}?date=${date}` } : undefined,
    });
  }
  return send.length;
}

// -------------------------------------------------------------------------------------
// Bookings tomorrow
// -------------------------------------------------------------------------------------
interface BookingRow {
  user_id: string;
  role: 'USER' | 'PRIEST';
  booking_id: string;
  booking_code: string;
  pooja_name: string;
  pooja_translations: Translations | null;
  scheduled_start: string;
  locality: string;
  city: string;
  other_name: string | null;
}

async function bookingReminders(db: SupabaseClient, s: Sender, tomorrow: string) {
  const { data, error } = await db.rpc('claim_booking_reminders', { p_day: tomorrow });
  if (error) throw new Error(`claim_booking_reminders: ${error.message}`);
  const rows = (data ?? []) as BookingRow[];
  const people = await s.recipients(rows.map((b) => b.user_id));
  for (const b of rows) {
    const r = people.get(b.user_id);
    if (!r) continue;
    const N = dictionaries[r.locale].notify;
    const pooja = localized({ name: b.pooja_name, translations: b.pooja_translations }, 'name', r.locale);
    const time = formatTimeL(b.scheduled_start);
    const place = [b.locality, b.city].filter(Boolean).join(', ');
    const isUser = b.role === 'USER';
    const title = fmt(isUser ? N.bookingUserTitle : N.bookingPriestTitle, { pooja });
    const body = isUser
      ? b.other_name
        ? fmt(N.bookingUserBody, { time, priest: b.other_name })
        : `${time} · ${place}`
      : fmt(N.bookingPriestBody, { time, place, devotee: b.other_name ?? '' }).replace(/ · $/, '');
    const url = isUser ? `/user/bookings/${b.booking_id}` : `/priest/jobs/${b.booking_id}`;
    await s.push(r.tokens, { title, body, url, appRoute: isUser ? `/booking/${b.booking_id}` : `/job/${b.booking_id}`, tag: `booking-${b.booking_id}` });
    await s.email(r, title, {
      title,
      lines: [`${formatDayLongL(tomorrow, r.locale)} · ${time}`, place, `#${b.booking_code}`],
      cta: { label: N.bookingCta, url: `${s.origin}${url}` },
    });
  }
  return rows.length;
}

// -------------------------------------------------------------------------------------
// Festivals tomorrow (app + browser only)
// -------------------------------------------------------------------------------------
async function festivalReminders(db: SupabaseClient, s: Sender, tomorrow: string) {
  const festivals = teluguCalendarDays(tomorrow, tomorrow)[0]?.festivals ?? [];
  if (!festivals.length) return 0;
  const { data: claimed } = await db.rpc('claim_notification_keys', { p_keys: [`FESTIVAL:${tomorrow}`] });
  if (!(claimed as string[] | null)?.length) return 0;

  const byLocale = new Map<Locale, PushTarget[]>();
  for (let from = 0; ; from += 1000) {
    const { data, error } = await db
      .from('push_tokens')
      .select('token, platform, profiles!inner(preferred_language, festival_push, is_blocked)')
      .eq('profiles.festival_push', true)
      .eq('profiles.is_blocked', false)
      .order('token')
      .range(from, from + 999);
    if (error) throw new Error(`push_tokens: ${error.message}`);
    for (const t of (data ?? []) as unknown as { token: string; platform: string; profiles: { preferred_language: string } }[]) {
      const l = loc(t.profiles.preferred_language);
      byLocale.set(l, [...(byLocale.get(l) ?? []), { token: t.token, platform: t.platform }]);
    }
    if (!data || data.length < 1000) break;
  }
  const year = Number(tomorrow.slice(0, 4));
  for (const [l, targets] of byLocale) {
    const N = dictionaries[l].notify;
    const names = festivals.map((f) => FESTIVAL_NAMES[f][l]).join(' · ');
    await s.push(targets, {
      title: fmt(N.festivalTitle, { festival: names }),
      body: N.festivalBody,
      url: localizedPath(festivalsPath(year, festivals[0]), l),
      appRoute: '/bhakti',
      tag: `festival-${tomorrow}`,
    });
  }
  return festivals.length;
}

/** Daily run (08:00 IST): family dates, tomorrow's bookings, tomorrow's festivals. */
export async function runDaily(db: SupabaseClient, origin: string): Promise<RunSummary> {
  const s = new Sender(db, origin);
  const today = todayIST();
  const tomorrow = addDaysISO(today, 1);
  s.summary.family = await familyReminders(db, s, today);
  s.summary.bookings = await bookingReminders(db, s, tomorrow);
  s.summary.festivals = await festivalReminders(db, s, tomorrow);
  // Keys only need to outlive their dates.
  await db.from('notification_events').delete().lt('created_at', new Date(Date.now() - 30 * 86_400_000).toISOString());
  await db.from('notification_log').delete().lt('created_at', new Date(Date.now() - 400 * 86_400_000).toISOString());
  return s.finish();
}

// -------------------------------------------------------------------------------------
// New jobs for Pandits (every 5 minutes; app + browser only)
// -------------------------------------------------------------------------------------
interface LeadRow {
  priest_id: string;
  booking_id: string;
  is_direct: boolean;
  pooja_name: string;
  pooja_translations: Translations | null;
  scheduled_start: string;
  locality: string;
  city: string;
}

export async function runLeads(db: SupabaseClient, origin: string): Promise<RunSummary> {
  const s = new Sender(db, origin);
  const { data, error } = await db.rpc('claim_lead_alerts');
  if (error) throw new Error(`claim_lead_alerts: ${error.message}`);
  const rows = (data ?? []) as LeadRow[];
  const people = await s.recipients(rows.map((l) => l.priest_id));
  for (const l of rows) {
    const r = people.get(l.priest_id);
    if (!r?.tokens.length) continue;
    const N = dictionaries[r.locale].notify;
    const pooja = localized({ name: l.pooja_name, translations: l.pooja_translations }, 'name', r.locale);
    await s.push(r.tokens, {
      title: l.is_direct ? N.leadDirectTitle : N.leadTitle,
      body: fmt(N.leadBody, { pooja, date: formatDateL(l.scheduled_start, r.locale), time: formatTimeL(l.scheduled_start), place: [l.locality, l.city].filter(Boolean).join(', ') }),
      url: '/priest',
      appRoute: '/leads',
      tag: `lead-${l.booking_id}`,
    });
  }
  s.summary.leads = rows.length;
  return s.finish();
}
