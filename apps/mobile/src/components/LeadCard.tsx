import { formatDateIST, formatINR, formatTimeIST, timeAgo, type Lead } from '@yagnika/shared';
import { CalendarClock, Check, MapPin, PackageCheck, ShoppingBasket, X, Zap } from 'lucide-react-native';
import { Text, View } from 'react-native';

import { PoojaArt } from './brand/PoojaArt';
import { Button } from './ui/Button';
import { Badge } from './ui/Card';
import { cardShadow, colors } from '@/lib/theme';

export function LeadCard({
  lead,
  onAccept,
  onDecline,
  busy,
}: {
  lead: Lead;
  onAccept: () => void;
  onDecline: () => void;
  busy: 'accept' | 'decline' | null;
}) {
  const kit = lead.samagri_option === 'KIT';
  const earning = lead.dakshina_amount + lead.samagri_amount;
  return (
    <View
      className="mb-4 overflow-hidden rounded-3xl border-2 bg-white"
      style={[cardShadow, { borderColor: lead.is_direct_request ? colors.saffron : colors.line }]}>
      <View className="flex-row">
        <PoojaArt slug={lead.pooja_slug} deity={lead.deity} height={96} radius={0} style={{ width: 86 }} />
        <View className="flex-1 p-3">
          <View className="flex-row items-center justify-between">
            {lead.is_direct_request ? (
              <View className="flex-row items-center gap-1 rounded-full bg-vermilion px-2 py-0.5">
                <Zap size={11} color={colors.white} />
                <Text className="font-body-bold text-[10px] tracking-wide text-white">DIRECT REQUEST</Text>
              </View>
            ) : (
              <Badge label="NEARBY" tone="gold" />
            )}
            <Text className="font-body text-[11px] text-muted">{timeAgo(lead.created_at)}</Text>
          </View>
          <Text numberOfLines={1} className="mt-1 font-body-bold text-base text-sandalwood">
            {lead.pooja_name}
          </Text>
          <View className="mt-0.5 flex-row items-center gap-1">
            <MapPin size={12} color={colors.saffronDark} />
            <Text className="font-body-bold text-xs text-saffron-dark">{lead.distance_km.toFixed(1)} km</Text>
            <Text numberOfLines={1} className="flex-1 font-body text-xs text-muted">
              · {lead.locality}, {lead.city} {lead.pincode}
            </Text>
          </View>
        </View>
      </View>

      <View className="px-4 pb-4 pt-3">
        <View className="flex-row items-start gap-2">
          <CalendarClock size={15} color={colors.goldDeep} style={{ marginTop: 2 }} />
          <View className="flex-1">
            <Text className="font-body-bold text-[14px] text-sandalwood">
              {formatDateIST(lead.scheduled_start)} · {formatTimeIST(lead.scheduled_start)} – {formatTimeIST(lead.scheduled_end)}
            </Text>
            <Text className="font-body text-xs text-muted">{lead.muhurat_label}</Text>
          </View>
        </View>
        <View className="mt-2 flex-row items-center gap-2">
          {kit ? <PackageCheck size={15} color={colors.vermilion} /> : <ShoppingBasket size={15} color={colors.goldDeep} />}
          <Text className="font-body-medium text-[13px]" style={{ color: kit ? colors.vermilion : colors.ink }}>
            {kit ? `Bring full Samagri Kit (+${formatINR(lead.samagri_amount)})` : 'Devotee arranges Samagri'}
          </Text>
        </View>

        <View className="mt-3 flex-row items-end justify-between rounded-2xl bg-sand px-3.5 py-2.5">
          <View>
            <Text className="font-body-semibold text-[11px] uppercase tracking-wider text-gold-deep">Dakshina</Text>
            <Text className="font-heading text-xl text-sandalwood">{formatINR(lead.dakshina_amount)}</Text>
            {kit ? <Text className="font-body text-[11px] text-muted">+ {formatINR(lead.samagri_amount)} kit · {formatINR(earning)} total</Text> : null}
          </View>
          <Badge
            label={lead.payment_option === 'ADVANCE' ? 'Advance paid' : 'Pay after pooja'}
            tone={lead.payment_option === 'ADVANCE' ? 'success' : 'muted'}
          />
        </View>

        <View className="mt-3 flex-row gap-3">
          <View style={{ width: 120 }}>
            <Button title="Decline" icon={X} variant="outline" loading={busy === 'decline'} disabled={!!busy} onPress={onDecline} />
          </View>
          <View className="flex-1">
            <Button title="Accept" icon={Check} loading={busy === 'accept'} disabled={!!busy} onPress={onAccept} />
          </View>
        </View>
      </View>
    </View>
  );
}
