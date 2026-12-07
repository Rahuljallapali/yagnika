import { NextResponse, type NextRequest } from 'next/server';
import type { EmailOtpType } from '@supabase/supabase-js';
import { createClient } from '@/lib/supabase/server';
import { homeForRole, safeNext } from '@/lib/roles';

/**
 * OAuth (PKCE `code`) and email-link (`token_hash` + `type`) landing point. Exchanges the
 * credential for a session cookie, then routes the user by role.
 */
export async function GET(request: NextRequest) {
  const { searchParams, origin } = request.nextUrl;
  const code = searchParams.get('code');
  const tokenHash = searchParams.get('token_hash');
  const type = searchParams.get('type') as EmailOtpType | null;
  const next = safeNext(searchParams.get('next'), '');
  const providerError = searchParams.get('error_description') ?? searchParams.get('error');

  if (providerError) {
    return NextResponse.redirect(`${origin}/login?error=${encodeURIComponent(providerError)}`);
  }

  const supabase = await createClient();
  let failure: string | null = null;

  if (code) {
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    if (error) failure = error.message;
  } else if (tokenHash && type) {
    const { error } = await supabase.auth.verifyOtp({ token_hash: tokenHash, type });
    if (error) failure = error.message;
  } else {
    failure = 'The sign-in link is missing its code. Please try again.';
  }

  if (failure) {
    return NextResponse.redirect(`${origin}/login?error=${encodeURIComponent(failure)}`);
  }

  const {
    data: { user },
  } = await supabase.auth.getUser();
  let role: string | null = null;
  if (user) {
    const { data } = await supabase.from('profiles').select('role').eq('id', user.id).maybeSingle();
    role = data?.role ?? null;
  }

  if (!role) {
    return NextResponse.redirect(`${origin}/onboarding/role${next ? `?next=${encodeURIComponent(next)}` : ''}`);
  }
  return NextResponse.redirect(`${origin}${next || homeForRole(role as 'USER' | 'PRIEST' | 'ADMIN')}`);
}
