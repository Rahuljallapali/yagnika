import { createClient, type SupabaseClient } from 'npm:@supabase/supabase-js@2';
import { requireEnv } from './http.ts';

/** Service-role client — bypasses RLS. Never expose to the browser/app. */
export function adminClient(): SupabaseClient {
  return createClient(requireEnv('SUPABASE_URL'), requireEnv('SUPABASE_SERVICE_ROLE_KEY'), {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

/** Public base URL that browsers/phones can reach (local: your LAN IP; hosted: the project URL). */
export function publicSupabaseUrl(): string {
  return (Deno.env.get('PUBLIC_SUPABASE_URL') ?? requireEnv('SUPABASE_URL')).replace(/\/$/, '');
}
