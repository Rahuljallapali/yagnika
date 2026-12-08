/**
 * Public runtime configuration. EXPO_PUBLIC_* variables are inlined by Metro at bundle time,
 * so they must be referenced literally (no dynamic `process.env[name]`).
 */
const url = process.env.EXPO_PUBLIC_SUPABASE_URL?.trim() ?? '';
const anonKey = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY?.trim() ?? '';
const site = process.env.EXPO_PUBLIC_SITE_URL?.trim() ?? '';

export const env = {
  supabaseUrl: url.replace(/\/$/, ''),
  supabaseAnonKey: anonKey,
  /**
   * The Yagnika website's origin (e.g. https://yagnika-nu.vercel.app). Optional: it serves the bundled
   * deity pictures (/deities/*.webp) and identifies the app to OpenStreetMap services. Without
   * it, poojas fall back to their generated artwork.
   */
  siteUrl: /^https?:\/\/[^/]+/i.test(site) ? site.replace(/\/+$/, '') : '',
};

export const missingEnv: string[] = [
  ...(url ? [] : ['EXPO_PUBLIC_SUPABASE_URL']),
  ...(anonKey ? [] : ['EXPO_PUBLIC_SUPABASE_ANON_KEY']),
];

export const isConfigured = missingEnv.length === 0;
