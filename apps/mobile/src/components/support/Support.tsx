import { router } from 'expo-router';
import { ChevronRight, LifeBuoy } from 'lucide-react-native';
import { Pressable, View } from 'react-native';

import { Text } from '../ui/AppText';
import { Button } from '../ui/Button';
import { Caption } from '../ui/Text';
import { useSupportUnread } from '@/hooks/useSupportUnread';
import { haptic } from '@/lib/haptics';
import { colors } from '@/lib/theme';
import { useAuth } from '@/providers/AuthProvider';
import { useI18n } from '@/providers/I18nProvider';

/** "Help & support" row for the profile / account screens, with the unread-reply count. */
export function SupportLink({ className = 'mt-3' }: { className?: string }) {
  const { t } = useI18n();
  const { userId } = useAuth();
  const unread = useSupportUnread(userId);
  return (
    <Pressable
      accessibilityRole="button"
      onPress={() => {
        haptic.tap();
        router.push('/support');
      }}
      className={`${className} flex-row items-center rounded-2xl border border-line bg-white p-4 active:opacity-80`}>
      <View className="h-10 w-10 items-center justify-center rounded-full bg-sand">
        <LifeBuoy size={20} color={colors.saffron} />
      </View>
      <View className="ml-3 flex-1">
        <Text className="font-body-bold text-[15px] text-sandalwood">{t.support.title}</Text>
        <Caption>{t.support.hint}</Caption>
      </View>
      {unread > 0 ? (
        <View className="mr-2 min-w-[22px] items-center rounded-full bg-vermilion px-1.5 py-0.5">
          <Text className="font-body-bold text-[11px] text-white">{unread > 9 ? '9+' : unread}</Text>
        </View>
      ) : null}
      <ChevronRight size={18} color={colors.muted} />
    </Pressable>
  );
}

/** "Contact support about this booking / order" — opens a new conversation pre-filled with it. */
export function ContactSupportButton({
  bookingId,
  orderId,
  code,
  label,
  className = 'mt-2',
}: {
  bookingId?: string;
  orderId?: string;
  code?: string;
  label?: string;
  className?: string;
}) {
  const { t } = useI18n();
  return (
    <Button
      title={label ?? (bookingId ? t.support.contactBooking : orderId ? t.support.contactOrder : t.support.contact)}
      icon={LifeBuoy}
      variant="ghost"
      size="sm"
      className={className}
      onPress={() =>
        router.push({
          pathname: '/support/new',
          params: { ...(bookingId ? { bookingId } : {}), ...(orderId ? { orderId } : {}), ...(code ? { code } : {}) },
        })
      }
    />
  );
}
