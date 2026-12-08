import { Ban, MessageCircle, ShieldCheck } from 'lucide-react-native';
import { View } from 'react-native';

import { Text } from './ui/AppText';
import { Button } from './ui/Button';
import { colors } from '@/lib/theme';
import { useI18n } from '@/providers/I18nProvider';

/**
 * Phone numbers are never shared between devotees and Pandits — this note says so and points to the
 * in-app chat (`onOpenChat` is omitted while the chat is not open yet).
 */
export function PrivacyNote({ text, onOpenChat }: { text: string; onOpenChat?: () => void }) {
  const { t } = useI18n();
  return (
    <View className="mt-3 rounded-xl border border-gold/40 bg-sand px-3.5 py-3">
      <View className="flex-row items-center gap-1.5">
        <ShieldCheck size={15} color={colors.success} />
        <Text className="font-body-bold text-[13px] text-sandalwood">{t.privacy.title}</Text>
      </View>
      <Text className="mt-1 font-body text-xs leading-[18px] text-sandalwood-soft">{text}</Text>
      {onOpenChat ? <Button title={t.privacy.openChat} icon={MessageCircle} size="sm" className="mt-2.5" onPress={onOpenChat} /> : null}
    </View>
  );
}

/** Shown to a blocked account instead of letting it run into ACCOUNT_BLOCKED errors. */
export function BlockedNotice({ reason, compact }: { reason: string | null; compact?: boolean }) {
  const { t, fmt } = useI18n();
  const A = t.account;
  if (compact) {
    return (
      <View className="mb-3 flex-row items-start gap-2 rounded-xl border border-danger/40 bg-danger/10 px-3.5 py-3">
        <Ban size={16} color={colors.danger} style={{ marginTop: 2 }} />
        <Text className="flex-1 font-body text-[13px] leading-5 text-danger">
          <Text className="font-body-bold text-[13px] text-danger">{A.blockedTitle}. </Text>
          {A.blockedText}
          {reason ? ` ${fmt(A.blockedReason, { reason })}` : ''}
        </Text>
      </View>
    );
  }
  return (
    <View className="items-center rounded-t-[28px] rounded-b-2xl border border-danger/30 bg-white px-6 pb-6 pt-8">
      <Ban size={44} color={colors.danger} />
      <Text className="mt-3 text-center font-heading text-xl text-sandalwood">{A.blockedTitle}</Text>
      <Text className="mt-2 text-center font-body text-sm leading-5 text-sandalwood-soft">{A.blockedText}</Text>
      {reason ? (
        <View className="mt-4 self-stretch rounded-xl border border-danger/30 bg-danger/10 px-4 py-3">
          <Text className="font-body text-[13px] text-danger">{fmt(A.blockedReason, { reason })}</Text>
        </View>
      ) : null}
    </View>
  );
}
