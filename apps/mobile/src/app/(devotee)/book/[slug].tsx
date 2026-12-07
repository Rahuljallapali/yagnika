import {
  computeQuote,
  dateStrip,
  formatDateIST,
  formatDuration,
  formatINR,
  formatTimeIST,
  muhuratSlots,
  normalizeIndianMobile,
  todayIST,
  type Address,
  type AssignmentMode,
  type MuhuratSlot,
  type NearbyPriest,
  type PaymentOption,
  type SamagriOption,
} from '@yagnika/shared';
import { router, useLocalSearchParams } from 'expo-router';
import {
  CalendarClock,
  Check,
  CircleAlert,
  HandCoins,
  MapPin,
  PackageCheck,
  ShoppingBasket,
  Sparkles,
  UserRoundSearch,
  Wallet,
} from 'lucide-react-native';
import { useEffect, useMemo, useState } from 'react';
import { Pressable, ScrollView, Switch, Text, View } from 'react-native';

import { AddressForm, emptyAddress, validateAddress, type AddressDraft, type AddressErrors } from '@/components/AddressForm';
import { PaymentSheet } from '@/components/PaymentSheet';
import { PriceBreakdown } from '@/components/PriceBreakdown';
import { PriestCard } from '@/components/PriestCard';
import { Button } from '@/components/ui/Button';
import { Badge, Card, Row, Segmented } from '@/components/ui/Card';
import { Field } from '@/components/ui/Field';
import { AppHeader, Screen } from '@/components/ui/Screen';
import { Banner, BannerText, EmptyState, ErrorView, InlineLoader, LoadingView } from '@/components/ui/States';
import { Caption, H2, Overline } from '@/components/ui/Text';
import { useAsync } from '@/hooks/useAsync';
import { usePayment } from '@/hooks/usePayment';
import { createAddress, createBooking, fetchAddresses, fetchPoojaBySlug, fetchSettings, nearbyPriests } from '@/lib/api';
import { errorMessage } from '@/lib/errors';
import { haptic } from '@/lib/haptics';
import { cardShadow, colors } from '@/lib/theme';
import { useSignedInUser } from '@/providers/AuthProvider';

const STEPS = ['Address', 'Pandit', 'Muhurat', 'Options', 'Review'] as const;
const DAYS_AHEAD = 21;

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

function StepHeader({ step }: { step: number }) {
  return (
    <View className="flex-row items-center px-[18px] pb-3">
      {STEPS.map((s, i) => {
        const done = i < step;
        const active = i === step;
        return (
          <View key={s} className="flex-1 items-center">
            <View className="w-full flex-row items-center">
              <View style={{ flex: 1, height: 2, backgroundColor: i === 0 ? 'transparent' : done || active ? colors.saffron : colors.line }} />
              <View
                className="h-7 w-7 items-center justify-center rounded-full border-2"
                style={{
                  borderColor: done || active ? colors.saffron : colors.line,
                  backgroundColor: done ? colors.saffron : active ? colors.sand : colors.white,
                }}>
                {done ? (
                  <Check size={14} color={colors.white} strokeWidth={3} />
                ) : (
                  <Text className="font-body-bold text-xs" style={{ color: active ? colors.saffronDark : colors.muted }}>
                    {i + 1}
                  </Text>
                )}
              </View>
              <View style={{ flex: 1, height: 2, backgroundColor: i === STEPS.length - 1 ? 'transparent' : done ? colors.saffron : colors.line }} />
            </View>
            <Text className="mt-1 font-body-semibold text-[10px]" style={{ color: active ? colors.saffronDark : colors.muted }}>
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
}: {
  selected: boolean;
  onPress: () => void;
  icon: typeof Wallet;
  title: string;
  body: string;
  trailing?: string;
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

function SlotButton({ slot, selected, onPress }: { slot: MuhuratSlot; selected: boolean; onPress: () => void }) {
  const avoid = slot.quality === 'AVOID';
  const disabled = !slot.selectable;
  const tooSoon = !avoid && disabled;
  return (
    <Pressable
      disabled={disabled}
      accessibilityRole="radio"
      accessibilityState={{ checked: selected, disabled }}
      onPress={() => {
        haptic.tap();
        onPress();
      }}
      className="mb-2.5 w-[48.5%] rounded-2xl border-2 p-3"
      style={{
        borderColor: selected ? colors.saffron : avoid ? 'rgba(185,28,28,0.25)' : colors.line,
        backgroundColor: selected ? colors.sand : disabled ? '#F5F0E6' : colors.white,
        opacity: disabled ? 0.75 : 1,
      }}>
      <Text className="font-body-bold text-[15px]" style={{ color: disabled ? colors.muted : colors.sandalwood }}>
        {formatTimeIST(slot.start)}
      </Text>
      <Text className="font-body text-[11px] text-muted">till {formatTimeIST(slot.end)}</Text>
      <View className="mt-1.5">
        {slot.quality === 'AUSPICIOUS' ? (
          <Badge label="AUSPICIOUS" tone="success" />
        ) : avoid ? (
          <Badge label="AVOID" tone="danger" />
        ) : tooSoon ? (
          <Badge label="TOO SOON" tone="muted" />
        ) : (
          <Badge label="GOOD" tone="gold" />
        )}
      </View>
      <Text numberOfLines={2} className="mt-1 font-body text-[11px] leading-4" style={{ color: avoid ? colors.danger : colors.sandalwoodSoft }}>
        {tooSoon ? 'Needs 2 hrs notice' : slot.reason}
      </Text>
    </Pressable>
  );
}

export default function BookPooja() {
  const params = useLocalSearchParams<{ slug: string; samagri?: string }>();
  const { userId, profile } = useSignedInUser();
  const payment = usePayment();

  const base = useAsync(async () => {
    const [pooja, settings, addresses] = await Promise.all([fetchPoojaBySlug(params.slug), fetchSettings(), fetchAddresses()]);
    return { pooja, settings, addresses };
  }, [params.slug]);

  const [step, setStep] = useState(0);
  const [addressMode, setAddressMode] = useState<'saved' | 'new'>('saved');
  const [savedId, setSavedId] = useState<string | null>(null);
  const [draft, setDraft] = useState<AddressDraft>(() => emptyAddress(profile?.full_name ?? '', profile?.phone ?? ''));
  const [draftErrors, setDraftErrors] = useState<AddressErrors>({});
  const [saveNew, setSaveNew] = useState(true);

  const [mode, setMode] = useState<AssignmentMode>('AUTO');
  const [priest, setPriest] = useState<NearbyPriest | null>(null);

  const [date, setDate] = useState(todayIST());
  const [slot, setSlot] = useState<MuhuratSlot | null>(null);

  const [samagri, setSamagri] = useState<SamagriOption>(params.samagri === 'KIT' ? 'KIT' : 'SELF');
  const [paymentOption, setPaymentOption] = useState<PaymentOption>('ADVANCE');
  const [notes, setNotes] = useState('');

  const [submitting, setSubmitting] = useState(false);
  const [stepError, setStepError] = useState<string | null>(null);
  const [createdId, setCreatedId] = useState<string | null>(null);

  // Choose the default saved address once loaded (or switch to "new" when there is none).
  useEffect(() => {
    const list = base.data?.addresses;
    if (!list) return;
    if (list.length === 0) setAddressMode('new');
    else if (!savedId) setSavedId((list.find((a) => a.is_default) ?? list[0]).id);
  }, [base.data?.addresses, savedId]);

  const place: Place | null = useMemo(() => {
    if (addressMode === 'saved') {
      const a = base.data?.addresses.find((x) => x.id === savedId);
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
  }, [addressMode, savedId, draft, base.data?.addresses]);

  const pooja = base.data?.pooja ?? null;

  const priests = useAsync(
    () => (place && pooja ? nearbyPriests(place.lat, place.lng, pooja.slug) : Promise.resolve([] as NearbyPriest[])),
    [place?.lat, place?.lng, pooja?.slug],
    step >= 1 && !!place && !!pooja,
  );

  const strip = useMemo(() => dateStrip(todayIST(), DAYS_AHEAD), []);
  const muhurat = useMemo(
    () => (pooja ? muhuratSlots(date, pooja.duration_minutes, place?.lat, place?.lng) : null),
    [date, pooja, place?.lat, place?.lng],
  );

  const quote = useMemo(
    () => (pooja && base.data ? computeQuote(pooja, samagri, paymentOption, base.data.settings) : null),
    [pooja, samagri, paymentOption, base.data],
  );

  if (base.loading) return <LoadingView />;
  if (base.error || !base.data) return <ErrorView message={base.error ?? 'Could not load booking details.'} onRetry={() => void base.reload()} />;
  if (!pooja) {
    return (
      <Screen header={<AppHeader title="Book" fallback="/poojas" />}>
        <EmptyState icon={CircleAlert} title="Pooja unavailable" body="This pooja is no longer offered." />
      </Screen>
    );
  }

  const goNext = () => {
    setStepError(null);
    if (step === 0) {
      if (addressMode === 'new') {
        const errs = validateAddress(draft);
        setDraftErrors(errs);
        if (Object.keys(errs).length) {
          haptic.warning();
          return;
        }
      } else if (!place) {
        setStepError('Please choose an address.');
        return;
      }
    }
    if (step === 1 && mode === 'MANUAL' && !priest) {
      setStepError('Choose a Pandit, or switch to Auto-Assign.');
      haptic.warning();
      return;
    }
    if (step === 2 && !slot) {
      setStepError('Choose a muhurat for your pooja.');
      haptic.warning();
      return;
    }
    haptic.tap();
    setStep((s) => Math.min(STEPS.length - 1, s + 1));
  };

  const goBack = () => {
    setStepError(null);
    if (step === 0) {
      if (router.canGoBack()) router.back();
      else router.replace({ pathname: '/pooja/[slug]', params: { slug: pooja.slug } });
    } else setStep((s) => s - 1);
  };

  const confirm = async () => {
    if (!place || !slot || !quote) return;
    if (slot.start.getTime() < Date.now() + 2 * 60 * 60 * 1000) {
      setStepError('That muhurat is now less than 2 hours away. Please pick another slot.');
      setStep(2);
      setSlot(null);
      return;
    }
    setSubmitting(true);
    setStepError(null);
    haptic.impact();
    try {
      if (addressMode === 'new' && saveNew) {
        try {
          await createAddress(userId, {
            label: draft.label,
            contact_name: place.contactName,
            contact_phone: place.contactPhone,
            address_line: place.addressLine,
            locality: place.locality,
            city: place.city,
            pincode: place.pincode,
            lat: place.lat,
            lng: place.lng,
            is_default: (base.data?.addresses.length ?? 0) === 0,
          });
        } catch {
          // Saving for later is a convenience; never block the booking on it.
        }
      }
      const booking = await createBooking({
        poojaId: pooja.id,
        scheduledStart: slot.start,
        muhuratLabel: `${slot.reason} · ${slot.label}`.slice(0, 120),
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
      });
      haptic.success();
      setCreatedId(booking.id);
      if (paymentOption === 'ADVANCE') {
        await payment.pay({ purpose: 'BOOKING_ADVANCE', bookingId: booking.id });
      } else {
        router.replace({ pathname: '/booking/[id]', params: { id: booking.id } });
      }
    } catch (e) {
      haptic.error();
      setStepError(errorMessage(e));
    } finally {
      setSubmitting(false);
    }
  };

  const closePayment = () => {
    payment.close();
    if (createdId) router.replace({ pathname: '/booking/[id]', params: { id: createdId } });
  };

  const addresses = base.data.addresses;
  const availableCount = priests.data?.length ?? 0;

  return (
    <Screen
      header={
        <>
          <AppHeader title={pooja.name} subtitle={`${formatDuration(pooja.duration_minutes)} · Step ${step + 1} of ${STEPS.length}`} fallback="/poojas" />
          <StepHeader step={step} />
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
              <Button title={step === 0 ? 'Cancel' : 'Back'} variant="outline" onPress={goBack} disabled={submitting} />
            </View>
            <View className="flex-1">
              {step < STEPS.length - 1 ? (
                <Button title="Continue" onPress={goNext} />
              ) : (
                <Button
                  title={paymentOption === 'ADVANCE' && quote ? `Confirm & pay ${formatINR(quote.payableNow)}` : 'Confirm booking'}
                  loading={submitting}
                  disabled={!!createdId}
                  onPress={() => void confirm()}
                />
              )}
            </View>
          </View>
        </View>
      }>
      {step === 0 ? (
        <View>
          <H2 className="mb-1">Where is the pooja?</H2>
          <Caption className="mb-4">Your exact address and phone are shared only with the Pandit who accepts.</Caption>
          {addresses.length ? (
            <View className="mb-4">
              <Segmented
                value={addressMode}
                onChange={setAddressMode}
                options={[
                  { value: 'saved', label: 'Saved addresses' },
                  { value: 'new', label: 'New address' },
                ]}
              />
            </View>
          ) : null}
          {addressMode === 'saved' ? (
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
                      {a.is_default ? <Badge label="Default" tone="gold" /> : null}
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
              <AddressForm value={draft} onChange={setDraft} errors={draftErrors} />
              <View className="mt-1 flex-row items-center justify-between rounded-xl bg-sand px-3.5 py-2.5">
                <Text className="font-body-semibold text-[13px] text-sandalwood">Save this address for next time</Text>
                <Switch value={saveNew} onValueChange={setSaveNew} trackColor={{ true: colors.saffron, false: colors.line }} thumbColor={colors.white} />
              </View>
            </>
          )}
        </View>
      ) : null}

      {step === 1 ? (
        <View>
          <H2 className="mb-1">Choose your Pandit</H2>
          <Caption className="mb-4">All Pandits are verified for identity and Vedic training.</Caption>
          <ChoiceCard
            selected={mode === 'AUTO'}
            onPress={() => setMode('AUTO')}
            icon={Sparkles}
            title="Auto-Assign best nearby Pandit"
            body="We request the highest-rated available Pandit near you who performs this pooja."
          />
          <ChoiceCard
            selected={mode === 'MANUAL'}
            onPress={() => setMode('MANUAL')}
            icon={UserRoundSearch}
            title="Browse & pick a Pandit"
            body="See qualifications, languages, ratings and distance."
          />
          {priests.loading ? (
            <InlineLoader />
          ) : priests.error ? (
            <ErrorView message={priests.error} onRetry={() => void priests.reload()} />
          ) : availableCount === 0 ? (
            <Banner tone="warn">
              <BannerText tone="warn">
                No verified Pandit currently serves this exact location for {pooja.name}. You can still Auto-Assign — your request stays open and
                new Pandits in range will see it.
              </BannerText>
            </Banner>
          ) : mode === 'AUTO' ? (
            <Caption className="text-center text-[13px]">
              {availableCount} verified {availableCount === 1 ? 'Pandit is' : 'Pandits are'} available near you.
            </Caption>
          ) : (
            <View className="mt-1">
              <Overline className="mb-2">{availableCount} Pandits near you</Overline>
              {(priests.data ?? []).map((p) => (
                <PriestCard key={p.id} priest={p} selected={priest?.id === p.id} onSelect={() => setPriest(p)} />
              ))}
            </View>
          )}
        </View>
      ) : null}

      {step === 2 && muhurat ? (
        <View>
          <H2 className="mb-1">Pick a muhurat</H2>
          <Caption className="mb-3">Slots are computed from the Panchang at your address. Rahu Kaal, Yamaganda and Gulika are avoided.</Caption>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} className="-mx-[18px] mb-3" contentContainerStyle={{ paddingHorizontal: 18 }}>
            {strip.map((d) => {
              const selected = d.iso === date;
              return (
                <Pressable
                  key={d.iso}
                  onPress={() => {
                    haptic.tap();
                    setDate(d.iso);
                    setSlot(null);
                  }}
                  className="mr-2 w-[58px] items-center rounded-2xl border py-2.5"
                  style={{ borderColor: selected ? colors.saffron : colors.line, backgroundColor: selected ? colors.saffron : colors.white }}>
                  <Text className="font-body-semibold text-[11px]" style={{ color: selected ? colors.sand : colors.muted }}>
                    {d.day}
                  </Text>
                  <Text className="font-heading text-lg" style={{ color: selected ? colors.white : colors.sandalwood }}>
                    {d.date}
                  </Text>
                  <Text className="font-body text-[10px]" style={{ color: selected ? colors.sand : colors.muted }}>
                    {d.month}
                  </Text>
                </Pressable>
              );
            })}
          </ScrollView>
          <Card tone="sand" className="mb-3">
            <Text className="font-body-bold text-[13px] text-sandalwood">
              {muhurat.panchang.tithi.label} · {muhurat.panchang.nakshatra.name} nakshatra
            </Text>
            <Caption>
              Sunrise {formatTimeIST(muhurat.panchang.sunrise)} · Abhijit {formatTimeIST(muhurat.panchang.abhijitMuhurat.start)}–
              {formatTimeIST(muhurat.panchang.abhijitMuhurat.end)} · Rahu Kaal {formatTimeIST(muhurat.panchang.rahuKaal.start)}–
              {formatTimeIST(muhurat.panchang.rahuKaal.end)}
            </Caption>
          </Card>
          <View className="flex-row flex-wrap justify-between">
            {muhurat.slots.map((s) => (
              <SlotButton key={s.time} slot={s} selected={slot?.time === s.time} onPress={() => setSlot(s)} />
            ))}
          </View>
          {muhurat.slots.every((s) => !s.selectable) ? (
            <Banner tone="warn">
              <BannerText tone="warn">No bookable muhurat remains on this date. Please choose another day.</BannerText>
            </Banner>
          ) : null}
        </View>
      ) : null}

      {step === 3 && quote ? (
        <View>
          <H2 className="mb-3">Samagri & payment</H2>
          <Overline className="mb-2">Samagri</Overline>
          <ChoiceCard
            selected={samagri === 'SELF'}
            onPress={() => setSamagri('SELF')}
            icon={ShoppingBasket}
            title="I will arrange Samagri myself"
            body="Checklist available on the pooja page."
            trailing="₹0"
          />
          <ChoiceCard
            selected={samagri === 'KIT'}
            onPress={() => setSamagri('KIT')}
            icon={PackageCheck}
            title="Pandit brings full Samagri Kit"
            body="Complete, fresh kit brought to your home."
            trailing={`+${formatINR(pooja.samagri_kit_price)}`}
          />
          <Overline className="mb-2 mt-2">Payment</Overline>
          <ChoiceCard
            selected={paymentOption === 'ADVANCE'}
            onPress={() => setPaymentOption('ADVANCE')}
            icon={Wallet}
            title="Pay a token advance now"
            body="Your request reaches Pandits right after the advance is paid."
            trailing={formatINR(computeQuote(pooja, samagri, 'ADVANCE', base.data.settings).advance)}
          />
          <ChoiceCard
            selected={paymentOption === 'PAY_AFTER'}
            onPress={() => setPaymentOption('PAY_AFTER')}
            icon={HandCoins}
            title="Pay after the pooja"
            body="Pay online or in cash to the Pandit once the ritual is complete."
            trailing="₹0 now"
          />
          <Field
            label="Notes for the Pandit (optional)"
            value={notes}
            onChangeText={setNotes}
            multiline
            maxLength={1000}
            placeholder="Family gotra, special sankalpa, parking directions…"
          />
          <Card>
            <PriceBreakdown quote={quote} paymentOption={paymentOption} />
          </Card>
        </View>
      ) : null}

      {step === 4 && quote && place && slot ? (
        <View>
          <H2 className="mb-3">Review & confirm</H2>
          <Card className="mb-3">
            <Overline className="mb-1">Pooja</Overline>
            <Text className="font-body-bold text-base text-sandalwood">{pooja.name}</Text>
            <Caption>
              {formatDuration(pooja.duration_minutes)} · {samagri === 'KIT' ? 'Pandit brings Samagri Kit' : 'You arrange Samagri'}
            </Caption>
          </Card>
          <Card className="mb-3">
            <View className="flex-row items-center gap-2">
              <CalendarClock size={16} color={colors.saffron} />
              <Overline>Muhurat</Overline>
            </View>
            <Text className="mt-1 font-body-bold text-base text-sandalwood">{formatDateIST(slot.start)}</Text>
            <Text className="font-body-semibold text-sm text-saffron-dark">{slot.label}</Text>
            <Caption>{slot.reason}</Caption>
          </Card>
          <Card className="mb-3">
            <View className="flex-row items-center gap-2">
              <MapPin size={16} color={colors.saffron} />
              <Overline>Address</Overline>
            </View>
            <Text className="mt-1 font-body text-sm text-ink">
              {place.addressLine}, {place.locality}, {place.city} {place.pincode}
            </Text>
            <Caption>
              {place.contactName} · +91 {place.contactPhone}
            </Caption>
          </Card>
          <Card className="mb-3">
            <Overline className="mb-1">Pandit</Overline>
            {mode === 'MANUAL' && priest ? (
              <Row label={priest.full_name} value={`${priest.distance_km.toFixed(1)} km`} />
            ) : (
              <Text className="font-body text-sm text-ink">Auto-Assign: best-rated available Pandit nearby</Text>
            )}
          </Card>
          <Card>
            <PriceBreakdown quote={quote} paymentOption={paymentOption} />
          </Card>
          <Caption className="mt-3 text-center">
            You can cancel until the Pandit is on the way; any amount already paid is refunded by the Yagnika team. A 4-digit OTP confirms the
            Pandit’s arrival.
          </Caption>
        </View>
      ) : null}

      <PaymentSheet state={payment.state} onClose={closePayment} successLabel="Track my booking" />
    </Screen>
  );
}
