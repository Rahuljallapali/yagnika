'use client';

import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { CalendarOff, Trash2 } from 'lucide-react';
import { addDaysISO, todayIST } from '@yagnika/shared';
import { createClient } from '@/lib/supabase/client';
import { useI18n } from '@/lib/i18n/client';
import { formatDateL } from '@/lib/i18n/format';
import { Alert, Spinner } from '@/components/ui/Feedback';

type Leave = { id: string; starts_on: string; ends_on: string; note: string | null };

/** The Pandit's days off: no leads, alerts or new bookings on those days. */
export function DaysOff({ priestId }: { priestId: string }) {
  const supabase = useMemo(() => createClient(), []);
  const { t, fmt, locale, err: errText } = useI18n();
  const P = t.priest;
  const today = useMemo(() => todayIST(), []);
  const [rows, setRows] = useState<Leave[] | null>(null);
  const [from, setFrom] = useState(today);
  const [to, setTo] = useState(today);
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState<string | null>(null);
  const [notice, setNotice] = useState<{ tone: 'success' | 'error'; text: string } | null>(null);

  const [version, setVersion] = useState(0);
  const load = () => setVersion((v) => v + 1);

  useEffect(() => {
    let cancelled = false;
    supabase
      .from('priest_leaves')
      .select('id, starts_on, ends_on, note')
      .eq('priest_id', priestId)
      .gte('ends_on', today)
      .order('starts_on')
      .then(({ data }) => {
        if (!cancelled) setRows((data ?? []) as Leave[]);
      });
    return () => {
      cancelled = true;
    };
  }, [supabase, priestId, today, version]);

  const day = (iso: string) => formatDateL(`${iso}T12:00:00+05:30`, locale);

  async function add(e: FormEvent) {
    e.preventDefault();
    setBusy('add');
    setNotice(null);
    const { error } = await supabase.rpc('add_priest_leave', { p_starts: from, p_ends: to < from ? from : to, p_note: note.trim() || null });
    setBusy(null);
    if (error) return setNotice({ tone: 'error', text: errText(error) });
    setNote('');
    setNotice({ tone: 'success', text: P.daysOffAdded });
    load();
  }

  async function remove(id: string) {
    setBusy(id);
    setNotice(null);
    const { error } = await supabase.rpc('remove_priest_leave', { p_id: id });
    setBusy(null);
    if (error) return setNotice({ tone: 'error', text: errText(error) });
    load();
  }

  return (
    <section id="days-off" className="card scroll-mt-24 px-5 py-5" aria-labelledby="days-off-h">
      <h2 id="days-off-h" className="flex items-center gap-2 text-lg font-bold">
        <CalendarOff className="h-5 w-5 text-saffron" aria-hidden /> {P.daysOffTitle}
      </h2>
      <p className="mt-1 text-sm text-sandalwood-soft">{P.daysOffHint}</p>

      {rows === null ? (
        <div className="py-4">
          <Spinner />
        </div>
      ) : rows.length === 0 ? (
        <p className="mt-3 text-sm text-muted">{P.daysOffNone}</p>
      ) : (
        <ul className="mt-3 divide-y divide-line rounded-xl border border-line bg-white/70">
          {rows.map((r) => (
            <li key={r.id} className="flex items-center justify-between gap-3 px-3 py-2 text-sm">
              <span>
                <span className="font-semibold text-sandalwood">
                  {r.starts_on === r.ends_on ? day(r.starts_on) : fmt(P.daysOffRange, { from: day(r.starts_on), to: day(r.ends_on) })}
                </span>
                {r.note && <span className="block text-xs text-muted">{r.note}</span>}
              </span>
              <button type="button" className="btn-ghost btn-sm" onClick={() => remove(r.id)} disabled={busy !== null} aria-label={P.daysOffRemove}>
                {busy === r.id ? <Spinner /> : <Trash2 className="h-4 w-4" aria-hidden />}
              </button>
            </li>
          ))}
        </ul>
      )}

      <form onSubmit={add} className="mt-4 grid gap-3 sm:grid-cols-[1fr_1fr_2fr_auto] sm:items-end">
        <div>
          <label htmlFor="off-from" className="label">
            {P.daysOffFrom}
          </label>
          <input
            id="off-from"
            type="date"
            className="input"
            min={today}
            max={addDaysISO(today, 365)}
            value={from}
            onChange={(e) => {
              setFrom(e.target.value);
              if (to < e.target.value) setTo(e.target.value);
            }}
            required
          />
        </div>
        <div>
          <label htmlFor="off-to" className="label">
            {P.daysOffTo}
          </label>
          <input id="off-to" type="date" className="input" min={from} max={addDaysISO(from || today, 90)} value={to} onChange={(e) => setTo(e.target.value)} required />
        </div>
        <div>
          <label htmlFor="off-note" className="label">
            {P.daysOffNote}
          </label>
          <input id="off-note" className="input" maxLength={200} value={note} onChange={(e) => setNote(e.target.value)} />
        </div>
        <button type="submit" className="btn-primary" disabled={busy !== null || !from}>
          {busy === 'add' ? <Spinner /> : P.daysOffAdd}
        </button>
      </form>
      {notice && (
        <Alert tone={notice.tone} className="mt-3">
          {notice.text}
        </Alert>
      )}
    </section>
  );
}
