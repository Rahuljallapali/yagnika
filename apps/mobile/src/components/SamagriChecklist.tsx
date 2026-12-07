import AsyncStorage from '@react-native-async-storage/async-storage';
import type { SamagriGroup } from '@yagnika/shared';
import { Check, ChevronDown, ChevronUp } from 'lucide-react-native';
import { useEffect, useMemo, useState } from 'react';
import { Pressable, Text, View } from 'react-native';

import { haptic } from '@/lib/haptics';
import { colors } from '@/lib/theme';

const storageKey = (slug: string) => `yagnika:samagri-ticks:${slug}`;

/** Interactive, categorised samagri checklist. Ticks persist per pooja on this device. */
export function SamagriChecklist({ slug, groups }: { slug: string; groups: SamagriGroup[] }) {
  const [checked, setChecked] = useState<Set<string>>(new Set());
  const [collapsed, setCollapsed] = useState<Set<string>>(new Set());
  const total = useMemo(() => groups.reduce((n, g) => n + g.items.length, 0), [groups]);

  useEffect(() => {
    let active = true;
    AsyncStorage.getItem(storageKey(slug))
      .then((raw) => {
        if (active && raw) setChecked(new Set(JSON.parse(raw) as string[]));
      })
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, [slug]);

  const toggle = (id: string) => {
    haptic.tap();
    setChecked((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      void AsyncStorage.setItem(storageKey(slug), JSON.stringify([...next])).catch(() => undefined);
      return next;
    });
  };

  const toggleGroup = (cat: string) =>
    setCollapsed((prev) => {
      const next = new Set(prev);
      if (next.has(cat)) next.delete(cat);
      else next.add(cat);
      return next;
    });

  const ready = [...checked].filter((id) => groups.some((g) => g.items.some((i) => i.id === id))).length;

  return (
    <View>
      <View className="mb-3 flex-row items-center justify-between">
        <Text className="font-body-semibold text-[13px] text-sandalwood-soft">
          {ready} of {total} items ready
        </Text>
        <View className="h-2 w-28 overflow-hidden rounded-full bg-sand">
          <View style={{ width: `${total ? (ready / total) * 100 : 0}%`, height: '100%', backgroundColor: colors.saffron }} />
        </View>
      </View>
      {groups.map((g) => {
        const isCollapsed = collapsed.has(g.category);
        const groupDone = g.items.filter((i) => checked.has(i.id)).length;
        return (
          <View key={g.category} className="mb-3 overflow-hidden rounded-2xl border border-line bg-white">
            <Pressable onPress={() => toggleGroup(g.category)} className="flex-row items-center justify-between bg-sand px-3.5 py-2.5">
              <Text className="font-heading text-[13px] tracking-wide text-saffron-dark">{g.category.toUpperCase()}</Text>
              <View className="flex-row items-center gap-2">
                <Text className="font-body-semibold text-xs text-muted">
                  {groupDone}/{g.items.length}
                </Text>
                {isCollapsed ? <ChevronDown size={16} color={colors.muted} /> : <ChevronUp size={16} color={colors.muted} />}
              </View>
            </Pressable>
            {!isCollapsed
              ? g.items.map((item, idx) => {
                  const on = checked.has(item.id);
                  return (
                    <Pressable
                      key={item.id}
                      accessibilityRole="checkbox"
                      accessibilityState={{ checked: on }}
                      accessibilityLabel={`${item.name}, ${item.quantity}`}
                      onPress={() => toggle(item.id)}
                      className="flex-row items-start px-3.5 py-2.5"
                      style={{ borderTopWidth: idx === 0 ? 0 : 1, borderTopColor: colors.sand }}>
                      <View
                        className="mr-3 mt-0.5 h-5 w-5 items-center justify-center rounded-md border-2"
                        style={{ borderColor: on ? colors.saffron : colors.line, backgroundColor: on ? colors.saffron : colors.white }}>
                        {on ? <Check size={13} color={colors.white} strokeWidth={3} /> : null}
                      </View>
                      <View className="flex-1">
                        <Text
                          className="font-body-semibold text-[14px]"
                          style={{ color: on ? colors.muted : colors.ink, textDecorationLine: on ? 'line-through' : 'none' }}>
                          {item.name}
                          {item.nameHindi ? <Text className="font-body text-[13px] text-sandalwood-soft">{`  ${item.nameHindi}`}</Text> : null}
                        </Text>
                        {item.note || item.optional ? (
                          <Text className="font-body text-xs text-muted">
                            {[item.optional ? 'Optional' : null, item.note].filter(Boolean).join(' · ')}
                          </Text>
                        ) : null}
                      </View>
                      <Text className="ml-2 font-body-bold text-[13px] text-sandalwood">{item.quantity}</Text>
                    </Pressable>
                  );
                })
              : null}
          </View>
        );
      })}
    </View>
  );
}
