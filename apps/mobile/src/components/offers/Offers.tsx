import { formatINR, localized, type OfferPreview, type OfferScope } from '@yagnika/shared';
import * as Clipboard from 'expo-clipboard';
import { BadgePercent, Check, Copy, Sparkles, Tag, X } from 'lucide-react-native';
import { useState } from 'react';
import { Pressable, ScrollView, TextInput, View } from 'react-native';

import { Text } from '../ui/AppText';
import { Button } from '../ui/Button';
import { Badge } from '../ui/Card';
import { useInputFont } from '../ui/Field';
import { Banner, BannerText } from '../ui/States';
import { formatDateL } from '@/i18n/format';
import type { PublicOffer } from '@/lib/api';
import { haptic } from '@/lib/haptics';
import { cardShadow, colors } from '@/lib/theme';
import { useI18n } from '@/providers/I18nProvider';

/** Live public offers usable in a context ('BOOKING' / 'SAMAGRI'; null = anywhere), optionally for one pooja. */
export function offersFor(offers: PublicOffer[], context: Exclude<OfferScope, 'ANY'> | null, poojaId: string | null, nowMs = Date.now()): PublicOffer[] {
  return offers.filter(
    (o) =>
      o.is_public &&
      o.is_active &&
      (!o.starts_at || Date.parse(o.starts_at) <= nowMs) &&
      (!o.ends_at || Date.parse(o.ends_at) > nowMs) &&
      (context === null || o.scope === 'ANY' || o.scope === context) &&
      (poojaId === null || o.pooja_ids.length === 0 || o.pooja_ids.includes(poojaId)),
  );
}

/**
 * "Offers for you": live public offers with their terms. Outside a checkout the code can be copied;
 * in a checkout (`onApply`) it is applied straight away.
 */
export function OfferCards({
  offers,
  onApply,
  appliedCode,
  heading = true,
}: {
  offers: PublicOffer[];
  onApply?: (code: string) => void;
  appliedCode?: string | null;
  heading?: boolean;
}) {
  const { locale, t, fmt } = useI18n();
  const O = t.offers;
  const [copied, setCopied] = useState<string | null>(null);
  if (offers.length === 0) return null;

  const terms = (o: PublicOffer) => {
    const parts = [o.scope === 'BOOKING' ? O.onBookings : o.scope === 'SAMAGRI' ? O.onSamagri : O.onAnything];
    if (o.pooja_ids.length) parts.push(O.selectedPoojas);
    if (o.item_ids.length) parts.push(O.selectedItems);
    if (o.discount_type === 'PERCENT' && o.max_discount) parts.push(fmt(O.upTo, { amount: formatINR(o.max_discount) }));
    if (o.min_order_amount > 0) parts.push(fmt(O.minOrder, { amount: formatINR(o.min_order_amount) }));
    if (o.first_order_only) parts.push(O.firstOnly);
    if (o.ends_at) parts.push(fmt(O.validTill, { date: formatDateL(o.ends_at, locale) }));
    return parts.join(' · ');
  };

  const copy = async (code: string) => {
    try {
      await Clipboard.setStringAsync(code);
      haptic.success();
      setCopied(code);
      setTimeout(() => setCopied((c) => (c === code ? null : c)), 1800);
    } catch {
      // the code is visible to type by hand
    }
  };

  return (
    <View>
      {heading ? (
        <View className="mb-2 flex-row items-center gap-1.5">
          <Sparkles size={14} color={colors.vermilion} />
          <Text className="font-body-bold text-[11px] uppercase tracking-[2px] text-vermilion">{O.title}</Text>
        </View>
      ) : null}
      <ScrollView horizontal={offers.length > 1} showsHorizontalScrollIndicator={false} className={offers.length > 1 ? '-mx-[18px]' : ''} contentContainerStyle={offers.length > 1 ? { paddingHorizontal: 18 } : undefined}>
        {offers.map((o) => {
          const title = localized(o, 'title', locale);
          const description = localized(o, 'description', locale);
          const value = o.discount_type === 'PERCENT' ? fmt(O.percentOff, { n: o.discount_value }) : fmt(O.flatOff, { amount: formatINR(o.discount_value) });
          const applied = !!appliedCode && appliedCode === o.code;
          return (
            <View
              key={o.id}
              className="mb-2 mr-3 flex-row rounded-2xl border border-gold/60 bg-sand p-3.5"
              style={[cardShadow, { width: offers.length > 1 ? 290 : undefined, flex: offers.length > 1 ? undefined : 1 }]}>
              <View className="h-11 w-11 items-center justify-center rounded-full" style={{ backgroundColor: colors.saffron }}>
                <BadgePercent size={21} color={colors.white} />
              </View>
              <View className="ml-3 flex-1">
                <Text className="font-heading text-lg leading-6 text-vermilion">{value}</Text>
                <Text className="font-body-bold text-[14px] text-sandalwood">{title}</Text>
                {description ? <Text className="mt-0.5 font-body text-xs leading-4 text-sandalwood-soft">{description}</Text> : null}
                <Text className="mt-1 font-body text-[11px] leading-4 text-muted">{terms(o)}</Text>
                <View className="mt-2 flex-row flex-wrap items-center gap-2">
                  {o.code ? (
                    <>
                      <View className="rounded-lg border border-dashed border-saffron bg-white px-2 py-0.5">
                        <Text className="font-body-bold text-[13px] tracking-wider text-saffron-dark">{o.code}</Text>
                      </View>
                      {onApply ? (
                        <Button
                          title={applied ? t.samagri.added : O.apply}
                          icon={applied ? Check : undefined}
                          variant="outline"
                          size="sm"
                          block={false}
                          disabled={applied}
                          onPress={() => onApply(o.code!)}
                        />
                      ) : (
                        <Pressable onPress={() => void copy(o.code!)} accessibilityRole="button" accessibilityLabel={fmt(O.copy, { code: o.code })} hitSlop={6} className="flex-row items-center gap-1">
                          {copied === o.code ? <Check size={13} color={colors.success} /> : <Copy size={13} color={colors.saffronDark} />}
                          <Text className="font-body-semibold text-xs text-saffron-dark">{copied === o.code ? O.copied : O.useCode}</Text>
                        </Pressable>
                      )}
                    </>
                  ) : null}
                  {o.auto_apply ? <Badge label={O.automatic} tone="success" /> : null}
                </View>
              </View>
            </View>
          );
        })}
      </ScrollView>
    </View>
  );
}

/** Offer code entry for a checkout, driven by useOfferPreview(). */
export function OfferCodeBox({
  code,
  preview,
  error,
  busy,
  onApply,
  onRemove,
}: {
  code: string | null;
  preview: OfferPreview | null;
  error: string | null;
  busy: boolean;
  onApply: (code: string) => Promise<boolean>;
  onRemove: () => void;
}) {
  const { locale, t, fmt } = useI18n();
  const inputFont = useInputFont();
  const O = t.offers;
  const [text, setText] = useState('');
  const title = preview ? localized({ title: preview.title ?? '', translations: preview.translations ?? {} }, 'title', locale) : '';

  const submit = async () => {
    if (await onApply(text)) setText('');
  };

  return (
    <View className="mb-3 rounded-2xl border border-dashed border-gold bg-white p-3.5">
      {preview ? (
        <View className="flex-row items-start gap-2.5 rounded-xl border border-success/30 bg-success/10 px-3 py-2.5">
          <BadgePercent size={19} color={colors.success} style={{ marginTop: 1 }} />
          <View className="flex-1">
            <Text className="font-body-bold text-[13px] text-success">{fmt(code ? O.applied : O.appliedAuto, { title })}</Text>
            <Text className="font-body text-xs text-success">
              {fmt(O.youSave, { amount: formatINR(preview.discount) })}
              {preview.code ? ` · ${preview.code}` : ''}
            </Text>
          </View>
          {code ? (
            <Pressable onPress={onRemove} accessibilityRole="button" accessibilityLabel={`${O.remove} ${code}`} hitSlop={8} className="flex-row items-center gap-1">
              <X size={14} color={colors.success} />
              <Text className="font-body-semibold text-xs text-success">{O.remove}</Text>
            </Pressable>
          ) : null}
        </View>
      ) : null}
      {!code ? (
        <View className={preview ? 'mt-3' : ''}>
          <View className="mb-1.5 flex-row items-center gap-1.5">
            <Tag size={14} color={colors.saffron} />
            <Text className="font-body-semibold text-[13px] text-sandalwood">{preview ? O.haveCode : O.codeLabel}</Text>
          </View>
          <View className="flex-row items-center gap-2">
            <TextInput
              value={text}
              onChangeText={(v) => setText(v.replace(/[^A-Za-z0-9_-]/g, '').toUpperCase())}
              placeholder={O.codePlaceholder}
              placeholderTextColor={colors.muted}
              autoCapitalize="characters"
              autoCorrect={false}
              maxLength={24}
              returnKeyType="done"
              onSubmitEditing={() => void submit()}
              accessibilityLabel={O.codeLabel}
              style={{
                flex: 1,
                minHeight: 44,
                borderRadius: 12,
                borderWidth: 1,
                borderColor: error ? colors.danger : colors.line,
                backgroundColor: colors.white,
                paddingHorizontal: 12,
                fontFamily: text ? undefined : inputFont,
                fontWeight: text ? '700' : undefined,
                letterSpacing: text ? 1.5 : 0,
                fontSize: 15,
                color: colors.ink,
              }}
            />
            <Button title={busy ? O.checking : O.apply} variant="outline" size="sm" block={false} loading={busy} disabled={text.trim().length < 3} onPress={() => void submit()} />
          </View>
        </View>
      ) : null}
      {error ? (
        <View className="mt-3">
          <Banner tone="error">
            <BannerText tone="error">{error}</BannerText>
          </Banner>
        </View>
      ) : null}
    </View>
  );
}
