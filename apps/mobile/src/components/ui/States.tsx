import type { LucideIcon } from 'lucide-react-native';
import { AlertTriangle } from 'lucide-react-native';
import type { ReactNode } from 'react';
import { ActivityIndicator, View } from 'react-native';

import { Diya } from '../brand/Diya';
import { Text } from './AppText';
import { Button } from './Button';
import { colors } from '@/lib/theme';
import { useI18n } from '@/providers/I18nProvider';

export function LoadingView({ label }: { label?: string }) {
  const { t } = useI18n();
  return (
    <View className="flex-1 items-center justify-center py-16">
      <Diya size={36} />
      <Text className="mt-3 font-body-medium text-sm text-sandalwood-soft">{label ?? t.app.lamp}</Text>
    </View>
  );
}

export function InlineLoader() {
  return (
    <View className="items-center py-6">
      <ActivityIndicator color={colors.saffron} />
    </View>
  );
}

export function ErrorView({ message, onRetry }: { message: string; onRetry?: () => void }) {
  const { t } = useI18n();
  return (
    <View className="items-center px-6 py-12">
      <AlertTriangle size={30} color={colors.danger} />
      <Text className="mt-3 text-center font-body-medium text-[15px] text-ink">{message}</Text>
      {onRetry ? <Button title={t.common.tryAgain} variant="outline" block={false} className="mt-4" onPress={onRetry} /> : null}
    </View>
  );
}

export function EmptyState({ icon: Icon, title, body, action }: { icon: LucideIcon; title: string; body?: string; action?: ReactNode }) {
  return (
    <View className="items-center px-6 py-10">
      <View className="h-16 w-16 items-center justify-center rounded-full bg-sand">
        <Icon size={28} color={colors.saffron} />
      </View>
      <Text className="mt-3 text-center font-heading text-lg text-sandalwood">{title}</Text>
      {body ? <Text className="mt-1.5 text-center font-body text-sm leading-5 text-muted">{body}</Text> : null}
      {action ? <View className="mt-4 self-stretch">{action}</View> : null}
    </View>
  );
}

export function Banner({ tone = 'info', children }: { tone?: 'info' | 'warn' | 'error' | 'success'; children: ReactNode }) {
  const box = {
    info: 'bg-sand border-gold/60',
    warn: 'bg-sand-deep/50 border-gold',
    error: 'bg-danger/10 border-danger/40',
    success: 'bg-success/10 border-success/40',
  }[tone];
  return <View className={`mb-3 rounded-xl border px-3.5 py-3 ${box}`}>{children}</View>;
}

export function BannerText({ children, tone = 'info' }: { children: ReactNode; tone?: 'info' | 'warn' | 'error' | 'success' }) {
  const color = { info: 'text-sandalwood', warn: 'text-sandalwood', error: 'text-danger', success: 'text-success' }[tone];
  return <Text className={`font-body-medium text-[13px] leading-5 ${color}`}>{children}</Text>;
}
