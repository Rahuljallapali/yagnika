import 'server-only';
import { NextResponse } from 'next/server';
import type { SupabaseClient } from '@supabase/supabase-js';
import { siteUrl } from '@/lib/env';
import { adminClient } from './admin';
import type { RunSummary } from './jobs';

/**
 * Shared handler for the notification routes, called by pg_cron in Supabase. They are public but
 * safe to call: each run is rate-limited (claim_notify_run) and every message is claimed in
 * notification_log before it is sent, so nothing goes out twice.
 */
export async function handleNotifyRun(job: 'daily' | 'leads', minGap: string, run: (db: SupabaseClient, origin: string) => Promise<RunSummary>) {
  const db = adminClient();
  if (!db) return NextResponse.json({ ok: false, error: 'not configured' }, { status: 503 });
  const { data: go, error } = await db.rpc('claim_notify_run', { p_job: job, p_min_gap: minGap });
  if (error) return NextResponse.json({ ok: false, error: 'claim failed' }, { status: 500 });
  if (!go) return NextResponse.json({ ok: true, skipped: true });
  try {
    const summary = await run(db, siteUrl());
    console.info(`[notify:${job}]`, JSON.stringify(summary));
    return NextResponse.json({ ok: true, summary });
  } catch (e) {
    console.error(`[notify:${job}]`, e);
    return NextResponse.json({ ok: false, error: 'run failed' }, { status: 500 });
  }
}
