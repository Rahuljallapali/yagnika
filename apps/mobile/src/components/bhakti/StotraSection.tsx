import { STOTRA_CATEGORIES, STOTRA_CATEGORY_LABELS, stotraTitle, type StotraCategory } from '@yagnika/shared';
import { router } from 'expo-router';
import { BadgeCheck, BookOpenText, ChevronRight, CircleDot, Heart, Search, X } from 'lucide-react-native';
import { useMemo, useState } from 'react';
import { Pressable, ScrollView, TextInput, View } from 'react-native';

import { Text } from '@/components/ui/AppText';
import { Chip } from '@/components/ui/Card';
import { useInputFont } from '@/components/ui/Field';
import { EmptyState, ErrorView, LoadingView } from '@/components/ui/States';
import { Caption } from '@/components/ui/Text';
import { useAsync } from '@/hooks/useAsync';
import { useStotraPrefs } from '@/hooks/useStotraPrefs';
import { fetchStotraList } from '@/lib/api';
import { haptic } from '@/lib/haptics';
import { cardShadow, colors } from '@/lib/theme';
import { useI18n } from '@/providers/I18nProvider';

type Filter = StotraCategory | 'ALL' | 'FAV';

/** Stotra library: search, category chips, favourites. */
export function StotraSection() {
  const { t, locale } = useI18n();
  const s = t.stotras;
  const inputFont = useInputFont();
  const list = useAsync(fetchStotraList, []);
  const { favourites } = useStotraPrefs();
  const [filter, setFilter] = useState<Filter>('ALL');
  const [query, setQuery] = useState('');

  const items = useMemo(() => list.data ?? [], [list.data]);
  const categories = useMemo(() => STOTRA_CATEGORIES.filter((c) => items.some((i) => i.category === c)), [items]);
  const shown = useMemo(() => {
    const q = query.trim().toLowerCase();
    return items.filter((i) => {
      if (filter === 'FAV' ? !favourites.has(i.slug) : filter !== 'ALL' && i.category !== filter) return false;
      return !q || [i.title, i.titles?.te, i.titles?.hi, i.deity].some((v) => v?.toLowerCase().includes(q));
    });
  }, [items, filter, query, favourites]);

  if (list.loading) return <LoadingView />;
  if (list.error) return <ErrorView message={list.error} onRetry={() => void list.reload()} />;
  if (items.length === 0) return <EmptyState icon={BookOpenText} title={s.empty} />;

  return (
    <View>
      <View className="mb-3 flex-row items-center rounded-full border border-line bg-white px-3.5">
        <Search size={17} color={colors.muted} />
        <TextInput
          value={query}
          onChangeText={setQuery}
          placeholder={s.searchPlaceholder}
          placeholderTextColor={colors.muted}
          accessibilityLabel={s.search}
          returnKeyType="search"
          className="ml-2 flex-1 py-2.5 text-[15px] text-ink"
          style={{ fontFamily: inputFont }}
        />
        {query ? (
          <Pressable onPress={() => setQuery('')} accessibilityRole="button" accessibilityLabel={t.app.clearSearch} hitSlop={10}>
            <X size={17} color={colors.muted} />
          </Pressable>
        ) : null}
      </View>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} className="mb-2" keyboardShouldPersistTaps="handled">
        <Chip label={s.all} selected={filter === 'ALL'} onPress={() => setFilter('ALL')} />
        {categories.map((c) => (
          <Chip key={c} label={STOTRA_CATEGORY_LABELS[c][locale]} selected={filter === c} onPress={() => setFilter(c)} />
        ))}
        <Chip label={`♥ ${s.favourites}`} selected={filter === 'FAV'} onPress={() => setFilter('FAV')} />
      </ScrollView>

      {shown.length === 0 ? (
        <Caption className="py-8 text-center text-[13px]">{filter === 'FAV' && !query ? s.noFavourites : s.noResults}</Caption>
      ) : (
        shown.map((i) => {
          const title = stotraTitle(i, locale);
          return (
            <Pressable
              key={i.id}
              accessibilityRole="button"
              onPress={() => {
                haptic.tap();
                router.push({ pathname: '/stotra/[slug]', params: { slug: i.slug } });
              }}
              className="mb-2.5 flex-row items-center rounded-2xl border border-line bg-white px-3.5 py-3 active:opacity-80"
              style={cardShadow}>
              <View className="mr-3 h-9 w-9 items-center justify-center rounded-full bg-sand">
                <BookOpenText size={17} color={colors.goldDeep} />
              </View>
              <View className="flex-1">
                <Text className="font-body-bold text-[15px] text-sandalwood">{title}</Text>
                {title !== i.title ? <Text className="font-body text-xs text-sandalwood-soft">{i.title}</Text> : null}
                <View className="mt-0.5 flex-row flex-wrap items-center gap-x-2">
                  <Text className="font-body text-[11px] text-muted">{STOTRA_CATEGORY_LABELS[i.category][locale]}</Text>
                  {i.reviewed ? (
                    <View className="flex-row items-center gap-0.5">
                      <BadgeCheck size={12} color={colors.success} />
                      <Text className="font-body-semibold text-[11px] text-success">{s.verified}</Text>
                    </View>
                  ) : null}
                </View>
              </View>
              {favourites.has(i.slug) ? <Heart size={16} color={colors.vermilion} fill={colors.vermilion} style={{ marginRight: 4 }} /> : null}
              <ChevronRight size={18} color={colors.saffron} />
            </Pressable>
          );
        })
      )}
    </View>
  );
}

/** "Japa counter" entry at the top of the Stotras section. */
export function JapaLink() {
  const { t } = useI18n();
  return (
    <Pressable
      accessibilityRole="button"
      onPress={() => {
        haptic.tap();
        router.push('/japa');
      }}
      className="mb-4 flex-row items-center gap-3 rounded-2xl border border-gold/60 bg-white px-4 py-3 active:opacity-80"
      style={cardShadow}>
      <View className="h-11 w-11 items-center justify-center rounded-full bg-sand">
        <CircleDot size={22} color={colors.saffronDark} />
      </View>
      <View className="flex-1">
        <Text className="font-body-bold text-[15px] text-sandalwood">{t.japa.title}</Text>
        <Caption className="text-[12px]">{t.japa.openText}</Caption>
      </View>
      <ChevronRight size={18} color={colors.muted} />
    </Pressable>
  );
}
