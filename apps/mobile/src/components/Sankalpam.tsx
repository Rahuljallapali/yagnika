import { useEffect, useState } from 'react';
import { Pressable, View } from 'react-native';
import { Plus, ScrollText, X } from 'lucide-react-native';
import { PANCHANG_NAMES, type BookingSankalpam, type BookingStatus } from '@yagnika/shared';
import { Text } from '@/components/ui/AppText';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Dropdown } from '@/components/ui/Dropdown';
import { Field } from '@/components/ui/Field';
import { Sheet } from '@/components/ui/Sheet';
import { Banner, BannerText, InlineLoader } from '@/components/ui/States';
import { Caption, Overline } from '@/components/ui/Text';
import { fetchSankalpam, lastSankalpam, saveSankalpam } from '@/lib/api';
import { errorMessage } from '@/lib/errors';
import { haptic } from '@/lib/haptics';
import { colors } from '@/lib/theme';
import { useAuth } from '@/providers/AuthProvider';
import { useI18n } from '@/providers/I18nProvider';

const EDITABLE: BookingStatus[] = ['PENDING', 'ACCEPTED', 'PRIEST_EN_ROUTE'];
const MAX_PEOPLE = 15;

type Draft = { gotra: string; members: { name: string; nakshatra: string }[]; purpose: string };

const toDraft = (s: Pick<BookingSankalpam, 'gotra' | 'members'> & { purpose?: string | null }): Draft => ({
  gotra: s.gotra ?? '',
  members: s.members.length ? s.members.map((m) => ({ name: m.name, nakshatra: m.nakshatra ? String(m.nakshatra) : '' })) : [{ name: '', nakshatra: '' }],
  purpose: s.purpose ?? '',
});

const isEmpty = (s: BookingSankalpam | null) => !s || (!s.gotra && !s.purpose && s.members.length === 0);

/** Read-only sankalpam details. */
function SankalpamView({ s }: { s: BookingSankalpam }) {
  const { t, locale } = useI18n();
  const stars = PANCHANG_NAMES[locale].nakshatra;
  return (
    <View>
      {s.gotra ? (
        <Text className="text-[14px] text-sandalwood">
          <Text className="text-sandalwood-soft">{t.priest.sankalpamGotra}: </Text>
          <Text className="font-body-bold">{s.gotra}</Text>
        </Text>
      ) : null}
      {s.members.map((m, i) => (
        <Text key={i} className="mt-1 text-[14px] text-sandalwood">
          <Text className="font-body-bold">{m.name}</Text>
          {m.nakshatra ? <Text className="text-sandalwood-soft"> · {stars[m.nakshatra - 1]}</Text> : null}
        </Text>
      ))}
      {s.purpose ? (
        <Text className="mt-1 text-[14px] text-sandalwood">
          <Text className="text-sandalwood-soft">{t.priest.sankalpamPurpose}: </Text>
          {s.purpose}
        </Text>
      ) : null}
    </View>
  );
}

/**
 * The devotee's sankalpam details (gotra, names with birth stars, purpose): editable until the
 * pooja starts. A new booking starts from the last booking's details, or the devotee's own name and star.
 */
export function SankalpamCard({ bookingId, status }: { bookingId: string; status: BookingStatus }) {
  const { t, locale } = useI18n();
  const tr = t.tracker;
  const { session, profile } = useAuth();
  const stars = PANCHANG_NAMES[locale].nakshatra;
  const editable = EDITABLE.includes(status);
  const [saved, setSaved] = useState<BookingSankalpam | null | undefined>(undefined);
  const [draft, setDraft] = useState<Draft | null>(null);
  const [prefilled, setPrefilled] = useState(false);
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);

  useEffect(() => {
    let live = true;
    fetchSankalpam(bookingId)
      .then((s) => {
        if (live) setSaved(s);
      })
      .catch(() => {
        if (live) setSaved(null);
      });
    return () => {
      live = false;
    };
  }, [bookingId]);

  const startEditing = async () => {
    setError(null);
    setDone(false);
    if (saved) {
      setDraft(toDraft(saved));
      setPrefilled(false);
    } else {
      const last = session?.user.id ? await lastSankalpam(session.user.id, bookingId).catch(() => null) : null;
      if (last) {
        setDraft(toDraft(last));
        setPrefilled(true);
      } else {
        setDraft({ gotra: '', members: [{ name: profile?.full_name ?? '', nakshatra: profile?.janma_nakshatra ? String(profile.janma_nakshatra) : '' }], purpose: '' });
        setPrefilled(false);
      }
    }
    setOpen(true);
  };

  if (saved === undefined) return null;
  if (!editable && isEmpty(saved)) return null;

  const setMember = (i: number, patch: Partial<Draft['members'][number]>) =>
    draft && setDraft({ ...draft, members: draft.members.map((m, j) => (j === i ? { ...m, ...patch } : m)) });

  const save = async () => {
    if (!draft) return;
    setBusy(true);
    setError(null);
    try {
      const members = draft.members.filter((m) => m.name.trim()).map((m) => ({ name: m.name.trim(), nakshatra: m.nakshatra ? Number(m.nakshatra) : null }));
      const row = await saveSankalpam(bookingId, draft.gotra, members, draft.purpose);
      haptic.success();
      setSaved(row);
      setOpen(false);
      setDone(true);
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setBusy(false);
    }
  };

  const starOptions = [{ value: '', label: tr.sankalpamStarNone }, ...stars.map((s, k) => ({ value: String(k + 1), label: s }))];

  return (
    <Card className="mb-4">
      <View className="mb-1 flex-row items-center">
        <ScrollText size={18} color={colors.saffron} />
        <Overline className="ml-2">{tr.sankalpamTitle}</Overline>
      </View>
      <Caption className="mb-3">{tr.sankalpamHint}</Caption>
      {saved && !isEmpty(saved) ? <SankalpamView s={saved} /> : <Caption className="mb-1">{tr.sankalpamEmpty}</Caption>}
      {done ? (
        <View className="mt-3">
          <Banner tone="success">
            <BannerText tone="success">{tr.sankalpamSaved}</BannerText>
          </Banner>
        </View>
      ) : null}
      {editable ? (
        <Button
          title={saved && !isEmpty(saved) ? tr.sankalpamEdit : tr.sankalpamTitle}
          variant="outline"
          size="sm"
          className="mt-3"
          onPress={() => void startEditing()}
        />
      ) : null}

      <Sheet visible={open} onClose={() => setOpen(false)} title={tr.sankalpamTitle}>
        {draft ? (
          <View>
            {prefilled ? (
              <View className="mb-3 rounded-xl bg-sand px-3 py-2">
                <Caption>{tr.sankalpamPrefilled}</Caption>
              </View>
            ) : null}
            <Field label={tr.sankalpamGotra} placeholder={tr.sankalpamGotraPlaceholder} value={draft.gotra} onChangeText={(v) => setDraft({ ...draft, gotra: v })} maxLength={80} />
            <Text className="mb-2 font-body-semibold text-[13px] text-sandalwood">{tr.sankalpamPeople}</Text>
            {draft.members.map((m, i) => (
              <View key={i} className="mb-3 rounded-xl border border-line bg-white/60 p-3">
                <View className="flex-row items-start">
                  <View className="flex-1">
                    <Field label={tr.sankalpamName} value={m.name} onChangeText={(v) => setMember(i, { name: v })} maxLength={80} />
                  </View>
                  {draft.members.length > 1 ? (
                    <Pressable
                      accessibilityRole="button"
                      accessibilityLabel={`${tr.sankalpamRemove}: ${m.name || i + 1}`}
                      hitSlop={8}
                      className="ml-2 mt-8"
                      onPress={() => setDraft({ ...draft, members: draft.members.filter((_, j) => j !== i) })}>
                      <X size={20} color={colors.danger} />
                    </Pressable>
                  ) : null}
                </View>
                <Dropdown label={tr.sankalpamStar} value={m.nakshatra} onChange={(v) => setMember(i, { nakshatra: v })} options={starOptions} />
              </View>
            ))}
            {draft.members.length < MAX_PEOPLE ? (
              <Pressable
                accessibilityRole="button"
                className="mb-4 flex-row items-center self-start py-1"
                onPress={() => setDraft({ ...draft, members: [...draft.members, { name: '', nakshatra: '' }] })}>
                <Plus size={18} color={colors.saffron} />
                <Text className="ml-1.5 font-body-bold text-[14px] text-saffron">{tr.sankalpamAdd}</Text>
              </Pressable>
            ) : null}
            <Field
              label={tr.sankalpamPurpose}
              placeholder={tr.sankalpamPurposePlaceholder}
              value={draft.purpose}
              onChangeText={(v) => setDraft({ ...draft, purpose: v })}
              maxLength={300}
            />
            {error ? (
              <Banner tone="error">
                <BannerText tone="error">{error}</BannerText>
              </Banner>
            ) : null}
            <Button title={tr.sankalpamSave} loading={busy} onPress={() => void save()} className="mt-2" />
          </View>
        ) : (
          <InlineLoader />
        )}
      </Sheet>
    </Card>
  );
}

/** The Pandit's view of the devotee's sankalpam details (readable once he has accepted). */
export function SankalpamPanel({ bookingId, refreshKey }: { bookingId: string; refreshKey?: string }) {
  const { t } = useI18n();
  const P = t.priest;
  const [s, setS] = useState<BookingSankalpam | null | undefined>(undefined);

  useEffect(() => {
    let live = true;
    fetchSankalpam(bookingId)
      .then((row) => {
        if (live) setS(row);
      })
      .catch(() => {
        if (live) setS(null);
      });
    return () => {
      live = false;
    };
  }, [bookingId, refreshKey]);

  if (s === undefined) return null;
  return (
    <Card className="mb-4">
      <View className="mb-2 flex-row items-center">
        <ScrollText size={18} color={colors.saffron} />
        <Overline className="ml-2">{P.sankalpamTitle}</Overline>
      </View>
      {s && !isEmpty(s) ? <SankalpamView s={s} /> : <Caption>{P.sankalpamNone}</Caption>}
    </Card>
  );
}
