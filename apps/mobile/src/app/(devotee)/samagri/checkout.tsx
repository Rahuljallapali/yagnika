import { cartFromPooja, cartToInput, cartTotals, formatINR, localized, normalizeIndianMobile, type Address, type SamagriOrder } from '@yagnika/shared';
import { router, useLocalSearchParams } from 'expo-router';
import { CircleAlert, IndianRupee, MapPin, PackageCheck, Truck } from 'lucide-react-native';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { Pressable, Switch, View } from 'react-native';

import { AddressForm, emptyAddress, validateAddress, type AddressDraft, type AddressErrors } from '@/components/AddressForm';
import { LegalNote } from '@/components/Legal';
import { BlockedNotice } from '@/components/Notices';
import { PaymentSheet } from '@/components/PaymentSheet';
import { OfferCards, OfferCodeBox, offersFor } from '@/components/offers/Offers';
import { CartEditor } from '@/components/samagri/CartEditor';
import { Text } from '@/components/ui/AppText';
import { Button } from '@/components/ui/Button';
import { Badge, Card, Row, Segmented } from '@/components/ui/Card';
import { Field } from '@/components/ui/Field';
import { AppHeader, Screen } from '@/components/ui/Screen';
import { Banner, BannerText, EmptyState, ErrorView, LoadingView } from '@/components/ui/States';
import { Caption, H2, Overline } from '@/components/ui/Text';
import { useAsync } from '@/hooks/useAsync';
import { useOffers, useSamagriCatalog } from '@/hooks/useCatalog';
import { useOfferPreview } from '@/hooks/useOfferPreview';
import { usePayment } from '@/hooks/usePayment';
import { clearStoredCart, usePoojaCart } from '@/hooks/usePoojaCart';
import { createAddress, createSamagriOrder, fetchAddresses, fetchPoojaBySlug, fetchSamagri, fetchSettings, previewSamagriOffer } from '@/lib/api';
import { errorMessage } from '@/lib/errors';
import { haptic } from '@/lib/haptics';
import { soldOutLines } from '@/lib/samagri';
import { cardShadow, colors } from '@/lib/theme';
import { useSignedInUser } from '@/providers/AuthProvider';
import { useI18n } from '@/providers/I18nProvider';

/** "Buy items only — home delivery": the pooja's Samagri cart as a delivery order. */
export default function SamagriCheckout() {
  const { slug } = useLocalSearchParams<{ slug: string }>();
  const { t, fmt, locale } = useI18n();
  const c = t.checkout;
  const { userId, profile } = useSignedInUser();
  const payment = usePayment();
  const catalog = useSamagriCatalog();
  const offers = useOffers();

  const base = useAsync(async () => {
    const pooja = await fetchPoojaBySlug(slug);
    const [settings, addresses, rows] = await Promise.all([fetchSettings(), fetchAddresses(), pooja ? fetchSamagri(pooja.id) : Promise.resolve([])]);
    return { pooja, settings, addresses, rows };
  }, [slug]);

  const rows = useMemo(() => base.data?.rows ?? [], [base.data?.rows]);
  const defaultCart = useMemo(() => cartFromPooja(rows, locale), [rows, locale]);
  const soldOut = useMemo(() => soldOutLines(rows, locale), [rows, locale]);
  const items = useMemo(() => catalog.data ?? [], [catalog.data]);
  const cart = usePoojaCart(slug, defaultCart, items);
  const input = useMemo(() => cartToInput(cart.lines), [cart.lines]);
  const pooja = base.data?.pooja ?? null;

  const runOffer = useCallback((code: string | null) => previewSamagriOffer(input, pooja?.id ?? null, code), [input, pooja?.id]);
  const [created, setCreated] = useState<SamagriOrder | null>(null);
  const offer = useOfferPreview(runOffer, JSON.stringify(input), input.length > 0 && !created && !!pooja);
  const settings = base.data?.settings;
  const totals = useMemo(() => (settings ? cartTotals(cart.lines, settings, true, offer.discount) : null), [cart.lines, settings, offer.discount]);
  const samagriOffers = useMemo(() => (pooja ? offersFor(offers.data ?? [], 'SAMAGRI', pooja.id) : []), [offers.data, pooja]);

  const [addresses, setAddresses] = useState<Address[]>([]);
  const [mode, setMode] = useState<'saved' | 'new'>('saved');
  const [savedId, setSavedId] = useState<string | null>(null);
  const [draft, setDraft] = useState<AddressDraft>(() => emptyAddress(profile?.full_name ?? '', profile?.phone ?? '', t.addressApp.labels[0]));
  const [draftErrors, setDraftErrors] = useState<AddressErrors>({});
  const [saveNew, setSaveNew] = useState(true);
  const [notes, setNotes] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const list = base.data?.addresses;
    if (!list) return;
    setAddresses(list);
    if (list.length === 0) setMode('new');
    else setSavedId((id) => id ?? (list.find((a) => a.is_default) ?? list[0]).id);
  }, [base.data?.addresses]);

  if (base.loading || catalog.loading) return <LoadingView />;
  if (base.error || !base.data) return <ErrorView message={base.error ?? t.checkout.failed} onRetry={() => void base.reload()} />;
  if (!pooja || !settings || !totals) {
    return (
      <Screen header={<AppHeader title={c.eyebrow} fallback="/poojas" />}>
        <EmptyState icon={CircleAlert} title={t.bookApp.unavailableTitle} body={t.bookApp.unavailableText} />
      </Screen>
    );
  }
  const poojaName = localized(pooja, 'name', locale);
  const header = <AppHeader title={fmt(c.title, { name: poojaName })} subtitle={c.eyebrow} fallback="/poojas" />;
  if (profile?.is_blocked) {
    return (
      <Screen header={header}>
        <BlockedNotice reason={profile.blocked_reason} />
      </Screen>
    );
  }

  const openOrder = (id: string) => router.replace({ pathname: '/orders/[id]', params: { id } });

  const placeOrder = async () => {
    setError(null);
    if (created) {
      await payment.pay({ purpose: 'SAMAGRI_ORDER', orderId: created.id });
      return;
    }
    if (totals.itemCount === 0) return setError(c.selectItem);

    let a: AddressDraft | null = null;
    if (mode === 'saved') {
      const s = addresses.find((x) => x.id === savedId);
      if (!s) return setError(c.addAddress);
      a = { ...s };
    } else {
      const errs = validateAddress(draft, t, false);
      setDraftErrors(errs);
      if (Object.keys(errs).length) {
        haptic.warning();
        return setError(c.addAddress);
      }
      a = draft;
    }

    setBusy(true);
    try {
      // Saving needs a map pin (addresses always carry one); delivery itself works without.
      if (mode === 'new' && saveNew && a.lat != null && a.lng != null) {
        try {
          const saved = await createAddress(userId, {
            label: a.label.trim() || t.address.homeLabel,
            contact_name: a.contact_name.trim(),
            contact_phone: normalizeIndianMobile(a.contact_phone) ?? a.contact_phone,
            address_line: a.address_line.trim(),
            locality: a.locality.trim(),
            city: a.city.trim(),
            pincode: a.pincode.trim(),
            lat: a.lat,
            lng: a.lng,
            is_default: addresses.length === 0,
          });
          setAddresses((l) => [saved, ...l]);
        } catch {
          // saving for later is a convenience; never block the order on it
        }
      }
      const order = await createSamagriOrder({
        items: cartToInput(cart.lines),
        poojaId: pooja.id,
        contactName: a.contact_name.trim(),
        contactPhone: normalizeIndianMobile(a.contact_phone) ?? a.contact_phone,
        addressLine: a.address_line.trim(),
        locality: a.locality.trim(),
        city: a.city.trim(),
        pincode: a.pincode.trim(),
        lat: a.lat,
        lng: a.lng,
        notes: notes.trim() || null,
        couponCode: offer.code,
      });
      haptic.success();
      setCreated(order);
      void clearStoredCart(pooja.slug);
      // Fully covered by an offer: the order is already placed and paid — no payment to start.
      if (order.total_amount === 0 || order.payment_status === 'PAID') {
        openOrder(order.id);
        return;
      }
      await payment.pay({ purpose: 'SAMAGRI_ORDER', orderId: order.id });
    } catch (e) {
      haptic.error();
      const raw = e && typeof e === 'object' && 'message' in e ? String((e as { message: unknown }).message) : '';
      if (/OUT_OF_STOCK|ITEM_UNAVAILABLE/.test(raw)) {
        await catalog.refresh();
        setError(t.stock.cartAdjusted);
      } else setError(errorMessage(e));
    } finally {
      setBusy(false);
    }
  };

  const closePayment = () => {
    payment.close();
    if (created) openOrder(created.id);
  };

  // Once the order exists, show the server's amounts (the cart itself has been cleared).
  const shown = created
    ? { subtotal: created.items_subtotal, delivery: created.delivery_fee, discount: created.discount_amount, total: created.total_amount, toFree: 0, count: totals.itemCount }
    : { subtotal: totals.subtotal, delivery: totals.deliveryFee, discount: totals.discount, total: totals.total, toFree: totals.toFreeDelivery, count: totals.itemCount };
  const isFree = shown.total === 0 && shown.subtotal > 0;

  return (
    <Screen
      header={header}
      footer={
        <View>
          {error ? (
            <Banner tone="error">
              <BannerText tone="error">{error}</BannerText>
            </Banner>
          ) : null}
          <Button
            title={busy ? c.placing : created ? fmt(c.pay, { amount: formatINR(created.total_amount) }) : isFree ? t.offers.placeFree : fmt(c.placeAndPay, { amount: formatINR(shown.total) })}
            icon={IndianRupee}
            loading={busy || payment.busy}
            disabled={!created && totals.itemCount === 0}
            onPress={() => void placeOrder()}
          />
        </View>
      }>
      {created ? (
        <Banner tone="success">
          <Text className="font-body-bold text-[13px] text-success">{fmt(c.created, { code: created.order_code })}</Text>
          <BannerText tone="success">{c.createdText}</BannerText>
        </Banner>
      ) : (
        <>
          <View className="mb-2 flex-row items-center gap-2">
            <PackageCheck size={18} color={colors.saffron} />
            <H2 className="text-lg">{c.items}</H2>
          </View>
          {items.length || defaultCart.length ? (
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
            <Caption>{t.checkoutApp.unavailable}</Caption>
          )}

          <View className="mt-6">
            <OfferCodeBox code={offer.code} preview={offer.preview} error={offer.error} busy={offer.busy} onApply={offer.apply} onRemove={offer.remove} />
            {!offer.code && samagriOffers.length ? <OfferCards offers={samagriOffers} onApply={(code) => void offer.apply(code)} appliedCode={offer.preview?.code ?? null} /> : null}
          </View>

          <View className="mb-3 mt-6 flex-row items-center gap-2">
            <Truck size={18} color={colors.saffron} />
            <H2 className="text-lg">{c.address}</H2>
          </View>
          {addresses.length ? (
            <View className="mb-4">
              <Segmented
                value={mode}
                onChange={setMode}
                options={[
                  { value: 'saved', label: t.address.saved },
                  { value: 'new', label: t.address.new },
                ]}
              />
            </View>
          ) : null}
          {mode === 'saved' ? (
            addresses.map((a) => {
              const selected = a.id === savedId;
              return (
                <Pressable
                  key={a.id}
                  accessibilityRole="radio"
                  accessibilityState={{ checked: selected }}
                  onPress={() => {
                    haptic.tap();
                    setSavedId(a.id);
                  }}
                  className="mb-3 flex-row rounded-2xl border-2 p-3.5"
                  style={[cardShadow, { borderColor: selected ? colors.saffron : colors.line, backgroundColor: selected ? colors.sand : colors.white }]}>
                  <MapPin size={18} color={selected ? colors.saffron : colors.muted} />
                  <View className="ml-3 flex-1">
                    <View className="flex-row items-center gap-2">
                      <Text className="font-body-bold text-sm text-sandalwood">{a.label}</Text>
                      {a.is_default ? <Badge label={t.address.default} tone="gold" /> : null}
                    </View>
                    <Text className="mt-0.5 font-body text-[13px] text-ink">
                      {a.address_line}, {a.locality}, {a.city} {a.pincode}
                    </Text>
                    <Text className="mt-0.5 font-body text-xs text-muted">
                      {a.contact_name} · +91 {a.contact_phone}
                    </Text>
                  </View>
                </Pressable>
              );
            })
          ) : (
            <>
              <AddressForm value={draft} onChange={setDraft} errors={draftErrors} pinRequired={false} phoneHint={t.privacy.contactHintDelivery} />
              <View className="mb-3 flex-row items-center justify-between rounded-xl bg-sand px-3.5 py-2.5">
                <Text className="flex-1 pr-2 font-body-semibold text-[13px] text-sandalwood">
                  {t.address.saveForNext} {draft.lat == null ? t.address.savePinFirst : ''}
                </Text>
                <Switch value={saveNew} onValueChange={setSaveNew} trackColor={{ true: colors.saffron, false: colors.line }} thumbColor={colors.white} />
              </View>
            </>
          )}
          {mode === 'saved' ? <Caption className="mb-3">{t.privacy.contactHintDelivery}</Caption> : null}
          <Field label={`${c.notes} ${t.common.optionalParen}`} value={notes} onChangeText={setNotes} multiline maxLength={500} placeholder={c.notesPlaceholder} />
        </>
      )}

      <Card className="mt-2">
        <Overline className="mb-1">{c.summary}</Overline>
        <Row label={created ? c.itemsAsOrdered : fmt(c.itemsLine, { n: shown.count })} value={formatINR(shown.subtotal)} />
        <Row label={c.delivery} value={shown.delivery > 0 ? formatINR(shown.delivery) : shown.subtotal > 0 ? t.common.free : '—'} tone={shown.delivery > 0 ? undefined : 'success'} />
        {shown.discount > 0 ? (
          <Row
            label={`${t.offers.discountLine}${(created?.coupon_code ?? offer.preview?.code) ? ` (${created?.coupon_code ?? offer.preview?.code})` : ''}`}
            value={`−${formatINR(shown.discount)}`}
            tone="success"
          />
        ) : null}
        <View className="my-1 h-px bg-line" />
        <Row label={t.common.total} value={formatINR(shown.total)} strong />
        {!created && shown.toFree > 0 && shown.subtotal > 0 ? <Caption className="mt-2">{fmt(c.toFree, { amount: formatINR(shown.toFree) })}</Caption> : null}
        {!created && isFree ? <Caption className="mt-2 text-success">{t.offers.free}</Caption> : null}
        <Caption className="mt-2">{c.note}</Caption>
      </Card>
      <LegalNote className="mt-3" />

      <PaymentSheet state={payment.state} onClose={closePayment} successLabel={t.payApp.viewOrder} />
    </Screen>
  );
}
