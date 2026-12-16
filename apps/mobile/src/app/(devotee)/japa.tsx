import {
  JAPA_BEADS,
  JAPA_MANTRAS,
  japaMantra,
  japaMantraText,
  japaReset,
  japaSetBeads,
  japaSetMantra,
  japaStreak,
  japaToday,
  japaUndo,
  malaLayout,
  todayIST,
  type JapaState,
} from '@yagnika/shared';
import { activateKeepAwakeAsync, deactivateKeepAwake } from 'expo-keep-awake';
import { Bell, BellOff, RotateCcw, Undo2, Vibrate, VibrateOff } from 'lucide-react-native';
import { useEffect } from 'react';
import { Alert, Pressable, useWindowDimensions, View } from 'react-native';
import Svg, { Circle, Path } from 'react-native-svg';

import { Text } from '@/components/ui/AppText';
import { Button } from '@/components/ui/Button';
import { Card, Chip } from '@/components/ui/Card';
import { AppHeader, Screen } from '@/components/ui/Screen';
import { Caption, Overline } from '@/components/ui/Text';
import { countBead, setJapa, useJapa } from '@/hooks/useJapa';
import { colors } from '@/lib/theme';
import { useI18n } from '@/providers/I18nProvider';

const KEEP_AWAKE_TAG = 'yagnika-japa';

function Mala({ s, size }: { s: JapaState; size: number }) {
  const m = malaLayout(s.beads, size);
  return (
    <Svg width={size} height={size} style={{ position: 'absolute' }}>
      <Circle cx={m.center} cy={m.center} r={m.radius} fill="none" stroke={colors.gold} strokeOpacity={0.45} strokeWidth={1.2} />
      {m.beads.map((b, i) => {
        const done = i < s.count;
        const next = i === s.count;
        return (
          <Circle
            key={i}
            cx={b.x}
            cy={b.y}
            r={next ? m.bead * 1.25 : m.bead}
            fill={done ? '#8B3A1A' : '#F3E3C3'}
            stroke={next ? colors.saffron : done ? '#5C2410' : colors.gold}
            strokeWidth={next ? 2 : 0.8}
          />
        );
      })}
      <Circle cx={m.meru.x} cy={m.meru.y} r={m.meru.r} fill={colors.gold} stroke={colors.goldDeep} strokeWidth={1.2} />
      <Path
        d={`M ${m.meru.x} ${m.meru.y + m.meru.r} l -4 12 m 4 -12 l 0 13 m 0 -13 l 4 12`}
        stroke={colors.vermilion}
        strokeWidth={1.6}
        strokeLinecap="round"
      />
    </Svg>
  );
}

/** Japa counter: one tap per repetition on a 108-bead mala, with a bell at each completed mala. */
export default function JapaScreen() {
  const { t, locale, fmt } = useI18n();
  const j = t.japa;
  const s = useJapa();
  const { width } = useWindowDimensions();
  const size = Math.min(width - 36, 380);
  const today = todayIST();
  const mantra = japaMantra(s.mantra);
  const script = japaMantraText(mantra, locale);
  const shown = locale === 'en' && mantra.en ? mantra.en : script;
  const justFinished = s.count === 0 && s.malas > 0;
  const empty = s.count === 0 && s.malas === 0;

  // keep the screen on while counting
  useEffect(() => {
    void activateKeepAwakeAsync(KEEP_AWAKE_TAG).catch(() => undefined);
    return () => {
      void deactivateKeepAwake(KEEP_AWAKE_TAG).catch(() => undefined);
    };
  }, []);

  const confirmReset = () =>
    Alert.alert(j.reset, j.resetConfirm, [
      { text: t.common.cancel, style: 'cancel' },
      { text: j.reset, onPress: () => setJapa(japaReset(s)) },
    ]);

  return (
    <Screen header={<AppHeader title={j.title} subtitle={j.openText} fallback="/bhakti" />}>
      <View className="items-center">
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`${j.tap} — ${fmt(j.countLabel, { count: s.count, beads: s.beads })}`}
          onPress={countBead}
          style={({ pressed }) => ({ width: size, height: size, transform: [{ scale: pressed ? 0.985 : 1 }] })}>
          <Mala s={s} size={size} />
          <View
            className="absolute items-center justify-center rounded-full border border-gold/40 bg-white px-4"
            style={{ left: size * 0.19, top: size * 0.19, width: size * 0.62, height: size * 0.62 }}>
            <Text className="font-body-bold text-[64px] leading-[72px] text-sandalwood">{s.count}</Text>
            <Text className="font-body-semibold text-[13px] text-muted">/ {s.beads}</Text>
            <Text numberOfLines={3} className={`mt-2 text-center font-body-semibold text-vermilion ${shown.length > 40 ? 'text-[11px]' : 'text-[15px]'}`}>
              {shown || j.tap}
            </Text>
          </View>
        </Pressable>
        <Caption className="mt-3 text-center">{j.tap}</Caption>
        <Text accessibilityLiveRegion="polite" className="mt-1 h-6 font-body-bold text-[15px] text-vermilion">
          {justFinished ? `🪔 ${fmt(j.roundDone, { n: s.malas })}` : ''}
        </Text>
        <View className="mt-2 flex-row gap-2">
          <Button title={j.undo} icon={Undo2} variant="outline" size="sm" block={false} disabled={empty} onPress={() => setJapa(japaUndo(s, today))} />
          <Button title={j.reset} icon={RotateCcw} variant="ghost" size="sm" block={false} disabled={empty} onPress={confirmReset} />
        </View>
      </View>

      <View className="mt-5 flex-row gap-2">
        {[
          [j.malasLabel, s.malas],
          [j.today, japaToday(s, today)],
          [j.daysInRow, japaStreak(s.log, today)],
        ].map(([label, value]) => (
          <View key={String(label)} className="flex-1 items-center rounded-2xl border border-line bg-white px-2 py-3">
            <Text className="font-body-bold text-[22px] text-sandalwood">{value}</Text>
            <Text className="text-center text-[11px] leading-[14px] text-muted">{label}</Text>
          </View>
        ))}
      </View>

      <Card className="mt-5">
        <Overline>{j.mantra}</Overline>
        <View className="mt-2 flex-row flex-wrap">
          {JAPA_MANTRAS.map((m) => (
            <Chip key={m.id} label={m.name[locale]} selected={m.id === s.mantra} onPress={() => setJapa(japaSetMantra(s, m.id))} />
          ))}
        </View>
        {script ? (
          <View className="mt-1 rounded-xl bg-sand px-3 py-2">
            <Text className="text-center font-body-semibold text-[15px] leading-[24px] text-vermilion">{script}</Text>
            {locale !== 'te' && mantra.en ? <Text className="mt-1 text-center text-[13px] text-sandalwood-soft">{mantra.en}</Text> : null}
          </View>
        ) : (
          <Caption>{j.anyHint}</Caption>
        )}

        <Overline className="mt-4">{j.beads}</Overline>
        <View className="mt-2 flex-row flex-wrap">
          {JAPA_BEADS.map((b) => (
            <Chip key={b} label={String(b)} selected={b === s.beads} onPress={() => setJapa(japaSetBeads(s, b))} />
          ))}
        </View>

        <View className="mt-2 flex-row flex-wrap">
          <Chip
            label={j.sound}
            selected={s.sound}
            icon={s.sound ? <Bell size={14} color={colors.white} /> : <BellOff size={14} color={colors.sandalwood} />}
            onPress={() => setJapa({ ...s, sound: !s.sound })}
          />
          <Chip
            label={j.vibrate}
            selected={s.vibrate}
            icon={s.vibrate ? <Vibrate size={14} color={colors.white} /> : <VibrateOff size={14} color={colors.sandalwood} />}
            onPress={() => setJapa({ ...s, vibrate: !s.vibrate })}
          />
        </View>
        <Caption className="mt-1">{j.saved}</Caption>
      </Card>
    </Screen>
  );
}
