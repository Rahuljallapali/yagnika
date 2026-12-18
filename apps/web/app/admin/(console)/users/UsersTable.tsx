'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { Ban, ShieldCheck, ShieldOff, Unlock } from 'lucide-react';
import { formatDateTimeIST, friendlyError, type Profile } from '@yagnika/shared';
import { createClient } from '@/lib/supabase/client';
import { formatPhone } from '@/lib/utils';
import { Modal } from '@/components/ui/Modal';
import { Alert, EmptyState, Spinner, StatusBadge } from '@/components/ui/Feedback';
import { PriestAvatar } from '@/components/priest/PriestCard';

export type AdminUserRow = Profile & { bookings: number; orders: number; jobs: number };

type Action = { kind: 'block' | 'unblock' | 'promote' | 'demote'; user: AdminUserRow } | null;

const ROLE_LABEL: Record<string, string> = { USER: 'Devotee', PRIEST: 'Pandit', ADMIN: 'Admin' };

/** canManage = the viewer is a FULL admin (may change who is an admin and their access). */
export function UsersTable({ users, meId, canManage }: { users: AdminUserRow[]; meId: string; canManage: boolean }) {
  const router = useRouter();
  const [action, setAction] = useState<Action>(null);
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  function open(kind: NonNullable<Action>['kind'], user: AdminUserRow) {
    setAction({ kind, user });
    setReason('');
    setError(null);
  }

  async function setAccess(user: AdminUserRow, access: 'FULL' | 'SUPPORT') {
    setNotice(null);
    const { error: err } = await createClient().rpc('admin_set_admin_access', { p_user_id: user.id, p_access: access });
    if (err) return setNotice(friendlyError(err));
    setNotice(`${user.full_name ?? user.email ?? 'Admin'} now has ${access === 'FULL' ? 'full' : 'support'} access.`);
    router.refresh();
  }

  async function run() {
    if (!action) return;
    const { kind, user } = action;
    if (kind === 'block' && reason.trim().length < 5) return setError('Please give a reason (it is shown to the user).');
    setBusy(true);
    setError(null);
    const supabase = createClient();
    const { error: err } =
      kind === 'block' || kind === 'unblock'
        ? await supabase.rpc('admin_set_user_blocked', { p_user_id: user.id, p_blocked: kind === 'block', p_reason: kind === 'block' ? reason.trim() : null })
        : await supabase.rpc('admin_set_user_role', { p_user_id: user.id, p_role: kind === 'promote' ? 'ADMIN' : 'USER' });
    setBusy(false);
    if (err) return setError(friendlyError(err));
    const name = user.full_name ?? user.email ?? 'User';
    setNotice(
      {
        block: user.role === 'PRIEST' ? `${name} was blocked and suspended as a Pandit; their upcoming bookings were handed to other Pandits.` : `${name} was blocked.`,
        unblock: user.role === 'PRIEST' ? `${name} was unblocked and reinstated as a Pandit.` : `${name} was unblocked.`,
        promote: `${name} is now an admin.`,
        demote: `${name} is now a devotee (admin access removed).`,
      }[kind],
    );
    setAction(null);
    router.refresh();
  }

  if (users.length === 0) {
    return (
      <div className="mt-6">
        <EmptyState title="No users match these filters" />
      </div>
    );
  }

  const u = action?.user;
  const title = action
    ? { block: `Block ${u?.full_name ?? u?.email ?? 'user'}?`, unblock: `Unblock ${u?.full_name ?? u?.email ?? 'user'}?`, promote: 'Make admin?', demote: 'Remove admin access?' }[action.kind]
    : '';

  return (
    <>
      {notice && (
        <Alert tone="success" className="mt-4">
          {notice}
        </Alert>
      )}
      <div className="card mt-4 overflow-x-auto">
        <table className="w-full min-w-[920px] text-left text-sm">
          <thead className="bg-sand/60 text-xs tracking-wider text-gold-deep uppercase">
            <tr>
              <th className="px-4 py-3">User</th>
              <th className="px-4 py-3">Role</th>
              <th className="px-4 py-3 text-right">Bookings</th>
              <th className="px-4 py-3 text-right">Orders</th>
              <th className="px-4 py-3">Joined</th>
              <th className="px-4 py-3">Status</th>
              <th className="px-4 py-3" />
            </tr>
          </thead>
          <tbody className="divide-y divide-line">
            {users.map((p) => {
              const self = p.id === meId;
              const isAdmin = p.role === 'ADMIN';
              return (
                <tr key={p.id} className={p.deleted_at ? 'bg-sand/40 text-muted' : p.is_blocked ? 'bg-red-50/50' : 'hover:bg-sand/30'}>
                  <td className="px-4 py-2.5">
                    <div className="flex items-center gap-3">
                      <PriestAvatar name={p.full_name ?? p.email ?? '?'} url={p.avatar_url} size={36} />
                      <div className="min-w-0">
                        <span className="font-semibold text-sandalwood">
                          {p.full_name ?? '—'}
                          {self && <span className="ml-1.5 text-xs font-normal text-muted">(you)</span>}
                        </span>
                        <span className="block text-xs text-muted">
                          {p.email ?? ''}
                          {p.phone ? ` · +91 ${formatPhone(p.phone)}` : ''}
                        </span>
                      </div>
                    </div>
                  </td>
                  <td className="px-4 py-2.5">
                    {p.role ? (
                      p.role === 'PRIEST' ? (
                        <Link href={`/admin/pandits/${p.id}`} className="font-medium text-saffron hover:underline">
                          Pandit
                        </Link>
                      ) : isAdmin ? (
                        <span>
                          Admin
                          {canManage ? (
                            <select
                              aria-label="Admin access"
                              className="input mt-1 h-8 py-0 text-xs"
                              value={p.admin_access ?? 'SUPPORT'}
                              onChange={(e) => void setAccess(p, e.target.value as 'FULL' | 'SUPPORT')}
                            >
                              <option value="FULL">Full access</option>
                              <option value="SUPPORT">Support staff</option>
                            </select>
                          ) : (
                            <span className="block text-xs text-muted">{p.admin_access === 'FULL' ? 'Full access' : 'Support staff'}</span>
                          )}
                        </span>
                      ) : (
                        ROLE_LABEL[p.role]
                      )
                    ) : (
                      <span className="text-muted">Not set up</span>
                    )}
                  </td>
                  <td className="px-4 py-2.5 text-right">
                    {p.role === 'PRIEST' ? (
                      <span title="Jobs as Pandit">{p.jobs} jobs</span>
                    ) : p.bookings > 0 ? (
                      <Link href={`/admin/bookings?status=ALL&q=${encodeURIComponent(p.email ?? p.full_name ?? '')}`} className="text-saffron hover:underline">
                        {p.bookings}
                      </Link>
                    ) : (
                      0
                    )}
                  </td>
                  <td className="px-4 py-2.5 text-right">{p.orders}</td>
                  <td className="px-4 py-2.5 whitespace-nowrap text-xs">{formatDateTimeIST(p.created_at)}</td>
                  <td className="px-4 py-2.5">
                    {p.deleted_at ? (
                      <span title={`Deleted ${formatDateTimeIST(p.deleted_at)}`}>
                        <StatusBadge tone="neutral">Deleted</StatusBadge>
                        <span className="mt-0.5 block text-[11px] text-muted">by the user · {formatDateTimeIST(p.deleted_at)}</span>
                      </span>
                    ) : p.is_blocked ? (
                      <span title={p.blocked_reason ?? undefined}>
                        <StatusBadge tone="cancelled">Blocked</StatusBadge>
                        {p.blocked_reason && <span className="mt-0.5 block max-w-48 truncate text-[11px] text-muted">{p.blocked_reason}</span>}
                      </span>
                    ) : (
                      <StatusBadge tone="done">Active</StatusBadge>
                    )}
                  </td>
                  <td className="px-4 py-2.5">
                    {self ? (
                      <span className="text-xs text-muted">Your account</span>
                    ) : p.deleted_at ? (
                      <span className="block text-right text-xs text-muted" title="Deleted accounts can’t be unblocked or made admin">No actions</span>
                    ) : (
                      <div className="flex justify-end gap-1">
                        {!isAdmin &&
                          (p.is_blocked ? (
                            <button type="button" className="btn-ghost btn-sm" onClick={() => open('unblock', p)}>
                              <Unlock className="h-3.5 w-3.5" aria-hidden /> Unblock
                            </button>
                          ) : (
                            <button type="button" className="btn-ghost btn-sm text-danger" onClick={() => open('block', p)}>
                              <Ban className="h-3.5 w-3.5" aria-hidden /> Block
                            </button>
                          ))}
                        {!canManage ? null : isAdmin ? (
                          <button type="button" className="btn-ghost btn-sm" onClick={() => open('demote', p)}>
                            <ShieldOff className="h-3.5 w-3.5" aria-hidden /> Remove admin
                          </button>
                        ) : (
                          p.role !== 'PRIEST' &&
                          !p.is_blocked && (
                            <button type="button" className="btn-ghost btn-sm" onClick={() => open('promote', p)}>
                              <ShieldCheck className="h-3.5 w-3.5" aria-hidden /> Make admin
                            </button>
                          )
                        )}
                      </div>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <p className="mt-2 text-xs text-muted">Admin accounts can’t be blocked, and you can’t change your own account here. Pandit accounts can’t be made admins. Deleted accounts (removed by the user under Profile → Delete my account) keep their bookings and payments without personal details and can’t be restored.</p>
      <p className="mt-1 text-xs text-muted">Deletion requests by email: ask the user to sign in and use <strong>Delete my account</strong> on their profile. If they can’t sign in, contact the developer.</p>

      <Modal
        open={!!action}
        onClose={() => setAction(null)}
        title={title}
        size="sm"
        footer={
          <>
            <button type="button" className="btn-ghost" onClick={() => setAction(null)}>
              Cancel
            </button>
            <button type="button" className={action?.kind === 'block' || action?.kind === 'demote' ? 'btn-secondary' : 'btn-primary'} onClick={run} disabled={busy}>
              {busy && <Spinner />}
              {action ? { block: 'Block account', unblock: 'Unblock', promote: 'Make admin', demote: 'Remove admin' }[action.kind] : ''}
            </button>
          </>
        }
      >
        {action?.kind === 'block' && (
          <div className="space-y-3 text-sm text-sandalwood-soft">
            <p>A blocked account can still sign in and see its past bookings and orders, but can’t book, order, chat or review.</p>
            {u?.role === 'PRIEST' && (
              <Alert tone="warning">
                This is a Pandit: blocking also <strong>suspends</strong> them and hands their upcoming bookings to other Pandits (auto-match).
              </Alert>
            )}
            <div>
              <label htmlFor="block-reason" className="label">
                Reason (shown to the user)
              </label>
              <textarea id="block-reason" rows={3} maxLength={500} className="input" value={reason} onChange={(e) => setReason(e.target.value)} />
            </div>
          </div>
        )}
        {action?.kind === 'unblock' && (
          <p className="text-sm text-sandalwood-soft">
            They can book, order, chat and review again.{u?.role === 'PRIEST' ? ' As a Pandit they are reinstated and can take bookings again.' : ''}
          </p>
        )}
        {action?.kind === 'promote' && (
          <p className="text-sm text-sandalwood-soft">
            {u?.full_name ?? u?.email} gets access to this admin console as support staff — bookings, Pandits, users and the support inbox, but not money, prices or settings. You can give full access afterwards. Only do this for Yagnika staff.
          </p>
        )}
        {action?.kind === 'demote' && <p className="text-sm text-sandalwood-soft">{u?.full_name ?? u?.email} becomes a regular devotee account and loses admin access.</p>}
        {error && (
          <Alert tone="error" className="mt-3">
            {error}
          </Alert>
        )}
      </Modal>
    </>
  );
}
