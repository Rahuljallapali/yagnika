import { EarningsView } from '@/components/priest/EarningsView';
import { AppHeader, Screen } from '@/components/ui/Screen';
import { useSignedInUser } from '@/providers/AuthProvider';
import { useI18n } from '@/providers/I18nProvider';

/** Earnings & payouts: balance with Yagnika (my_priest_balance) and the payout history. */
export default function PriestEarnings() {
  const { t } = useI18n();
  const { userId } = useSignedInUser();
  return (
    <Screen inTabs header={<AppHeader title={t.earnings.title} back={false} logo />}>
      <EarningsView priestId={userId} />
    </Screen>
  );
}
