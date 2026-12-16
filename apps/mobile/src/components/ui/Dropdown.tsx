import { Check, ChevronDown } from 'lucide-react-native';
import { useState } from 'react';
import { Pressable, ScrollView, View } from 'react-native';

import { Text } from '@/components/ui/AppText';
import { Caption, Label } from '@/components/ui/Text';
import { haptic } from '@/lib/haptics';
import { colors } from '@/lib/theme';

/** A labelled select: tap to open the option list in place. */
export function Dropdown({ label, value, onChange, options, hint }: { label: string; value: string; onChange: (v: string) => void; options: { value: string; label: string }[]; hint?: string }) {
  const [open, setOpen] = useState(false);
  const current = options.find((o) => o.value === value)?.label ?? '';
  return (
    <View className="mb-4">
      <Label className="mb-1.5 text-[13px]">{label}</Label>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${label}: ${current}`}
        accessibilityState={{ expanded: open }}
        onPress={() => {
          haptic.tap();
          setOpen((o) => !o);
        }}
        className="flex-row items-center rounded-xl border border-line bg-white px-3.5 py-3">
        <Text className="flex-1 font-body-semibold text-[15px] text-sandalwood">{current}</Text>
        <ChevronDown size={18} color={colors.sandalwood} style={{ transform: [{ rotate: open ? '180deg' : '0deg' }] }} />
      </Pressable>
      {open ? (
        <ScrollView nestedScrollEnabled className="mt-1 max-h-72 rounded-xl border border-line bg-white">
          {options.map((o) => (
            <Pressable
              key={o.value}
              accessibilityRole="button"
              accessibilityState={{ selected: o.value === value }}
              onPress={() => {
                haptic.tap();
                onChange(o.value);
                setOpen(false);
              }}
              className="flex-row items-center border-b border-line/60 px-3.5 py-2.5 active:bg-sand">
              <Text className="flex-1 font-body text-[14px] text-sandalwood">{o.label}</Text>
              {o.value === value ? <Check size={16} color={colors.saffron} /> : null}
            </Pressable>
          ))}
        </ScrollView>
      ) : null}
      {hint ? <Caption className="mt-1">{hint}</Caption> : null}
    </View>
  );
}
