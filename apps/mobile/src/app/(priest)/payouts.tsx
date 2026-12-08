import { EarningsView } from '@/components/priest/EarningsView';
import { AppHeader, Screen } from '@/components/ui/Screen';
import { useSignedInUser } from '@/providers/AuthProvider';
import { useI18n } from '@/providers/I18nProvider';

/** Read-only earnings & payouts for a Pandit outside the tabs (e.g. while suspended). */
export default function PriestPayouts() {
  const { t } = useI18n();
  const { userId } = useSignedInUser();
  return (
    <Screen header={<AppHeader title={t.earnings.title} fallback="/activation" />}>
      <EarningsView priestId={userId} readOnly />
    </Screen>
  );
}
