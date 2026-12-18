'use client';

import { useRouter } from 'next/navigation';
import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  BadgePercent,
  CalendarDays,
  Check,
  Clock,
  Home,
  Languages,
  MapPin,
  Search,
  ShieldCheck,
  Sparkles,
  Sun,
  Users,
  Wand2,
  Pencil,
} from 'lucide-react';
import {
  addDaysISO,
  computeQuote,
  customMuhurat,
  inBookingWindow,
  isHHMM,
  localizePanchang,
  MAX_BOOKING_DAYS_AHEAD,
  MUHURAT_QUALITY_LABELS,
  MUHURAT_REASON_LABELS,
  PANCHANG_LABELS,
  formatINR,
  formatTimeIST,
  INDIAN_LANGUAGES,
  localized,
  muhuratSlots,
  normalizeIndianMobile,
  todayIST,
  type Address,
  type AssignmentMode,
  type Booking,
  type MuhuratSlot,
  type NearbyPriest,
  type PlatformSettings,
  type Pooja,
  type SamagriOption,
  cartToInput,
  type CartLine,
  type SamagriItem,
} from '@yagnika/shared';
import { createClient } from '@/lib/supabase/client';
import { fillEmpty, LocationField } from '@/components/map/LocationField';
import { cn } from '@/lib/utils';
import { Alert, Spinner } from '@/components/ui/Feedback';
import { PriestCard } from '@/components/priest/PriestCard';
import { PriestProfileModal } from '@/components/priest/PriestProfileModal';
import { SamagriOptionToggle } from '@/components/pooja/SamagriOptionToggle';
import { PriceBreakdown } from '@/components/pooja/PriceBreakdown';
import { PoojaImage } from '@/components/media/PoojaImage';
import { usePayment } from '@/components/payments/usePayment';
import { Modal } from '@/components/ui/Modal';
import { MonthCalendar } from '@/components/ui/MonthCalendar';
import { CartEditor, CartLinesSummary } from '@/components/samagri/CartEditor';
import { clearStoredCart, usePoojaCart } from '@/lib/cart';
import { useOfferPreview } from '@/lib/useOfferPreview';
import { LegalAgree } from '@/components/legal/LegalAgree';
import { OfferCodeBox } from '@/components/offers/OfferCodeBox';
import { OfferCards, type PublicOffer } from '@/components/offers/OfferCards';
import { useI18n } from '@/lib/i18n/client';
import { formatDateL, formatPoojaDurationL } from '@/lib/i18n/format';
import { validateAddress as validateAddressL } from '@/components/address/useAddressPicker';

type PoojaInfo = Pick<Pooja, 'id' | 'slug' | 'name' | 'name_sanskrit' | 'deity' | 'duration_minutes' | 'duration_max_minutes' | 'base_dakshina' | 'price_varies' | 'image_url'>;
type Settings = Pick<PlatformSettings, 'platform_fee' | 'commission_percent'>;

const STEP_COUNT = 5;

interface AddressForm {
  label: string;
  contact_name: string;
  contact_phone: string;
  address_line: string;
  locality: string;
  city: string;
  pincode: string;
  lat: number | null;
  lng: number | null;
}


export function BookingWizard({
  userId,
  pooja,
  settings,
  addresses: initialAddresses,
  defaults,
  initialSamagri,
  defaultCart,
  soldOut,
  catalog,
  offers,
  initialDate,
  preferredPriestId,
}: {
  userId: string;
  pooja: PoojaInfo;
  settings: Settings;
  addresses: Address[];
  defaults: { name: string; phone: string };
  initialSamagri: SamagriOption;
  defaultCart: CartLine[];
  /** Checklist items that are sold but out of stock right now */
  soldOut: CartLine[];
  catalog: SamagriItem[];
  /** Live public offers that can apply to this pooja's booking */
  offers: PublicOffer[];
  /** Date to open on (e.g. a festival picked in the calendar), already validated */
  initialDate?: string;
  /** A Pandit chosen on their public profile — pre-selected when they serve this address */
  preferredPriestId?: string;
}) {
  const supabase = createClient();
  const { locale, t, fmt, plural, err: errText } = useI18n();
  const b = t.booking;
  const PL = PANCHANG_LABELS[locale];
  const router = useRouter();
  const [step, setStep] = useState(0);
  const [error, setError] = useState<string | null>(null);

  // ---- Step 1: address
  const [addresses, setAddresses] = useState<Address[]>(initialAddresses);
  const [addressMode, setAddressMode] = useState<'saved' | 'new'>(initialAddresses.length ? 'saved' : 'new');
  const [savedId, setSavedId] = useState<string | null>(initialAddresses[0]?.id ?? null);
  const [form, setForm] = useState<AddressForm>({
    label: t.address.homeLabel,
    contact_name: defaults.name,
    contact_phone: defaults.phone,
    address_line: '',
    locality: '',
    city: '',
    pincode: '',
    lat: null,
    lng: null,
  });
  const [saveAddress, setSaveAddress] = useState(true);
  const [savingAddress, setSavingAddress] = useState(false);

  const address: AddressForm | null = useMemo(() => {
    if (addressMode === 'saved') {
      const a = addresses.find((x) => x.id === savedId);
      return a
        ? { label: a.label, contact_name: a.contact_name, contact_phone: a.contact_phone, address_line: a.address_line, locality: a.locality, city: a.city, pincode: a.pincode, lat: a.lat, lng: a.lng }
        : null;
    }
    return form;
  }, [addressMode, addresses, savedId, form]);

  // ---- Step 2: pandit
  // Results and the chosen Pandit are tagged with the location they belong to, so changing the
  // address invalidates them without any effect-driven resets.
  const lat = address?.lat ?? null;
  const lng = address?.lng ?? null;
  const locationKey = lat != null && lng != null ? `${lat},${lng}` : null;
  const [mode, setMode] = useState<AssignmentMode>(preferredPriestId ? 'MANUAL' : 'AUTO');
  // Auto-match: Pandits who speak this language are offered the booking first ('' = any)
  const [language, setLanguage] = useState<string>(locale === 'te' ? 'Telugu' : locale === 'hi' ? 'Hindi' : '');
  const [priestResults, setPriestResults] = useState<{ key: string; list: NearbyPriest[] } | null>(null);
  const priests = priestResults && priestResults.key === locationKey ? priestResults.list : null;
  const [pick, setPick] = useState<{ key: string; id: string } | null>(null);
  const preferredServes = !!preferredPriestId && !!priests?.some((p) => p.id === preferredPriestId);
  const priestId = pick && pick.key === locationKey ? pick.id : preferredServes ? (preferredPriestId ?? null) : null;
  const setPriestId = (id: string) => locationKey && setPick({ key: locationKey, id });
  // The chosen Pandit's days off: greyed out in the calendar and refused at the muhurat step.
  const offKey = mode === 'MANUAL' && priestId ? priestId : '';
  const [daysOff, setDaysOff] = useState<{ key: string; list: { starts_on: string; ends_on: string }[] }>({ key: '', list: [] });
  useEffect(() => {
    if (!offKey) return;
    let cancelled = false;
    createClient()
      .rpc('priest_days_off', { p_priest_id: offKey })
      .then(({ data }) => {
        if (!cancelled) setDaysOff({ key: offKey, list: (data ?? []) as { starts_on: string; ends_on: string }[] });
      });
    return () => {
      cancelled = true;
    };
  }, [offKey]);
  const isOffDay = (iso: string) => !!offKey && daysOff.key === offKey && daysOff.list.some((d) => d.starts_on <= iso && iso <= d.ends_on);
  const [profileOf, setProfileOf] = useState<NearbyPriest | null>(null);
  const [priestQuery, setPriestQuery] = useState('');

  // ---- Step 3: muhurat
  // Any date from today to ~12 months ahead (calendar), then a suggested slot or an exact time.
  const today = useMemo(() => todayIST(), []);
  const lastDate = useMemo(() => addDaysISO(today, MAX_BOOKING_DAYS_AHEAD), [today]);
  const [date, setDate] = useState<string>(() => initialDate ?? today);
  const [slot, setSlot] = useState<MuhuratSlot | null>(null);
  /** "HH:MM" typed by the devotee (e.g. fixed by their family purohit); '' = not used */
  const [ownTime, setOwnTime] = useState('');
  /** The selected slot is the devotee's own time (not a suggested slot) */
  const [slotIsOwn, setSlotIsOwn] = useState(false);
  // Slots must fit the longest the pooja can take — the Pandit is reserved for that.
  const duration = Math.max(pooja.duration_minutes, pooja.duration_max_minutes ?? 0);
  const muhurat = useMemo(() => (lat != null && lng != null ? muhuratSlots(date, duration, lat, lng) : null), [date, duration, lat, lng]);
  const own = useMemo(() => (lat != null && lng != null && isHHMM(ownTime) ? customMuhurat(date, ownTime, duration, lat, lng).slot : null), [date, ownTime, duration, lat, lng]);
  const pickSlot = (s: MuhuratSlot | null, isOwn = false) => {
    setSlot(s);
    setSlotIsOwn(isOwn);
  };
  const pn = useMemo(() => (muhurat ? localizePanchang(muhurat.panchang, locale) : null), [muhurat, locale]);
  /** Slot reason in the active language (Rahu Kaal also shows its window). */
  const reasonText = (s: MuhuratSlot) => {
    const label = MUHURAT_REASON_LABELS[locale][s.reasonCode];
    if (s.reasonCode === 'RAHU' && muhurat) return `${label} (${formatTimeIST(muhurat.panchang.rahuKaal.start)} – ${formatTimeIST(muhurat.panchang.rahuKaal.end)})`;
    return label;
  };

  // ---- Step 4: samagri & payment
  const [samagri, setSamagri] = useState<SamagriOption>(initialSamagri);
  // The kit is the devotee's Samagri cart for this pooja (shared with the pooja page).
  const cart = usePoojaCart(pooja.slug, defaultCart, catalog);
  const [editingCart, setEditingCart] = useState(false);
  const cartSubtotal = useMemo(() => cart.lines.filter((l) => l.selected).reduce((n, l) => n + l.unitPrice * l.qty, 0), [cart.lines]);
  const cartCount = useMemo(() => cart.lines.filter((l) => l.selected).reduce((n, l) => n + l.qty, 0), [cart.lines]);
  const pricing = useMemo(() => ({ base_dakshina: pooja.base_dakshina, samagri_kit_price: cartSubtotal }), [pooja.base_dakshina, cartSubtotal]);

  // Offer: a typed code, else the best automatic offer — re-checked whenever the kit changes.
  const kitItems = useMemo(() => (samagri === 'KIT' ? cartToInput(cart.lines) : null), [samagri, cart.lines]);
  const runOffer = useCallback(
    (code: string | null) =>
      supabase.rpc('preview_booking_offer', {
        p_pooja_id: pooja.id,
        p_samagri_option: samagri,
        p_samagri_items: kitItems && kitItems.length > 0 ? kitItems : null,
        p_coupon_code: code,
      }),
    [supabase, pooja.id, samagri, kitItems],
  );
  const offer = useOfferPreview(runOffer, `${samagri}|${JSON.stringify(kitItems)}`, samagri === 'SELF' || (kitItems?.length ?? 0) > 0);
  // Commission model: the online part (commission + kit − offer) confirms the booking; the rest of the Dakshina goes to the Pandit directly.
  const quote = useMemo(() => computeQuote(pricing, samagri, 'ADVANCE', settings, offer.discount), [pricing, samagri, settings, offer.discount]);
  const free = quote.payNow === 0;

  // ---- Step 5: review
  const [notes, setNotes] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [created, setCreated] = useState<Booking | null>(null);

  // Leaving for the booking page: a kit has now been ordered with the booking, so the next visit
  // starts again from the pooja default.
  const openBooking = (id: string) => {
    if (samagri === 'KIT') clearStoredCart(pooja.slug);
    router.push(`/user/bookings/${id}`);
  };

  const razorpay = usePayment({
    onUpiSubmitted: () => {
      if (created) openBooking(created.id);
    },
    onCaptured: () => {
      if (created) window.setTimeout(() => openBooking(created.id), 1200);
    },
    onClosed: () => {
      if (created) openBooking(created.id);
    },
  });

  // Load nearby priests for "Browse & pick" (state is only set from the async result).
  const slug = pooja.slug;
  useEffect(() => {
    if (mode !== 'MANUAL' || lat == null || lng == null || !locationKey) return;
    let cancelled = false;
    supabase.rpc('nearby_priests', { p_lat: lat, p_lng: lng, p_pooja_slug: slug, p_limit: 50 }).then(({ data, error: err }) => {
      if (cancelled) return;
      if (err) setError(errText(err));
      setPriestResults({ key: locationKey, list: err ? [] : ((data ?? []) as NearbyPriest[]) });
    });
    return () => {
      cancelled = true;
    };
  }, [mode, lat, lng, locationKey, slug, supabase, errText]);
  const priestsLoading = mode === 'MANUAL' && priests === null;

  // Does any Pandit serve this address for this pooja? If not, no booking (and no payment): offer "Notify me".
  const [coverage, setCoverage] = useState<{ key: string; n: number } | null>(null);
  const [waitlisted, setWaitlisted] = useState<string | null>(null);
  useEffect(() => {
    if (lat == null || lng == null || !locationKey) return;
    let cancelled = false;
    supabase.rpc('pandit_coverage', { p_lat: lat, p_lng: lng, p_pooja_slug: slug }).then(({ data, error: err }) => {
      if (!cancelled && !err) setCoverage({ key: locationKey, n: Number(data ?? 0) });
    });
    return () => {
      cancelled = true;
    };
  }, [lat, lng, locationKey, slug, supabase]);
  const noPanditHere = coverage?.key === locationKey && coverage.n === 0;

  async function joinWaitlist() {
    if (!address || lat == null || lng == null) return;
    setError(null);
    const { error: err } = await supabase.rpc('join_pandit_waitlist', {
      p_pooja_id: pooja.id,
      p_lat: lat,
      p_lng: lng,
      p_locality: address.locality,
      p_city: address.city,
      p_pincode: address.pincode,
    });
    if (err) return setError(errText(err));
    setWaitlisted(locationKey);
  }

  async function next() {
    setError(null);
    if (step === 0) {
      if (!address) return setError(t.address.errChoose);
      const problem = validateAddressL(address, true, t.address);
      if (problem) return setError(problem);
      if (addressMode === 'new' && saveAddress) {
        setSavingAddress(true);
        const { data, error: err } = await supabase
          .from('addresses')
          .insert({
            user_id: userId,
            label: form.label.trim() || t.address.homeLabel,
            contact_name: form.contact_name.trim(),
            contact_phone: normalizeIndianMobile(form.contact_phone),
            address_line: form.address_line.trim(),
            locality: form.locality.trim(),
            city: form.city.trim(),
            pincode: form.pincode.trim(),
            lat: form.lat,
            lng: form.lng,
            is_default: addresses.length === 0,
          })
          .select('*')
          .single();
        setSavingAddress(false);
        if (err) return setError(fmt(t.address.errSave, { error: errText(err) }));
        const saved = data as Address;
        setAddresses((list) => [saved, ...list]);
        setSavedId(saved.id);
        setAddressMode('saved');
        setSaveAddress(false);
      }
    }
    if (step === 1) {
      if (noPanditHere) return setError(b.noAreaTitle);
      if (mode === 'MANUAL' && !priestId) return setError(b.errPandit);
      // Entering the muhurat step: if today has no bookable slot left, start on tomorrow.
      if (!slot && date === today && address?.lat != null && address?.lng != null) {
        const todays = muhuratSlots(today, duration, address.lat, address.lng);
        if (!todays.slots.some((s) => s.selectable)) setDate(addDaysISO(today, 1));
      }
    }
    if (step === 3 && samagri === 'KIT' && cartCount === 0) {
      return setError(b.errKitEmpty);
    }
    if (step === 2) {
      if (!slot) return setError(b.errMuhurat);
      if (!inBookingWindow(slot.start)) {
        pickSlot(null);
        return setError(b.errTooSoon);
      }
      if (isOffDay(todayIST(slot.start))) return setError(b.panditOffDay);
    }
    setStep((s) => Math.min(s + 1, STEP_COUNT - 1));
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  function back() {
    setError(null);
    setStep((s) => Math.max(0, s - 1));
  }

  async function confirm() {
    if (!address || !slot || address.lat == null || address.lng == null) return;
    if (!created && samagri === 'KIT' && cartCount === 0) {
      setStep(3);
      return setError(b.errKitEmpty);
    }
    if (created) {
      if (created.advance_amount > 0 && created.payment_status === 'UNPAID') void razorpay.pay({ purpose: 'BOOKING_ADVANCE', booking_id: created.id }, { amount: created.advance_amount, note: created.booking_code });
      else openBooking(created.id);
      return;
    }
    setSubmitting(true);
    setError(null);
    const { data, error: err } = await supabase.rpc('create_booking', {
      p_pooja_id: pooja.id,
      p_scheduled_start: slot.start.toISOString(),
      p_muhurat_label: `${slot.label} · ${slotIsOwn ? 'Time chosen by devotee' : slot.quality === 'AUSPICIOUS' ? slot.reason : 'Shubha samay'}`,
      p_samagri_option: samagri,
      p_payment_option: 'ADVANCE', // ignored by the server (commission model)
      p_assignment_mode: mode,
      p_priest_id: mode === 'MANUAL' ? priestId : null,
      p_contact_name: address.contact_name.trim(),
      p_contact_phone: normalizeIndianMobile(address.contact_phone) ?? address.contact_phone,
      p_address_line: address.address_line.trim(),
      p_locality: address.locality.trim(),
      p_city: address.city.trim(),
      p_pincode: address.pincode.trim(),
      p_lat: address.lat,
      p_lng: address.lng,
      p_notes: notes.trim() || null,
      p_language: mode === 'AUTO' && language ? language : null,
      p_samagri_items: samagri === 'KIT' ? cartToInput(cart.lines) : null,
      // null = the server applies the best automatic offer itself
      p_coupon_code: offer.code,
    });
    setSubmitting(false);
    if (err || !data) {
      if (err && /OUT_OF_STOCK|ITEM_UNAVAILABLE/.test(err.message ?? '')) {
        // Stock moved since the page loaded: reload the catalog (the cart re-caps itself to what is
        // available) and take the devotee back to the kit to review it.
        router.refresh();
        setStep(3);
        setEditingCart(true);
        setError(t.stock.cartAdjusted);
        return;
      }
      setError(err ? errText(err) : b.errCreate);
      return;
    }
    const booking = data as Booking;
    setCreated(booking);
    if (booking.advance_amount > 0 && booking.payment_status === 'UNPAID') {
      void razorpay.pay({ purpose: 'BOOKING_ADVANCE', booking_id: booking.id }, { amount: booking.advance_amount, note: booking.booking_code });
    } else {
      openBooking(booking.id);
    }
  }

  const chosenPriest = priests?.find((p) => p.id === priestId) ?? null;
  const filteredPriests = (priests ?? []).filter((p) => {
    const q = priestQuery.trim().toLowerCase();
    if (!q) return true;
    return [p.full_name, p.vedic_qualification ?? '', p.vedic_school ?? '', ...p.languages].join(' ').toLowerCase().includes(q);
  });

  return (
    <div className="mt-4">
      {razorpay.dialog}
      <div className="flex items-center gap-4">
        <PoojaImage pooja={pooja} alt="" ratio="square" rounded="2xl" eager className="h-16 w-16 shrink-0" />
        <div>
          <p className="eyebrow">{b.eyebrow}</p>
          <h1 className="text-2xl font-bold sm:text-3xl">{pooja.name}</h1>
          <p className="text-sm text-muted">{formatPoojaDurationL(pooja, locale)}</p>
        </div>
      </div>

      {/* Stepper */}
      <ol className="scrollbar-none mt-6 flex gap-2 overflow-x-auto pb-1" aria-label={b.stepsLabel}>
        {b.steps.map((label, i) => (
          <li key={label} className="shrink-0">
            <button
              type="button"
              disabled={i > step || !!created}
              onClick={() => setStep(i)}
              aria-current={i === step ? 'step' : undefined}
              className={cn(
                'flex items-center gap-2 rounded-full border px-3 py-1.5 text-sm font-semibold transition',
                i === step && 'border-saffron bg-saffron text-white',
                i < step && 'border-success/40 bg-green-50 text-success',
                i > step && 'border-line bg-white/60 text-muted',
              )}
            >
              <span className={cn('flex h-5 w-5 items-center justify-center rounded-full text-xs', i === step ? 'bg-white/25' : i < step ? 'bg-success text-white' : 'bg-sand')}>
                {i < step ? <Check className="h-3 w-3" aria-hidden /> : i + 1}
              </span>
              {label}
            </button>
          </li>
        ))}
      </ol>

      <div className="mt-6 grid gap-6 lg:grid-cols-[1fr_300px]">
        <div className="min-w-0">
          {error && (
            <Alert tone="error" className="mb-4">
              {error}
            </Alert>
          )}

          {/* STEP 1 — ADDRESS */}
          {step === 0 && (
            <section aria-labelledby="s1" className="space-y-5">
              <h2 id="s1" className="text-xl font-bold">
                {b.whereTitle}
              </h2>
              {addresses.length > 0 && (
                <div className="grid grid-cols-2 gap-1 rounded-full bg-sand p-1 sm:max-w-sm" role="tablist">
                  {(['saved', 'new'] as const).map((m) => (
                    <button
                      key={m}
                      role="tab"
                      type="button"
                      aria-selected={addressMode === m}
                      onClick={() => setAddressMode(m)}
                      className={cn('rounded-full py-2 text-sm font-semibold', addressMode === m ? 'bg-white text-vermilion shadow' : 'text-sandalwood-soft')}
                    >
                      {m === 'saved' ? t.address.saved : t.address.new}
                    </button>
                  ))}
                </div>
              )}

              {addressMode === 'saved' ? (
                <div role="radiogroup" aria-label={t.address.saved} className="grid gap-3 sm:grid-cols-2">
                  {addresses.map((a) => (
                    <label
                      key={a.id}
                      className={cn(
                        'flex cursor-pointer gap-3 rounded-2xl border-2 bg-white/80 p-4 has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-gold',
                        savedId === a.id ? 'border-saffron' : 'border-line hover:border-gold',
                      )}
                    >
                      <input type="radio" name="saved-address" className="sr-only" checked={savedId === a.id} onChange={() => setSavedId(a.id)} />
                      <Home className={cn('mt-0.5 h-5 w-5 shrink-0', savedId === a.id ? 'text-saffron' : 'text-muted')} aria-hidden />
                      <span className="text-sm">
                        <span className="block font-semibold text-sandalwood">
                          {a.label} {a.is_default && <span className="badge ml-1 bg-sand text-gold-deep">{t.address.default}</span>}
                        </span>
                        <span className="block text-sandalwood-soft">
                          {a.address_line}, {a.locality}, {a.city} – {a.pincode}
                        </span>
                        <span className="block text-muted">
                          {a.contact_name} · {a.contact_phone}
                        </span>
                      </span>
                    </label>
                  ))}
                  <p className="flex items-start gap-1.5 text-xs text-muted sm:col-span-2">
                    <ShieldCheck className="mt-0.5 h-3.5 w-3.5 shrink-0 text-success" aria-hidden /> {t.privacy.contactHintBooking}
                  </p>
                </div>
              ) : (
                <div className="space-y-4">
                  <LocationField
                    idPrefix="wizard-pin"
                    title={b.pinRequired}
                    lat={form.lat}
                    lng={form.lng}
                    onChange={(lat, lng) => setForm((f) => ({ ...f, lat, lng }))}
                    onPlace={(s) => setForm((f) => fillEmpty(f, s))}
                    required
                    emptyHint={t.address.pinRequired}
                  />
                  <div className="grid gap-4 sm:grid-cols-2">
                    <Field id="a-name" label={t.address.contactName} value={form.contact_name} onChange={(v) => setForm({ ...form, contact_name: v })} autoComplete="name" />
                    <Field
                      id="a-phone"
                      label={t.address.contactPhone}
                      value={form.contact_phone}
                      onChange={(v) => setForm({ ...form, contact_phone: v.replace(/[^\d+ ]/g, '') })}
                      type="tel"
                      inputMode="tel"
                      autoComplete="tel-national"
                      placeholder={t.address.phonePlaceholder}
                      hint={t.privacy.contactHintBooking}
                    />
                    <div className="sm:col-span-2">
                      <Field
                        id="a-line"
                        label={t.address.line}
                        value={form.address_line}
                        onChange={(v) => setForm({ ...form, address_line: v })}
                        autoComplete="street-address"
                      />
                    </div>
                    <Field id="a-loc" label={t.address.locality} value={form.locality} onChange={(v) => setForm({ ...form, locality: v })} autoComplete="address-level3" />
                    <Field id="a-city" label={t.address.city} value={form.city} onChange={(v) => setForm({ ...form, city: v })} autoComplete="address-level2" />
                    <Field
                      id="a-pin"
                      label={t.address.pincode}
                      value={form.pincode}
                      onChange={(v) => setForm({ ...form, pincode: v.replace(/\D/g, '').slice(0, 6) })}
                      inputMode="numeric"
                      autoComplete="postal-code"
                    />
                    <Field id="a-label" label={t.address.label} value={form.label} onChange={(v) => setForm({ ...form, label: v })} placeholder={t.address.labelPlaceholder} />
                  </div>
                  <label className="flex items-center gap-2 text-sm font-medium text-sandalwood">
                    <input type="checkbox" checked={saveAddress} onChange={(e) => setSaveAddress(e.target.checked)} className="h-4 w-4 accent-saffron" />
                    {t.address.saveForFuture}
                  </label>
                </div>
              )}
            </section>
          )}

          {/* STEP 2 — PANDIT */}
          {step === 1 && (
            <section aria-labelledby="s2" className="space-y-5">
              <h2 id="s2" className="text-xl font-bold">
                {b.whoTitle}
              </h2>
              {noPanditHere && (
                <Alert tone="warning" title={b.noAreaTitle}>
                  <p>{fmt(b.noAreaText, { pooja: pooja.name })}</p>
                  {waitlisted === locationKey ? (
                    <p className="mt-2 font-semibold text-success">{b.notifyMeDone}</p>
                  ) : (
                    <button type="button" className="btn-primary btn-sm mt-3" onClick={joinWaitlist}>
                      {b.notifyMe}
                    </button>
                  )}
                </Alert>
              )}
              <div role="radiogroup" aria-label={b.assignment} className="grid gap-3 sm:grid-cols-2">
                {(
                  [
                    { v: 'AUTO', title: b.autoTitle, sub: b.autoSub, Icon: Wand2 },
                    { v: 'MANUAL', title: b.manualTitle, sub: b.manualSub, Icon: Users },
                  ] as const
                ).map(({ v, title, sub, Icon }) => (
                  <label
                    key={v}
                    className={cn(
                      'flex cursor-pointer gap-3 rounded-2xl border-2 bg-white/80 p-4 has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-gold',
                      mode === v ? 'border-saffron bg-orange-50/60' : 'border-line hover:border-gold',
                    )}
                  >
                    <input type="radio" name="assign" className="sr-only" checked={mode === v} onChange={() => setMode(v)} />
                    <span className={cn('flex h-10 w-10 shrink-0 items-center justify-center rounded-full', mode === v ? 'bg-saffron text-white' : 'bg-sand text-saffron')}>
                      <Icon className="h-5 w-5" aria-hidden />
                    </span>
                    <span>
                      <span className="block font-semibold text-sandalwood">{title}</span>
                      <span className="block text-sm text-sandalwood-soft">{sub}</span>
                    </span>
                  </label>
                ))}
              </div>

              {mode === 'AUTO' && (
                <div className="sm:max-w-sm">
                  <label htmlFor="p-lang" className="label flex items-center gap-2">
                    <Languages className="h-4 w-4 text-saffron" aria-hidden /> {b.panditLanguage}
                  </label>
                  <select id="p-lang" className="input" value={language} onChange={(e) => setLanguage(e.target.value)} aria-describedby="p-lang-hint">
                    <option value="">{b.panditLanguageAny}</option>
                    {INDIAN_LANGUAGES.map((l) => (
                      <option key={l} value={l}>
                        {t.priestForm.languageNames[l] ?? l}
                      </option>
                    ))}
                  </select>
                  <p id="p-lang-hint" className="mt-1 text-xs text-muted">
                    {b.panditLanguageHint}
                  </p>
                </div>
              )}

              {mode === 'MANUAL' && (
                <div>
                  {priestsLoading || priests === null ? (
                    <p className="py-6 text-center text-sm text-muted">
                      <Spinner label={b.finding} />
                    </p>
                  ) : priests.length === 0 ? (
                    <Alert tone="warning" title={b.noPanditsTitle}>
                      {b.noPanditsText}
                    </Alert>
                  ) : (
                    <>
                      <div className="relative mb-4 sm:max-w-sm">
                        <label htmlFor="pq" className="sr-only">
                          {b.filterPandits}
                        </label>
                        <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-muted" aria-hidden />
                        <input
                          id="pq"
                          className="input pl-10"
                          placeholder={b.filterPlaceholder}
                          value={priestQuery}
                          onChange={(e) => setPriestQuery(e.target.value)}
                        />
                      </div>
                      {preferredPriestId && !preferredServes && (
                        <Alert tone="warning" className="mb-4">
                          {b.preferredUnavailable}
                        </Alert>
                      )}
                      <p className="mb-3 text-sm text-muted">{plural(priests.length, b.panditsServe)}</p>
                      <div className="grid gap-4 sm:grid-cols-2">
                        {filteredPriests.map((p) => (
                          <PriestCard key={p.id} priest={p} selected={priestId === p.id} onSelect={() => setPriestId(p.id)} onViewProfile={() => setProfileOf(p)} />
                        ))}
                      </div>
                    </>
                  )}
                </div>
              )}
              <PriestProfileModal
                priest={profileOf}
                onClose={() => setProfileOf(null)}
                footer={
                  profileOf && (
                    <button
                      type="button"
                      className="btn-primary"
                      onClick={() => {
                        setPriestId(profileOf.id);
                        setProfileOf(null);
                      }}
                    >
                      {fmt(b.choosePandit, { name: profileOf.full_name.split(' ').slice(0, 2).join(' ') })}
                    </button>
                  )
                }
              />
            </section>
          )}

          {/* STEP 3 — MUHURAT */}
          {step === 2 && muhurat && (
            <section aria-labelledby="s3" className="space-y-5">
              <h2 id="s3" className="text-xl font-bold">
                {b.muhuratTitle}
              </h2>
              <p className="text-sm text-sandalwood-soft">{b.pickDateHint}</p>
              <MonthCalendar
                value={date}
                min={today}
                max={lastDate}
                locale={locale}
                labels={{ prev: b.prevMonth, next: b.nextMonth, calendar: b.date }}
                onChange={(iso) => {
                  setDate(iso);
                  pickSlot(null);
                }}
                dayTone={(iso) => (isOffDay(iso) ? 'muted' : null)}
              />
              <p className="flex items-center gap-2 font-heading text-lg font-bold text-sandalwood">
                <CalendarDays className="h-5 w-5 text-saffron" aria-hidden /> {formatDateL(`${date}T12:00:00+05:30`, locale)}
              </p>
              {isOffDay(date) && <Alert tone="warning">{b.panditOffDay}</Alert>}

              <div className="surface grid gap-2 p-4 text-sm sm:grid-cols-2">
                <p>
                  <span className="font-semibold text-gold-deep">{PL.tithi}:</span> {pn!.tithiLabel} ({pn!.paksha})
                </p>
                <p>
                  <span className="font-semibold text-gold-deep">{PL.nakshatra}:</span> {pn!.nakshatra}
                </p>
                <p className="inline-flex items-center gap-1">
                  <Sun className="h-4 w-4 text-saffron" aria-hidden /> {PL.sunrise} {formatTimeIST(muhurat.panchang.sunrise)} · {PL.sunset} {formatTimeIST(muhurat.panchang.sunset)}
                </p>
                <p className="text-danger">
                  {PL.rahuKaal} {formatTimeIST(muhurat.panchang.rahuKaal.start)} – {formatTimeIST(muhurat.panchang.rahuKaal.end)}
                </p>
              </div>

              <h3 className="font-heading text-base font-bold text-sandalwood">{b.suggestedTimes}</h3>
              <div role="radiogroup" aria-label={b.slots} className="grid gap-3 sm:grid-cols-2">
                {muhurat.slots.map((s) => {
                  const selected = !slotIsOwn && slot?.time === s.time;
                  const tooSoon = s.quality !== 'AVOID' && !s.selectable;
                  return (
                    <button
                      key={s.time}
                      type="button"
                      role="radio"
                      aria-checked={selected}
                      disabled={!s.selectable}
                      onClick={() => pickSlot(s)}
                      className={cn(
                        'flex items-start justify-between gap-3 rounded-2xl border-2 p-3.5 text-left transition',
                        selected && 'border-saffron bg-orange-50',
                        !selected && s.selectable && 'border-line bg-white/80 hover:border-gold',
                        !s.selectable && 'cursor-not-allowed border-dashed border-stone-300 bg-stone-50 opacity-70',
                      )}
                    >
                      <span>
                        <span className="block font-semibold text-sandalwood">{s.label}</span>
                        <span className={cn('block text-xs', s.quality === 'AVOID' ? 'text-danger' : 'text-sandalwood-soft')}>
                          {s.quality === 'AVOID' ? fmt(b.avoid, { reason: reasonText(s) }) : tooSoon ? b.tooSoon : reasonText(s)}
                        </span>
                      </span>
                      {s.quality === 'AUSPICIOUS' && (
                        <span className="badge shrink-0 bg-linear-to-r from-gold to-saffron text-white">
                          <Sparkles className="h-3 w-3" aria-hidden /> {MUHURAT_QUALITY_LABELS[locale].AUSPICIOUS}
                        </span>
                      )}
                      {s.quality === 'AVOID' && <span className="badge shrink-0 bg-red-100 text-danger">{MUHURAT_QUALITY_LABELS[locale].AVOID}</span>}
                    </button>
                  );
                })}
              </div>

              {/* Exact time, e.g. fixed by the family purohit */}
              <div className={cn('rounded-2xl border-2 p-4', slotIsOwn ? 'border-saffron bg-orange-50' : 'border-line bg-white/80')}>
                <label htmlFor="own-time" className="flex items-center gap-2 font-heading text-base font-bold text-sandalwood">
                  <Clock className="h-5 w-5 text-saffron" aria-hidden /> {b.ownTime}
                </label>
                <p className="mt-1 text-sm text-sandalwood-soft">{b.ownTimeHint}</p>
                <div className="mt-3 flex flex-wrap items-center gap-3">
                  <input
                    id="own-time"
                    type="time"
                    step={300}
                    className="input w-40"
                    value={ownTime}
                    onChange={(e) => {
                      setOwnTime(e.target.value);
                      if (slotIsOwn) pickSlot(null);
                    }}
                  />
                  <button type="button" className="btn-primary" disabled={!own || !own.selectable} onClick={() => own && pickSlot(own, true)}>
                    {slotIsOwn ? <Check className="h-4 w-4" aria-hidden /> : null} {slotIsOwn ? b.ownTimeChosen : b.useThisTime}
                  </button>
                </div>
                {own && (
                  <p className={cn('mt-2 text-sm', !own.selectable || own.quality === 'AVOID' ? 'text-danger' : 'text-success')} role="status">
                    {own.label} ·{' '}
                    {!own.selectable ? b.ownTimeOutside : own.quality === 'AVOID' ? fmt(b.ownTimeWarn, { reason: reasonText(own) }) : reasonText(own)}
                  </p>
                )}
              </div>
            </section>
          )}

          {/* STEP 4 — SAMAGRI & PAYMENT */}
          {step === 3 && (
            <section aria-labelledby="s4" className="space-y-6">
              <h2 id="s4" className="text-xl font-bold">
                {b.samagriPaymentTitle}
              </h2>
              <SamagriOptionToggle value={samagri} onChange={setSamagri} kitPrice={cartSubtotal} kitAvailable={catalog.length > 0} name="wizard-samagri" />
              {samagri === 'KIT' && (
                <div className="card p-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="font-semibold text-sandalwood">
                      {fmt(b.yourKit, { items: plural(cartCount, t.common.items), amount: formatINR(cartSubtotal) })}
                    </p>
                    <button type="button" className="btn-outline btn-sm" onClick={() => setEditingCart(true)}>
                      <Pencil className="h-4 w-4" aria-hidden /> {b.editItems}
                    </button>
                  </div>
                  {cartCount === 0 ? (
                    <Alert tone="warning" className="mt-3">
                      {b.kitEmpty}
                    </Alert>
                  ) : (
                    <CartLinesSummary lines={cart.lines} className="mt-3" />
                  )}
                </div>
              )}
              <Modal
                open={editingCart}
                onClose={() => setEditingCart(false)}
                title={b.editKit}
                size="xl"
                footer={
                  <button type="button" className="btn-primary" onClick={() => setEditingCart(false)}>
                    {fmt(b.doneAmount, { amount: formatINR(cartSubtotal) })}
                  </button>
                }
              >
                <CartEditor
                  idPrefix="wizard-cart"
                  lines={cart.lines}
                  soldOut={soldOut}
                  catalog={catalog}
                  customised={cart.customised}
                  onUpdate={cart.update}
                  onAdd={cart.add}
                  onRemove={cart.remove}
                  onReset={cart.reset}
                />
              </Modal>
              {pooja.price_varies && <Alert tone="info">{fmt(b.priceVaries, { amount: formatINR(pooja.base_dakshina) })}</Alert>}
              <OfferCodeBox
                idPrefix="wizard-offer"
                code={offer.code}
                preview={offer.preview}
                error={offer.error}
                busy={offer.busy}
                onApply={offer.apply}
                onRemove={offer.remove}
              />
              {!offer.code && offers.length > 0 && (
                <OfferCards offers={offers} onApply={(c) => void offer.apply(c)} appliedCode={offer.preview?.code ?? null} compact={offers.length === 1} />
              )}
              <div>
                <h3 className="mb-2 font-heading text-sm font-bold tracking-widest text-saffron-dark uppercase">{b.payment}</h3>
                {free ? (
                  <Alert tone="success">{fmt(t.commission.coveredByOffer, { amount: formatINR(quote.payPanditDirect) })}</Alert>
                ) : (
                  <div className="grid gap-3 sm:grid-cols-2" data-testid="payment-split">
                    <div className="rounded-2xl border-2 border-saffron bg-orange-50/60 p-4">
                      <p className="text-sm font-semibold text-sandalwood">{t.commission.payNowTitle}</p>
                      <p className="mt-0.5 text-2xl font-bold text-saffron-dark">{formatINR(quote.payNow)}</p>
                      <p className="text-xs text-sandalwood-soft">
                        {fmt(quote.samagri > 0 ? t.commission.payNowKit : t.commission.payNowNoKit, { pct: settings.commission_percent })}
                        {quote.discount > 0 ? t.commission.minusOffer : ''}
                      </p>
                    </div>
                    <div className="rounded-2xl border-2 border-line bg-white/80 p-4">
                      <p className="text-sm font-semibold text-sandalwood">{t.commission.payPandit}</p>
                      <p className="mt-0.5 text-2xl font-bold text-sandalwood">{formatINR(quote.payPanditDirect)}</p>
                      <p className="text-xs text-sandalwood-soft">{t.commission.payPanditSub}</p>
                    </div>
                    <p className="text-sm text-sandalwood-soft sm:col-span-2">
                      {fmt(t.commission.explain, {
                        pct: settings.commission_percent,
                        kit: quote.samagri > 0 ? t.commission.explainKit : '',
                        amount: formatINR(quote.payPanditDirect),
                      })}
                    </p>
                  </div>
                )}
              </div>
            </section>
          )}

          {/* STEP 5 — REVIEW */}
          {step === 4 && address && slot && (
            <section aria-labelledby="s5" className="space-y-5">
              <h2 id="s5" className="text-xl font-bold">
                {b.reviewTitle}
              </h2>
              <dl className="card divide-y divide-dashed divide-line">
                <ReviewRow icon={<CalendarDays className="h-4 w-4" />} label={b.muhurat} onEdit={created ? undefined : () => setStep(2)}>
                  {formatDateL(slot.start, locale)} · {slot.label}
                  {slot.quality === 'AUSPICIOUS' && <span className="ml-2 text-xs font-semibold text-gold-deep">{reasonText(slot)}</span>}
                </ReviewRow>
                <ReviewRow icon={<MapPin className="h-4 w-4" />} label={b.address} onEdit={created ? undefined : () => setStep(0)}>
                  {address.address_line}, {address.locality}, {address.city} – {address.pincode}
                  <span className="block text-muted">
                    {address.contact_name} · {address.contact_phone}
                  </span>
                </ReviewRow>
                <ReviewRow icon={<Users className="h-4 w-4" />} label={b.pandit} onEdit={created ? undefined : () => setStep(1)}>
                  {mode === 'AUTO' ? b.autoAssign : (chosenPriest?.full_name ?? b.selectedPandit)}
                </ReviewRow>
                <ReviewRow icon={<Sparkles className="h-4 w-4" />} label={b.samagri} onEdit={created ? undefined : () => setStep(3)}>
                  {samagri === 'KIT' ? (
                    <>
                      {fmt(b.kitWith, { amount: formatINR(cartSubtotal) })}
                      <CartLinesSummary lines={cart.lines} className="mt-1" />
                    </>
                  ) : (
                    b.selfArrange
                  )}
                </ReviewRow>
                {offer.preview && (
                  <ReviewRow icon={<BadgePercent className="h-4 w-4" />} label={t.offers.discountLine} onEdit={created ? undefined : () => setStep(3)}>
                    {localized({ title: offer.preview.title ?? '', translations: offer.preview.translations ?? {} }, 'title', locale)} ·{' '}
                    <span className="font-semibold text-success">−{formatINR(offer.preview.discount)}</span>
                    {offer.preview.code && <span className="ml-1.5 font-mono text-xs">{offer.preview.code}</span>}
                  </ReviewRow>
                )}
              </dl>
              {!created && offer.error && <Alert tone="error">{offer.error}</Alert>}
              <div>
                <label htmlFor="notes" className="label">
                  {b.notes} <span className="font-normal text-muted">{t.common.optionalParen}</span>
                </label>
                <textarea
                  id="notes"
                  rows={3}
                  maxLength={1000}
                  className="input"
                  placeholder={b.notesPlaceholder}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  disabled={!!created}
                />
              </div>
              {!created && <LegalAgree />}
              {created && (
                <Alert tone="success" title={fmt(b.created, { code: created.booking_code })}>
                  {created.advance_amount > 0 && created.payment_status === 'UNPAID' ? fmt(t.commission.createdPay, { amount: formatINR(created.advance_amount) }) : b.redirecting}
                </Alert>
              )}
            </section>
          )}

          {/* Nav */}
          <div className="mt-8 flex items-center justify-between gap-3">
            <button type="button" className="btn-ghost" onClick={back} disabled={step === 0 || !!created}>
              <ArrowLeft className="h-4 w-4" aria-hidden /> {t.common.back}
            </button>
            {step < STEP_COUNT - 1 ? (
              <button type="button" className="btn-primary" onClick={next} disabled={savingAddress}>
                {savingAddress ? <Spinner label={b.saving} /> : t.common.continue} {!savingAddress && <ArrowRight className="h-4 w-4" aria-hidden />}
              </button>
            ) : (
              <button type="button" className="btn-primary" onClick={confirm} disabled={submitting || razorpay.busy}>
                {submitting ? (
                  <Spinner label={b.booking} />
                ) : created ? (
                  created.advance_amount > 0 && created.payment_status === 'UNPAID' ? (
                    fmt(t.commission.payBtn, { amount: formatINR(created.advance_amount) })
                  ) : (
                    b.viewBooking
                  )
                ) : free ? (
                  t.commission.confirmFree
                ) : (
                  fmt(t.commission.confirmPay, { amount: formatINR(quote.payNow) })
                )}
              </button>
            )}
          </div>
        </div>

        {/* Summary */}
        <aside className="lg:sticky lg:top-24 lg:self-start">
          <div className="card-arch px-5 pt-7 pb-5">
            <p className="eyebrow">{b.summary}</p>
            {slot && (
              <p className="mt-2 text-sm text-sandalwood">
                {formatDateL(slot.start, locale)}
                <span className="block font-semibold">{slot.label}</span>
              </p>
            )}
            <PriceBreakdown quote={quote} commissionPercent={settings.commission_percent} showPayment offerLabel={offer.preview?.code ?? null} className="mt-4" />
            {pooja.price_varies && <p className="mt-3 text-xs text-muted">{fmt(b.priceVaries, { amount: formatINR(pooja.base_dakshina) })}</p>}
          </div>
        </aside>
      </div>
    </div>
  );
}

function Field({
  id,
  label,
  value,
  onChange,
  hint,
  ...rest
}: {
  id: string;
  label: string;
  value: string;
  onChange: (v: string) => void;
  hint?: string;
} & Omit<React.InputHTMLAttributes<HTMLInputElement>, 'value' | 'onChange' | 'id'>) {
  return (
    <div>
      <label htmlFor={id} className="label">
        {label}
      </label>
      <input id={id} className="input" value={value} onChange={(e) => onChange(e.target.value)} aria-describedby={hint ? `${id}-hint` : undefined} {...rest} />
      {hint && (
        <p id={`${id}-hint`} className="hint flex items-start gap-1">
          <ShieldCheck className="mt-0.5 h-3 w-3 shrink-0 text-success" aria-hidden /> {hint}
        </p>
      )}
    </div>
  );
}

function ReviewRow({ icon, label, children, onEdit }: { icon: React.ReactNode; label: string; children: React.ReactNode; onEdit?: () => void }) {
  const { t } = useI18n();
  return (
    <div className="flex gap-3 px-4 py-3">
      <span className="mt-0.5 text-saffron" aria-hidden>
        {icon}
      </span>
      <div className="min-w-0 flex-1">
        <dt className="text-xs font-semibold tracking-wider text-gold-deep uppercase">{label}</dt>
        <dd className="text-sm text-sandalwood">{children}</dd>
      </div>
      {onEdit && (
        <button type="button" className="text-xs font-semibold text-saffron hover:underline" onClick={onEdit}>
          {t.common.edit}
        </button>
      )}
    </div>
  );
}
