import 'server-only';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { supabaseConfig } from '@/lib/env';

/**
 * Supabase client with the secret (service role) key — bypasses RLS. Only for the notification
 * routes; never import from a component. Null when SUPABASE_SECRET_KEY is not configured.
 */
export function adminClient(): SupabaseClient | null {
  const key = process.env.SUPABASE_SECRET_KEY;
  if (!key) return null;
  return createClient(supabaseConfig().url, key, { auth: { persistSession: false, autoRefreshToken: false } });
}
