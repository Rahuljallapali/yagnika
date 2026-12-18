import {
  cartFromPooja,
  cartToInput,
  addDaysISO,
  computeQuote,
  customMuhurat,
  formatINR,
  inBookingWindow,
  MAX_BOOKING_DAYS_AHEAD,
  formatTimeIST,
  localized,
  localizePanchang,
  MUHURAT_QUALITY_LABELS,
  MUHURAT_REASON_LABELS,
  muhuratSlots,
  normalizeIndianMobile,
  PANCHANG_LABELS,
  todayIST,
  type Address,
  type AssignmentMode,
  type Booking,
  type MuhuratSlot,
  validBookingDate,
  type NearbyPriest,
  type PaymentOption,
  type SamagriOption,
  INDIAN_LANGUAGES,
} from '@yagnika/shared';
import { router, useLocalSearchParams } from 'expo-router';
import {
  BadgePercent,
  CalendarClock,
  Check,
  CircleAlert,
  Clock,
  MapPin,
  PackageCheck,
  Pencil,
  Search,
  ShieldCheck,
  ShoppingBasket,
  Sparkles,
  UserRoundSearch,
  Wallet,
} from 'lucide-react-native';
import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react';
import { Pressable, Switch, TextInput, View } from 'react-native';

import { AddressForm, emptyAddress, validateAddress, type AddressDraft, type AddressErrors } from '@/components/AddressForm';
import { LegalNote } from '@/components/Legal';
import { BlockedNotice } from '@/components/Notices';
import { PaymentSheet } from '@/components/PaymentSheet';
import { PriceBreakdown } from '@/components/PriceBreakdown';
import { PriestCard } from '@/components/PriestCard';
import { OfferCards, OfferCodeBox, offersFor } from '@/components/offers/Offers';
import { CartEditor, CartLinesSummary } from '@/components/samagri/CartEditor';
import { Text } from '@/components/ui/AppText';
import { Button } from '@/components/ui/Button';
import { Badge, Card, Row, Segmented } from '@/components/ui/Card';
import { Field, useInputFont } from '@/components/ui/Field';
import { MonthCalendar } from '@/components/ui/MonthCalendar';
import { TimeStepper } from '@/components/ui/TimeStepper';
import { AppHeader, Screen } from '@/components/ui/Screen';
import { Sheet } from '@/components/ui/Sheet';
import { Banner, BannerText, EmptyState, ErrorView, InlineLoader, LoadingView } from '@/components/ui/States';
import { Caption, H2, Overline } from '@/components/ui/Text';
import { Dropdown } from '@/components/ui/Dropdown';
import { useAsync } from '@/hooks/useAsync';
import { useOffers, useSamagriCatalog } from '@/hooks/useCatalog';
import { useOfferPreview } from '@/hooks/useOfferPreview';
import { usePayment } from '@/hooks/usePayment';
import { clearStoredCart, usePoojaCart } from '@/hooks/usePoojaCart';
import { languageName } from '@/i18n';
import { formatDateL, formatPoojaDurationL } from '@/i18n/format';
import { createAddress, createBooking, fetchAddresses, fetchPoojaBySlug, fetchSamagri, fetchSettings, joinPanditWaitlist, nearbyPriests, panditCoverage, priestDaysOff, previewBookingOffer } from '@/lib/api';
import { errorMessage } from '@/lib/errors';
import { haptic } from '@/lib/haptics';
import { soldOutLines } from '@/lib/samagri';
import { cardShadow, colors } from '@/lib/theme';
import { useSignedInUser } from '@/providers/AuthProvider';
import { useI18n } from '@/providers/I18nProvider';


interface Place {
  contactName: string;
  contactPhone: string;
  addressLine: string;
  locality: string;
  city: string;
  pincode: string;
  lat: number;
  lng: number;
}

const fromSaved = (a: Address): Place => ({
  contactName: a.contact_name,
  contactPhone: a.contact_phone,
  addressLine: a.address_line,
  locality: a.locality,
  city: a.city,
  pincode: a.pincode,
  lat: a.lat,
  lng: a.lng,
});

function StepHeader({ step, labels }: { step: number; labels: string[] }) {
  return (
    <View className="flex-row items-center px-[18px] pb-3">
      {labels.map((s, i) => {
        const done = i < step;
        const active = i === step;
        return (
          <View key={s} className="flex-1 items-center">
            <View className="w-full flex-row items-center">
              <View style={{ flex: 1, height: 2, backgroundColor: i === 0 ? 'transparent' : done || active ? colors.saffron : colors.line }} />
              <View
                className="h-7 w-7 items-center justify-center rounded-full border-2"
                style={{ borderColor: done || active ? colors.saffron : colors.line, backgroundColor: done ? colors.saffron : active ? colors.sand : colors.white }}>
                {done ? (
                  <Check size={14} color={colors.white} strokeWidth={3} />
                ) : (
                  <Text className="font-body-bold text-xs" style={{ color: active ? colors.saffronDark : colors.muted }}>
                    {i + 1}
                  </Text>
                )}
              </View>
              <View style={{ flex: 1, height: 2, backgroundColor: i === labels.length - 1 ? 'transparent' : done ? colors.saffron : colors.line }} />
            </View>
            <Text numberOfLines={1} className="mt-1 font-body-semibold text-[10px]" style={{ color: active ? colors.saffronDark : colors.muted }}>
              {s}
            </Text>
          </View>
        );
      })}
    </View>
  );
}

function ChoiceCard({
  selected,
  onPress,
  icon: Icon,
  title,
  body,
  trailing,
  disabled,
}: {
  selected: boolean;
  onPress: () => void;
  icon: typeof Wallet;
  title: string;
  body: string;
  trailing?: string;
  disabled?: boolean;
}) {
  return (
    <Pressable
      accessibilityRole="radio"
      accessibilityState={{ checked: selected, disabled }}
      disabled={disabled}
      onPress={() => {
        haptic.tap();
        onPress();
      }}
      className="mb-3 flex-row items-center rounded-2xl border-2 p-3.5"
      style={[cardShadow, { borderColor: selected ? colors.saffron : colors.line, backgroundColor: selected ? colors.sand : colors.white, opacity: disabled ? 0.55 : 1 }]}>
      <View className="h-11 w-11 items-center justify-center rounded-xl" style={{ backgroundColor: selected ? colors.saffron : colors.sand }}>
        <Icon size={21} color={selected ? colors.white : colors.saffron} />
      </View>
      <View className="mx-3 flex-1">
        <Text className="font-body-bold text-[14px] text-sandalwood">{title}</Text>
        <Text className="font-body text-xs leading-4 text-muted">{body}</Text>
      </View>
      {trailing ? <Text className="font-body-bold text-[13px] text-saffron-dark">{trailing}</Text> : null}
    </Pressable>
  );
}

function ReviewRow({ icon: Icon, label, onEdit, children }: { icon: typeof Wallet; label: string; onEdit?: () => void; children: ReactNode }) {
  const { t } = useI18n();
  return (
    <Card className="mb-3">
      <View className="flex-row items-center gap-2">
        <Icon size={16} color={colors.saffron} />
        <Overline className="flex-1">{label}</Overline>
        {onEdit ? (
          <Pressable onPress={onEdit} hitSlop={8}>
            <Text className="font-body-bold text-xs text-saffron-dark">{t.common.edit}</Text>
          </Pressable>
        ) : null}
      </View>
      <View className="mt-1">{children}</View>
    </Card>
  );
}

export default function BookPooja() {
  const params = useLocalSearchParams<{ slug: string; samagri?: string; date?: string }>();
  const { t, fmt, plural, locale } = useI18n();
  const inputFont = useInputFont();
  const PL = PANCHANG_LABELS[locale];
  const { userId, profile } = useSignedInUser();
  const payment = usePayment();
  const catalog = useSamagriCatalog();
  const offers = useOffers();

  const base = useAsync(async () => {
    const pooja = await fetchPoojaBySlug(params.slug);
    const [settings, addresses, rows] = await Promise.all([fetchSettings(), fetchAddresses(), pooja ? fetchSamagri(pooja.id) : Promise.resolve([])]);
    return { pooja, settings, addresses, rows };
  }, [params.slug]);

  const [step, setStep] = useState(0);
  const [addresses, setAddresses] = useState<Address[]>([]);
  const [addressMode, setAddressMode] = useState<'saved' | 'new'>('saved');
  const [savedId, setSavedId] = useState<string | null>(null);
  const [draft, setDraft] = useState<AddressDraft>(() => emptyAddress(profile?.full_name ?? '', profile?.phone ?? '', t.addressApp.labels[0]));
  const [draftErrors, setDraftErrors] = useState<AddressErrors>({});
  const [saveNew, setSaveNew] = useState(true);
  const [savingAddress, setSavingAddress] = useState(false);

  const [mode, setMode] = useState<AssignmentMode>('AUTO');
  // Auto-match: Pandits who speak this language are offered the booking first ('' = any)
  const [language, setLanguage] = useState<string>(() => (locale === 'te' ? 'Telugu' : locale === 'hi' ? 'Hindi' : ''));
  const [priest, setPriest] = useState<NearbyPriest | null>(null);
  const [priestQuery, setPriestQuery] = useState('');

  // Any date from today to ~12 months ahead (calendar), then a suggested slot or an exact time.
  const today = useMemo(() => todayIST(), []);
  const lastDate = useMemo(() => addDaysISO(today, MAX_BOOKING_DAYS_AHEAD), [today]);
  const [date, setDate] = useState(() => validBookingDate(params.date, today) ?? today);
  const [slot, setSlotState] = useState<MuhuratSlot | null>(null);
  /** The selected slot is the devotee's own exact time (e.g. fixed by their purohit) */
  const [slotIsOwn, setSlotIsOwn] = useState(false);
  const [ownTime, setOwnTime] = useState('09:00');
  const setSlot = (s: MuhuratSlot | null, isOwn = false) => {
    setSlotState(s);
    setSlotIsOwn(isOwn);
  };

  const [samagri, setSamagri] = useState<SamagriOption>(params.samagri === 'KIT' ? 'KIT' : 'SELF');
  // Commission model: every booking is confirmed by paying the online part (no pay-after choice).
  const paymentOption: PaymentOption = 'ADVANCE';
  const [editingCart, setEditingCart] = useState(false);
  const [notes, setNotes] = useState('');

  const [submitting, setSubmitting] = useState(false);
  const [stepError, setStepError] = useState<string | null>(null);
  const [created, setCreated] = useState<Booking | null>(null);

  // Saved addresses: start on the default one (or on "new" when there is none).
  useEffect(() => {
    const list = base.data?.addresses;
    if (!list) return;
    setAddresses(list);
    if (list.length === 0) setAddressMode('new');
    else setSavedId((id) => id ?? (list.find((a) => a.is_default) ?? list[0]).id);
  }, [base.data?.addresses]);

  const pooja = base.data?.pooja ?? null;
  const settings = base.data?.settings ?? null;
  const rows = useMemo(() => base.data?.rows ?? [], [base.data?.rows]);
  const defaultCart = useMemo(() => cartFromPooja(rows, locale), [rows, locale]);
  const soldOut = useMemo(() => soldOutLines(rows, locale), [rows, locale]);
  const items = useMemo(() => catalog.data ?? [], [catalog.data]);
  const cart = usePoojaCart(params.slug, defaultCart, items);
  const cartSubtotal = useMemo(() => cart.lines.filter((l) => l.selected).reduce((n, l) => n + l.unitPrice * l.qty, 0), [cart.lines]);
  const cartCount = useMemo(() => cart.lines.filter((l) => l.selected).reduce((n, l) => n + l.qty, 0), [cart.lines]);
  const kitAvailable = items.length > 0 || defaultCart.length > 0;

  const place: Place | null = useMemo(() => {
    if (addressMode === 'saved') {
      const a = addresses.find((x) => x.id === savedId);
      return a ? fromSaved(a) : null;
    }
    if (draft.lat == null || draft.lng == null) return null;
    return {
      contactName: draft.contact_name.trim(),
      contactPhone: normalizeIndianMobile(draft.contact_phone) ?? draft.contact_phone,
      addressLine: draft.address_line.trim(),
      locality: draft.locality.trim(),
      city: draft.city.trim(),
      pincode: draft.pincode.trim(),
      lat: draft.lat,
      lng: draft.lng,
    };
  }, [addressMode, savedId, draft, addresses]);

  const priests = useAsync(
    () => (place && pooja ? nearbyPriests(place.lat, place.lng, pooja.slug) : Promise.resolve([] as NearbyPriest[])),
    [place?.lat, place?.lng, pooja?.slug],
    step >= 1 && !!place && !!pooja,
  );
  // Does any Pandit serve this address for this pooja? If not: no booking (and no payment), offer "Notify me".
  const coverage = useAsync(
    () => (place && pooja ? panditCoverage(place.lat, place.lng, pooja.slug) : Promise.resolve(1)),
    [place?.lat, place?.lng, pooja?.slug],
    step >= 1 && !!place && !!pooja,
  );
  const noPanditHere = coverage.data === 0;
  // The chosen Pandit's days off: greyed out in the calendar and refused at the muhurat step.
  const daysOff = useAsync(() => (priest ? priestDaysOff(priest.id) : Promise.resolve([])), [priest?.id], mode === 'MANUAL' && !!priest);
  const isOffDay = (iso: string) => mode === 'MANUAL' && !!priest && (daysOff.data ?? []).some((d) => d.starts_on <= iso && iso <= d.ends_on);
  const [waitlisted, setWaitlisted] = useState<string | null>(null);
  const placeKey = place ? `${place.lat},${place.lng}` : null;
  const joinWaitlist = async () => {
    if (!place || !pooja) return;
    try {
      await joinPanditWaitlist({ poojaId: pooja.id, lat: place.lat, lng: place.lng, locality: place.locality, city: place.city, pincode: place.pincode });
      setWaitlisted(placeKey);
    } catch (e) {
      setStepError(errorMessage(e));
    }
  };

  // Slots must fit the longest the pooja can take — the Pandit is reserved for that long.
  const duration = pooja ? Math.max(pooja.duration_minutes, pooja.duration_max_minutes ?? 0) : 0;
  const muhurat = useMemo(() => (pooja ? muhuratSlots(date, duration, place?.lat, place?.lng) : null), [date, pooja, duration, place?.lat, place?.lng]);
  const pn = useMemo(() => (muhurat ? localizePanchang(muhurat.panchang, locale) : null), [muhurat, locale]);
  const own = useMemo(() => (pooja ? customMuhurat(date, ownTime, duration, place?.lat, place?.lng).slot : null), [date, ownTime, pooja, duration, place?.lat, place?.lng]);
  const reasonText = (s: MuhuratSlot) => {
    const label = MUHURAT_REASON_LABELS[locale][s.reasonCode];
    if (s.reasonCode === 'RAHU' && muhurat) return `${label} (${formatTimeIST(muhurat.panchang.rahuKaal.start)} – ${formatTimeIST(muhurat.panchang.rahuKaal.end)})`;
    return label;
  };

  // Offer: a typed code, else the best automatic offer — re-checked whenever the kit changes.
  const kitItems = useMemo(() => (samagri === 'KIT' ? cartToInput(cart.lines) : null), [samagri, cart.lines]);
  const runOffer = useCallback(
    (code: string | null) => (pooja ? previewBookingOffer(pooja.id, samagri, kitItems, code) : Promise.reject(new Error('POOJA_NOT_FOUND'))),
    [pooja, samagri, kitItems],
  );
  const offer = useOfferPreview(runOffer, `${samagri}|${JSON.stringify(kitItems)}`, !!pooja && !created && (samagri === 'SELF' || (kitItems?.length ?? 0) > 0));
  const pricing = useMemo(() => ({ base_dakshina: pooja?.base_dakshina ?? 0, samagri_kit_price: cartSubtotal }), [pooja?.base_dakshina, cartSubtotal]);
  const quote = useMemo(
    () => (pooja && settings ? computeQuote(pricing, samagri, paymentOption, settings, offer.discount) : null),
    [pooja, settings, pricing, samagri, offer.discount],
  );
  // Nothing to pay online (an offer covers Yagnika's part) → confirmed without a payment.
  const free = !!quote && quote.payNow === 0;
  const bookingOffers = useMemo(() => (pooja ? offersFor(offers.data ?? [], 'BOOKING', pooja.id) : []), [offers.data, pooja]);

  const stepLabels = t.bookApp.stepsShort;
  const STEP_COUNT = stepLabels.length;

  if (base.loading) return <LoadingView />;
  if (base.error || !base.data) return <ErrorView message={base.error ?? t.booking.errCreate} onRetry={() => void base.reload()} />;
  if (!pooja || !settings) {
    return (
      <Screen header={<AppHeader title={t.dashboard.bookPooja} fallback="/poojas" />}>
        <EmptyState icon={CircleAlert} title={t.bookApp.unavailableTitle} body={t.bookApp.unavailableText} />
      </Screen>
    );
  }
  const poojaName = localized(pooja, 'name', locale);
  if (profile?.is_blocked) {
    return (
      <Screen header={<AppHeader title={poojaName} fallback="/poojas" />}>
        <BlockedNotice reason={profile.blocked_reason} />
      </Screen>
    );
  }

  const goNext = async () => {
    setStepError(null);
    if (step === 0) {
      if (addressMode === 'new') {
        const errs = validateAddress(draft, t, true);
        setDraftErrors(errs);
        if (Object.keys(errs).length) {
          haptic.warning();
          return;
        }
        if (saveNew) {
          setSavingAddress(true);
          try {
            const saved = await createAddress(userId, {
              label: draft.label.trim() || t.address.homeLabel,
              contact_name: draft.contact_name.trim(),
              contact_phone: normalizeIndianMobile(draft.contact_phone) ?? draft.contact_phone,
              address_line: draft.address_line.trim(),
              locality: draft.locality.trim(),
              city: draft.city.trim(),
              pincode: draft.pincode.trim(),
              lat: draft.lat!,
              lng: draft.lng!,
              is_default: addresses.length === 0,
            });
            setAddresses((list) => [saved, ...list]);
            setSavedId(saved.id);
            setAddressMode('saved');
            setSaveNew(false);
          } catch (e) {
            setStepError(fmt(t.address.errSave, { error: errorMessage(e) }));
            return;
          } finally {
            setSavingAddress(false);
          }
        }
      } else if (!place) {
        setStepError(t.address.errChoose);
        return;
      }
    }
    if (step === 1) {
      if (noPanditHere) {
        setStepError(t.booking.noAreaTitle);
        haptic.warning();
        return;
      }
      if (mode === 'MANUAL' && !priest) {
        setStepError(t.booking.errPandit);
        haptic.warning();
        return;
      }
      // Entering the muhurat step: if today has no bookable slot left, start on tomorrow.
      if (!slot && date === today && place) {
        const todays = muhuratSlots(today, duration, place.lat, place.lng);
        if (!todays.slots.some((s) => s.selectable)) setDate(addDaysISO(today, 1));
      }
    }
    if (step === 2) {
      if (!slot) {
        setStepError(t.booking.errMuhurat);
        haptic.warning();
        return;
      }
      if (!inBookingWindow(slot.start)) {
        setSlot(null);
        setStepError(t.booking.errTooSoon);
        return;
      }
      if (isOffDay(todayIST(slot.start))) {
        setStepError(t.booking.panditOffDay);
        haptic.warning();
        return;
      }
    }
    if (step === 3 && samagri === 'KIT' && cartCount === 0) {
      setStepError(t.booking.errKitEmpty);
      haptic.warning();
      return;
    }
    haptic.tap();
    setStep((s) => Math.min(STEP_COUNT - 1, s + 1));
  };

  const goBack = () => {
    setStepError(null);
    if (step === 0) {
      if (router.canGoBack()) router.back();
      else router.replace({ pathname: '/pooja/[slug]', params: { slug: pooja.slug } });
    } else setStep((s) => s - 1);
  };

  const openBooking = (id: string) => {
    if (samagri === 'KIT') void clearStoredCart(pooja.slug);
    router.replace({ pathname: '/booking/[id]', params: { id } });
  };

  const confirm = async () => {
    if (created) {
      if (created.payment_option === 'ADVANCE' && created.advance_amount > 0) await payment.pay({ purpose: 'BOOKING_ADVANCE', bookingId: created.id });
      else openBooking(created.id);
      return;
    }
    if (!place || !slot || !quote) return;
    if (!inBookingWindow(slot.start)) {
      setStepError(t.booking.errTooSoon);
      setStep(2);
      setSlot(null);
      return;
    }
    if (samagri === 'KIT' && cartCount === 0) {
      setStep(3);
      setStepError(t.booking.errKitEmpty);
      return;
    }
    setSubmitting(true);
    setStepError(null);
    haptic.impact();
    try {
      const booking = await createBooking({
        poojaId: pooja.id,
        scheduledStart: slot.start,
        muhuratLabel: `${slot.label} · ${slotIsOwn ? 'Time chosen by devotee' : slot.quality === 'AUSPICIOUS' ? slot.reason : 'Shubha samay'}`.slice(0, 120),
        samagriOption: samagri,
        paymentOption,
        assignmentMode: mode,
        priestId: mode === 'MANUAL' ? (priest?.id ?? null) : null,
        contactName: place.contactName,
        contactPhone: place.contactPhone,
        addressLine: place.addressLine,
        locality: place.locality,
        city: place.city,
        pincode: place.pincode,
        lat: place.lat,
        lng: place.lng,
        notes: notes.trim() || null,
        samagriItems: samagri === 'KIT' ? cartToInput(cart.lines) : null,
        couponCode: offer.code,
        language: mode === 'AUTO' && language ? language : null,
      });
      haptic.success();
      setCreated(booking);
      if (booking.payment_option === 'ADVANCE' && booking.advance_amount > 0) {
        await payment.pay({ purpose: 'BOOKING_ADVANCE', bookingId: booking.id });
      } else {
        openBooking(booking.id);
      }
    } catch (e) {
      haptic.error();
      const raw = e && typeof e === 'object' && 'message' in e ? String((e as { message: unknown }).message) : '';
      if (/OUT_OF_STOCK|ITEM_UNAVAILABLE/.test(raw)) {
        // Stock moved since the catalog loaded: reload it (the cart re-caps itself) and reopen the kit.
        await catalog.refresh();
        setStep(3);
        setEditingCart(true);
        setStepError(t.stock.cartAdjusted);
      } else {
        setStepError(errorMessage(e));
      }
    } finally {
      setSubmitting(false);
    }
  };

  const closePayment = () => {
    payment.close();
    if (created) openBooking(created.id);
  };

  const availableCount = priests.data?.length ?? 0;
  const filteredPriests = (priests.data ?? []).filter((p) => {
    const q = priestQuery.trim().toLowerCase();
    if (!q) return true;
    return [p.full_name, p.vedic_qualification ?? '', p.vedic_school ?? '', ...p.languages].join(' ').toLowerCase().includes(q);
  });
  const confirmTitle = created
    ? created.payment_option === 'ADVANCE' && created.advance_amount > 0
      ? fmt(t.commission.payNowBtn, { amount: formatINR(created.advance_amount) })
      : t.booking.viewBooking
    : free
      ? quote.total === 0
        ? t.offers.confirmFree
        : t.booking.confirm
      : quote
        ? fmt(t.commission.payNowBtn, { amount: formatINR(quote.payNow) })
        : t.booking.confirm;

  return (
    <Screen
      header={
        <>
          <AppHeader
            title={poojaName}
            subtitle={`${formatPoojaDurationL(pooja, locale)} · ${fmt(t.bookApp.stepOf, { n: step + 1, total: STEP_COUNT })}`}
            fallback="/poojas"
          />
          <StepHeader step={step} labels={stepLabels} />
        </>
      }
      footer={
        <View>
          {stepError ? (
            <Banner tone="error">
              <BannerText tone="error">{stepError}</BannerText>
            </Banner>
          ) : null}
          <View className="flex-row items-center gap-3">
            <View style={{ width: 110 }}>
              <Button title={step === 0 ? t.common.cancel : t.common.back} variant="outline" onPress={goBack} disabled={submitting || !!created} />
            </View>
            <View className="flex-1">
              {step < STEP_COUNT - 1 ? (
                <Button title={savingAddress ? t.booking.saving : t.common.continue} loading={savingAddress} onPress={() => void goNext()} />
              ) : (
                <Button title={confirmTitle} loading={submitting || payment.busy} onPress={() => void confirm()} />
              )}
            </View>
          </View>
        </View>
      }>
      {step === 0 ? (
        <View>
          <H2 className="mb-3">{t.booking.whereTitle}</H2>
          {addresses.length ? (
            <View className="mb-4">
              <Segmented
                value={addressMode}
                onChange={setAddressMode}
                options={[
                  { value: 'saved', label: t.address.saved },
                  { value: 'new', label: t.address.new },
                ]}
              />
            </View>
          ) : null}
          {addressMode === 'saved' ? (
            <>
              {addresses.map((a) => {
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
              })}
              <View className="flex-row items-start gap-1.5">
                <ShieldCheck size={13} color={colors.success} style={{ marginTop: 2 }} />
                <Caption className="flex-1">{t.privacy.contactHintBooking}</Caption>
              </View>
            </>
          ) : (
            <>
              <AddressForm value={draft} onChange={setDraft} errors={draftErrors} phoneHint={t.privacy.contactHintBooking} />
              <View className="mt-1 flex-row items-center justify-between rounded-xl bg-sand px-3.5 py-2.5">
                <Text className="flex-1 pr-2 font-body-semibold text-[13px] text-sandalwood">{t.address.saveForFuture}</Text>
                <Switch value={saveNew} onValueChange={setSaveNew} trackColor={{ true: colors.saffron, false: colors.line }} thumbColor={colors.white} />
              </View>
            </>
          )}
        </View>
      ) : null}

      {step === 1 ? (
        <View>
          <H2 className="mb-1">{t.booking.whoTitle}</H2>
          <Caption className="mb-4">{t.bookApp.verified}</Caption>
          {noPanditHere && pooja ? (
            <Banner tone="warn">
              <Text className="font-body-bold text-[13px] text-sandalwood">{t.booking.noAreaTitle}</Text>
              <BannerText tone="warn">{fmt(t.booking.noAreaText, { pooja: localized(pooja, 'name', locale) })}</BannerText>
              {waitlisted === placeKey ? (
                <Text className="mt-2 font-body-bold text-[13px] text-success">{t.booking.notifyMeDone}</Text>
              ) : (
                <Button title={t.booking.notifyMe} size="sm" className="mt-2" onPress={() => void joinWaitlist()} />
              )}
            </Banner>
          ) : null}
          <ChoiceCard selected={mode === 'AUTO'} onPress={() => setMode('AUTO')} icon={Sparkles} title={t.booking.autoTitle} body={t.booking.autoSub} />
          <ChoiceCard selected={mode === 'MANUAL'} onPress={() => setMode('MANUAL')} icon={UserRoundSearch} title={t.booking.manualTitle} body={t.booking.manualSub} />
          {priests.loading ? (
            <View className="items-center py-6">
              <InlineLoader />
              <Caption>{t.booking.finding}</Caption>
            </View>
          ) : priests.error ? (
            <ErrorView message={priests.error} onRetry={() => void priests.reload()} />
          ) : availableCount === 0 ? (
            <Banner tone="warn">
              <Text className="font-body-bold text-[13px] text-sandalwood">{t.booking.noPanditsTitle}</Text>
              <BannerText tone="warn">{t.booking.noPanditsText}</BannerText>
            </Banner>
          ) : mode === 'AUTO' ? (
            <View>
              <Caption className="mb-3 text-center text-[13px]">{plural(availableCount, t.booking.panditsServe)}</Caption>
              <Dropdown
                label={t.booking.panditLanguage}
                value={language}
                onChange={setLanguage}
                options={[{ value: '', label: t.booking.panditLanguageAny }, ...INDIAN_LANGUAGES.map((l) => ({ value: l, label: languageName(t, l) }))]}
                hint={t.booking.panditLanguageHint}
              />
            </View>
          ) : (
            <View className="mt-1">
              <View className="mb-3 h-11 flex-row items-center rounded-full border border-line bg-white px-3.5">
                <Search size={16} color={colors.muted} />
                <TextInput
                  value={priestQuery}
                  onChangeText={setPriestQuery}
                  placeholder={t.booking.filterPlaceholder}
                  placeholderTextColor={colors.muted}
                  accessibilityLabel={t.booking.filterPandits}
                  style={{ flex: 1, marginLeft: 8, fontFamily: inputFont, fontSize: 14, color: colors.ink }}
                />
              </View>
              <Overline className="mb-2">{plural(availableCount, t.booking.panditsServe)}</Overline>
              {filteredPriests.map((p) => (
                <PriestCard key={p.id} priest={p} selected={priest?.id === p.id} onSelect={() => setPriest(p)} />
              ))}
            </View>
          )}
        </View>
      ) : null}

      {step === 2 && muhurat && pn ? (
        <View>
          <H2 className="mb-3">{t.booking.muhuratTitle}</H2>
          <Caption className="mb-2">{t.booking.pickDateHint}</Caption>
          <MonthCalendar
            value={date}
            min={today}
            max={lastDate}
            locale={locale}
            labels={{ prev: t.booking.prevMonth, next: t.booking.nextMonth }}
            onChange={(iso) => {
              setDate(iso);
              setSlot(null);
            }}
            dayTone={(iso) => (isOffDay(iso) ? 'muted' : null)}
          />
          {isOffDay(date) ? (
            <Banner tone="warn">
              <BannerText tone="warn">{t.booking.panditOffDay}</BannerText>
            </Banner>
          ) : null}
          <View className="mb-2 mt-3 flex-row items-center">
            <CalendarClock size={18} color={colors.saffron} />
            <Text className="ml-2 font-heading text-[16px] text-sandalwood">{formatDateL(`${date}T12:00:00+05:30`, locale)}</Text>
          </View>
          <Card tone="sand" className="mb-3">
            <Text className="font-body-bold text-[13px] text-sandalwood">
              {PL.tithi}: {pn.tithiLabel} · {PL.nakshatra}: {pn.nakshatra}
            </Text>
            <Caption>
              {fmt(t.booking.sunriseSunset, { sunrise: formatTimeIST(muhurat.panchang.sunrise), sunset: formatTimeIST(muhurat.panchang.sunset) })} · {PL.abhijit}{' '}
              {formatTimeIST(muhurat.panchang.abhijitMuhurat.start)}–{formatTimeIST(muhurat.panchang.abhijitMuhurat.end)}
            </Caption>
            <Caption className="text-danger">
              {PL.rahuKaal} {formatTimeIST(muhurat.panchang.rahuKaal.start)}–{formatTimeIST(muhurat.panchang.rahuKaal.end)}
            </Caption>
          </Card>
          <Overline className="mb-2">{t.booking.suggestedTimes}</Overline>
          <View className="flex-row flex-wrap justify-between">
            {muhurat.slots.map((s) => {
              const avoid = s.quality === 'AVOID';
              const disabled = !s.selectable;
              const tooSoon = !avoid && disabled;
              const selected = !slotIsOwn && slot?.time === s.time;
              return (
                <Pressable
                  key={s.time}
                  disabled={disabled}
                  accessibilityRole="radio"
                  accessibilityState={{ checked: selected, disabled }}
                  onPress={() => {
                    haptic.tap();
                    setSlot(s);
                  }}
                  className="mb-2.5 w-[48.5%] rounded-2xl border-2 p-3"
                  style={{
                    borderColor: selected ? colors.saffron : avoid ? 'rgba(185,28,28,0.25)' : colors.line,
                    backgroundColor: selected ? colors.sand : disabled ? '#F5F0E6' : colors.white,
                    opacity: disabled ? 0.75 : 1,
                  }}>
                  <Text className="font-body-bold text-[15px]" style={{ color: disabled ? colors.muted : colors.sandalwood }}>
                    {formatTimeIST(s.start)}
                  </Text>
                  <Text className="font-body text-[11px] text-muted">{fmt(t.panchang.till, { time: formatTimeIST(s.end) })}</Text>
                  <View className="mt-1.5">
                    {s.quality === 'AUSPICIOUS' ? (
                      <Badge label={MUHURAT_QUALITY_LABELS[locale].AUSPICIOUS} tone="success" />
                    ) : avoid ? (
                      <Badge label={MUHURAT_QUALITY_LABELS[locale].AVOID} tone="danger" />
                    ) : tooSoon ? (
                      <Badge label={t.bookApp.tooSoonBadge} tone="muted" />
                    ) : (
                      <Badge label={MUHURAT_QUALITY_LABELS[locale].GOOD} tone="gold" />
                    )}
                  </View>
                  <Text numberOfLines={2} className="mt-1 font-body text-[11px] leading-4" style={{ color: avoid ? colors.danger : colors.sandalwoodSoft }}>
                    {tooSoon ? t.bookApp.needsNotice : reasonText(s)}
                  </Text>
                </Pressable>
              );
            })}
          </View>
          {muhurat.slots.every((s) => !s.selectable) ? (
            <Banner tone="warn">
              <BannerText tone="warn">{t.bookApp.noSlots}</BannerText>
            </Banner>
          ) : null}

          {/* Exact time, e.g. fixed by the family purohit */}
          <Card className="mt-2" style={slotIsOwn ? { borderColor: colors.saffron, borderWidth: 2, backgroundColor: colors.sand } : undefined}>
            <View className="flex-row items-center">
              <Clock size={18} color={colors.saffron} />
              <Text className="ml-2 font-body-bold text-[15px] text-sandalwood">{t.booking.ownTime}</Text>
            </View>
            <Caption className="mb-3 mt-1">{t.booking.ownTimeHint}</Caption>
            <TimeStepper
              value={ownTime}
              onChange={(v) => {
                setOwnTime(v);
                if (slotIsOwn) setSlot(null);
              }}
              labels={{ hour: t.bookApp.hour, minute: t.bookApp.minute, am: t.bookApp.am, pm: t.bookApp.pm, more: t.bookApp.increase, less: t.bookApp.decrease }}
            />
            {own ? (
              <Text className="mt-3 text-center font-body text-[13px]" style={{ color: !own.selectable || own.quality === 'AVOID' ? colors.danger : colors.success }}>
                {own.label} · {!own.selectable ? t.booking.ownTimeOutside : own.quality === 'AVOID' ? fmt(t.booking.ownTimeWarn, { reason: reasonText(own) }) : reasonText(own)}
              </Text>
            ) : null}
            <View className="mt-3">
              <Button
                title={slotIsOwn ? t.booking.ownTimeChosen : t.booking.useThisTime}
                variant={slotIsOwn ? 'outline' : 'primary'}
                disabled={!own || !own.selectable}
                onPress={() => {
                  if (!own) return;
                  haptic.tap();
                  setSlot(own, true);
                }}
              />
            </View>
          </Card>
        </View>
      ) : null}

      {step === 3 && quote ? (
        <View>
          <H2 className="mb-3">{t.booking.samagriPaymentTitle}</H2>
          <Overline className="mb-2">{t.samagri.arrangement}</Overline>
          <ChoiceCard selected={samagri === 'SELF'} onPress={() => setSamagri('SELF')} icon={ShoppingBasket} title={t.samagri.selfOption} body={t.samagri.selfOptionSub} trailing="₹0" />
          <ChoiceCard
            selected={samagri === 'KIT'}
            onPress={() => setSamagri('KIT')}
            icon={PackageCheck}
            title={t.samagri.kitOption}
            body={kitAvailable ? t.samagri.kitOptionSub : t.samagri.kitUnavailable}
            trailing={kitAvailable ? `+${formatINR(cartSubtotal)}` : undefined}
            disabled={!kitAvailable}
          />
          {samagri === 'KIT' ? (
            <Card className="mb-3">
              <View className="flex-row items-center justify-between gap-2">
                <Text className="flex-1 font-body-bold text-[14px] text-sandalwood">
                  {fmt(t.booking.yourKit, { items: plural(cartCount, t.common.items), amount: formatINR(cartSubtotal) })}
                </Text>
                <Button title={t.booking.editItems} icon={Pencil} variant="outline" size="sm" block={false} onPress={() => setEditingCart(true)} />
              </View>
              <View className="mt-2">
                {cartCount === 0 ? (
                  <Banner tone="warn">
                    <BannerText tone="warn">{t.booking.kitEmpty}</BannerText>
                  </Banner>
                ) : (
                  <CartLinesSummary lines={cart.lines} />
                )}
              </View>
            </Card>
          ) : null}
          {pooja.price_varies ? (
            <Banner tone="info">
              <BannerText>{fmt(t.booking.priceVaries, { amount: formatINR(pooja.base_dakshina) })}</BannerText>
            </Banner>
          ) : null}

          <OfferCodeBox code={offer.code} preview={offer.preview} error={offer.error} busy={offer.busy} onApply={offer.apply} onRemove={offer.remove} />
          {!offer.code && bookingOffers.length ? (
            <View className="mb-3">
              <OfferCards offers={bookingOffers} onApply={(c) => void offer.apply(c)} appliedCode={offer.preview?.code ?? null} />
            </View>
          ) : null}

          <Overline className="mb-2 mt-1">{t.booking.payment}</Overline>
          {free && quote.total === 0 ? (
            <Banner tone="success">
              <BannerText tone="success">{t.offers.free}</BannerText>
            </Banner>
          ) : null}
          <Card>
            <PriceBreakdown quote={quote} commissionPercent={settings.commission_percent} offerLabel={offer.preview?.code ?? null} />
          </Card>
        </View>
      ) : null}

      {step === 4 && quote && place && slot ? (
        <View>
          <H2 className="mb-3">{t.booking.reviewTitle}</H2>
          <ReviewRow icon={CalendarClock} label={t.booking.muhurat} onEdit={created ? undefined : () => setStep(2)}>
            <Text className="font-body-bold text-base text-sandalwood">{formatDateL(slot.start, locale)}</Text>
            <Text className="font-body-semibold text-sm text-saffron-dark">{slot.label}</Text>
            {slot.quality === 'AUSPICIOUS' ? <Caption>{reasonText(slot)}</Caption> : null}
          </ReviewRow>
          <ReviewRow icon={MapPin} label={t.booking.address} onEdit={created ? undefined : () => setStep(0)}>
            <Text className="font-body text-sm text-ink">
              {place.addressLine}, {place.locality}, {place.city} {place.pincode}
            </Text>
            <Caption>
              {place.contactName} · +91 {place.contactPhone}
            </Caption>
          </ReviewRow>
          <ReviewRow icon={UserRoundSearch} label={t.booking.pandit} onEdit={created ? undefined : () => setStep(1)}>
            {mode === 'MANUAL' && priest ? (
              <Row label={priest.full_name} value={fmt(t.common.km, { n: priest.distance_km.toFixed(1) })} />
            ) : (
              <Text className="font-body text-sm text-ink">{t.booking.autoAssign}</Text>
            )}
          </ReviewRow>
          <ReviewRow icon={Sparkles} label={t.booking.samagri} onEdit={created ? undefined : () => setStep(3)}>
            {samagri === 'KIT' ? (
              <>
                <Text className="mb-1 font-body-semibold text-sm text-sandalwood">{fmt(t.booking.kitWith, { amount: formatINR(cartSubtotal) })}</Text>
                <CartLinesSummary lines={cart.lines} />
              </>
            ) : (
              <Text className="font-body text-sm text-ink">{t.booking.selfArrange}</Text>
            )}
          </ReviewRow>
          {offer.preview ? (
            <ReviewRow icon={BadgePercent} label={t.offers.discountLine} onEdit={created ? undefined : () => setStep(3)}>
              <Text className="font-body text-sm text-ink">
                {localized({ title: offer.preview.title ?? '', translations: offer.preview.translations ?? {} }, 'title', locale)} ·{' '}
                <Text className="font-body-bold text-sm text-success">−{formatINR(offer.preview.discount)}</Text>
                {offer.preview.code ? ` · ${offer.preview.code}` : ''}
              </Text>
            </ReviewRow>
          ) : null}
          {!created && offer.error ? (
            <Banner tone="error">
              <BannerText tone="error">{offer.error}</BannerText>
            </Banner>
          ) : null}
          <Field
            label={`${t.booking.notes} ${t.common.optionalParen}`}
            value={notes}
            onChangeText={setNotes}
            multiline
            maxLength={1000}
            editable={!created}
            placeholder={t.booking.notesPlaceholder}
          />
          <Card>
            <PriceBreakdown quote={quote} commissionPercent={settings.commission_percent} offerLabel={offer.preview?.code ?? null} />
            {free && quote.total === 0 ? <Caption className="mt-1 text-success">{t.offers.free}</Caption> : null}
            {pooja.price_varies ? <Caption className="mt-2">{fmt(t.booking.priceVaries, { amount: formatINR(pooja.base_dakshina) })}</Caption> : null}
          </Card>
          {created ? (
            <View className="mt-3">
              <Banner tone="success">
                <Text className="font-body-bold text-[13px] text-success">{fmt(t.booking.created, { code: created.booking_code })}</Text>
                <BannerText tone="success">{created.payment_option === 'ADVANCE' && created.advance_amount > 0 ? fmt(t.commission.confirmText, { amount: formatINR(created.advance_amount) }) : t.booking.redirecting}</BannerText>
              </Banner>
            </View>
          ) : null}
          <Caption className="mt-3 text-center">{t.bookApp.cancelNote}</Caption>
          <LegalNote className="mt-2" />
        </View>
      ) : null}

      <Sheet visible={editingCart} onClose={() => setEditingCart(false)} title={t.booking.editKit}>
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
        <Button title={fmt(t.booking.doneAmount, { amount: formatINR(cartSubtotal) })} className="mt-4" onPress={() => setEditingCart(false)} />
      </Sheet>

      <PaymentSheet payment={payment} onClose={closePayment} successLabel={t.bookApp.trackBooking} />
    </Screen>
  );
}
