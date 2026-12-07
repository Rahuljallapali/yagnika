import { isValidPincode, normalizeIndianMobile } from '@yagnika/shared';
import { LocateFixed, MapPinCheck } from 'lucide-react-native';
import { useState } from 'react';
import { Text, View } from 'react-native';

import { Button } from './ui/Button';
import { Chip } from './ui/Card';
import { Field } from './ui/Field';
import { getDeviceCoords, reverseGeocode } from '@/hooks/useDeviceLocation';
import { haptic } from '@/lib/haptics';
import { colors } from '@/lib/theme';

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

export const emptyAddress = (name = '', phone = ''): AddressDraft => ({
  label: 'Home',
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

/** Mirrors the checks in create_booking / the addresses table constraints. */
export function validateAddress(a: AddressDraft): AddressErrors {
  const e: AddressErrors = {};
  if (a.contact_name.trim().length < 2) e.contact_name = 'Enter the contact person’s name.';
  if (!normalizeIndianMobile(a.contact_phone)) e.contact_phone = 'Enter a valid 10-digit mobile number.';
  if (a.address_line.trim().length < 5) e.address_line = 'Enter house / flat number and street.';
  if (a.locality.trim().length < 2) e.locality = 'Enter the locality or area.';
  if (a.city.trim().length < 2) e.city = 'Enter the city.';
  if (!isValidPincode(a.pincode)) e.pincode = 'Enter a valid 6-digit pincode.';
  if (a.lat == null || a.lng == null) e.location = 'Pin the exact location with GPS so nearby Pandits can find you.';
  return e;
}

const LABELS = ['Home', 'Parents', 'Office', 'Other'];

export function AddressForm({
  value,
  onChange,
  errors,
  showLabel = true,
}: {
  value: AddressDraft;
  onChange: (next: AddressDraft) => void;
  errors: AddressErrors;
  showLabel?: boolean;
}) {
  const [locating, setLocating] = useState(false);
  const [locError, setLocError] = useState<string | null>(null);
  const set = (patch: Partial<AddressDraft>) => onChange({ ...value, ...patch });

  const pinWithGps = async () => {
    setLocating(true);
    setLocError(null);
    try {
      const c = await getDeviceCoords({ precise: true });
      let geo = null;
      try {
        geo = await reverseGeocode(c);
      } catch {
        geo = null;
      }
      haptic.success();
      onChange({
        ...value,
        lat: c.lat,
        lng: c.lng,
        address_line: value.address_line || geo?.addressLine || '',
        locality: geo?.locality || value.locality,
        city: geo?.city || value.city,
        pincode: geo?.pincode || value.pincode,
      });
    } catch (e) {
      haptic.error();
      setLocError(
        e instanceof Error && e.message === 'LOCATION_DENIED'
          ? 'Location permission was denied. Enable it in Settings to pin your address.'
          : 'Could not get your location. Make sure GPS is on and try again.',
      );
    } finally {
      setLocating(false);
    }
  };

  return (
    <View>
      <Button
        title={value.lat != null ? 'Re-pin with current location' : 'Use my current location'}
        icon={LocateFixed}
        variant="outline"
        loading={locating}
        onPress={() => void pinWithGps()}
      />
      {value.lat != null && value.lng != null ? (
        <View className="mt-2 flex-row items-center gap-1.5">
          <MapPinCheck size={14} color={colors.success} />
          <Text className="font-body-medium text-xs text-success">
            Location pinned ({value.lat.toFixed(5)}, {value.lng.toFixed(5)})
          </Text>
        </View>
      ) : null}
      {locError || errors.location ? (
        <Text className="mt-2 font-body-medium text-xs text-danger">{locError ?? errors.location}</Text>
      ) : null}

      <View className="mt-4">
        {showLabel ? (
          <View className="mb-2 flex-row flex-wrap">
            {LABELS.map((l) => (
              <Chip key={l} label={l} selected={value.label === l} onPress={() => set({ label: l })} />
            ))}
          </View>
        ) : null}
        <Field
          label="House / flat, building, street"
          value={value.address_line}
          onChangeText={(t) => set({ address_line: t })}
          error={errors.address_line}
          placeholder="42, 3rd Cross, 9th Main"
          autoCapitalize="words"
        />
        <View className="flex-row gap-3">
          <View className="flex-1">
            <Field label="Locality" value={value.locality} onChangeText={(t) => set({ locality: t })} error={errors.locality} autoCapitalize="words" />
          </View>
          <View className="flex-1">
            <Field label="City" value={value.city} onChangeText={(t) => set({ city: t })} error={errors.city} autoCapitalize="words" />
          </View>
        </View>
        <Field
          label="Pincode"
          value={value.pincode}
          onChangeText={(t) => set({ pincode: t.replace(/\D/g, '').slice(0, 6) })}
          error={errors.pincode}
          keyboardType="number-pad"
          maxLength={6}
        />
        <Field
          label="Contact name"
          value={value.contact_name}
          onChangeText={(t) => set({ contact_name: t })}
          error={errors.contact_name}
          autoCapitalize="words"
        />
        <Field
          label="Contact mobile"
          prefix="+91"
          value={value.contact_phone}
          onChangeText={(t) => set({ contact_phone: t.replace(/[^\d]/g, '').slice(0, 10) })}
          error={errors.contact_phone}
          keyboardType="phone-pad"
          hint="Shared with your Pandit only after they accept."
        />
      </View>
    </View>
  );
}
