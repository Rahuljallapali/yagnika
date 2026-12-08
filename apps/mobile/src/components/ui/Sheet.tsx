import type { ReactNode } from 'react';
import { KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Text } from './AppText';
import { colors, fontFamily } from '@/lib/theme';

/** Bottom sheet built on RN Modal (no native dependency). */
export function Sheet({
  visible,
  onClose,
  title,
  children,
  dismissable = true,
}: {
  visible: boolean;
  onClose: () => void;
  title?: string;
  children: ReactNode;
  dismissable?: boolean;
}) {
  const insets = useSafeAreaInsets();
  const requestClose = () => {
    if (dismissable) onClose();
  };
  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={requestClose} statusBarTranslucent>
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <Pressable style={{ flex: 1, backgroundColor: 'rgba(41,37,36,0.45)' }} onPress={requestClose} accessibilityLabel="Close" />
        <View
          style={{
            backgroundColor: colors.parchment,
            borderTopLeftRadius: 26,
            borderTopRightRadius: 26,
            borderTopWidth: 2,
            borderColor: colors.gold,
            paddingBottom: Math.max(insets.bottom, 16),
            maxHeight: '88%',
          }}>
          <View style={{ alignItems: 'center', paddingTop: 10 }}>
            <View style={{ width: 44, height: 4, borderRadius: 2, backgroundColor: colors.line }} />
          </View>
          {title ? (
            <Text style={{ fontFamily: fontFamily.heading, fontSize: 19, color: colors.sandalwood, textAlign: 'center', marginTop: 12 }}>
              {title}
            </Text>
          ) : null}
          <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ padding: 18 }}>
            {children}
          </ScrollView>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}
