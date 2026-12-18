import { INDIAN_LANGUAGES, localized, normalizeIndianMobile, VEDIC_SHAKHAS, type Priest } from '@yagnika/shared';
import { router, useLocalSearchParams } from 'expo-router';
import { LocateFixed, LogOut, Map as MapIcon, MapPinCheck } from 'lucide-react-native';
import { useMemo, useState } from 'react';
import { View } from 'react-native';

import { AvatarUpload } from '@/components/AvatarUpload';
import { IdProofPicker, type PickedFile } from '@/components/IdProofPicker';
import { LanguageSwitcher } from '@/components/LanguageSwitcher';
import { LegalNote } from '@/components/Legal';
import { OrnateDivider } from '@/components/brand/Divider';
import { MapPicker } from '@/components/map/MapPicker';
import { Text } from '@/components/ui/AppText';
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
import { inIndia } from '@/lib/geocode';
import { haptic } from '@/lib/haptics';
import { colors } from '@/lib/theme';
import { useAuth } from '@/providers/AuthProvider';
import { useI18n } from '@/providers/I18nProvider';
import { usePriest } from '@/providers/PriestProvider';

const RADIUS_PRESETS = [5, 10, 15, 25, 50, 100];

/** Splits "Krishna Yajurveda (Taittiriya), Kramanta" into a known shakha + free-text detail. */
function splitQualification(q: string | null): { shakha: string | null; detail: string } {
  if (!q) return { shakha: null, detail: '' };
  const known = VEDIC_SHAKHAS.find((s) => q.startsWith(s));
  if (!known) return { shakha: null, detail: q };
  return { shakha: known, detail: q.slice(known.length).replace(/^[,\s·-]+/, '') };
}

type Errors = Partial<Record<'fullName' | 'phone' | 'baseCity' | 'location' | 'radius' | 'years' | 'idProof' | 'languages' | 'poojas', string>>;

function Form({ existing }: { existing: Priest | null }) {
  const { t, fmt, locale } = useI18n();
  const F = t.priestForm;
  const { userId, profile, signOut } = useAuth();
  const { setPriest, kyc } = usePriest();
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
  // An empty list means every pooja: an explicit choice here, so a new Pandit picks one or the other.
  const [allPoojas, setAllPoojas] = useState(!!existing && existing.specializations.length === 0);
  const [years, setYears] = useState(existing ? String(existing.years_experience) : '');
  const [bio, setBio] = useState(existing?.bio ?? '');
  const [city, setCity] = useState(existing?.base_city ?? '');
  const [coords, setCoords] = useState<{ lat: number; lng: number } | null>(existing ? { lat: existing.base_lat, lng: existing.base_lng } : null);
  const [radius, setRadius] = useState(existing ? String(existing.service_radius_km) : '15');
  const [idFile, setIdFile] = useState<PickedFile | null>(null);
  const [locating, setLocating] = useState(false);
  const [mapOpen, setMapOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [errors, setErrors] = useState<Errors>({});
  const [formError, setFormError] = useState<string | null>(null);

  const toggle = (list: string[], v: string) => (list.includes(v) ? list.filter((x) => x !== v) : [...list, v]);
  const radiusN = Number(radius);

  const pinLocation = async () => {
    setLocating(true);
    setErrors((e) => ({ ...e, location: undefined }));
    try {
      const c = await getDeviceCoords({ precise: true });
      if (!inIndia(c.lat, c.lng)) {
        setErrors((x) => ({ ...x, location: t.map.outsideIndia }));
        return;
      }
      setCoords(c);
      try {
        const g = await reverseGeocode(c);
        if (g?.city && !city.trim()) setCity(g.city);
      } catch {
        // the city stays as typed
      }
      haptic.success();
    } catch (e) {
      haptic.error();
      setErrors((x) => ({
        ...x,
        location: e instanceof Error && e.message === 'LOCATION_DENIED' ? t.onboardApp.locationDenied : t.onboardApp.gpsFailed,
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
    const yearsN = years.trim() ? Number(years) : 0;
    if (fullName.trim().length < 3) e.fullName = F.errName;
    if (!phone10) e.phone = F.errPhone;
    if (city.trim().length < 2) e.baseCity = F.errCity;
    if (!coords) e.location = F.errLocation;
    if (!Number.isInteger(radiusN) || radiusN < 1 || radiusN > 200) e.radius = F.errRadius;
    if (!Number.isInteger(yearsN) || yearsN < 0 || yearsN > 80) e.years = F.errYears;
    if (!languages.length) e.languages = F.errLang;
    if (!allPoojas && !specs.length) e.poojas = F.errPoojas;
    if (!existing?.id_proof_path && !idFile) e.idProof = existing?.verification_status === 'REJECTED' ? F.errIdRejected : F.errId;
    setErrors(e);
    if (Object.keys(e).length) {
      haptic.warning();
      setFormError(t.onboardApp.fixFields);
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
        specializations: allPoojas ? [] : specs,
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
      // Step 2: KYC & payout account (required before approval), then the fee / review screen.
      else if (!isActive && !kyc) router.replace({ pathname: '/kyc', params: { flow: 'onboarding' } });
      else router.replace(isActive ? '/leads' : '/activation');
    } catch (err) {
      haptic.error();
      const raw = err instanceof Error ? err.message : '';
      setFormError(raw === 'ID_PROOF_TOO_LARGE' ? F.errSize : errorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  return (
    <Screen
      header={
        editing ? (
          <AppHeader title={t.onboardApp.editTitle} fallback="/account" />
        ) : (
          <AppHeader
            title={t.onboardApp.title}
            subtitle={t.onboardApp.stepLabel}
            back={false}
            logo
            right={<Button title={t.app.signOut} icon={LogOut} variant="ghost" size="sm" block={false} onPress={() => void signOut()} />}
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
          <Button title={editing ? F.saveProfile : F.saveContinue} loading={saving} onPress={() => void submit()} />
        </View>
      }>
      {!editing ? (
        <View className="mb-4">
          <View className="mb-2 flex-row justify-end">
            <LanguageSwitcher />
          </View>
          <H2>{t.onboardApp.pranam}</H2>
          <Caption className="mt-1 text-[13px]">{F.onboardSubtitle}</Caption>
        </View>
      ) : null}
      {existing?.verification_status === 'REJECTED' ? (
        <Banner tone="error">
          <Text className="font-body-bold text-[13px] text-danger">{F.rejectedTitle}</Text>
          <BannerText tone="error">{F.rejectedText}</BannerText>
        </Banner>
      ) : null}

      <Card className="mb-4">
        <Overline className="mb-3">{F.photo}</Overline>
        <AvatarUpload name={fullName.trim() || 'ॐ'} hint={F.photoHint} />
      </Card>

      <Card className="mb-4">
        <Overline className="mb-3">{F.personal}</Overline>
        <Field label={F.fullName} value={fullName} onChangeText={setFullName} error={errors.fullName} autoCapitalize="words" placeholder="Pt. Raghavendra Sharma" />
        <Field
          label={F.mobile}
          prefix="+91"
          value={phone}
          onChangeText={(v) => setPhone(v.replace(/\D/g, '').slice(0, 10))}
          keyboardType="phone-pad"
          error={errors.phone}
          hint={F.mobileHint}
        />
        <Field label={F.gotra} value={gotra} onChangeText={setGotra} autoCapitalize="words" placeholder={F.gotraPlaceholder} />
        <Field label={F.years} value={years} onChangeText={(v) => setYears(v.replace(/\D/g, '').slice(0, 2))} keyboardType="number-pad" error={errors.years} />
        <Field label={F.about} value={bio} onChangeText={setBio} multiline maxLength={600} placeholder={F.aboutPlaceholder} />
      </Card>

      <Card className="mb-4">
        <Overline className="mb-3">{F.training}</Overline>
        <Field label={F.pathshala} value={school} onChangeText={setSchool} autoCapitalize="words" placeholder={F.pathshalaPlaceholder} />
        <Text className="mb-2 font-body-semibold text-[13px] text-sandalwood">{F.shakha}</Text>
        <View className="mb-1 flex-row flex-wrap">
          {VEDIC_SHAKHAS.map((s) => (
            <Chip key={s} label={s} selected={shakha === s} onPress={() => setShakha(shakha === s ? null : s)} />
          ))}
        </View>
        <Field
          label={t.onboardApp.qualDetails}
          value={qualDetail}
          onChangeText={setQualDetail}
          placeholder={F.levelPlaceholder}
          hint={qualification ? fmt(t.onboardApp.shownAs, { q: qualification }) : undefined}
        />
        <Text className="mb-2 font-body-semibold text-[13px] text-sandalwood">{F.languages}</Text>
        <View className="flex-row flex-wrap">
          {INDIAN_LANGUAGES.map((l) => (
            <Chip key={l} label={F.languageNames[l] ?? l} selected={languages.includes(l)} onPress={() => setLanguages((x) => toggle(x, l))} />
          ))}
        </View>
        {errors.languages ? <Text className="font-body-medium text-xs text-danger">{errors.languages}</Text> : null}
      </Card>

      <Card className="mb-4">
        <Overline className="mb-1">{F.specialisations}</Overline>
        <Caption className="mb-3">{F.specialisationsHint}</Caption>
        {poojas.loading ? (
          <LoadingView />
        ) : (
          <View className="flex-row flex-wrap">
            <Chip
              label={F.allPoojas}
              selected={allPoojas}
              onPress={() => {
                setAllPoojas(!allPoojas);
                if (!allPoojas) setSpecs([]);
              }}
            />
            {(poojas.data ?? []).map((p) => (
              <Chip
                key={p.slug}
                label={localized(p, 'name', locale)}
                selected={!allPoojas && specs.includes(p.slug)}
                onPress={() => {
                  setAllPoojas(false);
                  setSpecs((x) => toggle(allPoojas ? [] : x, p.slug));
                }}
              />
            ))}
          </View>
        )}
        {errors.poojas ? <Text className="font-body-medium text-xs text-danger">{errors.poojas}</Text> : null}
        {poojas.error ? <Text className="font-body-medium text-xs text-danger">{poojas.error}</Text> : null}
      </Card>

      <Card className="mb-4">
        <Overline className="mb-3">{F.area}</Overline>
        <Field label={F.city} value={city} onChangeText={setCity} error={errors.baseCity} autoCapitalize="words" placeholder="Bengaluru" />
        <Text className="mb-1 font-body-semibold text-[13px] text-sandalwood">{F.base}</Text>
        {coords ? (
          <View className="mb-2 flex-row items-center gap-1.5">
            <MapPinCheck size={14} color={colors.success} />
            <Text className="font-body-medium text-xs text-success">{fmt(F.baseSet, { lat: coords.lat.toFixed(4), lng: coords.lng.toFixed(4) })}</Text>
          </View>
        ) : (
          <Caption className="mb-2">{F.baseRequired}</Caption>
        )}
        <View className="flex-row gap-2">
          <View className="flex-1">
            <Button title={t.onboardApp.pinOnMap} icon={MapIcon} variant="outline" size="sm" onPress={() => setMapOpen(true)} />
          </View>
          <View className="flex-1">
            <Button title={coords ? F.updateLocation : F.useLocation} icon={LocateFixed} variant="ghost" size="sm" loading={locating} onPress={() => void pinLocation()} />
          </View>
        </View>
        {errors.location ? <Text className="mt-1.5 font-body-medium text-xs text-danger">{errors.location}</Text> : null}
        <Text className="mb-2 mt-4 font-body-semibold text-[13px] text-sandalwood">{F.radius}</Text>
        <View className="flex-row flex-wrap">
          {RADIUS_PRESETS.map((r) => (
            <Chip key={r} label={fmt(t.common.km, { n: r })} selected={radius === String(r)} onPress={() => setRadius(String(r))} />
          ))}
        </View>
        <Field
          label={t.onboardApp.customRadius}
          value={radius}
          onChangeText={(v) => setRadius(v.replace(/\D/g, '').slice(0, 3))}
          keyboardType="number-pad"
          error={errors.radius}
          hint={t.onboardApp.radiusHint}
        />
      </Card>

      <Card className="mb-2">
        <Overline className="mb-3">{F.idProof}</Overline>
        <IdProofPicker value={idFile} onChange={setIdFile} existingPath={existing?.id_proof_path ?? null} error={errors.idProof} />
      </Card>
      <LegalNote className="mt-3" />
      <OrnateDivider />

      <MapPicker
        visible={mapOpen}
        title={t.mapApp.serviceTitle}
        initial={coords}
        radiusKm={Number.isFinite(radiusN) && radiusN >= 1 && radiusN <= 200 ? radiusN : 15}
        radiusOptions={RADIUS_PRESETS}
        onRadiusChange={(km) => setRadius(String(km))}
        onClose={() => setMapOpen(false)}
        onConfirm={(r) => {
          setMapOpen(false);
          setCoords({ lat: r.lat, lng: r.lng });
          setErrors((x) => ({ ...x, location: undefined }));
          if (!city.trim() && r.place?.city) setCity(r.place.city);
        }}
      />
    </Screen>
  );
}

export default function PriestOnboarding() {
  const { priest, loading, kycLoading } = usePriest();
  if (loading || kycLoading) return <LoadingView />;
  // keyed so the form re-initialises once the row arrives
  return <Form key={priest?.id ?? 'new'} existing={priest} />;
}
