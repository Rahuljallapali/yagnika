import {
  FAMILY_DATE_KINDS,
  FAMILY_DATE_POOJA,
  FAMILY_DATES_MAX,
  FAMILY_REMIND_DAYS,
  familyLunarLabel,
  familyOriginalAt,
  familyTimeOf,
  formatTimeIST,
  LUNAR_MONTH_NAMES,
  lunarDateOf,
  PANCHANG_NAMES,
  todayIST,
  upcomingFamilyDates,
  validBookingDate,
  type FamilyDate,
  type FamilyDateKind,
} from '@yagnika/shared';
import { router } from 'expo-router';
import { BellOff, BellRing, CalendarCheck, Info, Pencil, Plus, Trash2, Users } from 'lucide-react-native';
import { useMemo, useState } from 'react';
import { Alert, Pressable, View } from 'react-native';

import { Text } from '@/components/ui/AppText';
import { Button } from '@/components/ui/Button';
import { Badge, Card, Chip, Segmented } from '@/components/ui/Card';
import { Dropdown } from '@/components/ui/Dropdown';
import { Field } from '@/components/ui/Field';
import { AppHeader, Screen } from '@/components/ui/Screen';
import { Sheet } from '@/components/ui/Sheet';
import { Banner, BannerText, EmptyState, ErrorView, LoadingView } from '@/components/ui/States';
import { Caption, Label } from '@/components/ui/Text';
import { useAsync } from '@/hooks/useAsync';
import { formatDateL, formatDayLongL } from '@/i18n/format';
import { deleteFamilyDate, fetchFamilyDates, saveFamilyDate } from '@/lib/api';
import { errorMessage } from '@/lib/errors';
import { haptic } from '@/lib/haptics';
import { colors } from '@/lib/theme';
import { useSignedInUser } from '@/providers/AuthProvider';
import { useI18n } from '@/providers/I18nProvider';

const pad = (n: number) => String(n).padStart(2, '0');
const digits = (v: string, max: number) => v.replace(/\D/g, '').slice(0, max);

interface Draft {
  name: string;
  kind: FamilyDateKind;
  lunar_month: number;
  /** 1..30 */
  tithi: number;
  day: string;
  month: string;
  year: string;
  hour: string;
  minute: string;
  pm: 'AM' | 'PM';
  note: string;
  /** 'off' or the days before */
  remind: string;
}

const emptyDraft = (): Draft => ({ name: '', kind: 'BIRTHDAY', lunar_month: 0, tithi: 1, day: '', month: '', year: '', hour: '', minute: '', pm: 'AM', note: '', remind: '1' });

function draftOf(r: FamilyDate): Draft {
  const [y, m, d] = (r.original_date ?? '').split('-');
  return {
    ...emptyDraft(),
    name: r.name,
    kind: r.kind,
    lunar_month: r.lunar_month,
    tithi: r.tithi,
    day: d ? String(Number(d)) : '',
    month: m ? String(Number(m)) : '',
    year: y ?? '',
    ...timeDraft(familyTimeOf(r)),
    note: r.note ?? '',
    remind: r.reminders_on ? String(r.remind_days_before) : 'off',
  };
}

/** Hour, minute and AM/PM fields for a stored "HH:MM" (24-hour). */
function timeDraft(time: string): Pick<Draft, 'hour' | 'minute' | 'pm'> {
  if (!/^\d{2}:\d{2}$/.test(time)) return { hour: '', minute: '', pm: 'AM' };
  const h = Number(time.slice(0, 2));
  return { hour: String(h % 12 || 12), minute: time.slice(3, 5), pm: h >= 12 ? 'PM' : 'AM' };
}

/** The draft's civil date as YYYY-MM-DD: '' when left empty, null when filled in wrongly. */
function draftIso(v: Draft): string | null {
  if (!v.day && !v.month && !v.year) return '';
  const d = Number(v.day);
  const m = Number(v.month);
  const y = Number(v.year);
  const iso = `${y}-${pad(m)}-${pad(d)}`;
  const ok = y >= 1900 && y <= 2200 && m >= 1 && m <= 12 && d >= 1 && d <= 31 && new Date(`${iso}T00:00:00Z`).getUTCDate() === d;
  return ok ? iso : null;
}

/** HH:MM (24-hour) when a time is filled in, else null. */
function draftTime(v: Draft): string | null {
  const h = Number(v.hour);
  const mi = Number(v.minute);
  if (!v.hour || !v.minute || h < 1 || h > 12 || mi > 59) return null;
  return `${pad((h % 12) + (v.pm === 'PM' ? 12 : 0))}:${pad(mi)}`;
}

/** Birthdays, Taddinam, anniversaries… by tithi, with the next civil date each year. */
export default function FamilyDatesScreen() {
  const { t, fmt, plural, locale } = useI18n();
  const F = t.family;
  const b = t.bhaktiApp;
  const names = PANCHANG_NAMES[locale];
  const { userId } = useSignedInUser();
  const today = useMemo(() => todayIST(), []);
  const { data, error, loading, refreshing, reload } = useAsync(fetchFamilyDates, [userId]);
  const [editing, setEditing] = useState<{ id: string | null; draft: Draft; found: { label: string; adhika: boolean } | null } | null>(null);
  const [saving, setSaving] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  const upcoming = useMemo(() => upcomingFamilyDates(data ?? [], today), [data, today]);
  const remindLabel = (r: Pick<FamilyDate, 'reminders_on' | 'remind_days_before'>) =>
    !r.reminders_on ? F.remindOff : r.remind_days_before === 0 ? F.remindOnDay : plural(r.remind_days_before, F.remindBefore);
  const originalLabel = (r: FamilyDate) => {
    const at = familyOriginalAt(r);
    return `${formatDateL(r.original_date ?? '', locale)}${at ? `, ${formatTimeIST(at)}` : ''}`;
  };
  const whenLabel = (n: number) => (n === 0 ? F.today : n === 1 ? F.tomorrow : plural(n, F.inDays));

  function setDraft(patch: Partial<Draft>) {
    setEditing((ed) => {
      if (!ed) return ed;
      const draft = { ...ed.draft, ...patch };
      const dateTouched = ['day', 'month', 'year', 'hour', 'minute', 'pm'].some((k) => k in patch);
      if (!dateTouched) return { ...ed, draft };
      // A complete civil date (and time) fills in the masam and tithi.
      const iso = draftIso(draft);
      if (!iso) return { ...ed, draft, found: null };
      const l = lunarDateOf(iso, draftTime(draft));
      return { ...ed, draft: { ...draft, lunar_month: l.lunar_month, tithi: l.tithi }, found: { label: familyLunarLabel(l, locale), adhika: l.adhika } };
    });
  }

  const openAdd = () => {
    setFormError(null);
    setEditing({ id: null, draft: emptyDraft(), found: null });
  };

  async function save() {
    if (!editing) return;
    const d = editing.draft;
    const iso = draftIso(d);
    if (!d.name.trim()) return setFormError(F.errName);
    if (iso === null) return setFormError(F.errDate);
    setSaving(true);
    setFormError(null);
    try {
      await saveFamilyDate(editing.id, {
        name: d.name.trim(),
        kind: d.kind,
        lunar_month: d.lunar_month,
        tithi: d.tithi,
        original_date: iso || null,
        original_time: iso ? draftTime(d) : null,
        note: d.note.trim() || null,
        reminders_on: d.remind !== 'off',
        remind_days_before: d.remind === 'off' ? 1 : Number(d.remind),
      });
      haptic.success();
      setEditing(null);
      await reload({ silent: true });
    } catch (e) {
      haptic.error();
      setFormError(errorMessage(e));
    } finally {
      setSaving(false);
    }
  }

  const remove = (r: FamilyDate) => {
    Alert.alert(fmt(F.confirmDelete, { name: r.name }), familyLunarLabel(r, locale), [
      { text: t.app.keep, style: 'cancel' },
      {
        text: t.common.delete,
        style: 'destructive',
        onPress: async () => {
          setBusyId(r.id);
          setActionError(null);
          try {
            await deleteFamilyDate(r.id);
            haptic.warning();
            await reload({ silent: true });
          } catch (e) {
            setActionError(errorMessage(e));
          } finally {
            setBusyId(null);
          }
        },
      },
    ]);
  };

  const d = editing?.draft;
  const shukla = d ? d.tithi <= 15 : true;
  const inPaksha = d ? ((d.tithi - 1) % 15) + 1 : 1;
  const full = (data?.length ?? 0) >= FAMILY_DATES_MAX;

  return (
    <Screen
      header={<AppHeader title={F.eyebrow} subtitle={F.title} fallback="/profile" />}
      refreshing={refreshing}
      onRefresh={() => void reload()}
      footer={<Button title={F.add} icon={Plus} disabled={full || loading} onPress={openAdd} />}>
      <Caption className="mb-3">{F.subtitle}</Caption>
      {actionError && !editing ? (
        <Banner tone="error">
          <BannerText tone="error">{actionError}</BannerText>
        </Banner>
      ) : null}

      {loading ? (
        <LoadingView />
      ) : error ? (
        <ErrorView message={error} onRetry={() => void reload()} />
      ) : !data?.length ? (
        <EmptyState icon={Users} title={F.emptyTitle} body={F.emptyText} />
      ) : (
        upcoming.map(({ row: r, date, inDays }) => {
          const pooja = FAMILY_DATE_POOJA[r.kind];
          const soon = inDays <= 7;
          return (
            <Card key={r.id} className="mb-3" style={soon ? { borderColor: colors.saffron } : undefined}>
              <View className="flex-row flex-wrap items-center gap-2">
                <Text className="font-body-bold text-[16px] text-sandalwood">{r.name}</Text>
                <Badge label={F.kindShort[r.kind]} tone={r.kind === 'TADDINAM' ? 'muted' : 'gold'} />
              </View>
              <Caption className="mt-0.5">{familyLunarLabel(r, locale)}</Caption>
              <Text className="mt-2 font-body text-[14px] text-ink">
                <Text className="text-muted">{F.next}: </Text>
                <Text className="font-body-bold text-vermilion">{formatDayLongL(date, locale)}</Text>
                <Text className={soon ? 'font-body-bold text-saffron' : 'text-muted'}> · {whenLabel(inDays)}</Text>
              </Text>
              <View className="mt-1 flex-row items-center gap-1.5">
                {r.reminders_on ? <BellRing size={13} color={colors.muted} /> : <BellOff size={13} color={colors.muted} />}
                <Caption className="flex-1">
                  {r.reminders_on ? fmt(F.reminderOn, { when: remindLabel(r) }) : F.remindOff}
                  {r.original_date ? ` · ${fmt(F.original, { date: originalLabel(r) })}` : ''}
                </Caption>
              </View>
              {r.note ? <Text className="mt-1 font-body text-[14px] text-sandalwood-soft">{r.note}</Text> : null}
              <View className="mt-3 flex-row flex-wrap items-center gap-4">
                {pooja && validBookingDate(date, today) ? (
                  <Pressable onPress={() => router.push({ pathname: '/pooja/[slug]', params: { slug: pooja, date } })} className="flex-row items-center gap-1">
                    <CalendarCheck size={14} color={colors.saffronDark} />
                    <Text className="font-body-bold text-[13px] text-saffron-dark">{F.book}</Text>
                  </Pressable>
                ) : null}
                <Pressable
                  onPress={() => {
                    setFormError(null);
                    setEditing({ id: r.id, draft: draftOf(r), found: null });
                  }}
                  className="flex-row items-center gap-1">
                  <Pencil size={14} color={colors.sandalwood} />
                  <Text className="font-body-bold text-[13px] text-sandalwood">{t.common.edit}</Text>
                </Pressable>
                <Pressable disabled={busyId === r.id} onPress={() => remove(r)} className="flex-row items-center gap-1">
                  <Trash2 size={14} color={colors.danger} />
                  <Text className="font-body-bold text-[13px] text-danger">{t.common.delete}</Text>
                </Pressable>
              </View>
            </Card>
          );
        })
      )}

      <View className="mt-2 gap-1.5">
        <View className="flex-row items-start gap-1.5">
          <BellRing size={13} color={colors.muted} style={{ marginTop: 2 }} />
          <Caption className="flex-1">{F.remindSoon}</Caption>
        </View>
        <View className="flex-row items-start gap-1.5">
          <Info size={13} color={colors.muted} style={{ marginTop: 2 }} />
          <Caption className="flex-1">{F.placeNote}</Caption>
        </View>
      </View>

      <Sheet visible={!!editing} onClose={() => setEditing(null)} title={editing?.id ? F.editTitle : F.addTitle}>
        {editing && d ? (
          <View>
            <Field label={F.name} placeholder={F.namePlaceholder} value={d.name} onChangeText={(v) => setDraft({ name: v })} maxLength={80} autoCapitalize="words" />

            <Label className="mb-2 text-[13px]">{F.kind}</Label>
            <View className="mb-4 flex-row flex-wrap gap-2">
              {FAMILY_DATE_KINDS.map((k) => (
                <Chip key={k} label={F.kinds[k]} selected={d.kind === k} onPress={() => setDraft({ kind: k })} />
              ))}
            </View>

            <View className="mb-4 rounded-2xl border border-line bg-sand/40 p-3">
              <Text className="font-body-bold text-[14px] text-sandalwood">{F.fromDate}</Text>
              <Caption className="mb-2">{F.fromDateHint}</Caption>
              <Label className="mb-1.5 text-[13px]">{F.date}</Label>
              <View className="flex-row gap-2">
                <Field placeholder={b.day} accessibilityLabel={`${F.date} ${b.day}`} value={d.day} onChangeText={(v) => setDraft({ day: digits(v, 2) })} keyboardType="number-pad" maxLength={2} containerClassName="flex-1" />
                <Field placeholder={b.month} accessibilityLabel={`${F.date} ${b.month}`} value={d.month} onChangeText={(v) => setDraft({ month: digits(v, 2) })} keyboardType="number-pad" maxLength={2} containerClassName="flex-1" />
                <Field placeholder={b.year} accessibilityLabel={`${F.date} ${b.year}`} value={d.year} onChangeText={(v) => setDraft({ year: digits(v, 4) })} keyboardType="number-pad" maxLength={4} containerClassName="flex-[1.4]" />
              </View>
              <Label className="mb-1.5 text-[13px]">{F.time}</Label>
              <View className="flex-row items-center gap-2">
                <Field placeholder={b.hour} accessibilityLabel={`${F.time} ${b.hour}`} value={d.hour} onChangeText={(v) => setDraft({ hour: digits(v, 2) })} keyboardType="number-pad" maxLength={2} containerClassName="mb-0 flex-1" />
                <Text className="font-heading text-xl text-sandalwood">:</Text>
                <Field placeholder={b.minute} accessibilityLabel={`${F.time} ${b.minute}`} value={d.minute} onChangeText={(v) => setDraft({ minute: digits(v, 2) })} keyboardType="number-pad" maxLength={2} containerClassName="mb-0 flex-1" />
                <View className="w-32">
                  <Segmented
                    options={[
                      { value: 'AM', label: b.am },
                      { value: 'PM', label: b.pm },
                    ]}
                    value={d.pm}
                    onChange={(pm) => setDraft({ pm })}
                  />
                </View>
              </View>
              {editing.found ? (
                <View className="mt-2" accessibilityLiveRegion="polite">
                  <Text className="font-body-bold text-[14px] text-vermilion">{fmt(F.filled, { label: editing.found.label })}</Text>
                  {editing.found.adhika ? <Caption>{F.adhikaNote}</Caption> : null}
                </View>
              ) : null}
            </View>

            <Dropdown label={F.masam} value={String(d.lunar_month)} onChange={(v) => setDraft({ lunar_month: Number(v) })} options={LUNAR_MONTH_NAMES[locale].map((m, i) => ({ value: String(i), label: m }))} />
            <Label className="mb-1.5 text-[13px]">{F.paksha}</Label>
            <View className="mb-4">
              <Segmented
                options={[
                  { value: 'S', label: names.paksha.Shukla },
                  { value: 'K', label: names.paksha.Krishna },
                ]}
                value={shukla ? 'S' : 'K'}
                onChange={(p) => setDraft({ tithi: inPaksha + (p === 'S' ? 0 : 15) })}
              />
            </View>
            <Dropdown
              label={F.tithi}
              value={String(inPaksha)}
              onChange={(v) => setDraft({ tithi: Number(v) + (shukla ? 0 : 15) })}
              options={names.tithi.slice(0, 15).map((n, i) => ({ value: String(i + 1), label: i === 14 && !shukla ? names.amavasya : n }))}
            />
            <View className="mb-4 flex-row items-center gap-1.5 rounded-xl bg-sand/60 px-3 py-2">
              <Users size={15} color={colors.saffron} />
              <Text className="flex-1 font-body-semibold text-[14px] text-sandalwood">{familyLunarLabel(d, locale)}</Text>
            </View>

            <Dropdown
              label={F.reminders}
              value={d.remind}
              onChange={(v) => setDraft({ remind: v })}
              options={[...FAMILY_REMIND_DAYS.map((n) => ({ value: String(n), label: n === 0 ? F.remindOnDay : plural(n, F.remindBefore) })), { value: 'off', label: F.remindOff }]}
              hint={F.remindSoon}
            />
            <Field label={F.note} value={d.note} onChangeText={(v) => setDraft({ note: v })} maxLength={200} />

            {formError ? (
              <Banner tone="error">
                <BannerText tone="error">{formError}</BannerText>
              </Banner>
            ) : null}
            <Button title={F.save} loading={saving} onPress={() => void save()} />
          </View>
        ) : null}
      </Sheet>
    </Screen>
  );
}
