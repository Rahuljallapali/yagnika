import { Minus, Plus } from 'lucide-react-native';
import { Pressable, View } from 'react-native';

import { Text } from './AppText';
import { Segmented } from './Card';
import { haptic } from '@/lib/haptics';
import { colors } from '@/lib/theme';

const pad = (n: number) => String(n).padStart(2, '0');

/**
 * Exact-time picker without a native module: hour and minute steppers (5-minute steps) plus AM/PM.
 * `value` / `onChange` use 24-hour "HH:MM".
 */
export function TimeStepper({
  value,
  onChange,
  labels,
}: {
  value: string;
  onChange: (hhmm: string) => void;
  labels: { hour: string; minute: string; am: string; pm: string; more: string; less: string };
}) {
  const [h24, min] = value.split(':').map(Number);
  const pm = h24 >= 12;
  const h12 = h24 % 12 === 0 ? 12 : h24 % 12;
  const set = (h: number, m: number) => onChange(`${pad(((h % 24) + 24) % 24)}:${pad(((m % 60) + 60) % 60)}`);

  return (
    <View>
      <View className="flex-row items-center justify-center">
        <Stepper label={labels.hour} text={pad(h12)} onLess={() => set(h24 - 1, min)} onMore={() => set(h24 + 1, min)} less={labels.less} more={labels.more} />
        <Text className="mx-2 font-heading text-3xl text-sandalwood">:</Text>
        <Stepper label={labels.minute} text={pad(min)} onLess={() => set(h24, min % 5 ? min - (min % 5) : min - 5)} onMore={() => set(h24, min + 5 - (min % 5))} less={labels.less} more={labels.more} />
      </View>
      <View className="mx-auto mt-3 w-44">
        <Segmented
          options={[
            { value: 'AM', label: labels.am },
            { value: 'PM', label: labels.pm },
          ]}
          value={pm ? 'PM' : 'AM'}
          onChange={(v) => {
            if ((v === 'PM') !== pm) set(h24 + (v === 'PM' ? 12 : -12), min);
          }}
        />
      </View>
    </View>
  );
}

function Stepper({ label, text, onLess, onMore, less, more }: { label: string; text: string; onLess: () => void; onMore: () => void; less: string; more: string }) {
  const btn = (icon: 'less' | 'more') => (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${icon === 'less' ? less : more} ${label}`}
      hitSlop={6}
      onPress={() => {
        haptic.tap();
        if (icon === 'less') onLess();
        else onMore();
      }}
      className="h-11 w-11 items-center justify-center rounded-full border border-line bg-sand">
      {icon === 'less' ? <Minus size={18} color={colors.sandalwood} /> : <Plus size={18} color={colors.sandalwood} />}
    </Pressable>
  );
  return (
    <View className="items-center" accessible={false}>
      <Text className="mb-1 font-body text-[11px] text-muted">{label}</Text>
      <View className="flex-row items-center">
        {btn('less')}
        <Text className="mx-2 w-12 text-center font-heading text-3xl text-sandalwood" accessibilityLabel={`${label} ${text}`}>
          {text}
        </Text>
        {btn('more')}
      </View>
    </View>
  );
}
