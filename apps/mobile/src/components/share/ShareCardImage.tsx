import { colors, type ShareCard } from '@yagnika/shared';
import type { ComponentRef, Ref } from 'react';
import { View, type LayoutChangeEvent } from 'react-native';

import { SymbolIcon, Thoranam } from '@/components/bhakti/CalendarSymbol';
import { Text } from '@/components/ui/AppText';

/** Width the card is laid out at; captured at the screen's pixel ratio (≈1080 px on most phones). */
export const SHARE_CARD_WIDTH = 360;

/**
 * The picture shared to WhatsApp — the app's version of the website's canvas card, drawn with the
 * app's own fonts so Telugu and Devanagari are shaped correctly.
 */
export function ShareCardImage({
  card,
  onLayout,
  ref,
}: {
  card: ShareCard;
  onLayout?: (e: LayoutChangeEvent) => void;
  ref?: Ref<ComponentRef<typeof View>>;
}) {
  return (
    <View
      ref={ref}
      collapsable={false}
      onLayout={onLayout}
      style={{ width: SHARE_CARD_WIDTH, minHeight: SHARE_CARD_WIDTH * 1.25, backgroundColor: colors.parchment, padding: 6 }}>
      <View style={{ flex: 1, borderWidth: 2, borderColor: colors.gold, padding: 3 }}>
        <View style={{ flex: 1, borderWidth: 0.75, borderColor: colors.gold }}>
          <View style={{ backgroundColor: colors.saffronDark, paddingHorizontal: 16, paddingVertical: 16, flexDirection: 'row', alignItems: 'center' }}>
            <View style={{ flex: 1 }}>
              <Text className={`font-heading text-[10px] ${/^[\x00-\x7F]*$/.test(card.eyebrow) ? 'tracking-[1px]' : ''}`} style={{ color: colors.sandDeep }}>
                {card.eyebrow}
              </Text>
              <Text className="mt-1 font-body-bold text-[22px] leading-[28px]" style={{ color: colors.white }}>
                {card.title}
              </Text>
              {card.subtitle ? (
                <Text className="mt-1 font-body-medium text-[11px] leading-[16px]" style={{ color: colors.sand }}>
                  {card.subtitle}
                </Text>
              ) : null}
            </View>
            {card.symbols.length ? (
              <View
                style={{
                  marginLeft: 10,
                  width: 64,
                  height: 64,
                  borderRadius: 32,
                  backgroundColor: '#FFF7ED',
                  borderWidth: 1.5,
                  borderColor: colors.gold,
                  alignItems: 'center',
                  justifyContent: 'center',
                  flexDirection: 'row',
                }}>
                {card.symbols.map((s) => (
                  <SymbolIcon key={s} symbol={s} size={card.symbols.length > 1 ? 28 : 42} />
                ))}
              </View>
            ) : null}
          </View>
          <Thoranam />

          <View style={{ paddingHorizontal: 16, paddingTop: 8, paddingBottom: 12 }}>
            {card.highlight ? (
              <View style={{ marginBottom: 8, borderRadius: 10, borderWidth: 1, borderColor: colors.saffron, backgroundColor: '#FFF7ED', paddingVertical: 7, paddingHorizontal: 10 }}>
                <Text className="text-center font-body-bold text-[14px]" style={{ color: colors.vermilion }}>
                  {card.highlight}
                </Text>
              </View>
            ) : null}
            {card.rows.map((r, i) => (
              <View
                key={r.label}
                style={{
                  flexDirection: 'row',
                  justifyContent: 'space-between',
                  alignItems: 'flex-start',
                  paddingVertical: 6,
                  borderBottomWidth: i < card.rows.length - 1 ? 1 : 0,
                  borderStyle: 'dashed',
                  borderColor: colors.line,
                }}>
                <Text className="mr-3 flex-shrink font-body-semibold text-[10px]" style={{ color: colors.goldDeep, marginTop: 2 }}>
                  {r.label}
                </Text>
                <View style={{ alignItems: 'flex-end', flexShrink: 1 }}>
                  <Text
                    className="text-right font-body-bold text-[13px]"
                    style={{ color: r.tone === 'good' ? colors.success : r.tone === 'bad' ? colors.danger : colors.sandalwood }}>
                    {r.value}
                  </Text>
                  {r.note ? (
                    <Text className="font-body text-[9px]" style={{ color: colors.muted }}>
                      {r.note}
                    </Text>
                  ) : null}
                </View>
              </View>
            ))}
            {card.text ? (
              <Text className="mt-2 font-body text-[11px] leading-[17px]" style={{ color: colors.sandalwoodSoft }}>
                {card.text}
              </Text>
            ) : null}
          </View>

          <View style={{ marginTop: 'auto', marginHorizontal: 16, borderTopWidth: 1, borderColor: colors.gold, paddingVertical: 10 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
              <SymbolIcon symbol="DIYA" size={22} />
              <Text className="font-heading text-[15px] tracking-[1.5px]" style={{ color: colors.vermilion }}>
                YAGNIKA
              </Text>
            </View>
            <Text className="mt-0.5 font-body-semibold text-[10px]" style={{ color: colors.saffronDark }}>
              {card.link}
            </Text>
          </View>
        </View>
      </View>
    </View>
  );
}
