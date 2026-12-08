import { localized } from '@yagnika/shared';
import { Check, ChevronDown, Search, X } from 'lucide-react-native';
import { useEffect, useState } from 'react';
import { Pressable, ScrollView, TextInput, View } from 'react-native';

import { Text } from '../ui/AppText';
import { Chip } from '../ui/Card';
import { useInputFont } from '../ui/Field';
import { Sheet } from '../ui/Sheet';
import { monthShortL } from '@/i18n/format';
import type { PoojaWithCategory } from '@/lib/api';
import { haptic } from '@/lib/haptics';
import { colors } from '@/lib/theme';
import { useI18n } from '@/providers/I18nProvider';

export interface FilterValue {
  year: number | null;
  month: number | null;
  poojaId: string | null;
  search: string;
}

export const emptyFilter: FilterValue = { year: null, month: null, poojaId: null, search: '' };

/** The last few years (IST), newest first. */
function recentYears(count = 4): number[] {
  const now = new Date(Date.now() + 330 * 60000).getUTCFullYear();
  return Array.from({ length: count }, (_, i) => now - i);
}

/**
 * Search (booking / order code or pooja name), year → month chips and a pooja picker. The search
 * text is debounced before it reaches `onChange`.
 */
export function HistoryFilters({
  value,
  onChange,
  poojas,
  placeholder,
}: {
  value: FilterValue;
  onChange: (v: FilterValue) => void;
  poojas: PoojaWithCategory[];
  placeholder: string;
}) {
  const { t, locale } = useI18n();
  const inputFont = useInputFont();
  const [text, setText] = useState(value.search);
  const [picker, setPicker] = useState(false);

  useEffect(() => {
    if (text === value.search) return;
    const timer = setTimeout(() => onChange({ ...value, search: text }), 450);
    return () => clearTimeout(timer);
  }, [text, value, onChange]);

  const pooja = value.poojaId ? poojas.find((p) => p.id === value.poojaId) : null;

  return (
    <View className="mb-2">
      <View className="mb-2 h-11 flex-row items-center rounded-full border border-line bg-white px-3.5">
        <Search size={16} color={colors.muted} />
        <TextInput
          value={text}
          onChangeText={setText}
          placeholder={placeholder}
          placeholderTextColor={colors.muted}
          returnKeyType="search"
          autoCorrect={false}
          onSubmitEditing={() => onChange({ ...value, search: text })}
          style={{ flex: 1, marginLeft: 8, fontFamily: inputFont, fontSize: 14, color: colors.ink }}
        />
        {text ? (
          <Pressable
            onPress={() => {
              setText('');
              onChange({ ...value, search: '' });
            }}
            hitSlop={8}
            accessibilityLabel={t.app.clearSearch}>
            <X size={15} color={colors.muted} />
          </Pressable>
        ) : null}
      </View>

      <ScrollView horizontal showsHorizontalScrollIndicator={false} className="-mx-[18px]" contentContainerStyle={{ paddingHorizontal: 18 }}>
        <Chip label={t.history.allYears} selected={value.year == null} onPress={() => onChange({ ...value, year: null, month: null })} />
        {recentYears().map((y) => (
          <Chip key={y} label={String(y)} selected={value.year === y} onPress={() => onChange({ ...value, year: y, month: value.year === y ? value.month : null })} />
        ))}
        <Pressable
          onPress={() => {
            haptic.tap();
            setPicker(true);
          }}
          className="mb-2 mr-2 flex-row items-center gap-1 rounded-full border px-3.5 py-2"
          style={{ borderColor: pooja ? colors.saffron : colors.line, backgroundColor: pooja ? colors.saffron : colors.white }}>
          <Text numberOfLines={1} className="max-w-[160px] font-body-semibold text-[13px]" style={{ color: pooja ? colors.white : colors.sandalwood }}>
            {pooja ? localized(pooja, 'name', locale) : `${t.history.pooja}: ${t.catalog.all}`}
          </Text>
          <ChevronDown size={14} color={pooja ? colors.white : colors.sandalwood} />
        </Pressable>
      </ScrollView>

      {value.year != null ? (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} className="-mx-[18px]" contentContainerStyle={{ paddingHorizontal: 18 }}>
          <Chip label={t.history.allMonths} selected={value.month == null} onPress={() => onChange({ ...value, month: null })} />
          {Array.from({ length: 12 }, (_, m) => (
            <Chip key={m} label={monthShortL(m, locale)} selected={value.month === m} onPress={() => onChange({ ...value, month: m })} />
          ))}
        </ScrollView>
      ) : null}

      <Sheet visible={picker} onClose={() => setPicker(false)} title={t.history.pooja}>
        {[null, ...poojas].map((p) => {
          const selected = (p?.id ?? null) === value.poojaId;
          return (
            <Pressable
              key={p?.id ?? 'all'}
              onPress={() => {
                haptic.tap();
                onChange({ ...value, poojaId: p?.id ?? null });
                setPicker(false);
              }}
              className="flex-row items-center border-b border-sand py-3">
              <Text className="flex-1 font-body-semibold text-[14px] text-sandalwood">{p ? localized(p, 'name', locale) : t.pooja.allPoojas}</Text>
              {selected ? <Check size={16} color={colors.saffron} /> : null}
            </Pressable>
          );
        })}
      </Sheet>
    </View>
  );
}
