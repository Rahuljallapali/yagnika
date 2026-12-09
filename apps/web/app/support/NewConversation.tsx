'use client';

import { useRouter } from 'next/navigation';
import { useState, type FormEvent } from 'react';
import { MessageSquarePlus, Send } from 'lucide-react';
import type { SupportThread } from '@yagnika/shared';
import { createClient } from '@/lib/supabase/client';
import { useI18n } from '@/lib/i18n/client';
import { Alert, Spinner } from '@/components/ui/Feedback';

export type AboutOption = { value: string; label: string; subject: string };

/** "New conversation" with the Yagnika team, optionally about one of the user's bookings or orders. */
export function NewConversation({ options, initialAbout, startOpen }: { options: AboutOption[]; initialAbout: string; startOpen: boolean }) {
  const { t, err: errText } = useI18n();
  const S = t.support;
  const router = useRouter();
  const [open, setOpen] = useState(startOpen);
  const [about, setAbout] = useState(initialAbout);
  const [subject, setSubject] = useState(() => options.find((o) => o.value === initialAbout)?.subject ?? '');
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  function pickAbout(v: string) {
    const prevAuto = options.find((o) => o.value === about)?.subject ?? '';
    setAbout(v);
    // keep a subject the user typed; replace one we filled in
    if (!subject.trim() || subject === prevAuto) setSubject(options.find((o) => o.value === v)?.subject ?? '');
  }

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (subject.trim().length < 3) return setError(S.errSubject);
    if (!message.trim()) return setError(S.errMessage);
    setBusy(true);
    setError(null);
    const [kind, id] = about.split(':');
    const { data, error: err } = await createClient().rpc('start_support_thread', {
      p_subject: subject.trim().slice(0, 120),
      p_body: message.trim().slice(0, 2000),
      p_booking_id: kind === 'b' ? id : null,
      p_order_id: kind === 'o' ? id : null,
    });
    setBusy(false);
    if (err) return setError(errText(err));
    router.push(`/support/${(data as SupportThread).id}`);
  }

  if (!open) {
    return (
      <button type="button" className="btn-primary" onClick={() => setOpen(true)}>
        <MessageSquarePlus className="h-4 w-4" aria-hidden /> {S.newConversation}
      </button>
    );
  }

  return (
    <form onSubmit={submit} className="card-arch space-y-4 px-5 pt-7 pb-6" noValidate data-testid="support-new">
      <h2 className="text-lg font-bold">{S.newConversation}</h2>
      {options.length > 0 && (
        <div>
          <label htmlFor="sup-about" className="label">
            {S.about} <span className="font-normal text-muted">{t.common.optionalParen}</span>
          </label>
          <select id="sup-about" className="input" value={about} onChange={(e) => pickAbout(e.target.value)}>
            <option value="">{S.aboutNone}</option>
            {options.map((o) => (
              <option key={o.value} value={o.value}>
                {o.label}
              </option>
            ))}
          </select>
        </div>
      )}
      <div>
        <label htmlFor="sup-subject" className="label">
          {S.subject}
        </label>
        <input id="sup-subject" className="input" maxLength={120} placeholder={S.subjectPlaceholder} value={subject} onChange={(e) => setSubject(e.target.value)} />
      </div>
      <div>
        <label htmlFor="sup-message" className="label">
          {S.message}
        </label>
        <textarea id="sup-message" rows={5} className="input" maxLength={2000} placeholder={S.messagePlaceholder} value={message} onChange={(e) => setMessage(e.target.value)} />
        <p className="hint">{S.replyTime}</p>
      </div>
      {error && <Alert tone="error">{error}</Alert>}
      <div className="flex flex-wrap gap-2">
        <button type="submit" className="btn-primary" disabled={busy}>
          {busy ? <Spinner label={S.sending} /> : <Send className="h-4 w-4" aria-hidden />} {!busy && S.start}
        </button>
        <button type="button" className="btn-ghost" onClick={() => setOpen(false)} disabled={busy}>
          {t.common.cancel}
        </button>
      </div>
    </form>
  );
}
