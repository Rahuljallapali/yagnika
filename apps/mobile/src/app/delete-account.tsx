import { telLink, type AccountDeletionBlocker } from '@yagnika/shared';
import { Redirect, router, type Href } from 'expo-router';
import * as WebBrowser from 'expo-web-browser';
import { CircleCheck, CircleMinus, Mail, RefreshCw, Trash2, TriangleAlert } from 'lucide-react-native';
import { useState } from 'react';
import { Linking, View } from 'react-native';

import { Text } from '@/components/ui/AppText';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Field } from '@/components/ui/Field';
import { AppHeader, Screen } from '@/components/ui/Screen';
import { Banner, BannerText, InlineLoader } from '@/components/ui/States';
import { Body, Caption, H2, Overline } from '@/components/ui/Text';
import { useAsync } from '@/hooks/useAsync';
import { useSettings } from '@/hooks/useCatalog';
import { clearLocalAccountData, deleteMyAccount, fetchMyDeletionBlockers } from '@/lib/accountDeletion';
import { env } from '@/lib/env';
import { haptic } from '@/lib/haptics';
import { colors } from '@/lib/theme';
import { useAuth } from '@/providers/AuthProvider';
import { useI18n } from '@/providers/I18nProvider';

/**
 * In-app account deletion (Google Play / App Store requirement). Explains what is deleted and what
 * is kept anonymised, shows what still blocks deletion with a way to fix it, then requires typing
 * DELETE before calling the delete-account Edge Function.
 */
export default function DeleteAccount() {
  const { t } = useI18n();
  const D = t.accountDeletion;
  const { session, profile } = useAuth();
  const [typed, setTyped] = useState('');
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);
  const blockers = useAsync(fetchMyDeletionBlockers, [session?.user.id], !!session);
  const isPandit = profile?.role === 'PRIEST';
  const settings = useSettings();

  if (done) return null;
  if (!session) return <Redirect href="/" />;

  const go = (href: Href) => router.push(href);
  // Website contact page, else Yagnika's helpline, else the support email from Admin → Settings.
  const helpline = settings.data?.helpline_phone?.trim() || null;
  const supportEmail = settings.data?.support_email?.trim() || null;
  const canContact = !!env.siteUrl || !!helpline || !!supportEmail;
  const contactSupport = () => {
    if (env.siteUrl) void WebBrowser.openBrowserAsync(`${env.siteUrl}/contact`).catch(() => undefined);
    else if (helpline) void Linking.openURL(telLink(helpline)).catch(() => undefined);
    else if (supportEmail) void Linking.openURL(`mailto:${supportEmail}`).catch(() => undefined);
  };
  const contactButton = canContact ? <Button title={D.contact} icon={Mail} variant="ghost" size="sm" block={false} onPress={contactSupport} /> : null;

  const actionFor = (b: AccountDeletionBlocker) => {
    switch (b) {
      case 'ACTIVE_BOOKINGS':
        return <Button title={isPandit ? D.openJobs : D.openBookings} variant="outline" size="sm" block={false} onPress={() => go(isPandit ? '/jobs' : '/bookings')} />;
      case 'ACTIVE_ORDERS':
        return <Button title={D.openOrders} variant="outline" size="sm" block={false} onPress={() => go('/orders')} />;
      case 'REFUND_DUE':
        return isPandit ? null : <Button title={D.openHistory} variant="outline" size="sm" block={false} onPress={() => go('/history')} />;
      case 'PAYOUT_DUE':
        return (
          <View className="flex-row flex-wrap gap-2">
            <Button title={D.openEarnings} variant="outline" size="sm" block={false} onPress={() => go(isPandit ? '/payouts' : '/history')} />
            {contactButton}
          </View>
        );
      case 'ADMIN_ACCOUNT':
        return contactButton;
      default:
        return null;
    }
  };

  const remove = async () => {
    if (typed.trim() !== 'DELETE') return;
    setDeleting(true);
    setError(null);
    haptic.impact();
    const res = await deleteMyAccount();
    if (res.ok) {
      haptic.success();
      setDone(true);
      await clearLocalAccountData();
      router.replace('/goodbye');
      return;
    }
    haptic.error();
    if ('blockers' in res) blockers.setData(res.blockers);
    else setError(res.message);
    setDeleting(false);
  };

  const list = blockers.data ?? [];
  const canDelete = !blockers.loading && !blockers.error && list.length === 0;

  return (
    <Screen header={<AppHeader title={D.title} fallback="/" />} refreshing={blockers.refreshing} onRefresh={() => void blockers.reload()}>
      <View className="mb-4 flex-row items-start gap-2 rounded-2xl border border-danger/40 bg-danger/10 px-4 py-3">
        <TriangleAlert size={18} color={colors.danger} style={{ marginTop: 2 }} />
        <Text className="flex-1 font-body-semibold text-[14px] leading-5 text-danger">{D.intro}</Text>
      </View>

      <Card className="mb-3">
        <Overline className="mb-2">{D.deletedTitle}</Overline>
        {D.deletedItems.map((item) => (
          <View key={item} className="mb-1.5 flex-row items-start gap-2">
            <Trash2 size={14} color={colors.danger} style={{ marginTop: 3 }} />
            <Body className="flex-1 text-[14px]">{item}</Body>
          </View>
        ))}
      </Card>
      <Card className="mb-4">
        <Overline className="mb-2">{D.keptTitle}</Overline>
        {D.keptItems.map((item) => (
          <View key={item} className="mb-1.5 flex-row items-start gap-2">
            <CircleMinus size={14} color={colors.goldDeep} style={{ marginTop: 3 }} />
            <Body className="flex-1 text-[14px]">{item}</Body>
          </View>
        ))}
      </Card>

      {blockers.loading ? (
        <View className="items-center py-4">
          <InlineLoader />
          <Caption>{D.checking}</Caption>
        </View>
      ) : blockers.error ? (
        <Banner tone="error">
          <BannerText tone="error">{blockers.error}</BannerText>
        </Banner>
      ) : list.length > 0 ? (
        <Card className="mb-4" style={{ borderColor: colors.gold }}>
          <H2 className="mb-2 text-lg">{D.blockedTitle}</H2>
          {list.map((b) => (
            <View key={b} className="mb-3 border-b border-sand pb-3">
              <View className="flex-row items-start gap-2">
                <TriangleAlert size={15} color={colors.goldDeep} style={{ marginTop: 3 }} />
                <Body className="flex-1 text-[14px]">{D.blockers[b] ?? b}</Body>
              </View>
              <View className="ml-6 mt-2">{actionFor(b)}</View>
            </View>
          ))}
          <Button title={D.recheck} icon={RefreshCw} variant="ghost" size="sm" onPress={() => void blockers.reload()} />
        </Card>
      ) : (
        <Card className="mb-4">
          <View className="mb-2 flex-row items-center gap-2">
            <CircleCheck size={16} color={colors.success} />
            <Overline>{D.dangerTitle}</Overline>
          </View>
          <Field
            label={D.typeLabel}
            hint={D.typeHint}
            value={typed}
            onChangeText={(v) => setTyped(v.toUpperCase())}
            autoCapitalize="characters"
            autoCorrect={false}
            placeholder="DELETE"
          />
          {error ? (
            <Banner tone="error">
              <BannerText tone="error">{error}</BannerText>
            </Banner>
          ) : null}
          <Button title={D.confirm} icon={Trash2} variant="danger" loading={deleting} disabled={!canDelete || typed.trim() !== 'DELETE'} onPress={() => void remove()} />
        </Card>
      )}
    </Screen>
  );
}
