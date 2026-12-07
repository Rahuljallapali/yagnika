/**
 * Public runtime configuration. EXPO_PUBLIC_* variables are inlined by Metro at bundle time,
 * so they must be referenced literally (no dynamic `process.env[name]`).
 */
const url = process.env.EXPO_PUBLIC_SUPABASE_URL?.trim() ?? '';
const anonKey = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY?.trim() ?? '';

export const env = {
  supabaseUrl: url.replace(/\/$/, ''),
  supabaseAnonKey: anonKey,
};

export const missingEnv: string[] = [
  ...(url ? [] : ['EXPO_PUBLIC_SUPABASE_URL']),
  ...(anonKey ? [] : ['EXPO_PUBLIC_SUPABASE_ANON_KEY']),
];

export const isConfigured = missingEnv.length === 0;
