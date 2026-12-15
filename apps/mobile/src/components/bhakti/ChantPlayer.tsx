import { CHANT_ROUNDS, type ChantSpeed, type StotraScript } from '@yagnika/shared';
import { Music, Pause, Play, Square, Volume2 } from 'lucide-react-native';
import { View } from 'react-native';

import { Text } from '@/components/ui/AppText';
import { Button } from '@/components/ui/Button';
import { Card, Chip } from '@/components/ui/Card';
import { Banner, BannerText } from '@/components/ui/States';
import type { Chant } from '@/hooks/useChant';
import { colors } from '@/lib/theme';
import { useI18n } from '@/providers/I18nProvider';

const SPEEDS: ChantSpeed[] = ['slow', 'normal'];

/** "Listen & chant along" controls above the text. */
export function ChantPlayer({ chant, script }: { chant: Chant; script: StotraScript }) {
  const { t, fmt } = useI18n();
  const s = t.stotras;
  const { state } = chant;
  const playing = state.status === 'playing';
  const active = state.status !== 'idle';
  const language = script === 'te' ? s.voiceTe : script === 'sa' ? s.voiceSa : s.voiceEn;

  return (
    <Card className="mb-4">
      <View className="mb-3 flex-row items-center justify-between">
        <View className="flex-row items-center gap-2">
          <Volume2 size={18} color={colors.saffron} />
          <Text className="font-heading text-base text-sandalwood" accessibilityRole="header">
            {s.listenTitle}
          </Text>
        </View>
        {active && state.rounds > 1 ? (
          <Text className="rounded-full bg-saffron/10 px-2.5 py-0.5 font-body-semibold text-xs text-saffron" accessibilityLiveRegion="polite">
            {fmt(s.round, { n: state.round, total: state.rounds })}
          </Text>
        ) : null}
      </View>

      <View className="flex-row gap-2">
        <Button
          className="flex-1"
          title={playing ? s.pause : state.status === 'paused' ? s.resume : s.listen}
          icon={playing ? Pause : Play}
          onPress={chant.toggle}
          disabled={!chant.canSpeak}
        />
        {active ? <Button block={false} variant="outline" title={s.stop} icon={Square} onPress={chant.stop} /> : null}
      </View>
      <Button className="mt-2" variant="ghost" size="sm" title={chant.droneOnly ? s.stopTanpura : s.tanpuraOnly} icon={Music} onPress={chant.toggleDroneOnly} />

      <Text className="mt-3 mb-1.5 font-body-semibold text-[13px] text-sandalwood">{s.repeat}</Text>
      <View className="flex-row flex-wrap">
        {CHANT_ROUNDS.map((n) => (
          <Chip key={n} label={`×${n}`} selected={chant.rounds === n} onPress={() => chant.setRounds(n)} />
        ))}
      </View>

      <View className="flex-row flex-wrap gap-x-5">
        <View>
          <Text className="mb-1.5 font-body-semibold text-[13px] text-sandalwood">{s.speed}</Text>
          <View className="flex-row flex-wrap">
            {SPEEDS.map((k) => (
              <Chip key={k} label={s[k]} selected={chant.speed === k} onPress={() => chant.setSpeed(k)} />
            ))}
          </View>
        </View>
        <View>
          <Text className="mb-1.5 font-body-semibold text-[13px] text-sandalwood">{s.music}</Text>
          <View className="flex-row flex-wrap">
            <Chip label={s.tanpura} selected={chant.tanpura} onPress={() => chant.setTanpura((v) => !v)} />
            <Chip label={s.bell} selected={chant.bell} onPress={() => chant.setBell((v) => !v)} />
          </View>
        </View>
      </View>

      {!chant.hasVoice ? (
        <Banner tone="warn">
          <BannerText tone="warn">{fmt(s.noVoice, { language })}</BannerText>
        </Banner>
      ) : state.error ? (
        <Banner tone="error">
          <BannerText tone="error">{s.voiceError}</BannerText>
        </Banner>
      ) : null}
      <Text className="font-body text-xs leading-5 text-sandalwood-soft">{s.voiceNote}</Text>
    </Card>
  );
}
