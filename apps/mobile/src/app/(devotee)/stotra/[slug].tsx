import { defaultStotraScript, STOTRA_CATEGORY_LABELS, STOTRA_SCRIPT_LABELS, stotraMeaning, stotraScripts, stotraTitle, type StotraScript } from '@yagnika/shared';
import * as Clipboard from 'expo-clipboard';
import { useLocalSearchParams } from 'expo-router';
import { AArrowDown, AArrowUp, BadgeCheck, BookOpenText, Check, Copy, Heart, Info } from 'lucide-react-native';
import { useState } from 'react';
import { Linking, Pressable, View } from 'react-native';

import { ChantPlayer } from '@/components/bhakti/ChantPlayer';
import { TempleArchCard } from '@/components/brand/TempleArch';
import { Text } from '@/components/ui/AppText';
import { Card, Chip } from '@/components/ui/Card';
import { AppHeader, Screen } from '@/components/ui/Screen';
import { Banner, BannerText, EmptyState, ErrorView, LoadingView } from '@/components/ui/States';
import { Overline } from '@/components/ui/Text';
import { useAsync } from '@/hooks/useAsync';
import { useChant } from '@/hooks/useChant';
import { useStotraPrefs } from '@/hooks/useStotraPrefs';
import { fetchStotra } from '@/lib/api';
import { haptic } from '@/lib/haptics';
import { colors } from '@/lib/theme';
import { useI18n } from '@/providers/I18nProvider';

export default function StotraReaderScreen() {
  const { slug } = useLocalSearchParams<{ slug: string }>();
  const { t, locale } = useI18n();
  const s = t.stotras;
  const q = useAsync(() => fetchStotra(slug), [slug], !!slug);
  const header = <AppHeader title={q.data ? stotraTitle(q.data, locale) : s.title} fallback="/bhakti" />;

  if (q.loading) return <Screen header={header}>{<LoadingView />}</Screen>;
  if (q.error) return <Screen header={header}>{<ErrorView message={q.error} onRetry={() => void q.reload()} />}</Screen>;
  if (!q.data) return <Screen header={header}>{<EmptyState icon={BookOpenText} title={s.noResults} />}</Screen>;
  return (
    <Screen header={header}>
      <Reader key={q.data.id} stotra={q.data} />
    </Screen>
  );
}

function Reader({ stotra }: { stotra: NonNullable<Awaited<ReturnType<typeof fetchStotra>>> }) {
  const { t, locale, fmt } = useI18n();
  const s = t.stotras;
  const scripts = stotraScripts(stotra);
  const [script, setScript] = useState<StotraScript>(() => defaultStotraScript(stotra, locale));
  const { favourites, toggleFavourite, textSize, sizeIndex, changeSize } = useStotraPrefs();
  const [copied, setCopied] = useState(false);
  const fav = favourites.has(stotra.slug);
  const text = stotra[`text_${script}`] ?? '';
  const chant = useChant(text, script, stotra.category);
  const current = chant.state.line;
  const meaning = stotraMeaning(stotra, locale);
  const title = stotraTitle(stotra, locale);

  async function copy() {
    try {
      await Clipboard.setStringAsync(text);
      haptic.success();
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // clipboard unavailable
    }
  }

  const tool = (label: string, onPress: () => void, icon: React.ReactNode, disabled = false) => (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled }}
      disabled={disabled}
      hitSlop={6}
      onPress={() => {
        haptic.tap();
        onPress();
      }}
      className="h-10 w-10 items-center justify-center rounded-full border border-line bg-white"
      style={{ opacity: disabled ? 0.4 : 1 }}>
      {icon}
    </Pressable>
  );

  return (
    <View>
      <View className="mb-3 items-center">
        <Overline className="text-center">
          {STOTRA_CATEGORY_LABELS[stotra.category][locale]}
          {stotra.deity ? ` · ${stotra.deity}` : ''}
        </Overline>
        <Text className="mt-1 text-center font-heading text-[22px] leading-8 text-sandalwood" accessibilityRole="header">
          {title}
        </Text>
        {title !== stotra.title ? <Text className="text-center font-body text-sm text-sandalwood-soft">{stotra.title}</Text> : null}
      </View>

      <View className="mb-3 flex-row items-center justify-between">
        <View className="flex-1 flex-row flex-wrap">
          {scripts.length > 1
            ? scripts.map((k) => <Chip key={k} label={STOTRA_SCRIPT_LABELS[k]} selected={script === k} onPress={() => setScript(k)} className="mb-0" />)
            : null}
        </View>
        <View className="flex-row gap-1.5">
          {tool(s.smaller, () => changeSize(-1), <AArrowDown size={18} color={colors.sandalwood} />, sizeIndex === 0)}
          {tool(s.larger, () => changeSize(1), <AArrowUp size={18} color={colors.sandalwood} />)}
          {tool(copied ? s.copied : s.copy, () => void copy(), copied ? <Check size={17} color={colors.success} /> : <Copy size={17} color={colors.sandalwood} />)}
          {tool(fav ? s.unfavourite : s.favourite, () => toggleFavourite(stotra.slug), <Heart size={17} color={fav ? colors.vermilion : colors.sandalwood} fill={fav ? colors.vermilion : 'transparent'} />)}
        </View>
      </View>

      {stotra.reviewed ? (
        <View className="mb-3 flex-row items-center gap-1.5">
          <BadgeCheck size={16} color={colors.success} />
          <Text className="font-body-semibold text-[13px] text-success">{s.verified}</Text>
        </View>
      ) : (
        <Banner tone="warn">
          <Text className="font-body-bold text-[13px] text-sandalwood">{s.pendingReview}</Text>
          <BannerText tone="warn">{s.pendingReviewNote}</BannerText>
        </Banner>
      )}

      <ChantPlayer chant={chant} script={script} />

      <TempleArchCard>
        <View className="gap-5 py-2">
          {chant.verses.map((lines, i) => (
            <View key={i}>
              {lines.map((l) => (
                <Text
                  key={l.index}
                  selectable
                  className={l.index === current ? 'rounded-lg bg-saffron/15 text-center font-body-semibold text-saffron' : 'text-center font-body-medium text-sandalwood'}
                  style={{ fontSize: textSize, lineHeight: Math.round(textSize * 1.85) }}>
                  {l.text}
                </Text>
              ))}
            </View>
          ))}
        </View>
      </TempleArchCard>

      {meaning ? (
        <Card tone="sand" className="mt-4">
          <View className="mb-1.5 flex-row items-center gap-1.5">
            <Info size={15} color={colors.goldDeep} />
            <Text className="font-heading text-base text-sandalwood">{s.meaning}</Text>
          </View>
          <Text className="font-body text-[15px] leading-6 text-ink">{meaning}</Text>
        </Card>
      ) : null}

      {stotra.source ? (
        <Pressable
          accessibilityRole={stotra.source_url ? 'link' : undefined}
          disabled={!stotra.source_url}
          onPress={() => stotra.source_url && void Linking.openURL(stotra.source_url)}
          className="mt-4 px-1">
          <Text className={`font-body text-xs text-muted ${stotra.source_url ? 'underline' : ''}`}>
            {fmt(s.sourceNote, { source: stotra.source, license: stotra.source_license ?? '' })}
          </Text>
        </Pressable>
      ) : null}
    </View>
  );
}
