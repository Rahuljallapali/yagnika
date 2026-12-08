'use client';

import { useEffect, useRef, useState, type FormEvent } from 'react';
import { MessageCircle, Send } from 'lucide-react';
import { formatTimeIST, type Message } from '@yagnika/shared';
import { useI18n } from '@/lib/i18n/client';
import { formatDateTimeL } from '@/lib/i18n/format';
import { createClient } from '@/lib/supabase/client';
import { cn } from '@/lib/utils';
import { LiveDot } from '@/components/brand/Diya';
import { Spinner } from '@/components/ui/Feedback';

/** In-app booking chat between devotee and Pandit (messages table + realtime INSERTs). */
export function Chat({
  bookingId,
  meId,
  counterpartName,
  canSend,
  lockedReason,
}: {
  bookingId: string;
  meId: string;
  counterpartName: string;
  canSend: boolean;
  lockedReason?: string;
}) {
  const supabase = createClient();
  const { locale, t, fmt, err: errText } = useI18n();
  const [messages, setMessages] = useState<Message[] | null>(null);
  const [body, setBody] = useState('');
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [live, setLive] = useState(false);
  const listRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let cancelled = false;
    supabase
      .from('messages')
      .select('*')
      .eq('booking_id', bookingId)
      .order('created_at', { ascending: true })
      .limit(500)
      .then(({ data, error: err }) => {
        if (cancelled) return;
        if (err) setError(errText(err));
        setMessages((data ?? []) as Message[]);
      });

    const channel = supabase
      .channel(`chat-${bookingId}`)
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'messages', filter: `booking_id=eq.${bookingId}` }, (payload) => {
        const m = payload.new as Message;
        setMessages((prev) => (prev && !prev.some((x) => x.id === m.id) ? [...prev, m] : (prev ?? [m])));
      })
      .subscribe((status) => setLive(status === 'SUBSCRIBED'));

    return () => {
      cancelled = true;
      void supabase.removeChannel(channel);
    };
  }, [bookingId, supabase, errText]);

  useEffect(() => {
    const el = listRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [messages]);

  async function send(e: FormEvent) {
    e.preventDefault();
    const text = body.trim();
    if (!text || sending) return;
    setSending(true);
    setError(null);
    const { data, error: err } = await supabase.from('messages').insert({ booking_id: bookingId, sender_id: meId, body: text.slice(0, 2000) }).select('*').single();
    setSending(false);
    if (err) {
      setError(err.message.includes('row-level security') ? t.chat.closedStage : errText(err));
      return;
    }
    setBody('');
    const m = data as Message;
    setMessages((prev) => (prev && !prev.some((x) => x.id === m.id) ? [...prev, m] : prev));
  }

  return (
    <section aria-labelledby={`chat-${bookingId}-h`} className="card flex flex-col overflow-hidden">
      <div className="flex items-center justify-between gap-2 border-b border-line bg-sand/50 px-4 py-3">
        <h2 id={`chat-${bookingId}-h`} className="flex items-center gap-2 text-base font-bold">
          <MessageCircle className="h-4 w-4 text-saffron" aria-hidden /> {fmt(t.chat.with, { name: counterpartName })}
        </h2>
        <span className="inline-flex items-center gap-1.5 text-xs text-muted">
          <LiveDot tone={live ? 'green' : 'grey'} className="!h-2 !w-2" /> {live ? t.common.live : t.common.connecting}
        </span>
      </div>
      <div ref={listRef} className="h-72 space-y-2 overflow-y-auto px-4 py-3" aria-live="polite" aria-label={t.chat.messages}>
        {messages === null && (
          <p className="text-center text-sm text-muted">
            <Spinner label={t.chat.loading} />
          </p>
        )}
        {messages?.length === 0 && <p className="pt-10 text-center text-sm text-muted">{t.chat.empty}</p>}
        {messages?.map((m) => {
          const mine = m.sender_id === meId;
          return (
            <div key={m.id} className={cn('flex', mine ? 'justify-end' : 'justify-start')}>
              <div
                className={cn(
                  'max-w-[80%] rounded-2xl px-3.5 py-2 text-sm',
                  mine ? 'rounded-br-md bg-saffron text-white' : 'rounded-bl-md border border-line bg-white text-ink',
                )}
              >
                <p className="break-words whitespace-pre-wrap">{m.body}</p>
                <p className={cn('mt-0.5 text-right text-[10px]', mine ? 'text-white/75' : 'text-muted')} title={formatDateTimeL(m.created_at, locale)}>
                  {formatTimeIST(m.created_at)}
                </p>
              </div>
            </div>
          );
        })}
      </div>
      {error && <p className="px-4 pb-2 text-xs text-danger">{error}</p>}
      {canSend ? (
        <form onSubmit={send} className="flex flex-wrap gap-2 border-t border-line p-3">
          <label htmlFor={`msg-${bookingId}`} className="sr-only">
            {t.chat.message}
          </label>
          <input
            id={`msg-${bookingId}`}
            className="input min-w-0 flex-1"
            placeholder={t.chat.placeholder}
            value={body}
            maxLength={2000}
            onChange={(e) => setBody(e.target.value)}
            autoComplete="off"
          />
          <button type="submit" className="btn-primary !px-4" disabled={sending || !body.trim()} aria-label={t.chat.send}>
            {sending ? <Spinner /> : <Send className="h-4 w-4" aria-hidden />}
          </button>
          <p className="w-full text-[11px] text-muted">{t.privacy.chatMasked}</p>
        </form>
      ) : (
        <p className="border-t border-line px-4 py-3 text-sm text-muted">{lockedReason ?? t.chat.opensLater}</p>
      )}
    </section>
  );
}
