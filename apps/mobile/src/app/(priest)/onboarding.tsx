import { INDIAN_LANGUAGES, normalizeIndianMobile, VEDIC_SHAKHAS, type Priest } from '@yagnika/shared';
import { router, useLocalSearchParams } from 'expo-router';
import { LocateFixed, LogOut, MapPinCheck } from 'lucide-react-native';
import { useEffect, useMemo, useState } from 'react';
import { Text, View } from 'react-native';

import { IdProofPicker, type PickedFile } from '@/components/IdProofPicker';
import { OrnateDivider } from '@/components/brand/Divider';
import { Button } from '@/components/ui/Button';
import { Card, Chip } from '@/components/ui/Card';
import { Field } from '@/components/ui/Field';
import { AppHeader, Screen } from '@/components/ui/Screen';
import { Banner, BannerText, LoadingView } from '@/components/ui/States';
import { Caption, H2, Overline } from '@/components/ui/Text';
import { useAsync } from '@/hooks/useAsync';
import { getDeviceCoords, reverseGeocode } from '@/hooks/useDeviceLocation';
import { fetchPoojas, uploadIdProof, upsertMyPriestProfile } from '@/lib/api';
import { errorMessage } from '@/lib/errors';
import { haptic } from '@/lib/haptics';
import { colors } from '@/lib/theme';
import { useAuth } from '@/providers/AuthProvider';
import { usePriest } from '@/providers/PriestProvider';

const RADIUS_PRESETS = [5, 10, 15, 25, 50, 100];

/** Splits "Krishna Yajurveda (Taittiriya), Kramanta" into a known shakha + free-text detail. */
function splitQualification(q: string | null): { shakha: string | null; detail: string } {
  if (!q) return { shakha: null, detail: '' };
  const known = VEDIC_SHAKHAS.find((s) => q.startsWith(s));
  if (!known) return { shakha: null, detail: q };
  return { shakha: known, detail: q.slice(known.length).replace(/^[,\s·-]+/, '') };
}

type Errors = Partial<Record<'fullName' | 'phone' | 'baseCity' | 'location' | 'radius' | 'years' | 'idProof' | 'languages', string>>;

function Form({ existing }: { existing: Priest | null }) {
  const { userId, profile, signOut } = useAuth();
  const { setPriest } = usePriest();
  const params = useLocalSearchParams<{ mode?: string }>();
  const editing = !!existing;
  const poojas = useAsync(fetchPoojas, []);

  const initialQ = splitQualification(existing?.vedic_qualification ?? null);
  const [fullName, setFullName] = useState(existing?.full_name ?? profile?.full_name ?? '');
  const [phone, setPhone] = useState(existing?.phone ?? profile?.phone ?? '');
  const [gotra, setGotra] = useState(existing?.gotra ?? '');
  const [school, setSchool] = useState(existing?.vedic_school ?? '');
  const [shakha, setShakha] = useState<string | null>(initialQ.shakha);
  const [qualDetail, setQualDetail] = useState(initialQ.detail);
  const [languages, setLanguages] = useState<string[]>(existing?.languages ?? ['Sanskrit']);
  const [specs, setSpecs] = useState<string[]>(existing?.specializations ?? []);
  const [years, setYears] = useState(existing ? String(existing.years_experience) : '');
  const [bio, setBio] = useState(existing?.bio ?? '');
  const [city, setCity] = useState(existing?.base_city ?? '');
  const [coords, setCoords] = useState<{ lat: number; lng: number } | null>(
    existing ? { lat: existing.base_lat, lng: existing.base_lng } : null,
  );
  const [radius, setRadius] = useState(existing ? String(existing.service_radius_km) : '15');
  const [idFile, setIdFile] = useState<PickedFile | null>(null);
  const [locating, setLocating] = useState(false);
  const [saving, setSaving] = useState(false);
  const [errors, setErrors] = useState<Errors>({});
  const [formError, setFormError] = useState<string | null>(null);

  const toggle = (list: string[], v: string) => (list.includes(v) ? list.filter((x) => x !== v) : [...list, v]);

  const pinLocation = async () => {
    setLocating(true);
    setErrors((e) => ({ ...e, location: undefined }));
    try {
      const c = await getDeviceCoords({ precise: true });
      setCoords(c);
      try {
        const g = await reverseGeocode(c);
        if (g?.city && !city.trim()) setCity(g.city);
      } catch {
        // city stays as typed
      }
      haptic.success();
    } catch (e) {
      haptic.error();
      setErrors((x) => ({
        ...x,
        location:
          e instanceof Error && e.message === 'LOCATION_DENIED'
            ? 'Location permission was denied. Enable it in Settings to set your base location.'
            : 'Could not get your location. Make sure GPS is on.',
      }));
    } finally {
      setLocating(false);
    }
  };

  const qualification = useMemo(() => [shakha, qualDetail.trim()].filter(Boolean).join(', '), [shakha, qualDetail]);

  const submit = async () => {
    setFormError(null);
    const e: Errors = {};
    const phone10 = normalizeIndianMobile(phone);
    const radiusN = Number(radius);
    const yearsN = years.trim() ? Number(years) : 0;
    if (fullName.trim().length < 3) e.fullName = 'Please enter your full name.';
    if (!phone10) e.phone = 'Enter a valid 10-digit mobile number.';
    if (city.trim().length < 2) e.baseCity = 'Enter the city you are based in.';
    if (!coords) e.location = 'Set your base location so nearby devotees can find you.';
    if (!Number.isInteger(radiusN) || radiusN < 1 || radiusN > 200) e.radius = 'Service radius must be between 1 and 200 km.';
    if (!Number.isInteger(yearsN) || yearsN < 0 || yearsN > 80) e.years = 'Enter years of experience (0–80).';
    if (!languages.length) e.languages = 'Select at least one language.';
    if (!existing?.id_proof_path && !idFile) e.idProof = 'Upload an ID proof for verification.';
    setErrors(e);
    if (Object.keys(e).length) {
      haptic.warning();
      setFormError('Please fix the highlighted fields.');
      return;
    }
    setSaving(true);
    try {
      const idProofPath = idFile ? await uploadIdProof(userId!, idFile) : null;
      const row = await upsertMyPriestProfile({
        fullName: fullName.trim(),
        phone: phone10!,
        gotra: gotra.trim(),
        vedicSchool: school.trim(),
        vedicQualification: qualification,
        languages,
        specializations: specs,
        yearsExperience: yearsN,
        bio: bio.trim(),
        baseCity: city.trim(),
        lat: coords!.lat,
        lng: coords!.lng,
        serviceRadiusKm: radiusN,
        idProofPath,
      });
      setPriest(row);
      haptic.success();
      const isActive = row.is_verified_paid && row.verification_status === 'APPROVED';
      if (isActive && params.mode === 'edit' && router.canGoBack()) router.back();
      else router.replace(isActive ? '/leads' : '/activation');
    } catch (err) {
      haptic.error();
      setFormError(errorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  return (
    <Screen
      header={
        editing ? (
          <AppHeader title="Edit Pandit profile" fallback="/account" />
        ) : (
          <AppHeader
            title="Pandit onboarding"
            subtitle="Step 1 of 2 · Your profile"
            back={false}
            logo
            right={<Button title="Sign out" icon={LogOut} variant="ghost" size="sm" block={false} onPress={() => void signOut()} />}
          />
        )
      }
      footer={
        <View>
          {formError ? (
            <Banner tone="error">
              <BannerText tone="error">{formError}</BannerText>
            </Banner>
          ) : null}
          <Button title={editing ? 'Save profile' : 'Save & continue'} loading={saving} onPress={() => void submit()} />
        </View>
      }>
      {!editing ? (
        <View className="mb-4">
          <H2>Pranam, Panditji 🙏</H2>
          <Caption className="mt-1 text-[13px]">
            Tell devotees about your Vedic training. After a one-time verification fee and an ID check, nearby pooja requests reach you
            directly.
          </Caption>
        </View>
      ) : null}

      <Card className="mb-4">
        <Overline className="mb-3">About you</Overline>
        <Field label="Full name" value={fullName} onChangeText={setFullName} error={errors.fullName} autoCapitalize="words" placeholder="Pt. Raghavendra Sharma" />
        <Field
          label="Mobile number"
          prefix="+91"
          value={phone}
          onChangeText={(t) => setPhone(t.replace(/\D/g, '').slice(0, 10))}
          keyboardType="phone-pad"
          error={errors.phone}
          hint="Shared with a devotee only after you accept their booking."
        />
        <Field label="Gotra" value={gotra} onChangeText={setGotra} autoCapitalize="words" placeholder="Bharadwaja" />
        <Field
          label="Years of experience"
          value={years}
          onChangeText={(t) => setYears(t.replace(/\D/g, '').slice(0, 2))}
          keyboardType="number-pad"
          error={errors.years}
        />
        <Field label="About your practice" value={bio} onChangeText={setBio} multiline maxLength={600} placeholder="Traditions you follow, rituals you specialise in…" />
      </Card>

      <Card className="mb-4">
        <Overline className="mb-3">Vedic training</Overline>
        <Field label="Vedic Pathshala / Gurukula" value={school} onChangeText={setSchool} autoCapitalize="words" placeholder="Sri Shankara Veda Pathashala, Sringeri" />
        <Text className="mb-2 font-body-semibold text-[13px] text-sandalwood">Veda & Shakha</Text>
        <View className="mb-1 flex-row flex-wrap">
          {VEDIC_SHAKHAS.map((s) => (
            <Chip key={s} label={s} selected={shakha === s} onPress={() => setShakha(shakha === s ? null : s)} />
          ))}
        </View>
        <Field
          label="Qualification details"
          value={qualDetail}
          onChangeText={setQualDetail}
          placeholder="e.g. Kramanta, Ghanapathi, Shrauta, Agama"
          hint={qualification ? `Shown as: ${qualification}` : undefined}
        />
        <Text className="mb-2 font-body-semibold text-[13px] text-sandalwood">Languages</Text>
        <View className="flex-row flex-wrap">
          {INDIAN_LANGUAGES.map((l) => (
            <Chip key={l} label={l} selected={languages.includes(l)} onPress={() => setLanguages((x) => toggle(x, l))} />
          ))}
        </View>
        {errors.languages ? <Text className="font-body-medium text-xs text-danger">{errors.languages}</Text> : null}
      </Card>

      <Card className="mb-4">
        <Overline className="mb-1">Poojas you perform</Overline>
        <Caption className="mb-3">Leave all unselected to receive requests for every pooja.</Caption>
        {poojas.loading ? (
          <LoadingView />
        ) : (
          <View className="flex-row flex-wrap">
            {(poojas.data ?? []).map((p) => (
              <Chip key={p.slug} label={p.name} selected={specs.includes(p.slug)} onPress={() => setSpecs((x) => toggle(x, p.slug))} />
            ))}
          </View>
        )}
        {poojas.error ? <Text className="font-body-medium text-xs text-danger">{poojas.error}</Text> : null}
      </Card>

      <Card className="mb-4">
        <Overline className="mb-3">Service area</Overline>
        <Field label="Base city" value={city} onChangeText={setCity} error={errors.baseCity} autoCapitalize="words" placeholder="Bengaluru" />
        <Button title={coords ? 'Update base location' : 'Set base location (GPS)'} icon={LocateFixed} variant="outline" loading={locating} onPress={() => void pinLocation()} />
        {coords ? (
          <View className="mt-2 flex-row items-center gap-1.5">
            <MapPinCheck size={14} color={colors.success} />
            <Text className="font-body-medium text-xs text-success">
              Base pinned at {coords.lat.toFixed(4)}, {coords.lng.toFixed(4)}
            </Text>
          </View>
        ) : null}
        {errors.location ? <Text className="mt-1.5 font-body-medium text-xs text-danger">{errors.location}</Text> : null}
        <Text className="mb-2 mt-4 font-body-semibold text-[13px] text-sandalwood">Service radius</Text>
        <View className="flex-row flex-wrap">
          {RADIUS_PRESETS.map((r) => (
            <Chip key={r} label={`${r} km`} selected={radius === String(r)} onPress={() => setRadius(String(r))} />
          ))}
        </View>
        <Field
          label="Custom radius (km)"
          value={radius}
          onChangeText={(t) => setRadius(t.replace(/\D/g, '').slice(0, 3))}
          keyboardType="number-pad"
          error={errors.radius}
          hint="Between 1 and 200 km from your base location."
        />
      </Card>

      <Card className="mb-2">
        <Overline className="mb-3">ID proof</Overline>
        <IdProofPicker value={idFile} onChange={setIdFile} existingPath={existing?.id_proof_path ?? null} error={errors.idProof} />
      </Card>
      <OrnateDivider />
    </Screen>
  );
}

export default function PriestOnboarding() {
  const { priest, loading } = usePriest();
  if (loading) return <LoadingView />;
  // keyed so the form re-initialises once the row arrives
  return <Form key={priest?.id ?? 'new'} existing={priest} />;
}
