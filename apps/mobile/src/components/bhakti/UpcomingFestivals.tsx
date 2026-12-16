import { addDaysISO, daySymbols, FESTIVAL_NAMES, localized, poojasForDay, teluguCalendarDays, todayIST } from '@yagnika/shared';
import { router } from 'expo-router';
import { CalendarHeart, ChevronRight } from 'lucide-react-native';
import { useMemo } from 'react';
import { Pressable, View } from 'react-native';

import { SymbolIcon } from '@/components/bhakti/CalendarSymbol';
import { Text } from '@/components/ui/AppText';
import { Card } from '@/components/ui/Card';
import { Overline } from '@/components/ui/Text';
import { useAsync } from '@/hooks/useAsync';
import { formatDateL } from '@/i18n/format';
import { fetchPoojas } from '@/lib/api';
import { haptic } from '@/lib/haptics';
import { colors } from '@/lib/theme';
import { useI18n } from '@/providers/I18nProvider';

const HYDERABAD = { lat: 17.385, lng: 78.4867 };
const LOOK_AHEAD_DAYS = 120;
const SHOW = 5;

/** Home: the next few festivals with a "Book" button for the pooja done on each, and a link to the full year. */
export function UpcomingFestivals({ coords }: { coords: { lat: number; lng: number } | null }) {
  const { t, locale } = useI18n();
  const { lat, lng } = coords ?? HYDERABAD;
  const today = useMemo(() => todayIST(), []);
  const upcoming = useMemo(
    () => teluguCalendarDays(today, addDaysISO(today, LOOK_AHEAD_DAYS), lat, lng).filter((d) => d.iso >= today && d.festivals.length > 0).slice(0, SHOW),
    [today, lat, lng],
  );
  // Only offer poojas that are live in the catalogue (names in the reader's language).
  const catalog = useAsync(fetchPoojas, []);
  const names = useMemo(() => new Map((catalog.data ?? []).map((p) => [p.slug, localized(p, 'name', locale)])), [catalog.data, locale]);

  const open = (params: Record<string, string>) => {
    haptic.tap();
    router.push({ pathname: '/bhakti', params: { section: 'panchangam', ...params } });
  };
  const book = (slug: string, date: string) => {
    haptic.tap();
    router.push({ pathname: '/pooja/[slug]', params: { slug, date } });
  };

  return (
    <Card className="mt-4">
      <View className="mb-2 flex-row items-center gap-1.5">
        <CalendarHeart size={15} color={colors.vermilion} />
        <Overline>{t.calendar.upcoming}</Overline>
      </View>
      {upcoming.map((d) => {
        const slug = poojasForDay(d, 3).find((s) => names.has(s));
        const symbol = daySymbols(d, 1)[0];
        return (
          <View key={d.iso} className="flex-row items-center border-b border-dashed border-line py-2">
            <View className="w-7 items-center">{symbol ? <SymbolIcon symbol={symbol} size={22} /> : null}</View>
            <View className="flex-1 pl-1.5">
              <Text className="font-body-bold text-[13px] text-vermilion">{d.festivals.map((f) => FESTIVAL_NAMES[f][locale]).join(', ')}</Text>
              <Text className="font-body-semibold text-[12px] text-sandalwood-soft">{formatDateL(new Date(`${d.iso}T12:00:00+05:30`), locale)}</Text>
            </View>
            {slug ? (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={`${t.calendar.book}: ${names.get(slug)}`}
                onPress={() => book(slug, d.iso)}
                hitSlop={6}
                className="ml-2 rounded-full border border-saffron/60 bg-white px-3 py-1.5 active:opacity-80">
                <Text className="font-body-bold text-[12px] text-saffron">{t.calendar.book}</Text>
              </Pressable>
            ) : null}
          </View>
        );
      })}
      <Pressable
        accessibilityRole="link"
        onPress={() => open({ view: 'year' })}
        className="mt-3 flex-row items-center justify-center gap-1 rounded-full bg-saffron py-2.5 active:opacity-85">
        <Text className="font-body-bold text-[14px] text-white">{t.calendar.fullYear}</Text>
        <ChevronRight size={16} color={colors.white} />
      </Pressable>
    </Card>
  );
}
