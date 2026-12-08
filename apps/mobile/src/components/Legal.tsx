import * as WebBrowser from 'expo-web-browser';
import { router } from 'expo-router';
import { ChevronRight, FileText, Mail, ReceiptText, ShieldCheck, Trash2, Truck, UserX } from 'lucide-react-native';
import { Pressable, View } from 'react-native';

import { Text } from './ui/AppText';
import { Button } from './ui/Button';
import { Overline } from './ui/Text';
import { env } from '@/lib/env';
import { haptic } from '@/lib/haptics';
import { colors } from '@/lib/theme';
import { useI18n } from '@/providers/I18nProvider';

type LegalPage = '/terms' | '/privacy' | '/refund-policy' | '/shipping-policy' | '/contact' | '/account-deletion';

/** Opens one of the website's legal pages in the in-app browser (needs EXPO_PUBLIC_SITE_URL). */
export function openLegal(page: LegalPage) {
  if (!env.siteUrl) return;
  haptic.tap();
  void WebBrowser.openBrowserAsync(`${env.siteUrl}${page}`).catch(() => undefined);
}

/** "Policies & help" list for the profile / account screens. Hidden when the site URL is unset. */
export function LegalLinks() {
  const { t } = useI18n();
  if (!env.siteUrl) return null;
  const rows: { page: LegalPage; label: string; icon: typeof FileText }[] = [
    { page: '/terms', label: t.legal.terms, icon: FileText },
    { page: '/privacy', label: t.legal.privacy, icon: ShieldCheck },
    { page: '/refund-policy', label: t.legal.refund, icon: ReceiptText },
    { page: '/shipping-policy', label: t.legal.shipping, icon: Truck },
    { page: '/contact', label: t.legal.contact, icon: Mail },
    { page: '/account-deletion', label: t.accountDeletion.publicPage, icon: UserX },
  ];
  return (
    <View className="mt-6">
      <Overline className="mb-2">{t.legal.title}</Overline>
      <View className="overflow-hidden rounded-2xl border border-line bg-white">
        {rows.map((r, i) => {
          const Icon = r.icon;
          return (
            <Pressable
              key={r.page}
              accessibilityRole="link"
              onPress={() => openLegal(r.page)}
              className="flex-row items-center px-4 py-3 active:bg-sand"
              style={{ borderTopWidth: i === 0 ? 0 : 1, borderTopColor: colors.sand }}>
              <Icon size={17} color={colors.goldDeep} />
              <Text className="ml-3 flex-1 font-body-semibold text-[14px] text-sandalwood">{r.label}</Text>
              <ChevronRight size={16} color={colors.muted} />
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

/** Danger zone at the bottom of the profile / account screens → the in-app deletion flow. */
export function DeleteAccountCard() {
  const { t } = useI18n();
  const D = t.accountDeletion;
  return (
    <View className="mt-8 rounded-2xl border border-danger/40 bg-white p-4">
      <Text className="font-body-bold text-[15px] text-danger">{D.dangerTitle}</Text>
      <Text className="mb-3 mt-0.5 font-body text-xs leading-[18px] text-muted">{D.dangerText}</Text>
      <Button
        title={D.cta}
        icon={Trash2}
        variant="danger"
        size="sm"
        onPress={() => {
          haptic.tap();
          router.push('/delete-account');
        }}
      />
    </View>
  );
}

/** "By continuing you agree to the Terms of Service and Privacy Policy." with tappable links. */
export function LegalNote({ className }: { className?: string }) {
  const { t } = useI18n();
  if (!env.siteUrl) return null;
  const parts = t.legal.agree.split(/(\{terms\}|\{privacy\})/);
  return (
    <Text className={`text-center font-body text-[11px] leading-4 text-muted ${className ?? ''}`}>
      {parts.map((p, i) =>
        p === '{terms}' ? (
          <Text key={i} accessibilityRole="link" onPress={() => openLegal('/terms')} className="font-body-semibold text-[11px] text-saffron-dark underline">
            {t.legal.terms}
          </Text>
        ) : p === '{privacy}' ? (
          <Text key={i} accessibilityRole="link" onPress={() => openLegal('/privacy')} className="font-body-semibold text-[11px] text-saffron-dark underline">
            {t.legal.privacy}
          </Text>
        ) : (
          p
        ),
      )}
    </Text>
  );
}
