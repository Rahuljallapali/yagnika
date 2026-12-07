'use client';

import { useRouter } from 'next/navigation';
import { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  BadgeCheck,
  CalendarDays,
  Check,
  Home,
  LocateFixed,
  MapPin,
  Search,
  Sparkles,
  Sun,
  Users,
  Wand2,
  Pencil,
} from 'lucide-react';
import {
  computeQuote,
  dateStrip,
  formatDateIST,
  formatDuration,
  formatINR,
  formatTimeIST,
  friendlyError,
  isValidPincode,
  muhuratSlots,
  normalizeIndianMobile,
  todayIST,
  type Address,
  type AssignmentMode,
  type Booking,
  type MuhuratSlot,
  type NearbyPriest,
  type PaymentOption,
  type PlatformSettings,
  type Pooja,
  type SamagriOption,
  cartToInput,
  type CartLine,
  type SamagriItem,
} from '@yagnika/shared';
import { createClient } from '@/lib/supabase/client';
import { useGeolocation } from '@/lib/geo';
import { cn } from '@/lib/utils';
import { Alert, Spinner } from '@/components/ui/Feedback';
import { PriestCard } from '@/components/priest/PriestCard';
import { PriestProfileModal } from '@/components/priest/PriestProfileModal';
import { SamagriOptionToggle } from '@/components/pooja/SamagriOptionToggle';
import { PriceBreakdown } from '@/components/pooja/PriceBreakdown';
import { PoojaArt } from '@/components/brand/PoojaArt';
import { useRazorpay } from '@/components/payments/useRazorpay';
import { Modal } from '@/components/ui/Modal';
import { CartEditor, CartLinesSummary } from '@/components/samagri/CartEditor';
import { clearStoredCart, usePoojaCart } from '@/lib/cart';

type PoojaInfo = Pick<Pooja, 'id' | 'slug' | 'name' | 'name_sanskrit' | 'deity' | 'duration_minutes' | 'base_dakshina'>;
type Settings = Pick<PlatformSettings, 'platform_fee' | 'advance_percent' | 'min_advance'>;

const STEPS = ['Address', 'Pandit', 'Muhurat', 'Samagri & Payment', 'Review'] as const;
const DAYS_AHEAD = 30;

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

function validateAddress(a: AddressForm): string | null {
  if (a.lat === null || a.lng === null) return 'Pin the pooja location with “Use my current location” (or pick a saved address).';
  if (a.contact_name.trim().length < 2) return 'Please enter the contact person’s name.';
  if (!normalizeIndianMobile(a.contact_phone)) return 'Please enter a valid 10-digit mobile number.';
  if (a.address_line.trim().length < 5) return 'Please enter the house / flat number and street.';
  if (a.locality.trim().length < 2) return 'Please enter the locality.';
  if (a.city.trim().length < 2) return 'Please enter the city.';
  if (!isValidPincode(a.pincode)) return 'Please enter a valid 6-digit pincode.';
  return null;
}

export function BookingWizard({
  userId,
  pooja,
  settings,
  addresses: initialAddresses,
  defaults,
  initialSamagri,
  defaultCart,
  catalog,
}: {
  userId: string;
  pooja: PoojaInfo;
  settings: Settings;
  addresses: Address[];
  defaults: { name: string; phone: string };
  initialSamagri: SamagriOption;
  defaultCart: CartLine[];
  catalog: SamagriItem[];
}) {
  const supabase = createClient();
  const router = useRouter();
  const [step, setStep] = useState(0);
  const [error, setError] = useState<string | null>(null);

  // ---- Step 1: address
  const [addresses, setAddresses] = useState<Address[]>(initialAddresses);
  const [addressMode, setAddressMode] = useState<'saved' | 'new'>(initialAddresses.length ? 'saved' : 'new');
  const [savedId, setSavedId] = useState<string | null>(initialAddresses[0]?.id ?? null);
  const [form, setForm] = useState<AddressForm>({
    label: 'Home',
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
  const geo = useGeolocation();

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
  const [mode, setMode] = useState<AssignmentMode>('AUTO');
  const [priestResults, setPriestResults] = useState<{ key: string; list: NearbyPriest[] } | null>(null);
  const priests = priestResults && priestResults.key === locationKey ? priestResults.list : null;
  const [pick, setPick] = useState<{ key: string; id: string } | null>(null);
  const priestId = pick && pick.key === locationKey ? pick.id : null;
  const setPriestId = (id: string) => locationKey && setPick({ key: locationKey, id });
  const [profileOf, setProfileOf] = useState<NearbyPriest | null>(null);
  const [priestQuery, setPriestQuery] = useState('');

  // ---- Step 3: muhurat
  const strip = useMemo(() => dateStrip(todayIST(), DAYS_AHEAD), []);
  const [date, setDate] = useState<string>(strip[0].iso);
  const [slot, setSlot] = useState<MuhuratSlot | null>(null);
  const duration = pooja.duration_minutes;
  const muhurat = useMemo(() => (lat != null && lng != null ? muhuratSlots(date, duration, lat, lng) : null), [date, duration, lat, lng]);

  // ---- Step 4: samagri & payment
  const [samagri, setSamagri] = useState<SamagriOption>(initialSamagri);
  const [payment, setPayment] = useState<PaymentOption>('ADVANCE');
  // The kit is the devotee's Samagri cart for this pooja (shared with the pooja page).
  const cart = usePoojaCart(pooja.slug, defaultCart, catalog);
  const [editingCart, setEditingCart] = useState(false);
  const cartSubtotal = useMemo(() => cart.lines.filter((l) => l.selected).reduce((n, l) => n + l.unitPrice * l.qty, 0), [cart.lines]);
  const cartCount = useMemo(() => cart.lines.filter((l) => l.selected).reduce((n, l) => n + l.qty, 0), [cart.lines]);
  const pricing = useMemo(() => ({ base_dakshina: pooja.base_dakshina, samagri_kit_price: cartSubtotal }), [pooja.base_dakshina, cartSubtotal]);
  const quote = useMemo(() => computeQuote(pricing, samagri, payment, settings), [pricing, samagri, payment, settings]);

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

  const razorpay = useRazorpay({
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
      if (err) setError(friendlyError(err));
      setPriestResults({ key: locationKey, list: err ? [] : ((data ?? []) as NearbyPriest[]) });
    });
    return () => {
      cancelled = true;
    };
  }, [mode, lat, lng, locationKey, slug, supabase]);
  const priestsLoading = mode === 'MANUAL' && priests === null;

  async function pinLocation() {
    const pt = await geo.locate();
    if (pt) setForm((f) => ({ ...f, lat: pt.lat, lng: pt.lng }));
  }

  async function next() {
    setError(null);
    if (step === 0) {
      if (!address) return setError('Please choose a saved address or add a new one.');
      const problem = validateAddress(address);
      if (problem) return setError(problem);
      if (addressMode === 'new' && saveAddress) {
        setSavingAddress(true);
        const { data, error: err } = await supabase
          .from('addresses')
          .insert({
            user_id: userId,
            label: form.label.trim() || 'Home',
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
        if (err) return setError(`Could not save the address: ${friendlyError(err)}`);
        const saved = data as Address;
        setAddresses((list) => [saved, ...list]);
        setSavedId(saved.id);
        setAddressMode('saved');
        setSaveAddress(false);
      }
    }
    if (step === 1) {
      if (mode === 'MANUAL' && !priestId) return setError('Choose a Pandit, or switch to Auto-Assign.');
      // Entering the muhurat step: if today has no bookable slot left, start on tomorrow.
      if (!slot && date === strip[0].iso && address?.lat != null && address?.lng != null) {
        const today = muhuratSlots(strip[0].iso, duration, address.lat, address.lng);
        if (!today.slots.some((s) => s.selectable)) setDate(strip[1].iso);
      }
    }
    if (step === 3 && samagri === 'KIT' && cartCount === 0) {
      return setError('Your Samagri kit is empty. Edit the kit to choose items, or choose to arrange Samagri yourself.');
    }
    if (step === 2) {
      if (!slot) return setError('Please pick a muhurat.');
      if (slot.start.getTime() < Date.now() + 2 * 3600 * 1000) {
        setSlot(null);
        return setError('That muhurat is now less than 2 hours away. Please pick another.');
      }
    }
    setStep((s) => Math.min(s + 1, STEPS.length - 1));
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
      return setError('Your Samagri kit is empty. Choose items or arrange Samagri yourself.');
    }
    if (created) {
      if (created.payment_option === 'ADVANCE') void razorpay.pay({ purpose: 'BOOKING_ADVANCE', booking_id: created.id });
      else openBooking(created.id);
      return;
    }
    setSubmitting(true);
    setError(null);
    const { data, error: err } = await supabase.rpc('create_booking', {
      p_pooja_id: pooja.id,
      p_scheduled_start: slot.start.toISOString(),
      p_muhurat_label: `${slot.label} · ${slot.quality === 'AUSPICIOUS' ? slot.reason : 'Shubha samay'}`,
      p_samagri_option: samagri,
      p_payment_option: payment,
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
      p_samagri_items: samagri === 'KIT' ? cartToInput(cart.lines) : null,
    });
    setSubmitting(false);
    if (err || !data) {
      setError(friendlyError(err ?? 'Could not create the booking.'));
      return;
    }
    const booking = data as Booking;
    setCreated(booking);
    if (booking.payment_option === 'ADVANCE' && booking.advance_amount > 0) {
      void razorpay.pay({ purpose: 'BOOKING_ADVANCE', booking_id: booking.id });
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
        <PoojaArt deity={pooja.deity} slug={pooja.slug} className="h-16 w-16 shrink-0 !rounded-2xl" />
        <div>
          <p className="eyebrow">Booking</p>
          <h1 className="text-2xl font-bold sm:text-3xl">{pooja.name}</h1>
          <p className="text-sm text-muted">{formatDuration(pooja.duration_minutes)}</p>
        </div>
      </div>

      {/* Stepper */}
      <ol className="scrollbar-none mt-6 flex gap-2 overflow-x-auto pb-1" aria-label="Booking steps">
        {STEPS.map((label, i) => (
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
                Where will the pooja be performed?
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
                      {m === 'saved' ? 'Saved addresses' : 'New address'}
                    </button>
                  ))}
                </div>
              )}

              {addressMode === 'saved' ? (
                <div role="radiogroup" aria-label="Saved addresses" className="grid gap-3 sm:grid-cols-2">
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
                          {a.label} {a.is_default && <span className="badge ml-1 bg-sand text-gold-deep">Default</span>}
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
                </div>
              ) : (
                <div className="space-y-4">
                  <div className="surface flex flex-wrap items-center justify-between gap-3 p-4">
                    <div className="text-sm">
                      <p className="font-semibold text-sandalwood">Pooja location pin</p>
                      {form.lat != null && form.lng != null ? (
                        <p className="inline-flex items-center gap-1 text-success">
                          <BadgeCheck className="h-4 w-4" aria-hidden /> Location pinned ({form.lat.toFixed(5)}, {form.lng.toFixed(5)})
                          {geo.state.status === 'ok' && geo.state.point.accuracy ? ` · ±${Math.round(geo.state.point.accuracy)} m` : ''}
                        </p>
                      ) : (
                        <p className="text-muted">Required — used to find Pandits near you and to compute exact sunrise and muhurats.</p>
                      )}
                      {geo.state.status === 'error' && <p className="mt-1 text-danger">{geo.state.message}</p>}
                    </div>
                    <button type="button" className="btn-outline btn-sm" onClick={pinLocation} disabled={geo.state.status === 'locating'}>
                      {geo.state.status === 'locating' ? <Spinner /> : <LocateFixed className="h-4 w-4" aria-hidden />}
                      {form.lat != null ? 'Re-pin location' : 'Use my current location'}
                    </button>
                  </div>
                  <div className="grid gap-4 sm:grid-cols-2">
                    <Field id="a-name" label="Contact name" value={form.contact_name} onChange={(v) => setForm({ ...form, contact_name: v })} autoComplete="name" />
                    <Field
                      id="a-phone"
                      label="Contact mobile"
                      value={form.contact_phone}
                      onChange={(v) => setForm({ ...form, contact_phone: v.replace(/[^\d+ ]/g, '') })}
                      type="tel"
                      inputMode="tel"
                      autoComplete="tel-national"
                      placeholder="10-digit mobile"
                    />
                    <div className="sm:col-span-2">
                      <Field
                        id="a-line"
                        label="House / flat, building, street"
                        value={form.address_line}
                        onChange={(v) => setForm({ ...form, address_line: v })}
                        autoComplete="street-address"
                      />
                    </div>
                    <Field id="a-loc" label="Locality / area" value={form.locality} onChange={(v) => setForm({ ...form, locality: v })} autoComplete="address-level3" />
                    <Field id="a-city" label="City" value={form.city} onChange={(v) => setForm({ ...form, city: v })} autoComplete="address-level2" />
                    <Field
                      id="a-pin"
                      label="Pincode"
                      value={form.pincode}
                      onChange={(v) => setForm({ ...form, pincode: v.replace(/\D/g, '').slice(0, 6) })}
                      inputMode="numeric"
                      autoComplete="postal-code"
                    />
                    <Field id="a-label" label="Save as (label)" value={form.label} onChange={(v) => setForm({ ...form, label: v })} placeholder="Home, Office, Parents…" />
                  </div>
                  <label className="flex items-center gap-2 text-sm font-medium text-sandalwood">
                    <input type="checkbox" checked={saveAddress} onChange={(e) => setSaveAddress(e.target.checked)} className="h-4 w-4 accent-saffron" />
                    Save this address for future bookings
                  </label>
                </div>
              )}
            </section>
          )}

          {/* STEP 2 — PANDIT */}
          {step === 1 && (
            <section aria-labelledby="s2" className="space-y-5">
              <h2 id="s2" className="text-xl font-bold">
                Who will perform the pooja?
              </h2>
              <div role="radiogroup" aria-label="Assignment" className="grid gap-3 sm:grid-cols-2">
                {(
                  [
                    { v: 'AUTO', title: 'Auto-Assign best nearby Pandit', sub: 'We match the highest-rated available Pandit who serves your area.', Icon: Wand2 },
                    { v: 'MANUAL', title: 'Browse & pick', sub: 'Compare Pandits near you — shakha, languages, experience and reviews.', Icon: Users },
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

              {mode === 'MANUAL' && (
                <div>
                  {priestsLoading || priests === null ? (
                    <p className="py-6 text-center text-sm text-muted">
                      <Spinner label="Finding Pandits near you…" />
                    </p>
                  ) : priests.length === 0 ? (
                    <Alert tone="warning" title="No Pandits currently serve this exact location">
                      Choose Auto-Assign — your request will be offered to verified Pandits as soon as one covering your area is available.
                    </Alert>
                  ) : (
                    <>
                      <div className="relative mb-4 sm:max-w-sm">
                        <label htmlFor="pq" className="sr-only">
                          Filter Pandits
                        </label>
                        <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-muted" aria-hidden />
                        <input
                          id="pq"
                          className="input pl-10"
                          placeholder="Filter by name, shakha or language"
                          value={priestQuery}
                          onChange={(e) => setPriestQuery(e.target.value)}
                        />
                      </div>
                      <p className="mb-3 text-sm text-muted">
                        {priests.length} verified Pandit{priests.length === 1 ? '' : 's'} serve your location
                      </p>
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
                      Choose {profileOf.full_name.split(' ').slice(0, 2).join(' ')}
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
                Choose the muhurat
              </h2>
              <div className="scrollbar-none -mx-4 flex gap-2 overflow-x-auto px-4 pb-2" role="listbox" aria-label="Date">
                {strip.map((d) => (
                  <button
                    key={d.iso}
                    type="button"
                    role="option"
                    aria-selected={date === d.iso}
                    onClick={() => {
                      setDate(d.iso);
                      setSlot(null);
                    }}
                    className={cn(
                      'flex w-16 shrink-0 flex-col items-center rounded-t-3xl rounded-b-xl border py-2 transition',
                      date === d.iso ? 'border-saffron bg-saffron text-white shadow-md' : 'border-line bg-white/80 text-sandalwood hover:border-gold',
                    )}
                  >
                    <span className="text-xs font-semibold uppercase">{d.day}</span>
                    <span className="font-heading text-xl font-bold">{d.date}</span>
                    <span className="text-xs">{d.month}</span>
                  </button>
                ))}
              </div>

              <div className="surface grid gap-2 p-4 text-sm sm:grid-cols-2">
                <p>
                  <span className="font-semibold text-gold-deep">Tithi:</span> {muhurat.panchang.tithi.label} ({muhurat.panchang.tithi.paksha} Paksha)
                </p>
                <p>
                  <span className="font-semibold text-gold-deep">Nakshatra:</span> {muhurat.panchang.nakshatra.name}
                </p>
                <p className="inline-flex items-center gap-1">
                  <Sun className="h-4 w-4 text-saffron" aria-hidden /> Sunrise {formatTimeIST(muhurat.panchang.sunrise)} · Sunset {formatTimeIST(muhurat.panchang.sunset)}
                </p>
                <p className="text-danger">
                  Rahu Kaal {formatTimeIST(muhurat.panchang.rahuKaal.start)} – {formatTimeIST(muhurat.panchang.rahuKaal.end)}
                </p>
              </div>

              <div role="radiogroup" aria-label="Muhurat slots" className="grid gap-3 sm:grid-cols-2">
                {muhurat.slots.map((s) => {
                  const selected = slot?.time === s.time;
                  const tooSoon = s.quality !== 'AVOID' && !s.selectable;
                  return (
                    <button
                      key={s.time}
                      type="button"
                      role="radio"
                      aria-checked={selected}
                      disabled={!s.selectable}
                      onClick={() => setSlot(s)}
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
                          {s.quality === 'AVOID' ? `Avoid · ${s.reason}` : tooSoon ? 'Too soon — book at least 2 hours ahead' : s.reason}
                        </span>
                      </span>
                      {s.quality === 'AUSPICIOUS' && (
                        <span className="badge shrink-0 bg-linear-to-r from-gold to-saffron text-white">
                          <Sparkles className="h-3 w-3" aria-hidden /> Auspicious
                        </span>
                      )}
                      {s.quality === 'AVOID' && <span className="badge shrink-0 bg-red-100 text-danger">Avoid</span>}
                    </button>
                  );
                })}
              </div>
            </section>
          )}

          {/* STEP 4 — SAMAGRI & PAYMENT */}
          {step === 3 && (
            <section aria-labelledby="s4" className="space-y-6">
              <h2 id="s4" className="text-xl font-bold">
                Samagri & payment
              </h2>
              <SamagriOptionToggle value={samagri} onChange={setSamagri} kitPrice={cartSubtotal} kitAvailable={catalog.length > 0} name="wizard-samagri" />
              {samagri === 'KIT' && (
                <div className="card p-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="font-semibold text-sandalwood">
                      Your kit · {cartCount} item{cartCount === 1 ? '' : 's'} · {formatINR(cartSubtotal)}
                    </p>
                    <button type="button" className="btn-outline btn-sm" onClick={() => setEditingCart(true)}>
                      <Pencil className="h-4 w-4" aria-hidden /> Edit items
                    </button>
                  </div>
                  {cartCount === 0 ? (
                    <Alert tone="warning" className="mt-3">
                      No items are selected. Edit the kit to choose items, or switch to arranging Samagri yourself.
                    </Alert>
                  ) : (
                    <CartLinesSummary lines={cart.lines} className="mt-3" />
                  )}
                </div>
              )}
              <Modal
                open={editingCart}
                onClose={() => setEditingCart(false)}
                title="Edit Samagri kit"
                size="xl"
                footer={
                  <button type="button" className="btn-primary" onClick={() => setEditingCart(false)}>
                    Done · {formatINR(cartSubtotal)}
                  </button>
                }
              >
                <CartEditor
                  idPrefix="wizard-cart"
                  lines={cart.lines}
                  catalog={catalog}
                  customised={cart.customised}
                  onUpdate={cart.update}
                  onAdd={cart.add}
                  onRemove={cart.remove}
                  onReset={cart.reset}
                />
              </Modal>
              <div>
                <h3 className="mb-2 font-heading text-sm font-bold tracking-widest text-saffron-dark uppercase">Payment</h3>
                <div role="radiogroup" aria-label="Payment option" className="grid gap-3 sm:grid-cols-2">
                  {(
                    [
                      {
                        v: 'ADVANCE',
                        title: `Pay advance token now (${formatINR(computeQuote(pricing, samagri, 'ADVANCE', settings).advance)})`,
                        sub: 'Your request goes live to Pandits immediately after the token is paid.',
                      },
                      { v: 'PAY_AFTER', title: 'Pay after the pooja', sub: 'Pay the full amount online or in cash to Panditji once the pooja is complete.' },
                    ] as const
                  ).map(({ v, title, sub }) => (
                    <label
                      key={v}
                      className={cn(
                        'flex cursor-pointer flex-col rounded-2xl border-2 bg-white/80 p-4 has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-gold',
                        payment === v ? 'border-saffron bg-orange-50/60' : 'border-line hover:border-gold',
                      )}
                    >
                      <input type="radio" name="payment" className="sr-only" checked={payment === v} onChange={() => setPayment(v)} />
                      <span className="font-semibold text-sandalwood">{title}</span>
                      <span className="text-sm text-sandalwood-soft">{sub}</span>
                    </label>
                  ))}
                </div>
              </div>
            </section>
          )}

          {/* STEP 5 — REVIEW */}
          {step === 4 && address && slot && (
            <section aria-labelledby="s5" className="space-y-5">
              <h2 id="s5" className="text-xl font-bold">
                Review & confirm
              </h2>
              <dl className="card divide-y divide-dashed divide-line">
                <ReviewRow icon={<CalendarDays className="h-4 w-4" />} label="Muhurat" onEdit={created ? undefined : () => setStep(2)}>
                  {formatDateIST(slot.start)} · {slot.label}
                  {slot.quality === 'AUSPICIOUS' && <span className="ml-2 text-xs font-semibold text-gold-deep">{slot.reason}</span>}
                </ReviewRow>
                <ReviewRow icon={<MapPin className="h-4 w-4" />} label="Address" onEdit={created ? undefined : () => setStep(0)}>
                  {address.address_line}, {address.locality}, {address.city} – {address.pincode}
                  <span className="block text-muted">
                    {address.contact_name} · {address.contact_phone}
                  </span>
                </ReviewRow>
                <ReviewRow icon={<Users className="h-4 w-4" />} label="Pandit" onEdit={created ? undefined : () => setStep(1)}>
                  {mode === 'AUTO' ? 'Auto-assign the best available Pandit nearby' : (chosenPriest?.full_name ?? 'Selected Pandit')}
                </ReviewRow>
                <ReviewRow icon={<Sparkles className="h-4 w-4" />} label="Samagri" onEdit={created ? undefined : () => setStep(3)}>
                  {samagri === 'KIT' ? (
                    <>
                      Pandit brings your kit (+{formatINR(cartSubtotal)})
                      <CartLinesSummary lines={cart.lines} className="mt-1" />
                    </>
                  ) : (
                    'I will arrange Samagri myself'
                  )}
                </ReviewRow>
              </dl>
              <div>
                <label htmlFor="notes" className="label">
                  Notes for Panditji <span className="font-normal text-muted">(optional)</span>
                </label>
                <textarea
                  id="notes"
                  rows={3}
                  maxLength={1000}
                  className="input"
                  placeholder="Gotra, family names for sankalpa, parking or floor details…"
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  disabled={!!created}
                />
              </div>
              {created && (
                <Alert tone="success" title={`Booking ${created.booking_code} created`}>
                  {created.payment_option === 'ADVANCE' ? 'Complete the advance payment to send your request to Pandits.' : 'Redirecting to your booking…'}
                </Alert>
              )}
            </section>
          )}

          {/* Nav */}
          <div className="mt-8 flex items-center justify-between gap-3">
            <button type="button" className="btn-ghost" onClick={back} disabled={step === 0 || !!created}>
              <ArrowLeft className="h-4 w-4" aria-hidden /> Back
            </button>
            {step < STEPS.length - 1 ? (
              <button type="button" className="btn-primary" onClick={next} disabled={savingAddress}>
                {savingAddress ? <Spinner label="Saving…" /> : 'Continue'} {!savingAddress && <ArrowRight className="h-4 w-4" aria-hidden />}
              </button>
            ) : (
              <button type="button" className="btn-primary" onClick={confirm} disabled={submitting || razorpay.busy}>
                {submitting ? (
                  <Spinner label="Booking…" />
                ) : created ? (
                  created.payment_option === 'ADVANCE' ? (
                    `Pay advance ${formatINR(created.advance_amount)}`
                  ) : (
                    'View booking'
                  )
                ) : payment === 'ADVANCE' ? (
                  `Confirm & pay ${formatINR(quote.advance)}`
                ) : (
                  'Confirm booking'
                )}
              </button>
            )}
          </div>
        </div>

        {/* Summary */}
        <aside className="lg:sticky lg:top-24 lg:self-start">
          <div className="card-arch px-5 pt-7 pb-5">
            <p className="eyebrow">Summary</p>
            {slot && (
              <p className="mt-2 text-sm text-sandalwood">
                {formatDateIST(slot.start)}
                <span className="block font-semibold">{slot.label}</span>
              </p>
            )}
            <PriceBreakdown quote={quote} showPayment className="mt-4" />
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
  ...rest
}: {
  id: string;
  label: string;
  value: string;
  onChange: (v: string) => void;
} & Omit<React.InputHTMLAttributes<HTMLInputElement>, 'value' | 'onChange' | 'id'>) {
  return (
    <div>
      <label htmlFor={id} className="label">
        {label}
      </label>
      <input id={id} className="input" value={value} onChange={(e) => onChange(e.target.value)} {...rest} />
    </div>
  );
}

function ReviewRow({ icon, label, children, onEdit }: { icon: React.ReactNode; label: string; children: React.ReactNode; onEdit?: () => void }) {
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
          Edit
        </button>
      )}
    </div>
  );
}
