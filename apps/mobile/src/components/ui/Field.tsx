import { forwardRef } from 'react';
import { TextInput, View, type TextInputInstance, type TextInputProps } from 'react-native';

import { NOTO_FAMILIES, Text } from './AppText';
import { cn } from './Text';
import { colors, fontFamily } from '@/lib/theme';
import { useI18n } from '@/providers/I18nProvider';

interface FieldProps extends TextInputProps {
  label?: string;
  hint?: string;
  error?: string | null;
  prefix?: string;
  containerClassName?: string;
}

/** Font for typed text / placeholders: Noto for Telugu and Hindi, the brand body font otherwise. */
export function useInputFont(): string {
  const { locale } = useI18n();
  return locale === 'te' ? NOTO_FAMILIES.te[400] : locale === 'hi' ? NOTO_FAMILIES.hi[400] : fontFamily.body;
}

export const Field = forwardRef<TextInputInstance, FieldProps>(function Field(
  { label, hint, error, prefix, containerClassName, multiline, style, ...input },
  ref,
) {
  const inputFont = useInputFont();
  return (
    <View className={cn('mb-3.5', containerClassName)}>
      {label ? <Text className="mb-1.5 font-body-semibold text-[13px] text-sandalwood">{label}</Text> : null}
      <View
        className={cn(
          'flex-row items-center rounded-xl border bg-white px-3.5',
          error ? 'border-danger' : 'border-line',
          multiline ? 'min-h-[96px] items-start py-2.5' : 'min-h-[50px]',
        )}>
        {prefix ? <Text className="mr-2 font-body-semibold text-[15px] text-sandalwood-soft">{prefix}</Text> : null}
        <TextInput
          ref={ref}
          placeholderTextColor={colors.muted}
          multiline={multiline}
          textAlignVertical={multiline ? 'top' : 'center'}
          style={[{ flex: 1, fontFamily: inputFont, fontSize: 15, color: colors.ink, paddingVertical: multiline ? 0 : 10 }, style]}
          {...input}
        />
      </View>
      {error ? (
        <Text className="mt-1 font-body-medium text-xs text-danger">{error}</Text>
      ) : hint ? (
        <Text className="mt-1 font-body text-xs text-muted">{hint}</Text>
      ) : null}
    </View>
  );
});
