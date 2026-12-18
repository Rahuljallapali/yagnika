import { formatINR, formatTimeIST, localized, type Lead, type Pooja } from '@yagnika/shared';
import { CalendarClock, Check, Languages, MapPin, PackageCheck, ShoppingBasket, Users, X, Zap } from 'lucide-react-native';
import { View } from 'react-native';

import { PoojaImage } from './media/PoojaImage';
import { Text } from './ui/AppText';
import { Button } from './ui/Button';
import { Badge } from './ui/Card';
import { languageName } from '@/i18n';
import { formatDateL, muhuratLabelL, timeAgoL } from '@/i18n/format';
import { cardShadow, colors } from '@/lib/theme';
import { useI18n } from '@/providers/I18nProvider';

export function LeadCard({
  lead,
  pooja,
  onAccept,
  onDecline,
  busy,
}: {
  lead: Lead;
  /** Catalog row for the lead's pooja (localised name, picture), when known */
  pooja?: Pick<Pooja, 'name' | 'translations' | 'image_url' | 'slug' | 'deity' | 'pandits_needed'> | null;
  onAccept: () => void;
  onDecline: () => void;
  busy: 'accept' | 'decline' | null;
}) {
  const { t, fmt, locale } = useI18n();
  const P = t.priest;
  const kit = lead.samagri_option === 'KIT';
  const name = pooja ? localized(pooja, 'name', locale) : lead.pooja_name;
  return (
    <View className="mb-4 overflow-hidden rounded-3xl border-2 bg-white" style={[cardShadow, { borderColor: lead.is_direct_request ? colors.saffron : colors.line }]}>
      <View className="flex-row">
        <PoojaImage pooja={{ slug: lead.pooja_slug, deity: lead.deity, image_url: pooja?.image_url }} height={100} width={90} />
        <View className="flex-1 p-3">
          <View className="flex-row items-center justify-between">
            {lead.is_direct_request ? (
              <View className="flex-row items-center gap-1 rounded-full bg-vermilion px-2 py-0.5">
                <Zap size={11} color={colors.white} />
                <Text className="font-body-bold text-[10px] tracking-wide text-white">{P.direct.toUpperCase()}</Text>
              </View>
            ) : (
              <Badge label={P.open} tone="gold" />
            )}
            <Text className="font-body text-[11px] text-muted">{timeAgoL(lead.created_at, locale)}</Text>
          </View>
          <Text numberOfLines={1} className="mt-1 font-body-bold text-base text-sandalwood">
            {name}
          </Text>
          <View className="mt-0.5 flex-row items-center gap-1">
            <MapPin size={12} color={colors.saffronDark} />
            <Text className="font-body-bold text-xs text-saffron-dark">{fmt(P.kmAway, { n: lead.distance_km.toFixed(1) })}</Text>
            <Text numberOfLines={1} className="flex-1 font-body text-xs text-muted">
              · {lead.locality}, {lead.city} {lead.pincode}
            </Text>
          </View>
          {pooja && pooja.pandits_needed > 1 ? (
            <View className="mt-0.5 flex-row items-center gap-1">
              <Users size={12} color={colors.saffronDark} />
              <Text numberOfLines={2} className="flex-1 font-body-semibold text-xs text-saffron-dark">
                {fmt(P.team, { n: pooja.pandits_needed })}
              </Text>
            </View>
          ) : null}
          {lead.preferred_language ? (
            <View className="mt-0.5 flex-row items-center gap-1">
              <Languages size={12} color={colors.goldDeep} />
              <Text numberOfLines={1} className="flex-1 font-body-semibold text-xs text-sandalwood">
                {fmt(P.langPref, { lang: languageName(t, lead.preferred_language) })}
              </Text>
            </View>
          ) : null}
        </View>
      </View>

      <View className="px-4 pb-4 pt-3">
        <View className="flex-row items-start gap-2">
          <CalendarClock size={15} color={colors.goldDeep} style={{ marginTop: 2 }} />
          <View className="flex-1">
            <Text className="font-body-bold text-[14px] text-sandalwood">
              {formatDateL(lead.scheduled_start, locale)} · {formatTimeIST(lead.scheduled_start)} – {formatTimeIST(lead.scheduled_end)}
            </Text>
            <Text className="font-body text-xs text-muted">{muhuratLabelL(lead.muhurat_label, locale)}</Text>
          </View>
        </View>
        <View className="mt-2 flex-row items-center gap-2">
          {kit ? <PackageCheck size={15} color={colors.vermilion} /> : <ShoppingBasket size={15} color={colors.goldDeep} />}
          <Text className="flex-1 font-body-medium text-[13px]" style={{ color: kit ? colors.vermilion : colors.ink }}>
            {kit ? fmt(P.bringKit, { amount: formatINR(lead.samagri_amount) }) : P.devoteeArranges}
          </Text>
        </View>

        {lead.direct_balance != null ? (
          // Commission booking: what the Pandit collects directly is the headline (never the offer discount).
          <View className="mt-3 rounded-2xl bg-sand px-3.5 py-2.5">
            <View className="flex-row items-end justify-between">
              <View className="flex-1 pr-2">
                <Text className="font-body-semibold text-[11px] uppercase tracking-wider text-gold-deep">{t.commission.youCollect}</Text>
                <Text className="font-heading text-xl text-sandalwood">{formatINR(lead.direct_balance)}</Text>
              </View>
              <Badge label={t.commission.confirmedOnline} tone="success" />
            </View>
            <Text className="mt-0.5 font-body text-[11px] leading-4 text-muted">
              {t.price.dakshina} {formatINR(lead.dakshina_amount)} · {t.commission.commissionPaid} {formatINR(lead.commission_amount ?? 0)}
            </Text>
          </View>
        ) : (
          <View className="mt-3 flex-row items-end justify-between rounded-2xl bg-sand px-3.5 py-2.5">
            <View className="flex-1 pr-2">
              <Text className="font-body-semibold text-[11px] uppercase tracking-wider text-gold-deep">{t.price.dakshina}</Text>
              <Text className="font-heading text-xl text-sandalwood">{formatINR(lead.dakshina_amount)}</Text>
            </View>
            <Badge label={lead.payment_option === 'ADVANCE' ? P.advancePaid : P.payAfter} tone={lead.payment_option === 'ADVANCE' ? 'success' : 'muted'} />
          </View>
        )}

        <View className="mt-3 flex-row gap-3">
          <View style={{ width: 124 }}>
            <Button title={P.decline} icon={X} variant="outline" loading={busy === 'decline'} disabled={!!busy} onPress={onDecline} />
          </View>
          <View className="flex-1">
            <Button title={P.accept} icon={Check} loading={busy === 'accept'} disabled={!!busy} onPress={onAccept} />
          </View>
        </View>
      </View>
    </View>
  );
}
