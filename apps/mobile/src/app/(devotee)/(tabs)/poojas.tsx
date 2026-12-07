import { formatINR } from '@yagnika/shared';
import { useLocalSearchParams } from 'expo-router';
import { Search, SlidersHorizontal, X } from 'lucide-react-native';
import { useEffect, useMemo, useState } from 'react';
import { Pressable, Text, TextInput, View } from 'react-native';

import { PoojaCard } from '@/components/PoojaCard';
import { Chip } from '@/components/ui/Card';
import { AppHeader, Screen } from '@/components/ui/Screen';
import { EmptyState, ErrorView, LoadingView } from '@/components/ui/States';
import { Caption, Overline } from '@/components/ui/Text';
import { useCatalog } from '@/hooks/useCatalog';
import { haptic } from '@/lib/haptics';
import { colors, fontFamily } from '@/lib/theme';

type Duration = 'short' | 'medium' | 'long';
type Price = 'low' | 'mid' | 'high';

const DURATIONS: { value: Duration; label: string; test: (m: number) => boolean }[] = [
  { value: 'short', label: 'Up to 2 hrs', test: (m) => m <= 120 },
  { value: 'medium', label: '2 – 3 hrs', test: (m) => m > 120 && m < 180 },
  { value: 'long', label: '3 hrs +', test: (m) => m >= 180 },
];

const PRICES: { value: Price; label: string; test: (n: number) => boolean }[] = [
  { value: 'low', label: `Under ${formatINR(4000)}`, test: (n) => n < 4000 },
  { value: 'mid', label: `${formatINR(4000)} – ${formatINR(5500)}`, test: (n) => n >= 4000 && n <= 5500 },
  { value: 'high', label: `Above ${formatINR(5500)}`, test: (n) => n > 5500 },
];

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

  const deities = useMemo(() => [...new Set((data?.poojas ?? []).map((p) => p.deity))].sort(), [data]);
  const occasions = useMemo(() => [...new Set((data?.poojas ?? []).flatMap((p) => p.occasions))].sort(), [data]);

  const results = useMemo(() => {
    const q = query.trim().toLowerCase();
    return (data?.poojas ?? []).filter((p) => {
      if (category && p.pooja_categories?.slug !== category) return false;
      if (deity && p.deity !== deity) return false;
      if (occasion && !p.occasions.includes(occasion)) return false;
      if (duration && !DURATIONS.find((d) => d.value === duration)!.test(p.duration_minutes)) return false;
      if (price && !PRICES.find((x) => x.value === price)!.test(p.base_dakshina)) return false;
      if (!q) return true;
      return [p.name, p.name_sanskrit ?? '', p.deity, p.short_description, ...p.occasions].some((s) => s.toLowerCase().includes(q));
    });
  }, [data, query, category, deity, occasion, duration, price]);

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
    <Screen inTabs header={<AppHeader title="Poojas" subtitle="Vedic rituals performed at your home" back={false} logo />} refreshing={refreshing} onRefresh={() => void reload()}>
      <View className="mb-3 flex-row items-center gap-2">
        <View className="h-12 flex-1 flex-row items-center rounded-full border border-line bg-white px-4">
          <Search size={18} color={colors.muted} />
          <TextInput
            value={query}
            onChangeText={setQuery}
            placeholder="Search Griha Pravesh, Shiva, Purnima…"
            placeholderTextColor={colors.muted}
            returnKeyType="search"
            style={{ flex: 1, marginLeft: 8, fontFamily: fontFamily.body, fontSize: 15, color: colors.ink }}
          />
          {query ? (
            <Pressable onPress={() => setQuery('')} hitSlop={8} accessibilityLabel="Clear search">
              <X size={16} color={colors.muted} />
            </Pressable>
          ) : null}
        </View>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Filters"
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
          <Chip label="All" selected={!category} onPress={() => setCategory(null)} />
          {data.categories.map((c) => (
            <Chip key={c.id} label={c.name} selected={category === c.slug} onPress={() => setCategory(category === c.slug ? null : c.slug)} />
          ))}
        </View>
      ) : null}

      {showFilters && data ? (
        <View className="mb-3 rounded-2xl border border-line bg-sand p-3.5">
          <FilterGroup title="Deity" options={deities.map((d) => ({ value: d, label: d }))} value={deity} onChange={setDeity} />
          <FilterGroup title="Occasion" options={occasions.map((o) => ({ value: o, label: o }))} value={occasion} onChange={setOccasion} />
          <FilterGroup title="Duration" options={DURATIONS} value={duration} onChange={setDuration} />
          <FilterGroup title="Dakshina" options={PRICES} value={price} onChange={setPrice} />
          {activeCount ? (
            <Pressable onPress={clearAll} className="mt-1 self-start">
              <Text className="font-body-bold text-[13px] text-vermilion">Clear all filters</Text>
            </Pressable>
          ) : null}
        </View>
      ) : null}

      {loading ? (
        <LoadingView />
      ) : error ? (
        <ErrorView message={error} onRetry={() => void reload()} />
      ) : results.length === 0 ? (
        <EmptyState icon={Search} title="No poojas match" body="Try a different search or clear some filters." />
      ) : (
        <>
          <Caption className="mb-3">
            {results.length} {results.length === 1 ? 'pooja' : 'poojas'}
          </Caption>
          {results.map((p) => (
            <PoojaCard key={p.id} pooja={p} category={p.pooja_categories?.name} />
          ))}
        </>
      )}
    </Screen>
  );
}
