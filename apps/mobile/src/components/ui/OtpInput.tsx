import { useRef } from 'react';
import { Pressable, Text, TextInput, View, type TextInputInstance } from 'react-native';

import { cn } from './Text';
import { fontFamily } from '@/lib/theme';

/** Boxed numeric code input (4-digit arrival OTP, 6-digit sign-in code). */
export function OtpInput({
  length,
  value,
  onChange,
  autoFocus,
  error,
}: {
  length: number;
  value: string;
  onChange: (v: string) => void;
  autoFocus?: boolean;
  error?: boolean;
}) {
  const ref = useRef<TextInputInstance>(null);
  const digits = value.split('');
  return (
    <Pressable onPress={() => ref.current?.focus()} accessibilityLabel={`Enter the ${length}-digit code`}>
      <View className="flex-row justify-center gap-2.5">
        {Array.from({ length }, (_, i) => {
          const filled = i < digits.length;
          const active = i === digits.length;
          return (
            <View
              key={i}
              className={cn(
                'items-center justify-center rounded-xl border-2 bg-white',
                length > 4 ? 'h-14 w-12' : 'h-16 w-14',
                error ? 'border-danger' : active ? 'border-saffron' : filled ? 'border-gold' : 'border-line',
              )}>
              <Text style={{ fontFamily: fontFamily.bodyBold, fontSize: 24 }} className="text-sandalwood">
                {digits[i] ?? ''}
              </Text>
            </View>
          );
        })}
      </View>
      <TextInput
        ref={ref}
        value={value}
        onChangeText={(t) => onChange(t.replace(/\D/g, '').slice(0, length))}
        keyboardType="number-pad"
        textContentType="oneTimeCode"
        autoComplete="one-time-code"
        maxLength={length}
        autoFocus={autoFocus}
        caretHidden
        style={{ position: 'absolute', opacity: 0, width: 1, height: 1 }}
      />
    </Pressable>
  );
}
