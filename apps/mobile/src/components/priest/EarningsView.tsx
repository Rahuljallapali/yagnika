import { formatINR, todayIST } from '@yagnika/shared';
import { router, useFocusEffect } from 'expo-router';
import { ArrowDownLeft, ArrowUpRight, ChevronRight, History, Info } from 'lucide-react-native';
import { useCallback, useMemo } from 'react';
import { Pressable, View } from 'react-native';

import { TempleArchCard } from '../brand/TempleArch';
import { Text } from '../ui/AppText';
import { Card } from '../ui/Card';
import { EmptyState, ErrorView, LoadingView } from '../ui/States';
import { Caption, Overline } from '../ui/Text';
import { useAsync } from '@/hooks/useAsync';
import { formatDateL, formatDateTimeL } from '@/i18n/format';
import { useSettings } from '@/hooks/useCatalog';
import { fetchMyBalance, fetchMyPayouts, fetchPriestJobs, priestEarning } from '@/lib/api';
import { colors } from '@/lib/theme';
import { useI18n } from '@/providers/I18nProvider';

function Tile({ label, value, hint }: { label: string; value: string; hint?: string | null }) {
  return (
    <Card className="mb-3 w-[48.5%]">
      <Text className="font-body-semibold text-xs text-muted">{label}</Text>
      <Text className="mt-1 font-heading text-lg text-sandalwood">{value}</Text>
      {hint ? <Text className="font-body text-[11px] leading-4 text-muted">{hint}</Text> : null}
    </Card>
  );
}

/**
 * What the Pandit earned on Yagnika, the cash they collected and what has been settled — from
 * my_priest_balance() and their own priest_payouts rows. `readOnly` (suspended Pandits) hides the
 * links into the job screens.
 */
export function EarningsView({ priestId, readOnly = false }: { priestId: string; readOnly?: boolean }) {
  const { t, fmt, locale } = useI18n();
  const E = t.earnings;
  const settings = useSettings();
  const pct = settings.data?.commission_percent ?? 20;
  const data = useAsync(async () => {
    const [balance, payouts, jobs] = await Promise.all([fetchMyBalance(), fetchMyPayouts(priestId), fetchPriestJobs(priestId)]);
    return { balance, payouts, jobs };
  }, [priestId]);

  useFocusEffect(
    useCallback(() => {
      void data.reload({ silent: true });
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []),
  );

  const month = useMemo(() => {
    const prefix = todayIST().slice(0, 7);
    const done = (data.data?.jobs ?? []).filter((b) => b.status === 'COMPLETED' && todayIST(new Date(b.completed_at ?? b.scheduled_start)).startsWith(prefix));
    return { amount: done.reduce((n, b) => n + priestEarning(b), 0), count: done.length };
  }, [data.data]);

  if (data.loading) return <LoadingView />;
  if (data.error || !data.data) return <ErrorView message={data.error ?? t.common.somethingWrong} onRetry={() => void data.reload()} />;

  const b = data.data.balance ?? {
    completed_bookings: 0,
    earned: 0,
    cash_collected: 0,
    paid_to_priest: 0,
    received_from_priest: 0,
    balance: 0,
    last_payout_at: null,
  };
  const payouts = data.data.payouts;
  const tone = b.balance > 0 ? colors.success : b.balance < 0 ? colors.danger : colors.sandalwood;

  return (
    <View>
      <TempleArchCard style={{ marginBottom: 16 }}>
        <Overline>{E.balance}</Overline>
        <Text className="mt-1 font-heading text-[32px]" style={{ color: tone }}>
          {b.balance < 0 ? `− ${formatINR(-b.balance)}` : formatINR(b.balance)}
        </Text>
        <Text className="font-body-semibold text-[14px] text-sandalwood">
          {b.balance > 0 ? fmt(E.owedToYou, { amount: formatINR(b.balance) }) : b.balance < 0 ? fmt(E.youOwe, { amount: formatINR(-b.balance) }) : E.settled}
        </Text>
        {b.last_payout_at ? <Caption className="mt-1">{fmt(E.lastPayout, { date: formatDateL(b.last_payout_at, locale) })}</Caption> : null}
      </TempleArchCard>

      <View className="flex-row flex-wrap justify-between">
        <Tile label={t.earningsApp.thisMonth} value={formatINR(month.amount)} hint={`${t.earningsApp.thisMonthHint} · ${month.count}`} />
        <Tile label={E.completed} value={String(b.completed_bookings)} />
        <Tile label={E.earned} value={formatINR(b.earned)} hint={E.earnedHint} />
        <Tile label={E.cash} value={`− ${formatINR(b.cash_collected)}`} hint={E.cashHint} />
        <Tile label={E.paidToYou} value={`− ${formatINR(b.paid_to_priest)}`} hint={E.paidToYouHint} />
        <Tile label={E.paidByYou} value={`+ ${formatINR(b.received_from_priest)}`} hint={E.paidByYouHint} />
      </View>

      <View className="mb-4 flex-row gap-3 rounded-xl border border-gold/40 bg-sand px-4 py-3">
        <Info size={16} color={colors.goldDeep} style={{ marginTop: 2 }} />
        <View className="flex-1 gap-1">
          <Text className="font-body-bold text-[13px] text-sandalwood">{E.formula}</Text>
          <Text className="font-body text-[13px] leading-5 text-sandalwood">{E.explainPositive}</Text>
          <Text className="font-body text-[13px] leading-5 text-sandalwood">{E.explainNegative}</Text>
        </View>
      </View>

      <View className="mb-4 rounded-xl border border-saffron/40 bg-white px-4 py-3">
        <Text className="font-body-bold text-[13px] text-sandalwood">{t.commission.earningsTitle}</Text>
        <Text className="mt-1 font-body text-[13px] leading-5 text-sandalwood">{fmt(t.commission.earningsText, { pct, rest: 100 - pct })}</Text>
        <Caption className="mt-1">{t.commission.earningsLegacy}</Caption>
      </View>

      {!readOnly ? (
        <Pressable onPress={() => router.push('/past-jobs')} className="mb-4 flex-row items-center rounded-2xl border border-line bg-white p-4 active:opacity-80">
          <View className="h-10 w-10 items-center justify-center rounded-full bg-sand">
            <History size={20} color={colors.saffron} />
          </View>
          <View className="ml-3 flex-1">
            <Text className="font-body-bold text-[15px] text-sandalwood">{t.earningsApp.pastJobs}</Text>
            <Caption>{t.earningsApp.pastJobsHint}</Caption>
          </View>
          <ChevronRight size={18} color={colors.muted} />
        </Pressable>
      ) : null}

      <Overline className="mb-2">{E.history}</Overline>
      {payouts.length === 0 ? (
        <EmptyState icon={History} title={E.empty} />
      ) : (
        payouts.map((p) => {
          const toMe = p.direction === 'TO_PRIEST';
          const Icon = toMe ? ArrowDownLeft : ArrowUpRight;
          const color = toMe ? colors.success : colors.saffronDark;
          return (
            <Card key={p.id} className="mb-2.5">
              <View className="flex-row items-center">
                <Icon size={18} color={color} />
                <View className="ml-2.5 flex-1">
                  <Text className="font-body-bold text-[14px]" style={{ color }}>
                    {toMe ? E.toPriest : E.fromPriest}
                  </Text>
                  <Caption>
                    {formatDateTimeL(p.paid_at, locale)} · {E.methods[p.method] ?? p.method}
                    {p.reference ? ` · ${p.reference}` : ''}
                  </Caption>
                  {p.note ? <Caption>{p.note}</Caption> : null}
                </View>
                <Text className="font-body-bold text-[15px]" style={{ color }}>
                  {formatINR(p.amount)}
                </Text>
              </View>
            </Card>
          );
        })
      )}
      <Caption className="mt-2">{E.help}</Caption>
    </View>
  );
}
