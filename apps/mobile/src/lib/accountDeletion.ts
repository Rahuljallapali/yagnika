import AsyncStorage from '@react-native-async-storage/async-storage';
import { FunctionsHttpError } from '@supabase/supabase-js';
import type { AccountDeletionBlocker } from '@yagnika/shared';

import { functionErrorMessage } from './errors';
import { supabase } from './supabase';

/** What still blocks deleting the signed-in account (empty = it can be deleted now). */
export async function fetchMyDeletionBlockers(): Promise<AccountDeletionBlocker[]> {
  const { data, error } = await supabase.rpc('my_account_deletion_blockers');
  if (error) throw error;
  return ((data as AccountDeletionBlocker[] | null) ?? []).filter(Boolean);
}

export type DeleteResult = { ok: true } | { ok: false; blockers: AccountDeletionBlocker[] } | { ok: false; message: string };

/**
 * Calls the delete-account Edge Function (anonymises the profile, removes Storage files, deletes the
 * sign-in). A 409 carries the reasons that still block deletion.
 */
export async function deleteMyAccount(): Promise<DeleteResult> {
  const { data, error } = await supabase.functions.invoke<{ ok?: boolean }>('delete-account', { body: { confirm: 'DELETE' } });
  if (!error && data?.ok) return { ok: true };
  if (error instanceof FunctionsHttpError) {
    try {
      const body = (await (error.context as Response).clone().json()) as { error?: string; reasons?: AccountDeletionBlocker[] };
      if (body?.error === 'ACCOUNT_DELETE_BLOCKED' && body.reasons?.length) return { ok: false, blockers: body.reasons };
    } catch {
      // not JSON — use the generic message below
    }
  }
  return { ok: false, message: await functionErrorMessage(error ?? 'DELETE_FAILED') };
}

/**
 * After deletion: forget this account's data on the device (Samagri carts, checklist ticks, the
 * session) but keep the app language. The server-side user is already gone, so sign out locally.
 */
export async function clearLocalAccountData() {
  try {
    const keys = await AsyncStorage.getAllKeys();
    const mine = keys.filter((k) => k.startsWith('yagnika.cart.') || k.startsWith('yagnika:samagri-ticks:'));
    if (mine.length) await AsyncStorage.multiRemove(mine);
  } catch {
    // storage unavailable — nothing to clear
  }
  await supabase.auth.signOut({ scope: 'local' }).catch(() => undefined);
}
