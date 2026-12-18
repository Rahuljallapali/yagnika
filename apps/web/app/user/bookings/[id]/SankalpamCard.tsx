'use client';

import { useEffect, useState } from 'react';
import { Check, Pencil, Plus, ScrollText, X } from 'lucide-react';
import { PANCHANG_NAMES, type Booking, type BookingSankalpam, type SankalpamMember } from '@yagnika/shared';
import { createClient } from '@/lib/supabase/client';
import { useI18n } from '@/lib/i18n/client';
import { Alert, Spinner } from '@/components/ui/Feedback';
import { SankalpamView } from '@/components/booking/SankalpamView';

const EDITABLE = ['PENDING', 'ACCEPTED', 'PRIEST_EN_ROUTE'];
const MAX_PEOPLE = 15;

type Draft = { gotra: string; members: { name: string; nakshatra: string }[]; purpose: string };

const toDraft = (s: Pick<BookingSankalpam, 'gotra' | 'members' | 'purpose'>): Draft => ({
  gotra: s.gotra ?? '',
  members: s.members.length ? s.members.map((m) => ({ name: m.name, nakshatra: m.nakshatra ? String(m.nakshatra) : '' })) : [{ name: '', nakshatra: '' }],
  purpose: s.purpose ?? '',
});

/**
 * The devotee's sankalpam details (gotra, names with birth stars, purpose). Editable until the
 * pooja starts; the assigned Pandit sees them once he has accepted. A new booking starts from the
 * last booking's details, or from the devotee's own name and star.
 */
export function SankalpamCard({ booking, meId }: { booking: Pick<Booking, 'id' | 'status'>; meId: string }) {
  const supabase = createClient();
  const { t, locale, err } = useI18n();
  const tr = t.tracker;
  const stars = PANCHANG_NAMES[locale].nakshatra;
  const editable = EDITABLE.includes(booking.status);

  const [saved, setSaved] = useState<BookingSankalpam | null>(null);
  const [draft, setDraft] = useState<Draft | null>(null);
  const [prefilled, setPrefilled] = useState(false);
  const [loading, setLoading] = useState(true);
  const [editing, setEditing] = useState(false);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<{ tone: 'success' | 'error'; text: string } | null>(null);

  useEffect(() => {
    let live = true;
    (async () => {
      const { data } = await supabase.from('booking_sankalpam').select('*').eq('booking_id', booking.id).maybeSingle();
      if (!live) return;
      if (data) {
        setSaved(data as BookingSankalpam);
        setDraft(toDraft(data as BookingSankalpam));
        setLoading(false);
        return;
      }
      // Nothing yet: start from the last booking's details, else the devotee's own name and star.
      const { data: last } = await supabase
        .from('booking_sankalpam')
        .select('gotra, members, purpose, bookings!inner(user_id)')
        .eq('bookings.user_id', meId)
        .neq('booking_id', booking.id)
        .order('updated_at', { ascending: false })
        .limit(1)
        .maybeSingle();
      if (!live) return;
      if (last) {
        setDraft(toDraft({ ...(last as unknown as BookingSankalpam), purpose: null }));
        setPrefilled(true);
      } else {
        const { data: me } = await supabase.from('profiles').select('full_name, janma_nakshatra').eq('id', meId).maybeSingle();
        if (!live) return;
        setDraft({ gotra: '', members: [{ name: me?.full_name ?? '', nakshatra: me?.janma_nakshatra ? String(me.janma_nakshatra) : '' }], purpose: '' });
      }
      setEditing(true);
      setLoading(false);
    })();
    return () => {
      live = false;
    };
  }, [booking.id, meId, supabase]);

  if (loading || !draft) return null;
  if (!editable && !saved) return null;

  const setMember = (i: number, patch: Partial<Draft['members'][number]>) =>
    setDraft({ ...draft, members: draft.members.map((m, j) => (j === i ? { ...m, ...patch } : m)) });

  async function save() {
    if (!draft) return;
    setBusy(true);
    setNotice(null);
    const members: SankalpamMember[] = draft.members
      .filter((m) => m.name.trim())
      .map((m) => ({ name: m.name.trim(), nakshatra: m.nakshatra ? Number(m.nakshatra) : null }));
    const { data, error } = await supabase.rpc('set_booking_sankalpam', {
      p_booking_id: booking.id,
      p_gotra: draft.gotra,
      p_members: members,
      p_purpose: draft.purpose,
    });
    setBusy(false);
    if (error) return setNotice({ tone: 'error', text: err(error) });
    const row = data as BookingSankalpam;
    setSaved(row);
    setDraft(toDraft(row));
    setPrefilled(false);
    setEditing(false);
    setNotice({ tone: 'success', text: tr.sankalpamSaved });
  }

  return (
    <section className="card px-5 py-5" aria-labelledby="sankalpam-h">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h2 id="sankalpam-h" className="flex items-center gap-2 text-base font-bold">
            <ScrollText className="h-4 w-4 text-saffron" aria-hidden /> {tr.sankalpamTitle}
          </h2>
          <p className="mt-1 max-w-lg text-sm text-sandalwood-soft">{tr.sankalpamHint}</p>
        </div>
        {saved && editable && !editing && (
          <button type="button" className="btn-outline btn-sm shrink-0" onClick={() => setEditing(true)}>
            <Pencil className="h-4 w-4" aria-hidden /> {tr.sankalpamEdit}
          </button>
        )}
      </div>

      {notice && (
        <Alert tone={notice.tone} className="mt-4">
          {notice.text}
        </Alert>
      )}

      {editing && editable ? (
        <form
          className="mt-4 space-y-4"
          onSubmit={(e) => {
            e.preventDefault();
            void save();
          }}
        >
          {prefilled && <p className="rounded-xl bg-sand/70 px-3 py-2 text-xs text-sandalwood-soft">{tr.sankalpamPrefilled}</p>}
          <div>
            <label htmlFor="sk-gotra" className="label">
              {tr.sankalpamGotra}
            </label>
            <input
              id="sk-gotra"
              className="input"
              maxLength={80}
              placeholder={tr.sankalpamGotraPlaceholder}
              value={draft.gotra}
              onChange={(e) => setDraft({ ...draft, gotra: e.target.value })}
            />
          </div>

          <fieldset>
            <legend className="label">{tr.sankalpamPeople}</legend>
            <ul className="space-y-2">
              {draft.members.map((m, i) => (
                <li key={i} className="flex flex-wrap items-end gap-2">
                  <div className="min-w-40 flex-1">
                    <label htmlFor={`sk-name-${i}`} className="sr-only">
                      {tr.sankalpamName}
                    </label>
                    <input
                      id={`sk-name-${i}`}
                      className="input"
                      maxLength={80}
                      placeholder={tr.sankalpamName}
                      value={m.name}
                      onChange={(e) => setMember(i, { name: e.target.value })}
                    />
                  </div>
                  <div className="min-w-40 flex-1">
                    <label htmlFor={`sk-star-${i}`} className="sr-only">
                      {tr.sankalpamStar}
                    </label>
                    <select id={`sk-star-${i}`} className="input" value={m.nakshatra} onChange={(e) => setMember(i, { nakshatra: e.target.value })}>
                      <option value="">
                        {tr.sankalpamStar}: {tr.sankalpamStarNone}
                      </option>
                      {stars.map((s, k) => (
                        <option key={k} value={k + 1}>
                          {s}
                        </option>
                      ))}
                    </select>
                  </div>
                  {draft.members.length > 1 && (
                    <button
                      type="button"
                      className="btn-ghost btn-sm"
                      aria-label={`${tr.sankalpamRemove}: ${m.name || i + 1}`}
                      onClick={() => setDraft({ ...draft, members: draft.members.filter((_, j) => j !== i) })}
                    >
                      <X className="h-4 w-4" aria-hidden />
                    </button>
                  )}
                </li>
              ))}
            </ul>
            {draft.members.length < MAX_PEOPLE && (
              <button
                type="button"
                className="btn-ghost btn-sm mt-2"
                onClick={() => setDraft({ ...draft, members: [...draft.members, { name: '', nakshatra: '' }] })}
              >
                <Plus className="h-4 w-4" aria-hidden /> {tr.sankalpamAdd}
              </button>
            )}
          </fieldset>

          <div>
            <label htmlFor="sk-purpose" className="label">
              {tr.sankalpamPurpose}
            </label>
            <input
              id="sk-purpose"
              className="input"
              maxLength={300}
              placeholder={tr.sankalpamPurposePlaceholder}
              value={draft.purpose}
              onChange={(e) => setDraft({ ...draft, purpose: e.target.value })}
            />
          </div>

          <div className="flex flex-wrap gap-2">
            <button type="submit" className="btn-primary btn-sm" disabled={busy}>
              {busy ? <Spinner /> : <Check className="h-4 w-4" aria-hidden />} {tr.sankalpamSave}
            </button>
            {saved && (
              <button
                type="button"
                className="btn-ghost btn-sm"
                onClick={() => {
                  setDraft(toDraft(saved));
                  setEditing(false);
                }}
              >
                {t.common.cancel}
              </button>
            )}
          </div>
        </form>
      ) : saved ? (
        <SankalpamView s={saved} className="mt-4" />
      ) : null}
    </section>
  );
}
