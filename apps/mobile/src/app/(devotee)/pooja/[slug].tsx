import {
  cartFromPooja,
  cartTotals,
  computeQuote,
  formatINR,
  groupSamagri,
  localized,
  samagriCategoryLabel,
  validBookingDate,
} from '@yagnika/shared';
import { router, useLocalSearchParams } from 'expo-router';
import { ChevronLeft, Clock, Download, Users, Share2, ShoppingBasket, Truck, UserRoundCheck } from 'lucide-react-native';
import { useMemo, useRef, useState, type ComponentRef } from 'react';
import { Pressable, ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Helpline } from '@/components/Helpline';
import { PriceBreakdown } from '@/components/PriceBreakdown';
import { SamagriChecklist } from '@/components/SamagriChecklist';
import { OrnateDivider } from '@/components/brand/Divider';
import { PoojaImage } from '@/components/media/PoojaImage';
import { OfferCards, offersFor } from '@/components/offers/Offers';
import { CartEditor } from '@/components/samagri/CartEditor';
import { Text } from '@/components/ui/AppText';
import { Button } from '@/components/ui/Button';
import { Badge, Card } from '@/components/ui/Card';
import { Banner, BannerText, ErrorView, LoadingView } from '@/components/ui/States';
import { Body, Caption, H1, H2, Mantra, Overline } from '@/components/ui/Text';
import { useAsync } from '@/hooks/useAsync';
import { useOffers, useSamagriCatalog } from '@/hooks/useCatalog';
import { usePoojaCart } from '@/hooks/usePoojaCart';
import { formatDateL, formatPoojaDurationL, formatStartingPriceL } from '@/i18n/format';
import { fetchPoojaBySlug, fetchSamagri, fetchSettings } from '@/lib/api';
import { errorMessage } from '@/lib/errors';
import { haptic } from '@/lib/haptics';
import { soldOutLines } from '@/lib/samagri';
import { downloadSamagriPdf, shareSamagriText } from '@/lib/samagriExport';
import { colors } from '@/lib/theme';
import { useI18n } from '@/providers/I18nProvider';

export default function PoojaDetails() {
  const params = useLocalSearchParams<{ slug: string; date?: string }>();
  const slug = params.slug;
  // a festival / calendar link can carry the day to book for
  const date = validBookingDate(params.date);
  const withDate = date ? { date } : {};
  const { t, fmt, locale } = useI18n();
  const insets = useSafeAreaInsets();
  const [exporting, setExporting] = useState<'share' | 'pdf' | null>(null);
  const [exportError, setExportError] = useState<string | null>(null);
  const [selfY, setSelfY] = useState(0);
  const scroller = useRef<ComponentRef<typeof ScrollView>>(null);

  const { data, error, loading, reload } = useAsync(async () => {
    const pooja = await fetchPoojaBySlug(slug);
    if (!pooja) return null;
    const [rows, settings] = await Promise.all([fetchSamagri(pooja.id), fetchSettings()]);
    return { pooja, rows, settings };
  }, [slug]);
  const catalog = useSamagriCatalog();
  const offers = useOffers();

  const rows = useMemo(() => data?.rows ?? [], [data]);
  const groups = useMemo(() => groupSamagri(rows, locale), [rows, locale]);
  const defaultCart = useMemo(() => cartFromPooja(rows, locale), [rows, locale]);
  const soldOut = useMemo(() => soldOutLines(rows, locale), [rows, locale]);
  const soldOutIds = useMemo(() => new Set(soldOut.map((l) => l.itemId)), [soldOut]);
  const items = useMemo(() => catalog.data ?? [], [catalog.data]);
  const cart = usePoojaCart(slug, defaultCart, items);

  const settings = data?.settings;
  const totals = useMemo(() => (settings ? cartTotals(cart.lines, settings, false) : null), [cart.lines, settings]);
  const hasItems = (totals?.itemCount ?? 0) > 0;
  const quote = useMemo(
    () =>
      data && settings && totals
        ? computeQuote({ base_dakshina: data.pooja.base_dakshina, samagri_kit_price: totals.subtotal }, hasItems ? 'KIT' : 'SELF', 'ADVANCE', settings)
        : null,
    [data, settings, totals, hasItems],
  );
  const poojaOffers = useMemo(() => (data ? offersFor(offers.data ?? [], null, data.pooja.id) : []), [offers.data, data]);

  if (loading) return <LoadingView />;
  if (error || !data) {
    return (
      <View style={{ flex: 1, backgroundColor: colors.parchment, paddingTop: insets.top + 40 }}>
        <ErrorView message={error ?? t.poojaApp.unavailable} onRetry={error ? () => void reload() : undefined} />
        <Button title={t.poojaApp.backToPoojas} variant="ghost" onPress={() => router.replace('/poojas')} />
      </View>
    );
  }

  const { pooja } = data;
  const name = localized(pooja, 'name', locale);
  const deity = localized(pooja, 'deity', locale);
  const occasions = (localized(pooja, 'occasions', locale) as string[]) ?? pooja.occasions;
  const significance = localized(pooja, 'significance', locale);
  const keepReady = groups.flatMap((g) => g.items.filter((i) => i.price <= 0));
  const shopAvailable = items.length > 0 || defaultCart.length > 0;
  const exportPooja = { name, name_sanskrit: pooja.name_sanskrit, deity, duration_minutes: pooja.duration_minutes };
  const exportTitle = `${name} — ${t.poojaApp.checklist}`;

  const runExport = async (kind: 'share' | 'pdf') => {
    setExporting(kind);
    setExportError(null);
    try {
      if (kind === 'share') await shareSamagriText(exportPooja, groups, locale, exportTitle);
      else await downloadSamagriPdf(exportPooja, groups, locale, exportTitle);
      haptic.success();
    } catch (e) {
      setExportError(errorMessage(e));
    } finally {
      setExporting(null);
    }
  };

  const bookWithItems = () => router.push({ pathname: '/book/[slug]', params: { slug: pooja.slug, samagri: 'KIT', ...withDate } });
  const bookSelf = () => router.push({ pathname: '/book/[slug]', params: { slug: pooja.slug, samagri: 'SELF', ...withDate } });
  const buyOnly = () => router.push({ pathname: '/samagri/checkout', params: { slug: pooja.slug } });

  return (
    <View style={{ flex: 1, backgroundColor: colors.parchment }}>
      <ScrollView ref={scroller} contentContainerStyle={{ paddingBottom: 24 }}>
        <View>
          <PoojaImage pooja={{ ...pooja, categorySlug: pooja.pooja_categories?.slug }} height={260 + insets.top} credit />
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={t.app.goBack}
            onPress={() => (router.canGoBack() ? router.back() : router.replace('/poojas'))}
            style={{ position: 'absolute', top: insets.top + 8, left: 12 }}
            className="h-10 w-10 items-center justify-center rounded-full bg-parchment/90">
            <ChevronLeft size={22} color={colors.sandalwood} />
          </Pressable>
        </View>

        <View className="mt-2 px-[18px]">
          {pooja.pooja_categories ? <Overline>{localized(pooja.pooja_categories, 'name', locale)}</Overline> : null}
          <H1 className="mt-1">{name}</H1>
          {pooja.name_sanskrit ? <Mantra className="text-lg">{pooja.name_sanskrit}</Mantra> : null}
          <View className="mt-2 flex-row flex-wrap items-center gap-x-3 gap-y-1">
            <View className="flex-row items-center gap-1">
              <Clock size={14} color={colors.muted} />
              <Caption className="text-[13px]">{formatPoojaDurationL(pooja, locale)}</Caption>
            </View>
            {pooja.pandits_needed > 1 ? (
              <View className="flex-row items-center gap-1">
                <Users size={14} color={colors.muted} />
                <Caption className="text-[13px]">{fmt(t.pooja.team, { n: pooja.pandits_needed })}</Caption>
              </View>
            ) : null}
            <Caption className="text-[13px]">{fmt(t.poojaApp.deity, { name: deity })}</Caption>
            <Text className="font-body-bold text-[14px] text-saffron-dark">
              {fmt(t.booking.dakshina, { amount: formatStartingPriceL(formatINR(pooja.base_dakshina), pooja.price_varies, locale) })}
            </Text>
          </View>
          {occasions.length ? (
            <View className="mt-3 flex-row flex-wrap gap-1.5">
              {occasions.map((o) => (
                <Badge key={o} label={o} tone="gold" />
              ))}
            </View>
          ) : null}

          <OrnateDivider />
          <Overline className="mb-1.5">{t.pooja.ritual}</Overline>
          <Body>{localized(pooja, 'description', locale)}</Body>
          {significance ? (
            <Card tone="sand" className="mt-4">
              <Overline className="mb-1">{t.poojaApp.significance}</Overline>
              <Body className="text-sandalwood">{significance}</Body>
            </Card>
          ) : null}

          {pooja.price_varies ? (
            <>
              <View className="mt-4">
                <Banner tone="info">
                  <BannerText>{fmt(t.pooja.priceVariesNote, { amount: formatINR(pooja.base_dakshina) })}</BannerText>
                </Banner>
              </View>
              <Helpline settings={settings} variant="inline" pooja={name} />
            </>
          ) : null}

          {poojaOffers.length ? (
            <View className="mt-5">
              <OfferCards offers={poojaOffers} />
            </View>
          ) : null}

          <OrnateDivider />
          <Overline>{t.pooja.samagriEyebrow}</Overline>
          <H2 className="mt-1">{t.pooja.cartTitle}</H2>
          <Caption className="mb-3 mt-1 text-[13px] text-sandalwood-soft">{t.pooja.cartIntro}</Caption>
          {catalog.loading ? (
            <LoadingView />
          ) : shopAvailable ? (
            <CartEditor
              lines={cart.lines}
              soldOut={soldOut}
              catalog={items}
              customised={cart.customised}
              onUpdate={cart.update}
              onAdd={cart.add}
              onRemove={cart.remove}
              onReset={cart.reset}
            />
          ) : (
            <View className="rounded-2xl border border-dashed border-line bg-white/60 px-4 py-6">
              <Text className="text-center font-body text-sm text-muted">{t.pooja.notOrderable}</Text>
            </View>
          )}
          {keepReady.length ? (
            <View className="mt-4 rounded-xl bg-sand px-4 py-3">
              <Text className="font-body text-[13px] leading-5 text-sandalwood">
                <Text className="font-body-bold text-[13px] text-sandalwood">{samagriCategoryLabel('Keep Ready at Home', locale)}: </Text>
                {keepReady.map((i) => i.name).join(', ')}
              </Text>
            </View>
          ) : null}

          {date ? (
            <View className="mt-4">
              <Banner tone="info">
                <BannerText>{fmt(t.calendar.bookingFor, { date: formatDateL(new Date(`${date}T12:00:00+05:30`), locale) })}</BannerText>
              </Banner>
            </View>
          ) : null}

          {totals && quote ? (
            <Card className="mt-4">
              <View className="flex-row justify-between">
                <Text className="font-body text-[14px] text-sandalwood-soft">{fmt(t.pooja.itemsShort, { n: totals.itemCount })}</Text>
                <Text className="font-body-bold text-[15px] text-vermilion">{formatINR(totals.subtotal)}</Text>
              </View>
              <View className="mt-3 gap-2.5">
                <Button title={t.pooja.bookWithItems} icon={UserRoundCheck} disabled={!hasItems} onPress={bookWithItems} />
                <Button title={t.pooja.buyOnly} icon={Truck} variant="outline" disabled={!hasItems} onPress={buyOnly} />
                <Button
                  title={t.pooja.arrangeMyself}
                  icon={ShoppingBasket}
                  variant="ghost"
                  onPress={() => scroller.current?.scrollTo({ y: selfY, animated: true })}
                />
              </View>
              {!hasItems ? <Caption className="mt-2 text-center">{t.pooja.tickToContinue}</Caption> : null}
              <View className="mt-4 border-t border-dashed border-line pt-3">
                <Text className="mb-1 font-body-semibold text-[11px] uppercase tracking-wider text-gold-deep">{t.pooja.withPandit}</Text>
                <PriceBreakdown quote={quote} commissionPercent={settings?.commission_percent ?? 0} explain={false} />
                <Caption className="mt-1">{fmt(t.commission.poojaNote, { now: formatINR(quote.payNow), rest: formatINR(quote.payPanditDirect) })}</Caption>
              </View>
            </Card>
          ) : null}

          <View onLayout={(e) => setSelfY(e.nativeEvent.layout.y)} className="mt-8 rounded-3xl border border-line bg-sand p-4">
            <H2 className="text-lg">{t.pooja.selfTitle}</H2>
            <Caption className="mb-3 mt-1 text-[13px] text-sandalwood-soft">{t.pooja.selfText}</Caption>
            <View className="mb-3 flex-row gap-3">
              <View className="flex-1">
                <Button title={t.samagri.share} icon={Share2} variant="outline" size="sm" loading={exporting === 'share'} onPress={() => void runExport('share')} />
              </View>
              <View className="flex-1">
                <Button title={t.samagri.print} icon={Download} variant="outline" size="sm" loading={exporting === 'pdf'} onPress={() => void runExport('pdf')} />
              </View>
            </View>
            {exportError ? (
              <Banner tone="error">
                <BannerText tone="error">{exportError}</BannerText>
              </Banner>
            ) : null}
            {groups.length ? <SamagriChecklist slug={pooja.slug} groups={groups} soldOutIds={soldOutIds} /> : <Caption>{t.poojaApp.noChecklist}</Caption>}
            <Button title={t.pooja.bookSelf} variant="outline" className="mt-2" onPress={bookSelf} />
          </View>
        </View>
      </ScrollView>

      <View
        style={{ paddingBottom: Math.max(insets.bottom, 12), borderTopWidth: 1, borderTopColor: colors.line, backgroundColor: colors.parchment }}
        className="flex-row items-center px-[18px] pt-3">
        <View className="mr-3 flex-1">
          <Caption numberOfLines={1}>{fmt(t.pooja.itemsShort, { n: totals?.itemCount ?? 0 })}</Caption>
          <Text className="font-heading text-xl text-vermilion">{formatINR(totals?.subtotal ?? 0)}</Text>
        </View>
        <View className="mr-2">
          <Button title={t.pooja.buy} icon={Truck} variant="outline" size="sm" block={false} disabled={!hasItems} onPress={buyOnly} />
        </View>
        <Button title={t.pooja.bookPandit} size="sm" block={false} onPress={hasItems ? bookWithItems : bookSelf} />
      </View>
    </View>
  );
}
