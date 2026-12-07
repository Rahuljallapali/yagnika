'use client';

import { createBrowserClient } from '@supabase/ssr';
import type { SupabaseClient } from '@supabase/supabase-js';
import { supabaseConfig } from '@/lib/env';

let client: SupabaseClient | undefined;

/** Browser Supabase client (singleton). Session lives in cookies shared with the server. */
export function createClient(): SupabaseClient {
  if (client) return client;
  const { url, anonKey } = supabaseConfig();
  client = createBrowserClient(url, anonKey);
  return client;
}
