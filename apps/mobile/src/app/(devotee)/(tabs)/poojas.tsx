import { formatINR, localized } from '@yagnika/shared';
import { useLocalSearchParams } from 'expo-router';
import { Search, SlidersHorizontal, X } from 'lucide-react-native';
import { useEffect, useMemo, useState } from 'react';
import { Pressable, TextInput, View } from 'react-native';

import { Helpline } from '@/components/Helpline';
import { PoojaCard } from '@/components/PoojaCard';
import { Text } from '@/components/ui/AppText';
import { Chip } from '@/components/ui/Card';
import { useInputFont } from '@/components/ui/Field';
import { AppHeader, Screen } from '@/components/ui/Screen';
import { EmptyState, ErrorView, LoadingView } from '@/components/ui/States';
import { Caption, Overline } from '@/components/ui/Text';
import { useCatalog } from '@/hooks/useCatalog';
import { haptic } from '@/lib/haptics';
import { colors } from '@/lib/theme';
import { useI18n } from '@/providers/I18nProvider';

type Duration = 'short' | 'medium' | 'long';
type Price = 'low' | 'mid' | 'high';

const DURATION_TEST: Record<Duration, (m: number) => boolean> = {
  short: (m) => m <= 120,
  medium: (m) => m > 120 && m < 180,
  long: (m) => m >= 180,
};
const PRICE_TEST: Record<Price, (n: number) => boolean> = {
  low: (n) => n < 4000,
  mid: (n) => n >= 4000 && n <= 5500,
  high: (n) => n > 5500,
};

function FilterGroup<T extends string>({
  title,
  options,
  value,
  onChange,
}: {
  title: string;
  options: { value: T; label: string }[];
  value: T | null;
  onChange: (v: T | null) => void;
}) {
  return (
    <View className="mb-2">
      <Overline className="mb-1.5 text-[10px] text-sandalwood-soft">{title}</Overline>
      <View className="flex-row flex-wrap">
        {options.map((o) => (
          <Chip key={o.value} label={o.label} selected={value === o.value} onPress={() => onChange(value === o.value ? null : o.value)} />
        ))}
      </View>
    </View>
  );
}

export default function PoojaCatalog() {
  const { t, fmt, locale } = useI18n();
  const inputFont = useInputFont();
  const params = useLocalSearchParams<{ category?: string }>();
  const { data, error, loading, refreshing, reload } = useCatalog();
  const [query, setQuery] = useState('');
  const [showFilters, setShowFilters] = useState(false);
  const [category, setCategory] = useState<string | null>(params.category ?? null);
  const [deity, setDeity] = useState<string | null>(null);
  const [occasion, setOccasion] = useState<string | null>(null);
  const [duration, setDuration] = useState<Duration | null>(null);
  const [price, setPrice] = useState<Price | null>(null);

  useEffect(() => {
    if (params.category) setCategory(params.category);
  }, [params.category]);

  const poojas = useMemo(() => data?.poojas ?? [], [data]);
  // Filters keep the English value as the key and show the localised label.
  const deities = useMemo(() => {
    const m = new Map<string, string>();
    for (const p of poojas) m.set(p.deity, localized(p, 'deity', locale));
    return [...m.entries()].sort((a, b) => a[1].localeCompare(b[1])).map(([value, label]) => ({ value, label }));
  }, [poojas, locale]);
  const occasions = useMemo(() => {
    const m = new Map<string, string>();
    for (const p of poojas) {
      const local = localized(p, 'occasions', locale) as string[];
      p.occasions.forEach((o, i) => m.set(o, local?.[i] ?? o));
    }
    return [...m.entries()].sort((a, b) => a[1].localeCompare(b[1])).map(([value, label]) => ({ value, label }));
  }, [poojas, locale]);

  const results = useMemo(() => {
    const q = query.trim().toLowerCase();
    return poojas.filter((p) => {
      if (category && p.pooja_categories?.slug !== category) return false;
      if (deity && p.deity !== deity) return false;
      if (occasion && !p.occasions.includes(occasion)) return false;
      if (duration && !DURATION_TEST[duration](p.duration_minutes)) return false;
      if (price && !PRICE_TEST[price](p.base_dakshina)) return false;
      if (!q) return true;
      const fields = [
        p.name,
        localized(p, 'name', locale),
        p.name_sanskrit ?? '',
        p.deity,
        localized(p, 'deity', locale),
        p.short_description,
        localized(p, 'short_description', locale),
        ...p.occasions,
        ...((localized(p, 'occasions', locale) as string[]) ?? []),
      ];
      return fields.some((s) => String(s).toLowerCase().includes(q));
    });
  }, [poojas, query, category, deity, occasion, duration, price, locale]);

  const activeCount = [category, deity, occasion, duration, price].filter(Boolean).length;
  const clearAll = () => {
    haptic.tap();
    setCategory(null);
    setDeity(null);
    setOccasion(null);
    setDuration(null);
    setPrice(null);
  };

  return (
    <Screen inTabs header={<AppHeader title={t.catalog.title} subtitle={t.catalogApp.subtitle} back={false} logo />} refreshing={refreshing} onRefresh={() => void reload()}>
      <View className="mb-3 flex-row items-center gap-2">
        <View className="h-12 flex-1 flex-row items-center rounded-full border border-line bg-white px-4">
          <Search size={18} color={colors.muted} />
          <TextInput
            value={query}
            onChangeText={setQuery}
            placeholder={t.catalog.searchPlaceholder}
            placeholderTextColor={colors.muted}
            returnKeyType="search"
            accessibilityLabel={t.catalog.search}
            style={{ flex: 1, marginLeft: 8, fontFamily: inputFont, fontSize: 15, color: colors.ink }}
          />
          {query ? (
            <Pressable onPress={() => setQuery('')} hitSlop={8} accessibilityLabel={t.app.clearSearch}>
              <X size={16} color={colors.muted} />
            </Pressable>
          ) : null}
        </View>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t.catalog.filters}
          onPress={() => {
            haptic.tap();
            setShowFilters((s) => !s);
          }}
          className="h-12 w-12 items-center justify-center rounded-full border"
          style={{ borderColor: activeCount ? colors.saffron : colors.line, backgroundColor: activeCount ? colors.saffron : colors.white }}>
          <SlidersHorizontal size={18} color={activeCount ? colors.white : colors.sandalwood} />
        </Pressable>
      </View>

      {data ? (
        <View className="mb-1 flex-row flex-wrap">
          <Chip label={t.catalog.all} selected={!category} onPress={() => setCategory(null)} />
          {data.categories.map((c) => (
            <Chip key={c.id} label={localized(c, 'name', locale)} selected={category === c.slug} onPress={() => setCategory(category === c.slug ? null : c.slug)} />
          ))}
        </View>
      ) : null}

      {showFilters && data ? (
        <View className="mb-3 rounded-2xl border border-line bg-sand p-3.5">
          <FilterGroup title={t.catalog.deity} options={deities} value={deity} onChange={setDeity} />
          <FilterGroup title={t.catalog.occasion} options={occasions} value={occasion} onChange={setOccasion} />
          <FilterGroup
            title={t.catalog.duration}
            options={[
              { value: 'short', label: t.catalog.short },
              { value: 'medium', label: t.catalog.medium },
              { value: 'long', label: t.catalog.long },
            ]}
            value={duration}
            onChange={setDuration}
          />
          <FilterGroup
            title={t.catalogApp.dakshina}
            options={[
              { value: 'low', label: fmt(t.catalogApp.under, { amount: formatINR(4000) }) },
              { value: 'mid', label: fmt(t.catalogApp.between, { from: formatINR(4000), to: formatINR(5500) }) },
              { value: 'high', label: fmt(t.catalogApp.above, { amount: formatINR(5500) }) },
            ]}
            value={price}
            onChange={setPrice}
          />
          {activeCount ? (
            <Pressable onPress={clearAll} className="mt-1 self-start">
              <Text className="font-body-bold text-[13px] text-vermilion">{t.catalog.clear}</Text>
            </Pressable>
          ) : null}
        </View>
      ) : null}

      {loading ? (
        <LoadingView />
      ) : error ? (
        <ErrorView message={error} onRetry={() => void reload()} />
      ) : results.length === 0 ? (
        <>
          <EmptyState icon={Search} title={t.catalog.noMatchTitle} body={t.catalog.noMatchText} />
          <Helpline settings={data?.settings} variant="block" />
        </>
      ) : (
        <>
          <Caption className="mb-3">{fmt(t.catalog.count, { shown: results.length, total: poojas.length })}</Caption>
          {results.map((p) => (
            <PoojaCard key={p.id} pooja={p} category={p.pooja_categories ? localized(p.pooja_categories, 'name', locale) : null} categorySlug={p.pooja_categories?.slug} />
          ))}
          <Helpline settings={data?.settings} variant="block" />
        </>
      )}
    </Screen>
  );
}
