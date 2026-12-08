import {
  formatINR,
  localized,
  SAMAGRI_CATEGORY_ORDER,
  samagriCategoryLabel,
  samagriPurchasable,
  samagriStockHint,
  type CartLine,
  type SamagriItem,
} from '@yagnika/shared';
import { Check, Minus, PackageX, Plus, RotateCcw, Search, Trash2, X } from 'lucide-react-native';
import { useMemo, useState } from 'react';
import { Pressable, TextInput, View } from 'react-native';

import { SamagriImage } from '../media/PoojaImage';
import { Text } from '../ui/AppText';
import { Button } from '../ui/Button';
import { Badge } from '../ui/Card';
import { useInputFont } from '../ui/Field';
import { Sheet } from '../ui/Sheet';
import { haptic } from '@/lib/haptics';
import { colors } from '@/lib/theme';
import { useI18n } from '@/providers/I18nProvider';

const categoryRank = (c: string) => {
  const i = (SAMAGRI_CATEGORY_ORDER as readonly string[]).indexOf(c);
  return i === -1 ? 99 : i;
};

/** − n + with the upper bound at the stock on hand. */
export function QtyStepper({ value, max, onChange, label, disabled }: { value: number; max: number; onChange: (n: number) => void; label: string; disabled?: boolean }) {
  const { t, fmt } = useI18n();
  const btn = (dir: -1 | 1) => {
    const off = disabled || (dir < 0 ? value <= 1 : value >= max);
    const Icon = dir < 0 ? Minus : Plus;
    return (
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={fmt(dir < 0 ? t.samagri.decrease : t.samagri.increase, { label })}
        disabled={off}
        hitSlop={6}
        onPress={() => {
          haptic.tap();
          onChange(value + dir);
        }}
        className="h-8 w-8 items-center justify-center rounded-full border"
        style={{ borderColor: off ? colors.line : colors.gold, backgroundColor: colors.white, opacity: off ? 0.45 : 1 }}>
        <Icon size={14} color={colors.sandalwood} />
      </Pressable>
    );
  };
  return (
    <View className="flex-row items-center gap-2" accessibilityLabel={label} accessibilityValue={{ min: 1, max, now: value }}>
      {btn(-1)}
      <Text className="min-w-[22px] text-center font-body-bold text-[15px] text-sandalwood">{value}</Text>
      {btn(1)}
    </View>
  );
}

export interface CartEditorProps {
  lines: CartLine[];
  catalog: SamagriItem[];
  customised: boolean;
  onUpdate: (itemId: string, patch: Partial<Pick<CartLine, 'qty' | 'selected'>>) => void;
  onAdd: (item: SamagriItem) => void;
  onRemove: (itemId: string) => void;
  onReset: () => void;
  /** Checklist items that are sold but out of stock right now (shown, not buyable) */
  soldOut?: CartLine[];
}

/**
 * Samagri cart editor: tick / untick, change quantities (capped at the stock on hand), add extras
 * from the catalog, reset to the pooja's default. Grouped by Samagri category.
 */
export function CartEditor({ lines, catalog, customised, onUpdate, onAdd, onRemove, onReset, soldOut = [] }: CartEditorProps) {
  const { locale, t, fmt } = useI18n();
  const [picker, setPicker] = useState(false);

  const groups = useMemo(() => {
    const map = new Map<string, CartLine[]>();
    for (const l of lines) map.set(l.category, [...(map.get(l.category) ?? []), l]);
    return [...map.entries()].sort((a, b) => categoryRank(a[0]) - categoryRank(b[0]));
  }, [lines]);
  const byId = useMemo(() => new Map(catalog.map((i) => [i.id, i])), [catalog]);
  const inCart = useMemo(() => new Set(lines.map((l) => l.itemId)), [lines]);
  const unavailable = soldOut.filter((s) => !inCart.has(s.itemId));
  const addable = catalog.some((i) => !inCart.has(i.id));

  return (
    <View>
      <View className="flex-row flex-wrap items-center gap-2">
        <Button title={t.samagri.addMore} icon={Plus} variant="outline" size="sm" block={false} disabled={!addable} onPress={() => setPicker(true)} />
        {customised ? <Button title={t.samagri.reset} icon={RotateCcw} variant="ghost" size="sm" block={false} onPress={onReset} /> : null}
      </View>

      {lines.length === 0 ? (
        <View className="mt-3 rounded-2xl border border-dashed border-line bg-white/60 px-4 py-6">
          <Text className="text-center font-body text-sm text-muted">{t.samagri.empty}</Text>
        </View>
      ) : (
        groups.map(([category, items]) => (
          <View key={category} className="mt-4">
            <Text className="mb-1.5 font-heading text-[12px] tracking-wide text-saffron-dark">{samagriCategoryLabel(category, locale).toUpperCase()}</Text>
            <View className="overflow-hidden rounded-2xl border border-line bg-white">
              {items.map((l, idx) => {
                const item = byId.get(l.itemId);
                const left = item ? samagriStockHint(item) : null;
                return (
                  <View
                    key={l.itemId}
                    className="px-3 py-2.5"
                    style={{ borderTopWidth: idx === 0 ? 0 : 1, borderTopColor: colors.sand, backgroundColor: l.selected ? colors.white : '#FAF7F0' }}>
                    <Pressable
                      accessibilityRole="checkbox"
                      accessibilityState={{ checked: l.selected }}
                      accessibilityLabel={l.name}
                      onPress={() => {
                        haptic.tap();
                        onUpdate(l.itemId, { selected: !l.selected });
                      }}
                      className="flex-row items-center">
                      <View
                        className="mr-2.5 h-5 w-5 items-center justify-center rounded-md border-2"
                        style={{ borderColor: l.selected ? colors.saffron : colors.gold, backgroundColor: l.selected ? colors.saffron : colors.white }}>
                        {l.selected ? <Check size={13} color={colors.white} strokeWidth={3} /> : null}
                      </View>
                      <SamagriImage item={{ slug: l.slug, category: l.category, image_url: l.imageUrl }} size={42} dimmed={!l.selected} />
                      <View className="ml-2.5 flex-1">
                        <Text className="font-body-semibold text-[14px]" style={{ color: l.selected ? colors.ink : colors.muted }}>
                          {l.name}
                        </Text>
                        {locale === 'en' && l.nameHindi ? <Text className="font-body text-xs text-sandalwood-soft">{l.nameHindi}</Text> : null}
                        {locale !== 'en' && l.nameEnglish && l.nameEnglish !== l.name ? (
                          <Text className="font-body text-[11px] text-muted">{l.nameEnglish}</Text>
                        ) : null}
                        <Text className="font-body text-[11px] leading-4 text-muted">
                          {l.packLabel} · {fmt(t.samagri.each, { price: formatINR(l.unitPrice) })}
                          {l.needed ? ` · ${fmt(t.samagri.needed, { qty: l.needed })}` : ''}
                        </Text>
                        <View className="mt-1 flex-row flex-wrap gap-1">
                          {l.optional ? <Badge label={t.common.optional} tone="gold" /> : null}
                          {!l.fromPooja ? <Badge label={t.samagri.addedByYou} tone="saffron" /> : null}
                          {left !== null ? <Badge label={fmt(t.stock.onlyLeft, { n: left })} tone="danger" /> : null}
                        </View>
                      </View>
                    </Pressable>
                    <View className="mt-2 flex-row items-center justify-end gap-3 pl-[72px]">
                      <QtyStepper
                        value={l.qty}
                        max={l.maxQty}
                        label={fmt(t.samagri.quantity, { name: l.name })}
                        disabled={!l.selected}
                        onChange={(qty) => onUpdate(l.itemId, { qty, selected: true })}
                      />
                      <Text
                        className="min-w-[64px] text-right font-body-bold text-[14px]"
                        style={{ color: l.selected ? colors.sandalwood : colors.muted, textDecorationLine: l.selected ? 'none' : 'line-through' }}>
                        {formatINR(l.unitPrice * l.qty)}
                      </Text>
                      {!l.fromPooja ? (
                        <Pressable
                          accessibilityRole="button"
                          accessibilityLabel={fmt(t.samagri.remove, { name: l.name })}
                          hitSlop={8}
                          onPress={() => {
                            haptic.tap();
                            onRemove(l.itemId);
                          }}>
                          <Trash2 size={17} color={colors.danger} />
                        </Pressable>
                      ) : (
                        <View style={{ width: 17 }} />
                      )}
                    </View>
                  </View>
                );
              })}
            </View>
          </View>
        ))
      )}

      {unavailable.length > 0 ? (
        <View className="mt-5">
          <View className="flex-row items-center gap-1.5">
            <PackageX size={15} color={colors.muted} />
            <Text className="font-heading text-[12px] tracking-wide text-muted">{t.stock.soldOutTitle.toUpperCase()}</Text>
          </View>
          <Text className="mb-1.5 mt-0.5 font-body text-xs text-muted">{t.stock.soldOutText}</Text>
          <View className="overflow-hidden rounded-2xl border border-dashed border-line" style={{ backgroundColor: '#FAF7F0' }}>
            {unavailable.map((l, idx) => (
              <View key={l.itemId} className="flex-row items-center px-3 py-2.5" style={{ borderTopWidth: idx === 0 ? 0 : 1, borderTopColor: colors.line }}>
                <SamagriImage item={{ slug: l.slug, category: l.category, image_url: l.imageUrl }} size={38} dimmed />
                <View className="ml-2.5 flex-1">
                  <Text className="font-body-semibold text-[13px] text-muted">{l.name}</Text>
                  <Text className="font-body text-[11px] text-muted">
                    {l.packLabel}
                    {l.needed ? ` · ${fmt(t.samagri.needed, { qty: l.needed })}` : ''}
                  </Text>
                </View>
                <Badge label={t.stock.outOfStock} tone="muted" />
              </View>
            ))}
          </View>
        </View>
      ) : null}

      <AddItemsSheet visible={picker} onClose={() => setPicker(false)} catalog={catalog} inCart={inCart} onAdd={onAdd} />
    </View>
  );
}

/** Searchable picker over the whole available catalog, excluding items already in the cart. */
export function AddItemsSheet({
  visible,
  onClose,
  catalog,
  inCart,
  onAdd,
}: {
  visible: boolean;
  onClose: () => void;
  catalog: SamagriItem[];
  inCart: Set<string>;
  onAdd: (item: SamagriItem) => void;
}) {
  const { locale, t, fmt } = useI18n();
  const inputFont = useInputFont();
  const [q, setQ] = useState('');
  const [added, setAdded] = useState<Set<string>>(new Set());

  const groups = useMemo(() => {
    const term = q.trim().toLowerCase();
    const list = catalog.filter(
      (i) =>
        (!inCart.has(i.id) || added.has(i.id)) &&
        (!term || `${i.name} ${i.name_hindi ?? ''} ${i.category} ${i.description ?? ''} ${JSON.stringify(i.translations ?? {})}`.toLowerCase().includes(term)),
    );
    const map = new Map<string, SamagriItem[]>();
    for (const i of list) map.set(i.category, [...(map.get(i.category) ?? []), i]);
    for (const [k, v] of map) map.set(k, [...v].sort((a, b) => Number(samagriPurchasable(b)) - Number(samagriPurchasable(a))));
    return [...map.entries()].sort((a, b) => categoryRank(a[0]) - categoryRank(b[0]));
  }, [catalog, inCart, added, q]);

  const close = () => {
    setQ('');
    setAdded(new Set());
    onClose();
  };

  return (
    <Sheet visible={visible} onClose={close} title={t.samagri.pickerTitle}>
      <View className="mb-3 h-11 flex-row items-center rounded-full border border-line bg-white px-3.5">
        <Search size={16} color={colors.muted} />
        <TextInput
          value={q}
          onChangeText={setQ}
          placeholder={t.samagri.pickerPlaceholder}
          placeholderTextColor={colors.muted}
          accessibilityLabel={t.samagri.pickerSearch}
          style={{ flex: 1, marginLeft: 8, fontFamily: inputFont, fontSize: 14, color: colors.ink }}
        />
        {q ? (
          <Pressable onPress={() => setQ('')} hitSlop={8} accessibilityLabel={t.app.clearSearch}>
            <X size={15} color={colors.muted} />
          </Pressable>
        ) : null}
      </View>
      {groups.length === 0 ? (
        <Text className="py-8 text-center font-body text-sm text-muted">{q ? t.samagri.pickerNoMatch : t.samagri.pickerAllIn}</Text>
      ) : (
        groups.map(([category, items]) => (
          <View key={category} className="mb-4">
            <Text className="mb-1.5 font-heading text-[12px] tracking-wide text-saffron-dark">{samagriCategoryLabel(category, locale).toUpperCase()}</Text>
            <View className="overflow-hidden rounded-2xl border border-line bg-white">
              {items.map((i, idx) => {
                const done = added.has(i.id);
                const buyable = samagriPurchasable(i);
                const left = samagriStockHint(i);
                const name = localized(i, 'name', locale);
                return (
                  <View key={i.id} className="flex-row items-center px-3 py-2.5" style={{ borderTopWidth: idx === 0 ? 0 : 1, borderTopColor: colors.sand }}>
                    <SamagriImage item={i} size={40} dimmed={!buyable} />
                    <View className="ml-2.5 flex-1 pr-2">
                      <Text className="font-body-semibold text-[13px]" style={{ color: buyable ? colors.ink : colors.muted }}>
                        {name}
                      </Text>
                      <Text className="font-body text-[11px] text-muted">
                        {localized(i, 'pack_label', locale)} · {formatINR(i.price)}
                        {left !== null ? ` · ${fmt(t.stock.onlyLeft, { n: left })}` : ''}
                      </Text>
                    </View>
                    {buyable ? (
                      <Button
                        title={done ? t.samagri.added : t.samagri.add}
                        icon={done ? Check : Plus}
                        variant={done ? 'ghost' : 'outline'}
                        size="sm"
                        block={false}
                        disabled={done}
                        onPress={() => {
                          onAdd(i);
                          setAdded((s) => new Set(s).add(i.id));
                        }}
                      />
                    ) : (
                      <Badge label={t.stock.outOfStock} tone="muted" />
                    )}
                  </View>
                );
              })}
            </View>
          </View>
        ))
      )}
      <Button title={added.size ? fmt(t.samagri.addedCount, { n: added.size }) : t.common.done} onPress={close} />
    </Sheet>
  );
}

/** Compact read-only list of the ticked lines (wizard, review, summaries). */
export function CartLinesSummary({ lines }: { lines: CartLine[] }) {
  const { t } = useI18n();
  const chosen = lines.filter((l) => l.selected);
  if (chosen.length === 0) return <Text className="font-body text-sm text-muted">{t.samagri.noneSelected}</Text>;
  return (
    <View>
      {chosen.map((l, i) => (
        <View key={l.itemId} className="flex-row items-center py-1.5" style={{ borderTopWidth: i === 0 ? 0 : 1, borderTopColor: colors.sand }}>
          <SamagriImage item={{ slug: l.slug, category: l.category, image_url: l.imageUrl }} size={28} />
          <Text numberOfLines={1} className="ml-2 flex-1 font-body text-[13px] text-ink">
            {l.name} <Text className="font-body text-[11px] text-muted">· {l.packLabel}</Text>
          </Text>
          <Text className="ml-2 font-body text-[12px] text-sandalwood-soft">× {l.qty}</Text>
          <Text className="ml-2 min-w-[58px] text-right font-body-semibold text-[13px] text-sandalwood">{formatINR(l.unitPrice * l.qty)}</Text>
        </View>
      ))}
    </View>
  );
}
