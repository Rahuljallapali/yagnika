'use client';

import Link from 'next/link';
import { useMemo, useState, type FormEvent } from 'react';
import { BellOff, BellRing, CalendarCheck, CalendarPlus, Info, Pencil, Plus, Trash2, Users } from 'lucide-react';
import {
  FAMILY_DATE_KINDS,
  FAMILY_DATE_POOJA,
  FAMILY_DATES_MAX,
  FAMILY_REMIND_DAYS,
  familyDatesIcs,
  familyLunarLabel,
  familyOriginalAt,
  familyTimeOf,
  LUNAR_MONTH_NAMES,
  lunarDateOf,
  PANCHANG_NAMES,
  todayIST,
  upcomingFamilyDates,
  validBookingDate,
  type FamilyDate,
  type FamilyDateInput,
  type FamilyDateKind,
} from '@yagnika/shared';
import { useI18n } from '@/lib/i18n/client';
import { formatDateL, formatDayLongL, formatTimeL } from '@/lib/i18n/format';
import { createClient } from '@/lib/supabase/client';
import { Alert, EmptyState, Spinner } from '@/components/ui/Feedback';
import { Modal } from '@/components/ui/Modal';
import { cn } from '@/lib/utils';

interface Draft {
  name: string;
  kind: FamilyDateKind;
  lunar_month: number;
  /** 1..30 */
  tithi: number;
  original_date: string;
  time: string;
  note: string;
  /** 'off' or the days before */
  remind: string;
}

const emptyDraft = (): Draft => ({ name: '', kind: 'BIRTHDAY', lunar_month: 0, tithi: 1, original_date: '', time: '', note: '', remind: '1' });

const draftOf = (r: FamilyDate): Draft => ({
  name: r.name,
  kind: r.kind,
  lunar_month: r.lunar_month,
  tithi: r.tithi,
  original_date: r.original_date ?? '',
  time: familyTimeOf(r),
  note: r.note ?? '',
  remind: r.reminders_on ? String(r.remind_days_before) : 'off',
});

const validIso = (v: string) => /^\d{4}-\d{2}-\d{2}$/.test(v) && v >= '1900-01-01' && !Number.isNaN(Date.parse(`${v}T00:00:00Z`));

/** The signed-in devotee's family dates: add / edit / delete, next date each year, calendar export. */
export function FamilyDates({ initial }: { initial: FamilyDate[] }) {
  const supabase = createClient();
  const { locale, t, fmt, plural, err: errText } = useI18n();
  const F = t.family;
  const names = PANCHANG_NAMES[locale];
  const today = useMemo(() => todayIST(), []);
  const [list, setList] = useState<FamilyDate[]>(initial);
  const [editing, setEditing] = useState<{ id: string | null; draft: Draft; found: { label: string; adhika: boolean } | null } | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);

  const upcoming = useMemo(() => upcomingFamilyDates(list, today), [list, today]);

  const remindLabel = (r: Pick<FamilyDate, 'reminders_on' | 'remind_days_before'>) =>
    !r.reminders_on ? F.remindOff : r.remind_days_before === 0 ? F.remindOnDay : plural(r.remind_days_before, F.remindBefore);
  const originalLabel = (r: FamilyDate) => {
    const at = familyOriginalAt(r);
    return `${formatDateL(r.original_date ?? '', locale)}${at ? `, ${formatTimeL(at)}` : ''}`;
  };
  const whenLabel = (inDays: number) => (inDays === 0 ? F.today : inDays === 1 ? F.tomorrow : plural(inDays, F.inDays));

  async function reload() {
    const { data, error: e } = await supabase.from('family_dates').select('*').order('created_at');
    if (e) return setError(errText(e));
    setList((data ?? []) as FamilyDate[]);
  }

  function setDraft(patch: Partial<Draft>) {
    setEditing((ed) => {
      if (!ed) return ed;
      const draft = { ...ed.draft, ...patch };
      // A civil date (and time) fills in the masam and tithi.
      if (('original_date' in patch || 'time' in patch) && validIso(draft.original_date)) {
        const l = lunarDateOf(draft.original_date, draft.time || null);
        return { ...ed, draft: { ...draft, lunar_month: l.lunar_month, tithi: l.tithi }, found: { label: familyLunarLabel(l, locale), adhika: l.adhika } };
      }
      return { ...ed, draft, found: 'original_date' in patch || 'time' in patch ? null : ed.found };
    });
  }

  async function save(e: FormEvent) {
    e.preventDefault();
    if (!editing) return;
    const d = editing.draft;
    setFormError(null);
    if (!d.name.trim()) return setFormError(F.errName);
    if (d.original_date && !validIso(d.original_date)) return setFormError(F.errDate);
    const row: FamilyDateInput = {
      name: d.name.trim(),
      kind: d.kind,
      lunar_month: d.lunar_month,
      tithi: d.tithi,
      original_date: d.original_date || null,
      original_time: d.original_date && /^\d{2}:\d{2}$/.test(d.time) ? d.time : null,
      note: d.note.trim() || null,
      reminders_on: d.remind !== 'off',
      remind_days_before: d.remind === 'off' ? 1 : Number(d.remind),
    };
    setBusy('save');
    const { error: e2 } = editing.id ? await supabase.from('family_dates').update(row).eq('id', editing.id) : await supabase.from('family_dates').insert(row);
    setBusy(null);
    if (e2) return setFormError(errText(e2));
    setEditing(null);
    await reload();
  }

  async function remove(r: FamilyDate) {
    if (!window.confirm(fmt(F.confirmDelete, { name: r.name }))) return;
    setBusy(r.id);
    setError(null);
    const { error: e } = await supabase.from('family_dates').delete().eq('id', r.id);
    setBusy(null);
    if (e) return setError(errText(e));
    await reload();
  }

  function downloadCalendar() {
    const ics = familyDatesIcs(list, today, (r) => fmt(F.icsTitle, { name: r.name, kind: F.kindShort[r.kind] }), locale);
    const url = URL.createObjectURL(new Blob([ics], { type: 'text/calendar;charset=utf-8' }));
    const a = document.createElement('a');
    a.href = url;
    a.download = 'yagnika-family-dates.ics';
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  const openAdd = () => {
    setFormError(null);
    setEditing({ id: null, draft: emptyDraft(), found: null });
  };

  const d = editing?.draft;
  const shukla = d ? d.tithi <= 15 : true;
  const tithiInPaksha = d ? ((d.tithi - 1) % 15) + 1 : 1;

  return (
    <section aria-labelledby="family-h">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 id="family-h" className="sr-only">
          {F.eyebrow}
        </h2>
        <button type="button" className="btn-primary" onClick={openAdd} disabled={list.length >= FAMILY_DATES_MAX}>
          <Plus className="h-4 w-4" aria-hidden /> {F.add}
        </button>
        {list.length > 0 && (
          <button type="button" className="btn-outline btn-sm" onClick={downloadCalendar} title={F.calendarHint}>
            <CalendarPlus className="h-4 w-4" aria-hidden /> {F.calendar}
          </button>
        )}
      </div>
      {error && (
        <Alert tone="error" className="mt-3">
          {error}
        </Alert>
      )}

      {list.length === 0 ? (
        <div className="mt-5">
          <EmptyState
            title={F.emptyTitle}
            action={
              <button type="button" className="btn-primary" onClick={openAdd}>
                <Plus className="h-4 w-4" aria-hidden /> {F.add}
              </button>
            }
          >
            {F.emptyText}
          </EmptyState>
        </div>
      ) : (
        <ul className="mt-5 grid gap-3 sm:grid-cols-2">
          {upcoming.map(({ row: r, date, inDays }) => {
            const pooja = FAMILY_DATE_POOJA[r.kind];
            return (
              <li key={r.id} className={cn('card flex flex-col p-4', inDays <= 7 && 'border-saffron/60')}>
                <div className="flex flex-wrap items-center gap-2">
                  <p className="font-semibold text-sandalwood">{r.name}</p>
                  <span className={cn('badge', r.kind === 'TADDINAM' ? 'bg-line/60 text-sandalwood-soft' : 'bg-sand text-gold-deep')}>{F.kindShort[r.kind]}</span>
                </div>
                <p className="mt-0.5 text-sm text-sandalwood-soft">{familyLunarLabel(r, locale)}</p>
                <p className="mt-2 text-sm">
                  <span className="text-muted">{F.next}: </span>
                  <span className="font-semibold text-vermilion">{formatDayLongL(date, locale)}</span>
                  <span className={cn('ml-1.5', inDays <= 7 ? 'font-semibold text-saffron' : 'text-muted')}>· {whenLabel(inDays)}</span>
                </p>
                <p className="mt-1 flex items-center gap-1.5 text-xs text-muted">
                  {r.reminders_on ? <BellRing className="h-3.5 w-3.5" aria-hidden /> : <BellOff className="h-3.5 w-3.5" aria-hidden />}
                  {r.reminders_on ? fmt(F.reminderOn, { when: remindLabel(r) }) : F.remindOff}
                </p>
                {r.original_date && <p className="mt-0.5 text-xs text-muted">{fmt(F.original, { date: originalLabel(r) })}</p>}
                {r.note && <p className="mt-1 text-sm text-sandalwood-soft">{r.note}</p>}
                <div className="mt-auto flex flex-wrap gap-2 pt-3">
                  {pooja && validBookingDate(date, today) && (
                    <Link href={`/poojas/${pooja}?date=${date}`} className="btn-ghost btn-sm text-saffron">
                      <CalendarCheck className="h-3.5 w-3.5" aria-hidden /> {F.book}
                    </Link>
                  )}
                  <button
                    type="button"
                    className="btn-ghost btn-sm"
                    onClick={() => {
                      setFormError(null);
                      setEditing({ id: r.id, draft: draftOf(r), found: null });
                    }}
                  >
                    <Pencil className="h-3.5 w-3.5" aria-hidden /> {t.common.edit}
                  </button>
                  <button type="button" className="btn-ghost btn-sm text-danger" onClick={() => remove(r)} disabled={busy === r.id}>
                    {busy === r.id ? <Spinner /> : <Trash2 className="h-3.5 w-3.5" aria-hidden />} {t.common.delete}
                  </button>
                </div>
              </li>
            );
          })}
        </ul>
      )}

      <div className="mt-6 space-y-1.5 text-xs text-muted">
        <p className="flex items-start gap-1.5">
          <BellRing className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden /> {F.remindSoon} {F.remindSoonCalendar}
        </p>
        <p className="flex items-start gap-1.5">
          <Info className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden /> {F.placeNote}
        </p>
      </div>

      <Modal open={!!editing} onClose={() => setEditing(null)} title={editing?.id ? F.editTitle : F.addTitle} size="lg">
        {editing && d && (
          <form onSubmit={save} noValidate className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label htmlFor="fd-name" className="label">
                  {F.name}
                </label>
                <input id="fd-name" className="input" value={d.name} maxLength={80} placeholder={F.namePlaceholder} onChange={(e) => setDraft({ name: e.target.value })} />
              </div>
              <div>
                <label htmlFor="fd-kind" className="label">
                  {F.kind}
                </label>
                <select id="fd-kind" className="input" value={d.kind} onChange={(e) => setDraft({ kind: e.target.value as FamilyDateKind })}>
                  {FAMILY_DATE_KINDS.map((k) => (
                    <option key={k} value={k}>
                      {F.kinds[k]}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <fieldset className="rounded-xl border border-line bg-sand/40 p-3">
              <legend className="px-1 text-sm font-semibold text-sandalwood">{F.fromDate}</legend>
              <p className="hint mb-2 mt-0">{F.fromDateHint}</p>
              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label htmlFor="fd-date" className="label">
                    {F.date}
                  </label>
                  <input id="fd-date" type="date" className="input" min="1900-01-01" value={d.original_date} onChange={(e) => setDraft({ original_date: e.target.value })} />
                </div>
                <div>
                  <label htmlFor="fd-time" className="label">
                    {F.time}
                  </label>
                  <input id="fd-time" type="time" className="input" value={d.time} onChange={(e) => setDraft({ time: e.target.value })} />
                </div>
              </div>
              {editing.found && (
                <p className="mt-2 text-sm font-semibold text-vermilion" role="status">
                  {fmt(F.filled, { label: editing.found.label })}
                  {editing.found.adhika && <span className="mt-0.5 block text-xs font-normal text-muted">{F.adhikaNote}</span>}
                </p>
              )}
            </fieldset>

            <div className="grid gap-4 sm:grid-cols-3">
              <div>
                <label htmlFor="fd-masam" className="label">
                  {F.masam}
                </label>
                <select id="fd-masam" className="input" value={d.lunar_month} onChange={(e) => setDraft({ lunar_month: Number(e.target.value) })}>
                  {LUNAR_MONTH_NAMES[locale].map((m, i) => (
                    <option key={m} value={i}>
                      {m}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label htmlFor="fd-paksha" className="label">
                  {F.paksha}
                </label>
                <select id="fd-paksha" className="input" value={shukla ? 'S' : 'K'} onChange={(e) => setDraft({ tithi: tithiInPaksha + (e.target.value === 'S' ? 0 : 15) })}>
                  <option value="S">{names.paksha.Shukla}</option>
                  <option value="K">{names.paksha.Krishna}</option>
                </select>
              </div>
              <div>
                <label htmlFor="fd-tithi" className="label">
                  {F.tithi}
                </label>
                <select id="fd-tithi" className="input" value={tithiInPaksha} onChange={(e) => setDraft({ tithi: Number(e.target.value) + (shukla ? 0 : 15) })}>
                  {names.tithi.slice(0, 15).map((n, i) => (
                    <option key={n} value={i + 1}>
                      {i === 14 && !shukla ? names.amavasya : n}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label htmlFor="fd-remind" className="label">
                  {F.reminders}
                </label>
                <select id="fd-remind" className="input" value={d.remind} onChange={(e) => setDraft({ remind: e.target.value })} aria-describedby="fd-remind-hint">
                  {FAMILY_REMIND_DAYS.map((n) => (
                    <option key={n} value={String(n)}>
                      {n === 0 ? F.remindOnDay : plural(n, F.remindBefore)}
                    </option>
                  ))}
                  <option value="off">{F.remindOff}</option>
                </select>
                <p id="fd-remind-hint" className="hint">
                  {F.remindSoon}
                </p>
              </div>
              <div>
                <label htmlFor="fd-note" className="label">
                  {F.note}
                </label>
                <input id="fd-note" className="input" value={d.note} maxLength={200} onChange={(e) => setDraft({ note: e.target.value })} />
              </div>
            </div>

            <p className="flex items-center gap-1.5 rounded-lg bg-sand/60 px-3 py-2 text-sm text-sandalwood">
              <Users className="h-4 w-4 text-saffron" aria-hidden />
              {familyLunarLabel(d, locale)}
            </p>

            {formError && <Alert tone="error">{formError}</Alert>}
            <div className="flex justify-end gap-2">
              <button type="button" className="btn-ghost" onClick={() => setEditing(null)}>
                {t.common.cancel}
              </button>
              <button type="submit" className="btn-primary" disabled={busy === 'save'}>
                {busy === 'save' ? <Spinner label={t.common.saving} /> : F.save}
              </button>
            </div>
          </form>
        )}
      </Modal>
    </section>
  );
}
