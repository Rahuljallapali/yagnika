import { telLink, whatsappLink, type PlatformSettings } from '@yagnika/shared';
import { MessageCircle, Phone, PhoneCall } from 'lucide-react-native';
import { Linking, View } from 'react-native';

import { Text } from './ui/AppText';
import { Button } from './ui/Button';
import { cardShadow, colors } from '@/lib/theme';
import { useI18n } from '@/providers/I18nProvider';

/** "098450 12345" / "+91 98450 12345" for display. */
function displayPhone(p: string): string {
  const d = p.replace(/\D/g, '');
  if (p.startsWith('+91') && d.length === 12) return `+91 ${d.slice(2, 7)} ${d.slice(7)}`;
  if (d.length === 10) return `${d.slice(0, 5)} ${d.slice(5)}`;
  if (d.length === 11) return `${d.slice(0, 4)} ${d.slice(4)}`;
  return p;
}

/**
 * Yagnika's own helpline (Admin → Settings) — this is Yagnika's number, not a devotee's or Pandit's.
 * Hidden when no number is configured. `block`: "Don't see your pooja?" card; `inline`: questions
 * about a pooja (shown on "₹… onwards" poojas).
 */
export function Helpline({
  settings,
  variant,
  pooja,
}: {
  settings: Pick<PlatformSettings, 'helpline_phone' | 'helpline_whatsapp' | 'helpline_hours'> | null | undefined;
  variant: 'block' | 'inline';
  /** Localised pooja name for the WhatsApp message */
  pooja?: string;
}) {
  const { t, fmt, locale } = useI18n();
  const phone = settings?.helpline_phone?.trim();
  if (!phone) return null;
  const H = t.helpline;
  const hours = settings?.helpline_hours?.[locale]?.trim() || settings?.helpline_hours?.en?.trim() || null;
  const message = pooja ? fmt(H.waMessagePooja, { pooja }) : H.waMessage;
  const call = () => void Linking.openURL(telLink(phone)).catch(() => undefined);
  const chat = () => void Linking.openURL(whatsappLink(phone, message)).catch(() => undefined);

  const buttons = (
    <View className="mt-3 flex-row gap-2">
      <View className="flex-1">
        <Button title={fmt(H.call, { phone: displayPhone(phone) })} icon={Phone} size="sm" variant={variant === 'block' ? 'primary' : 'outline'} onPress={call} />
      </View>
      {settings?.helpline_whatsapp ? (
        <View style={{ minWidth: 120 }}>
          <Button title={H.whatsapp} icon={MessageCircle} size="sm" variant="outline" onPress={chat} />
        </View>
      ) : null}
    </View>
  );

  if (variant === 'inline') {
    return (
      <View className="mt-4 rounded-2xl border border-gold/50 bg-sand px-4 py-3">
        <View className="flex-row items-center gap-2">
          <PhoneCall size={16} color={colors.saffron} />
          <Text className="flex-1 font-body-semibold text-[13px] text-sandalwood">{H.questions}</Text>
        </View>
        {hours ? <Text className="mt-0.5 font-body text-xs text-muted">{fmt(H.hours, { hours })}</Text> : null}
        {buttons}
      </View>
    );
  }

  return (
    <View className="mt-6 items-center rounded-t-[28px] rounded-b-2xl border border-gold/60 bg-white px-5 pb-5 pt-6" style={cardShadow}>
      <View className="h-14 w-14 items-center justify-center rounded-full" style={{ backgroundColor: colors.saffron }}>
        <PhoneCall size={24} color={colors.white} />
      </View>
      <Text className="mt-3 text-center font-heading text-lg text-sandalwood">{H.title}</Text>
      <Text className="mt-1 text-center font-body text-[13px] leading-5 text-sandalwood-soft">{H.text}</Text>
      {hours ? <Text className="mt-1 text-center font-body text-xs text-muted">{fmt(H.hours, { hours })}</Text> : null}
      <View className="self-stretch">{buttons}</View>
    </View>
  );
}
