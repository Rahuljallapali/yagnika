/**
 * Public runtime configuration. NEXT_PUBLIC_* values are inlined at build time, so they must be
 * referenced with their literal names (no dynamic process.env lookups).
 */
const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL;
const SUPABASE_ANON_KEY = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL;

export function supabaseConfig(): { url: string; anonKey: string } {
  if (!SUPABASE_URL || !SUPABASE_ANON_KEY) {
    throw new Error(
      'Supabase is not configured. Set NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY in apps/web/.env.local (see .env.example).',
    );
  }
  return { url: SUPABASE_URL, anonKey: SUPABASE_ANON_KEY };
}

/** Canonical public origin, without a trailing slash. */
export function siteUrl(): string {
  return (SITE_URL ?? 'http://localhost:3000').replace(/\/$/, '');
}
