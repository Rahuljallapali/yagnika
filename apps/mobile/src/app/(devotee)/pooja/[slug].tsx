import { computeQuote, formatDuration, formatINR, groupSamagri, type SamagriOption } from '@yagnika/shared';
import { router, useLocalSearchParams } from 'expo-router';
import { ChevronLeft, Clock, Download, PackageCheck, Share2, ShoppingBasket } from 'lucide-react-native';
import { useMemo, useState } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { PriceBreakdown } from '@/components/PriceBreakdown';
import { SamagriChecklist } from '@/components/SamagriChecklist';
import { OrnateDivider } from '@/components/brand/Divider';
import { PoojaArt } from '@/components/brand/PoojaArt';
import { Button } from '@/components/ui/Button';
import { Badge, Card } from '@/components/ui/Card';
import { Banner, BannerText, ErrorView, LoadingView } from '@/components/ui/States';
import { Body, Caption, H1, Mantra, Overline } from '@/components/ui/Text';
import { useAsync } from '@/hooks/useAsync';
import { fetchPoojaBySlug, fetchSamagri, fetchSettings } from '@/lib/api';
import { errorMessage } from '@/lib/errors';
import { haptic } from '@/lib/haptics';
import { downloadSamagriPdf, shareSamagriText } from '@/lib/samagriExport';
import { cardShadow, colors } from '@/lib/theme';

function OptionCard({
  selected,
  onPress,
  icon: Icon,
  title,
  subtitle,
  price,
}: {
  selected: boolean;
  onPress: () => void;
  icon: typeof ShoppingBasket;
  title: string;
  subtitle: string;
  price: string;
}) {
  return (
    <Pressable
      accessibilityRole="radio"
      accessibilityState={{ checked: selected }}
      onPress={() => {
        haptic.tap();
        onPress();
      }}
      className="mb-3 flex-row items-center rounded-2xl border-2 p-3.5"
      style={[cardShadow, { borderColor: selected ? colors.saffron : colors.line, backgroundColor: selected ? colors.sand : colors.white }]}>
      <View className="h-11 w-11 items-center justify-center rounded-xl" style={{ backgroundColor: selected ? colors.saffron : colors.sand }}>
        <Icon size={22} color={selected ? colors.white : colors.saffron} />
      </View>
      <View className="mx-3 flex-1">
        <Text className="font-body-bold text-[14px] text-sandalwood">{title}</Text>
        <Text className="font-body text-xs leading-4 text-muted">{subtitle}</Text>
      </View>
      <Text className="font-body-bold text-[14px] text-saffron-dark">{price}</Text>
    </Pressable>
  );
}

export default function PoojaDetails() {
  const { slug } = useLocalSearchParams<{ slug: string }>();
  const insets = useSafeAreaInsets();
  const [samagri, setSamagri] = useState<SamagriOption>('SELF');
  const [exporting, setExporting] = useState<'share' | 'pdf' | null>(null);
  const [exportError, setExportError] = useState<string | null>(null);

  const { data, error, loading, reload } = useAsync(async () => {
    const pooja = await fetchPoojaBySlug(slug);
    if (!pooja) return null;
    const [rows, settings] = await Promise.all([fetchSamagri(pooja.id), fetchSettings()]);
    return { pooja, groups: groupSamagri(rows), settings };
  }, [slug]);

  const quote = useMemo(
    () => (data ? computeQuote(data.pooja, samagri, 'ADVANCE', data.settings) : null),
    [data, samagri],
  );

  if (loading) return <LoadingView />;
  if (error || !data) {
    return (
      <View style={{ flex: 1, backgroundColor: colors.parchment, paddingTop: insets.top + 40 }}>
        <ErrorView message={error ?? 'This pooja is no longer available.'} onRetry={error ? () => void reload() : undefined} />
        <Button title="Back to poojas" variant="ghost" onPress={() => router.replace('/poojas')} />
      </View>
    );
  }

  const { pooja, groups } = data;

  const runExport = async (kind: 'share' | 'pdf') => {
    setExporting(kind);
    setExportError(null);
    try {
      if (kind === 'share') await shareSamagriText(pooja, groups);
      else await downloadSamagriPdf(pooja, groups);
      haptic.success();
    } catch (e) {
      setExportError(errorMessage(e));
    } finally {
      setExporting(null);
    }
  };

  return (
    <View style={{ flex: 1, backgroundColor: colors.parchment }}>
      <ScrollView contentContainerStyle={{ paddingBottom: 24 }}>
        <View>
          <PoojaArt slug={pooja.slug} deity={pooja.deity} height={240 + insets.top} radius={0} caption />
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Go back"
            onPress={() => (router.canGoBack() ? router.back() : router.replace('/poojas'))}
            style={{ position: 'absolute', top: insets.top + 8, left: 12 }}
            className="h-10 w-10 items-center justify-center rounded-full bg-parchment/90">
            <ChevronLeft size={22} color={colors.sandalwood} />
          </Pressable>
        </View>

        <View className="-mt-6 rounded-t-[28px] bg-parchment px-[18px] pt-5">
          {pooja.pooja_categories ? <Overline>{pooja.pooja_categories.name}</Overline> : null}
          <H1 className="mt-1">{pooja.name}</H1>
          {pooja.name_sanskrit ? <Mantra className="text-lg">{pooja.name_sanskrit}</Mantra> : null}
          <View className="mt-2 flex-row flex-wrap items-center gap-3">
            <View className="flex-row items-center gap-1">
              <Clock size={14} color={colors.muted} />
              <Caption className="text-[13px]">{formatDuration(pooja.duration_minutes)}</Caption>
            </View>
            <Caption className="text-[13px]">Deity: {pooja.deity}</Caption>
          </View>
          <View className="mt-3 flex-row flex-wrap gap-1.5">
            {pooja.occasions.map((o) => (
              <Badge key={o} label={o} tone="gold" />
            ))}
          </View>

          <OrnateDivider />
          <Overline className="mb-1.5">About the ritual</Overline>
          <Body>{pooja.description}</Body>
          {pooja.significance ? (
            <Card tone="sand" className="mt-4">
              <Overline className="mb-1">Significance</Overline>
              <Body className="text-sandalwood">{pooja.significance}</Body>
            </Card>
          ) : null}

          <OrnateDivider />
          <Overline className="mb-2">Samagri fulfilment</Overline>
          <OptionCard
            selected={samagri === 'SELF'}
            onPress={() => setSamagri('SELF')}
            icon={ShoppingBasket}
            title="I will arrange Samagri myself"
            subtitle="Use the checklist below — share it or save it as a PDF."
            price="₹0"
          />
          <OptionCard
            selected={samagri === 'KIT'}
            onPress={() => setSamagri('KIT')}
            icon={PackageCheck}
            title="Pandit brings full Samagri Kit"
            subtitle="Every item below, fresh and complete, brought by your Pandit."
            price={`+${formatINR(pooja.samagri_kit_price)}`}
          />
          {samagri === 'SELF' ? (
            <View className="mb-2 flex-row gap-3">
              <View className="flex-1">
                <Button title="Share list" icon={Share2} variant="outline" size="sm" loading={exporting === 'share'} onPress={() => void runExport('share')} />
              </View>
              <View className="flex-1">
                <Button title="Download PDF" icon={Download} variant="outline" size="sm" loading={exporting === 'pdf'} onPress={() => void runExport('pdf')} />
              </View>
            </View>
          ) : null}
          {exportError ? (
            <Banner tone="error">
              <BannerText tone="error">{exportError}</BannerText>
            </Banner>
          ) : null}

          <View className="mt-3">
            <Overline className="mb-2">Samagri checklist</Overline>
            {groups.length ? (
              <SamagriChecklist slug={pooja.slug} groups={groups} />
            ) : (
              <Caption>The Pandit will advise on samagri for this pooja.</Caption>
            )}
          </View>

          {quote ? (
            <Card className="mt-4">
              <Overline className="mb-1">Price breakdown</Overline>
              <PriceBreakdown quote={quote} />
              <Caption className="mt-2">
                Book with an advance of {formatINR(quote.advance)} or choose to pay everything after the pooja.
              </Caption>
            </Card>
          ) : null}
        </View>
      </ScrollView>

      <View
        style={{ paddingBottom: Math.max(insets.bottom, 12), borderTopWidth: 1, borderTopColor: colors.line, backgroundColor: colors.parchment }}
        className="flex-row items-center px-[18px] pt-3">
        <View className="mr-4">
          <Caption>Total</Caption>
          <Text className="font-heading text-xl text-sandalwood">{quote ? formatINR(quote.total) : ''}</Text>
        </View>
        <View className="flex-1">
          <Button
            title="Book this Pooja"
            onPress={() => router.push({ pathname: '/book/[slug]', params: { slug: pooja.slug, samagri } })}
          />
        </View>
      </View>
    </View>
  );
}
