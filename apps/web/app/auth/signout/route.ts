import { NextResponse, type NextRequest } from 'next/server';
import { createClient } from '@/lib/supabase/server';

export async function POST(request: NextRequest) {
  const supabase = await createClient();
  const token = (await request.formData().catch(() => null))?.get('push_token');
  if (typeof token === 'string' && token) await supabase.rpc('unregister_push_token', { p_token: token });
  await supabase.auth.signOut();
  return NextResponse.redirect(new URL('/', request.url), { status: 303 });
}
