import { router, type Href } from 'expo-router';
import { ChevronLeft } from 'lucide-react-native';
import type { ComponentRef, ReactNode, Ref } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, RefreshControl, ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { LogoMark } from '../brand/Logo';
import { Text } from './AppText';
import { Mandala } from '../brand/Mandala';
import { haptic } from '@/lib/haptics';
import { colors, fontFamily } from '@/lib/theme';
import { useI18n } from '@/providers/I18nProvider';

interface ScreenProps {
  children: ReactNode;
  header?: ReactNode;
  /** sticky footer (CTA bar) that sits above the home indicator */
  footer?: ReactNode;
  scroll?: boolean;
  refreshing?: boolean;
  onRefresh?: () => void;
  watermark?: boolean;
  /** tab screens get their bottom inset from the tab bar */
  inTabs?: boolean;
  padded?: boolean;
  /** e.g. to scroll a result into view */
  scrollRef?: Ref<ComponentRef<typeof ScrollView>>;
}

export function Screen({
  children,
  header,
  footer,
  scroll = true,
  refreshing,
  onRefresh,
  watermark = true,
  inTabs = false,
  padded = true,
  scrollRef,
}: ScreenProps) {
  const insets = useSafeAreaInsets();
  const bottomPad = inTabs ? 24 : footer ? 16 : Math.max(insets.bottom, 16) + 16;
  const body = scroll ? (
    <ScrollView
      ref={scrollRef}
      keyboardShouldPersistTaps="handled"
      contentContainerStyle={{ paddingHorizontal: padded ? 18 : 0, paddingBottom: bottomPad, paddingTop: 6 }}
      refreshControl={
        onRefresh ? (
          <RefreshControl refreshing={!!refreshing} onRefresh={onRefresh} tintColor={colors.saffron} colors={[colors.saffron]} />
        ) : undefined
      }>
      {children}
    </ScrollView>
  ) : (
    <View style={{ flex: 1, paddingHorizontal: padded ? 18 : 0 }}>{children}</View>
  );

  return (
    <View style={{ flex: 1, backgroundColor: colors.parchment, paddingTop: insets.top }}>
      {watermark ? <Mandala size={340} opacity={0.08} style={{ position: 'absolute', top: -90 + insets.top, right: -130 }} /> : null}
      {header}
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        {body}
        {footer ? (
          <View
            style={{
              paddingHorizontal: 18,
              paddingTop: 12,
              paddingBottom: Math.max(insets.bottom, 12),
              borderTopWidth: 1,
              borderTopColor: colors.line,
              backgroundColor: colors.parchment,
            }}>
            {footer}
          </View>
        ) : null}
      </KeyboardAvoidingView>
    </View>
  );
}

interface HeaderProps {
  title?: string;
  subtitle?: string;
  back?: boolean;
  /** where to go when there is no history (deep link / cold start) */
  fallback?: Href;
  right?: ReactNode;
  logo?: boolean;
}

export function AppHeader({ title, subtitle, back = true, fallback = '/', right, logo }: HeaderProps) {
  const { t } = useI18n();
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', paddingHorizontal: 12, paddingVertical: 8, minHeight: 56 }}>
      {back ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t.app.goBack}
          hitSlop={10}
          onPress={() => {
            haptic.tap();
            if (router.canGoBack()) router.back();
            else router.replace(fallback);
          }}
          style={{ width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.sand }}>
          <ChevronLeft size={22} color={colors.sandalwood} />
        </Pressable>
      ) : logo ? (
        <LogoMark size={38} />
      ) : null}
      <View style={{ flex: 1, marginHorizontal: 10 }}>
        {title ? (
          <Text numberOfLines={1} style={{ fontFamily: fontFamily.heading, fontSize: 19, color: colors.sandalwood }}>
            {title}
          </Text>
        ) : null}
        {subtitle ? (
          <Text numberOfLines={1} style={{ fontFamily: fontFamily.body, fontSize: 12, color: colors.muted }}>
            {subtitle}
          </Text>
        ) : null}
      </View>
      {right}
    </View>
  );
}
