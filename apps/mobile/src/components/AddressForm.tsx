import { isValidPincode, normalizeIndianMobile } from '@yagnika/shared';
import { LocateFixed, Map as MapIcon, MapPinCheck, ShieldCheck } from 'lucide-react-native';
import { useState } from 'react';
import { View } from 'react-native';

import { MapPicker, type PinResult } from './map/MapPicker';
import { Text } from './ui/AppText';
import { Button } from './ui/Button';
import { Chip } from './ui/Card';
import { Field } from './ui/Field';
import type { Dictionary } from '@/i18n';
import { getDeviceCoords, reverseGeocode } from '@/hooks/useDeviceLocation';
import { inIndia } from '@/lib/geocode';
import { haptic } from '@/lib/haptics';
import { colors } from '@/lib/theme';
import { useI18n } from '@/providers/I18nProvider';

export interface AddressDraft {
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

export const emptyAddress = (name = '', phone = '', label = 'Home'): AddressDraft => ({
  label,
  contact_name: name,
  contact_phone: phone,
  address_line: '',
  locality: '',
  city: '',
  pincode: '',
  lat: null,
  lng: null,
});

export type AddressErrors = Partial<Record<keyof AddressDraft | 'location', string>>;

/** Mirrors the checks in create_booking / create_samagri_order / the addresses table. */
export function validateAddress(a: AddressDraft, t: Dictionary, pinRequired = true): AddressErrors {
  const e: AddressErrors = {};
  const A = t.address;
  if (a.contact_name.trim().length < 2) e.contact_name = A.errName;
  if (!normalizeIndianMobile(a.contact_phone)) e.contact_phone = A.errPhone;
  if (a.address_line.trim().length < 5) e.address_line = A.errLine;
  if (a.locality.trim().length < 2) e.locality = A.errLocality;
  if (a.city.trim().length < 2) e.city = A.errCity;
  if (!isValidPincode(a.pincode)) e.pincode = A.errPincode;
  if (pinRequired && (a.lat == null || a.lng == null)) e.location = A.errPin;
  return e;
}

/** Fills only the empty fields from a geocoded place; reports whether anything was filled. */
function fillEmpty(value: AddressDraft, geo: { street?: string | null; locality?: string | null; city?: string | null; pincode?: string | null } | null) {
  if (!geo) return { next: value, filled: false };
  const next = { ...value };
  let filled = false;
  const set = (k: 'address_line' | 'locality' | 'city' | 'pincode', v: string | null | undefined) => {
    if (!next[k].trim() && v && v.trim()) {
      next[k] = v.trim();
      filled = true;
    }
  };
  set('address_line', geo.street);
  set('locality', geo.locality);
  set('city', geo.city);
  set('pincode', geo.pincode && isValidPincode(geo.pincode) ? geo.pincode : null);
  return { next, filled };
}

/**
 * Address entry with a map pin (search, drag, GPS — see MapPicker). Reverse geocoding only fills
 * fields the devotee left empty. `pinRequired` is false for delivery addresses (the pin just helps
 * the delivery partner).
 */
export function AddressForm({
  value,
  onChange,
  errors,
  showLabel = true,
  pinRequired = true,
  phoneHint,
}: {
  value: AddressDraft;
  onChange: (next: AddressDraft) => void;
  errors: AddressErrors;
  showLabel?: boolean;
  pinRequired?: boolean;
  phoneHint?: string;
}) {
  const { t, fmt } = useI18n();
  const [locating, setLocating] = useState(false);
  const [mapOpen, setMapOpen] = useState(false);
  const [note, setNote] = useState<{ tone: 'error' | 'info'; text: string } | null>(null);
  const set = (patch: Partial<AddressDraft>) => onChange({ ...value, ...patch });
  const pinned = value.lat != null && value.lng != null;

  const pinWithGps = async () => {
    setLocating(true);
    setNote(null);
    try {
      const c = await getDeviceCoords({ precise: true });
      if (!inIndia(c.lat, c.lng)) {
        setNote({ tone: 'error', text: t.map.outsideIndia });
        return;
      }
      let geo = null;
      try {
        const g = await reverseGeocode(c);
        geo = g ? { street: g.addressLine, locality: g.locality, city: g.city, pincode: g.pincode } : null;
      } catch {
        geo = null;
      }
      haptic.success();
      const { next, filled } = fillEmpty({ ...value, lat: c.lat, lng: c.lng }, geo);
      onChange(next);
      if (filled) setNote({ tone: 'info', text: t.map.filled });
    } catch (e) {
      haptic.error();
      setNote({ tone: 'error', text: e instanceof Error && e.message === 'LOCATION_DENIED' ? t.mapApp.denied : t.mapApp.gpsFailed });
    } finally {
      setLocating(false);
    }
  };

  const fromMap = (r: PinResult) => {
    setMapOpen(false);
    const { next, filled } = fillEmpty({ ...value, lat: r.lat, lng: r.lng }, r.place);
    onChange(next);
    setNote(filled ? { tone: 'info', text: t.map.filled } : null);
  };

  return (
    <View>
      <View className="rounded-2xl border border-line bg-white p-3.5">
        <Text className="font-body-semibold text-[13px] text-sandalwood">{t.address.pin}</Text>
        {pinned ? (
          <View className="mt-1 flex-row items-center gap-1.5">
            <MapPinCheck size={14} color={colors.success} />
            <Text className="font-body-medium text-xs text-success">{fmt(t.address.pinned, { lat: value.lat!.toFixed(5), lng: value.lng!.toFixed(5) })}</Text>
          </View>
        ) : (
          <Text className="mt-0.5 font-body text-xs leading-[18px] text-muted">{pinRequired ? t.address.pinRequired : t.address.pinOptional}</Text>
        )}
        <View className="mt-3 flex-row gap-2">
          <View className="flex-1">
            <Button title={t.map.pick} icon={MapIcon} variant="outline" size="sm" onPress={() => setMapOpen(true)} />
          </View>
          <View className="flex-1">
            <Button title={pinned ? t.address.repin : t.address.useLocation} icon={LocateFixed} variant="ghost" size="sm" loading={locating} onPress={() => void pinWithGps()} />
          </View>
        </View>
        {note || errors.location ? (
          <Text className="mt-2 font-body-medium text-xs" style={{ color: note?.tone === 'info' ? colors.sandalwoodSoft : colors.danger }}>
            {note?.text ?? errors.location}
          </Text>
        ) : null}
      </View>

      <View className="mt-4">
        {showLabel ? (
          <View className="mb-2 flex-row flex-wrap">
            {t.addressApp.labels.map((l) => (
              <Chip key={l} label={l} selected={value.label === l} onPress={() => set({ label: l })} />
            ))}
          </View>
        ) : null}
        <Field label={t.address.line} value={value.address_line} onChangeText={(v) => set({ address_line: v })} error={errors.address_line} autoCapitalize="words" />
        <View className="flex-row gap-3">
          <View className="flex-1">
            <Field label={t.address.locality} value={value.locality} onChangeText={(v) => set({ locality: v })} error={errors.locality} autoCapitalize="words" />
          </View>
          <View className="flex-1">
            <Field label={t.address.city} value={value.city} onChangeText={(v) => set({ city: v })} error={errors.city} autoCapitalize="words" />
          </View>
        </View>
        <Field
          label={t.address.pincode}
          value={value.pincode}
          onChangeText={(v) => set({ pincode: v.replace(/\D/g, '').slice(0, 6) })}
          error={errors.pincode}
          keyboardType="number-pad"
          maxLength={6}
        />
        <Field label={t.address.contactName} value={value.contact_name} onChangeText={(v) => set({ contact_name: v })} error={errors.contact_name} autoCapitalize="words" />
        <Field
          label={t.address.contactPhone}
          prefix="+91"
          placeholder={t.address.phonePlaceholder}
          value={value.contact_phone}
          onChangeText={(v) => set({ contact_phone: v.replace(/[^\d]/g, '').slice(0, 10) })}
          error={errors.contact_phone}
          keyboardType="phone-pad"
          containerClassName="mb-1"
        />
        {!errors.contact_phone ? (
          <View className="mb-3.5 flex-row items-start gap-1.5">
            <ShieldCheck size={13} color={colors.success} style={{ marginTop: 2 }} />
            <Text className="flex-1 font-body text-xs leading-[18px] text-muted">{phoneHint ?? t.privacy.contactHintBooking}</Text>
          </View>
        ) : (
          <View className="mb-2.5" />
        )}
      </View>

      <MapPicker
        visible={mapOpen}
        title={t.mapApp.title}
        initial={pinned ? { lat: value.lat!, lng: value.lng! } : null}
        onClose={() => setMapOpen(false)}
        onConfirm={fromMap}
      />
    </View>
  );
}
