'use client';

import { useRouter } from 'next/navigation';
import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Lock, RotateCcw, Send } from 'lucide-react';
import { formatTimeIST, type SupportMessage, type SupportThread } from '@yagnika/shared';
import { createClient } from '@/lib/supabase/client';
import { useI18n } from '@/lib/i18n/client';
import { formatDateTimeL } from '@/lib/i18n/format';
import { cn } from '@/lib/utils';
import { LiveDot } from '@/components/brand/Diya';
import { Alert, Spinner, StatusBadge } from '@/components/ui/Feedback';

/**
 * One support conversation (user ↔ Yagnika team), live via Realtime. `asAdmin` switches to the admin
 * console's English labels and adds Close / Reopen. Reading the thread marks it read for that side.
 */
export function SupportThreadView({ thread: initial, asAdmin = false, userName }: { thread: SupportThread; asAdmin?: boolean; userName?: string }) {
  const { t, locale, err: errText } = useI18n();
  const S = t.support;
  const router = useRouter();
  const [thread, setThread] = useState(initial);
  const [messages, setMessages] = useState<SupportMessage[] | null>(null);
  const [body, setBody] = useState('');
  const [busy, setBusy] = useState<'send' | 'status' | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [live, setLive] = useState(false);
  const listRef = useRef<HTMLDivElement>(null);
  const L = asAdmin
    ? { you: 'Yagnika team (you)', other: userName ?? 'User', placeholder: 'Write a reply to the user…', send: 'Send reply', closed: 'Closed — the user can still reply, which reopens it.', live: 'Live', connecting: 'Connecting…' }
    : { you: S.you, other: S.team, placeholder: S.replyPlaceholder, send: S.send, closed: S.closedNote, live: t.common.live, connecting: t.common.connecting };

  useEffect(() => {
    const supabase = createClient();
    let alive = true;
    supabase
      .from('support_messages')
      .select('*')
      .eq('thread_id', initial.id)
      .order('created_at', { ascending: true })
      .limit(1000)
      .then(({ data, error: err }) => {
        if (!alive) return;
        if (err) setError(errText(err));
        setMessages((data ?? []) as SupportMessage[]);
      });
    void supabase.rpc('mark_support_read', { p_thread_id: initial.id });
    const channel = supabase
      .channel(`support-${initial.id}`)
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'support_messages', filter: `thread_id=eq.${initial.id}` }, (payload) => {
        const m = payload.new as SupportMessage;
        setMessages((prev) => (prev && !prev.some((x) => x.id === m.id) ? [...prev, m] : (prev ?? [m])));
        if (m.from_admin !== asAdmin) void supabase.rpc('mark_support_read', { p_thread_id: initial.id });
      })
      .on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'support_threads', filter: `id=eq.${initial.id}` }, (payload) => {
        setThread(payload.new as SupportThread);
      })
      .subscribe((status) => setLive(status === 'SUBSCRIBED'));
    return () => {
      alive = false;
      void supabase.removeChannel(channel);
    };
  }, [initial.id, asAdmin, errText]);

  useEffect(() => {
    const el = listRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [messages]);

  async function send(e: FormEvent) {
    e.preventDefault();
    const text = body.trim();
    if (!text || busy) return;
    setBusy('send');
    setError(null);
    const { data, error: err } = await createClient().rpc('send_support_message', { p_thread_id: thread.id, p_body: text.slice(0, 2000) });
    setBusy(null);
    if (err) return setError(errText(err));
    setBody('');
    const m = data as SupportMessage;
    setMessages((prev) => (prev && !prev.some((x) => x.id === m.id) ? [...prev, m] : prev));
    if (!asAdmin && thread.status === 'CLOSED') setThread((th) => ({ ...th, status: 'OPEN', closed_at: null }));
    router.refresh();
  }

  async function setStatus(status: 'OPEN' | 'CLOSED') {
    setBusy('status');
    setError(null);
    const { data, error: err } = await createClient().rpc('admin_set_support_status', { p_thread_id: thread.id, p_status: status });
    setBusy(null);
    if (err) return setError(errText(err));
    setThread(data as SupportThread);
    router.refresh();
  }

  return (
    <section className="card flex flex-col overflow-hidden" aria-labelledby="sup-h" data-testid="support-thread">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line bg-sand/50 px-4 py-3">
        <div className="min-w-0">
          <h2 id="sup-h" className="truncate text-base font-bold">
            {thread.subject}
          </h2>
          <span className="inline-flex items-center gap-1.5 text-xs text-muted">
            <LiveDot tone={live ? 'green' : 'grey'} className="!h-2 !w-2" /> {live ? L.live : L.connecting}
          </span>
        </div>
        <div className="flex items-center gap-2">
          <StatusBadge tone={thread.status === 'OPEN' ? 'active' : 'neutral'}>{asAdmin ? (thread.status === 'OPEN' ? 'Open' : 'Closed') : thread.status === 'OPEN' ? S.open : S.closed}</StatusBadge>
          {asAdmin &&
            (thread.status === 'OPEN' ? (
              <button type="button" className="btn-outline btn-sm" onClick={() => setStatus('CLOSED')} disabled={busy !== null}>
                {busy === 'status' ? <Spinner /> : <Lock className="h-4 w-4" aria-hidden />} Close
              </button>
            ) : (
              <button type="button" className="btn-outline btn-sm" onClick={() => setStatus('OPEN')} disabled={busy !== null}>
                {busy === 'status' ? <Spinner /> : <RotateCcw className="h-4 w-4" aria-hidden />} Reopen
              </button>
            ))}
        </div>
      </div>
      <div ref={listRef} className="h-[26rem] space-y-2 overflow-y-auto px-4 py-3" aria-live="polite">
        {messages === null && (
          <p className="text-center text-sm text-muted">
            <Spinner label={S.loading} />
          </p>
        )}
        {messages?.map((m) => {
          const mine = asAdmin ? m.from_admin : !m.from_admin;
          return (
            <div key={m.id} className={cn('flex', mine ? 'justify-end' : 'justify-start')}>
              <div className={cn('max-w-[80%] rounded-2xl px-3.5 py-2 text-sm', mine ? 'rounded-br-md bg-saffron text-white' : 'rounded-bl-md border border-line bg-white text-ink')}>
                <p className={cn('text-[11px] font-semibold', mine ? 'text-white/85' : 'text-saffron-dark')}>{mine ? L.you : L.other}</p>
                <p className="break-words whitespace-pre-wrap">{m.body}</p>
                <p className={cn('mt-0.5 text-right text-[10px]', mine ? 'text-white/75' : 'text-muted')} title={formatDateTimeL(m.created_at, locale)}>
                  {formatTimeIST(m.created_at)}
                </p>
              </div>
            </div>
          );
        })}
      </div>
      {thread.status === 'CLOSED' && <p className="border-t border-line bg-sand/40 px-4 py-2 text-xs text-muted">{L.closed}</p>}
      {error && (
        <Alert tone="error" className="mx-3 mt-2">
          {error}
        </Alert>
      )}
      <form onSubmit={send} className="flex flex-wrap gap-2 border-t border-line p-3">
        <label htmlFor="sup-reply" className="sr-only">
          {L.placeholder}
        </label>
        <textarea
          id="sup-reply"
          rows={2}
          className="input min-w-0 flex-1 resize-y"
          placeholder={L.placeholder}
          value={body}
          maxLength={2000}
          onChange={(e) => setBody(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) (e.currentTarget.form as HTMLFormElement | null)?.requestSubmit();
          }}
        />
        <button type="submit" className="btn-primary self-end" disabled={busy !== null || !body.trim()}>
          {busy === 'send' ? <Spinner /> : <Send className="h-4 w-4" aria-hidden />} {L.send}
        </button>
      </form>
    </section>
  );
}
