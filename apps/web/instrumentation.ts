import type { Instrumentation } from 'next';

export function register() {}

/** Server errors (pages, route handlers, server actions) go to the error log (Admin → Errors). */
export const onRequestError: Instrumentation.onRequestError = async (error, request, context) => {
  try {
    const key = process.env.SUPABASE_SECRET_KEY;
    const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
    if (!key || !url) return;
    const e = error instanceof Error ? error : new Error(String(error));
    const digest = (e as Error & { digest?: string }).digest;
    if (/NEXT_REDIRECT|NEXT_NOT_FOUND|NEXT_HTTP_ERROR/.test(`${e.message} ${digest ?? ''}`)) return;
    const { createClient } = await import('@supabase/supabase-js');
    const db = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
    await db.rpc('log_app_error', {
      p_source: 'server',
      p_message: `${context.routeType} ${context.routePath}: ${e.message}${digest ? ` (digest ${digest})` : ''}`.slice(0, 500),
      p_stack: e.stack?.slice(0, 4000) ?? null,
      p_url: `${request.method} ${request.path}`.slice(0, 500),
      p_release: process.env.VERCEL_GIT_COMMIT_SHA?.slice(0, 7) ?? null,
      p_user_agent: (typeof request.headers['user-agent'] === 'string' ? request.headers['user-agent'] : '').slice(0, 300) || null,
    });
  } catch {
    // never let error reporting raise its own error
  }
};
