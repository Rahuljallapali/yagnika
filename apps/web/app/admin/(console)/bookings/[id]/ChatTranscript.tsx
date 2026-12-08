'use client';

import { useEffect, useRef, useState } from 'react';
import { Eye, MessageCircle } from 'lucide-react';
import { formatDateTimeIST, type Message } from '@yagnika/shared';
import { createClient } from '@/lib/supabase/client';
import { cn } from '@/lib/utils';

/** Read-only view of a booking's devotee ↔ Pandit chat for Admin (support, disputes). Live. */
export function ChatTranscript({ bookingId, initial, names, devoteeId }: { bookingId: string; initial: Message[]; names: Record<string, string>; devoteeId: string }) {
  const [messages, setMessages] = useState<Message[]>(initial);
  const listRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const supabase = createClient();
    const channel = supabase
      .channel(`admin-chat-${bookingId}`)
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'messages', filter: `booking_id=eq.${bookingId}` }, (payload) => {
        const m = payload.new as Message;
        setMessages((prev) => (prev.some((x) => x.id === m.id) ? prev : [...prev, m]));
      })
      .subscribe();
    return () => void supabase.removeChannel(channel);
  }, [bookingId]);

  useEffect(() => {
    const el = listRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [messages]);

  return (
    <section className="card flex flex-col overflow-hidden" aria-labelledby="transcript-h">
      <div className="flex items-center justify-between gap-2 border-b border-line bg-sand/50 px-4 py-3">
        <h2 id="transcript-h" className="flex items-center gap-2 text-base font-bold">
          <MessageCircle className="h-4 w-4 text-saffron" aria-hidden /> Chat transcript
        </h2>
        <span className="inline-flex items-center gap-1 text-xs text-muted">
          <Eye className="h-3.5 w-3.5" aria-hidden /> Read-only · {messages.length} message{messages.length === 1 ? '' : 's'}
        </span>
      </div>
      <div ref={listRef} className="max-h-96 space-y-2 overflow-y-auto px-4 py-3" aria-live="polite">
        {messages.length === 0 && <p className="py-6 text-center text-sm text-muted">No messages on this booking.</p>}
        {messages.map((m) => {
          const devotee = m.sender_id === devoteeId;
          return (
            <div key={m.id} className={cn('flex', devotee ? 'justify-start' : 'justify-end')}>
              <div className={cn('max-w-[80%] rounded-2xl px-3.5 py-2 text-sm', devotee ? 'rounded-bl-md border border-line bg-white' : 'rounded-br-md bg-sand')}>
                <p className="text-[11px] font-semibold text-gold-deep">
                  {names[m.sender_id] ?? 'Unknown'} · {devotee ? 'Devotee' : 'Pandit'}
                </p>
                <p className="break-words whitespace-pre-wrap text-ink">{m.body}</p>
                <p className="mt-0.5 text-right text-[10px] text-muted">{formatDateTimeIST(m.created_at)}</p>
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}
