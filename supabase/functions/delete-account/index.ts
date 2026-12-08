/**
 * delete-account — the signed-in user permanently deletes their own account.
 *
 * Body: { confirm: "DELETE" }
 * 1. anonymize_account() clears personal details (refuses while bookings / orders / refunds /
 *    payouts are still open — 409 ACCOUNT_DELETE_BLOCKED with the reasons).
 * 2. Their Storage files (photo, ID proof) are removed.
 * 3. The auth user is soft-deleted, so the sign-in no longer exists; booking and payment rows stay
 *    (without personal details) for accounting.
 */
import { corsHeaders, json, HttpError } from '../_shared/http.ts';
import { adminClient } from '../_shared/supabase.ts';

async function removeFolder(db: ReturnType<typeof adminClient>, bucket: string, folder: string) {
  const { data } = await db.storage.from(bucket).list(folder, { limit: 1000 });
  const paths = (data ?? []).filter((f) => f.name).map((f) => `${folder}/${f.name}`);
  if (paths.length) await db.storage.from(bucket).remove(paths);
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });
  if (req.method !== 'POST') return json({ error: 'METHOD_NOT_ALLOWED' }, 405);

  try {
    const db = adminClient();
    const jwt = (req.headers.get('Authorization') ?? '').replace(/^Bearer\s+/i, '');
    const { data: auth, error: authErr } = await db.auth.getUser(jwt);
    if (authErr || !auth.user) throw new HttpError(401, 'NOT_AUTHENTICATED');
    const uid = auth.user.id;

    const body = (await req.json().catch(() => ({}))) as { confirm?: string };
    if (body.confirm !== 'DELETE') throw new HttpError(400, 'INVALID_REQUEST');

    const { error: anonErr } = await db.rpc('anonymize_account', { p_user: uid });
    if (anonErr) {
      const m = anonErr.message.match(/ACCOUNT_DELETE_BLOCKED:([A-Z_,]+)/);
      if (m) return json({ error: 'ACCOUNT_DELETE_BLOCKED', reasons: m[1].split(',') }, 409);
      if (anonErr.message.includes('USER_NOT_FOUND')) throw new HttpError(404, 'USER_NOT_FOUND');
      throw anonErr;
    }

    await removeFolder(db, 'avatars', uid).catch((e) => console.error('[delete-account] avatars', e));
    await removeFolder(db, 'priest-documents', uid).catch((e) => console.error('[delete-account] documents', e));

    // Soft delete: the auth row stays (so profiles / bookings keep their keys) but can never sign in.
    const { error: delErr } = await db.auth.admin.deleteUser(uid, true);
    if (delErr) throw delErr;

    return json({ ok: true });
  } catch (e) {
    if (e instanceof HttpError) return json({ error: e.code }, e.status);
    console.error('[delete-account]', e);
    return json({ error: 'DELETE_FAILED' }, 500);
  }
});
