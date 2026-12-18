'use client';

import { useRouter } from 'next/navigation';
import { useMemo, useState, type FormEvent } from 'react';
import { FileCheck2, ShieldCheck, Upload } from 'lucide-react';
import { INDIAN_LANGUAGES, normalizeIndianMobile, VEDIC_SHAKHAS, type Priest } from '@yagnika/shared';
import { useI18n } from '@/lib/i18n/client';
import { createClient } from '@/lib/supabase/client';
import { LocationField } from '@/components/map/LocationField';
import { LegalAgree } from '@/components/legal/LegalAgree';
import { cn } from '@/lib/utils';
import { Alert, Spinner } from '@/components/ui/Feedback';
import { AvatarUpload } from '@/components/media/AvatarUpload';
import { GalleryEditor } from '@/components/priest/GalleryEditor';

const MAX_FILE_BYTES = 5 * 1024 * 1024;
const ACCEPTED: Record<string, string> = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp', 'application/pdf': 'pdf' };
const OTHER = '__other__';

function splitQualification(q: string | null): { shakha: string; detail: string } {
  if (!q) return { shakha: '', detail: '' };
  const match = VEDIC_SHAKHAS.find((s) => q === s || q.startsWith(`${s},`) || q.startsWith(`${s} `));
  if (match) return { shakha: match, detail: q.slice(match.length).replace(/^[,\s]+/, '') };
  return { shakha: OTHER, detail: q };
}

export function PriestProfileForm({
  mode,
  userId,
  priest,
  defaults,
  avatarUrl,
  poojas,
}: {
  mode: 'onboarding' | 'profile';
  userId: string;
  priest: Priest | null;
  defaults: { full_name: string; phone: string };
  /** profiles.avatar_url — the photo devotees see (saved on its own, straight away) */
  avatarUrl: string | null;
  poojas: { slug: string; name: string }[];
}) {
  const router = useRouter();
  const { t, fmt, err: errText } = useI18n();
  const F = t.priestForm;
  const supabase = createClient();
  const initialQ = splitQualification(priest?.vedic_qualification ?? null);
  const rejected = priest?.verification_status === 'REJECTED';

  const [fullName, setFullName] = useState(priest?.full_name ?? defaults.full_name);
  const [phone, setPhone] = useState(priest?.phone ?? defaults.phone);
  const [gotra, setGotra] = useState(priest?.gotra ?? '');
  const [school, setSchool] = useState(priest?.vedic_school ?? '');
  const [shakha, setShakha] = useState(initialQ.shakha);
  const [qualDetail, setQualDetail] = useState(initialQ.detail);
  const [languages, setLanguages] = useState<string[]>(priest?.languages ?? ['Sanskrit']);
  const [specs, setSpecs] = useState<string[]>(priest?.specializations ?? []);
  // An empty list means every pooja: an explicit choice here, so a new Pandit picks one or the other.
  const [allPoojas, setAllPoojas] = useState(!!priest && (priest.specializations ?? []).length === 0);
  const [years, setYears] = useState<string>(String(priest?.years_experience ?? ''));
  const [bio, setBio] = useState(priest?.bio ?? '');
  const [city, setCity] = useState(priest?.base_city ?? '');
  const [lat, setLat] = useState<number | null>(priest?.base_lat ?? null);
  const [lng, setLng] = useState<number | null>(priest?.base_lng ?? null);
  const [radius, setRadius] = useState<number>(priest?.service_radius_km ?? 15);
  const [file, setFile] = useState<File | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const needsIdProof = !priest?.id_proof_path || rejected;
  const knownLanguages = useMemo(() => [...new Set([...INDIAN_LANGUAGES, ...languages])], [languages]);

  const toggle = (list: string[], v: string) => (list.includes(v) ? list.filter((x) => x !== v) : [...list, v]);


  function pickFile(f: File | null) {
    setError(null);
    if (!f) return setFile(null);
    if (!ACCEPTED[f.type]) return setError(F.errType);
    if (f.size > MAX_FILE_BYTES) return setError(F.errSize);
    setFile(f);
  }

  async function submit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setSuccess(null);
    const normalized = normalizeIndianMobile(phone);
    const yrs = years === '' ? 0 : Number(years);
    if (fullName.trim().length < 3) return setError(F.errName);
    if (!normalized) return setError(F.errPhone);
    if (!shakha) return setError(F.errShakha);
    if (shakha === OTHER && qualDetail.trim().length < 2) return setError(F.errQual);
    if (languages.length === 0) return setError(F.errLang);
    if (!allPoojas && specs.length === 0) return setError(F.errPoojas);
    if (!Number.isInteger(yrs) || yrs < 0 || yrs > 80) return setError(F.errYears);
    if (city.trim().length < 2) return setError(F.errCity);
    if (lat === null || lng === null) return setError(F.errLocation);
    if (radius < 1 || radius > 200) return setError(F.errRadius);
    if (needsIdProof && !file) return setError(rejected ? F.errIdRejected : F.errId);

    let idProofPath: string | null = null;
    if (file) {
      setBusy(F.uploading);
      const ext = ACCEPTED[file.type];
      const path = `${userId}/id-proof-${Date.now()}.${ext}`;
      const { error: upErr } = await supabase.storage.from('priest-documents').upload(path, file, { contentType: file.type, upsert: false });
      if (upErr) {
        setBusy(null);
        return setError(fmt(F.errUpload, { error: upErr.message }));
      }
      idProofPath = path;
    }

    setBusy(F.savingProfile);
    const qualification = shakha === OTHER ? qualDetail.trim() : qualDetail.trim() ? `${shakha}, ${qualDetail.trim()}` : shakha;
    const { error: rpcErr } = await supabase.rpc('upsert_my_priest_profile', {
      p_full_name: fullName.trim(),
      p_phone: normalized,
      p_gotra: gotra.trim(),
      p_vedic_school: school.trim(),
      p_vedic_qualification: qualification,
      p_languages: languages,
      p_specializations: allPoojas ? [] : specs,
      p_years_experience: yrs,
      p_bio: bio.trim(),
      p_base_city: city.trim(),
      p_lat: lat,
      p_lng: lng,
      p_service_radius_km: radius,
      p_id_proof_path: idProofPath,
    });
    setBusy(null);
    if (rpcErr) return setError(errText(rpcErr));

    if (mode === 'onboarding') {
      setBusy(F.continuing);
      router.push('/priest/payment');
      return;
    }
    setFile(null);
    setSuccess(F.updated);
    router.refresh();
  }

  return (
    <form onSubmit={submit} noValidate className="space-y-8">
      {rejected && priest?.verification_notes && (
        <Alert tone="error" title={F.rejectedTitle}>
          {priest.verification_notes}
          <p className="mt-1">{F.rejectedText}</p>
        </Alert>
      )}

      <section id="photo" className="card-arch scroll-mt-24 space-y-3 px-5 pt-7 pb-6 sm:px-7" aria-labelledby="pp-photo-h">
        <h2 id="pp-photo-h" className="text-lg font-bold">
          {F.photo}
        </h2>
        <p className="text-sm text-sandalwood-soft">{F.photoHint}</p>
        <AvatarUpload userId={userId} name={fullName || defaults.full_name} initialUrl={avatarUrl} />
      </section>

      {mode === 'profile' && priest && Array.isArray(priest.gallery) && (
        <section id="gallery" className="card-arch scroll-mt-24 space-y-3 px-5 pt-7 pb-6 sm:px-7" aria-labelledby="pp-gallery-h">
          <h2 id="pp-gallery-h" className="text-lg font-bold">
            {F.galleryTitle}
          </h2>
          <p className="text-sm text-sandalwood-soft">{F.galleryHint}</p>
          <GalleryEditor userId={userId} initial={priest.gallery} />
        </section>
      )}

      <fieldset className="card-arch space-y-4 px-5 pt-7 pb-6 sm:px-7">
        <legend className="sr-only">{F.personal}</legend>
        <h2 className="text-lg font-bold">{F.personal}</h2>
        <div className="grid gap-4 sm:grid-cols-2">
          <TextField id="pp-name" label={F.fullName} value={fullName} onChange={setFullName} autoComplete="name" />
          <TextField
            id="pp-phone"
            label={F.mobile}
            value={phone}
            onChange={(v) => setPhone(v.replace(/[^\d+ ]/g, ''))}
            type="tel"
            inputMode="tel"
            hint={F.mobileHint}
          />
          <TextField id="pp-gotra" label={F.gotra} value={gotra} onChange={setGotra} placeholder={F.gotraPlaceholder} />
          <TextField id="pp-years" label={F.years} value={years} onChange={(v) => setYears(v.replace(/\D/g, '').slice(0, 2))} inputMode="numeric" />
        </div>
      </fieldset>

      <fieldset className="card-arch space-y-4 px-5 pt-7 pb-6 sm:px-7">
        <legend className="sr-only">{F.training}</legend>
        <h2 className="text-lg font-bold">{F.training}</h2>
        <TextField id="pp-school" label={F.pathshala} value={school} onChange={setSchool} placeholder={F.pathshalaPlaceholder} />
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="pp-shakha" className="label">
              {F.shakha}
            </label>
            <select id="pp-shakha" className="input" value={shakha} onChange={(e) => setShakha(e.target.value)}>
              <option value="">{F.select}</option>
              {VEDIC_SHAKHAS.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
              <option value={OTHER}>{F.other}</option>
            </select>
          </div>
          <TextField
            id="pp-qual"
            label={shakha === OTHER ? F.qualification : F.level}
            value={qualDetail}
            onChange={setQualDetail}
            placeholder={shakha === OTHER ? F.describe : F.levelPlaceholder}
          />
        </div>
        <fieldset>
          <legend className="label">{F.languages}</legend>
          <div className="flex flex-wrap gap-2">
            {knownLanguages.map((l) => (
              <button key={l} type="button" className="chip text-xs" aria-pressed={languages.includes(l)} onClick={() => setLanguages(toggle(languages, l))}>
                {t.priestForm.languageNames[l] ?? l}
              </button>
            ))}
          </div>
        </fieldset>
        <fieldset>
          <legend className="label">{F.specialisations}</legend>
          <p className="hint -mt-1 mb-2">{F.specialisationsHint}</p>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              className="chip text-xs font-bold"
              aria-pressed={allPoojas}
              onClick={() => {
                setAllPoojas(!allPoojas);
                if (!allPoojas) setSpecs([]);
              }}
            >
              {F.allPoojas}
            </button>
            {poojas.map((p) => (
              <button
                key={p.slug}
                type="button"
                className="chip text-xs"
                aria-pressed={!allPoojas && specs.includes(p.slug)}
                onClick={() => {
                  setAllPoojas(false);
                  setSpecs(toggle(allPoojas ? [] : specs, p.slug));
                }}
              >
                {p.name}
              </button>
            ))}
          </div>
        </fieldset>
        <div>
          <label htmlFor="pp-bio" className="label">
            {F.about}
          </label>
          <textarea
            id="pp-bio"
            rows={4}
            maxLength={1000}
            className="input"
            value={bio}
            onChange={(e) => setBio(e.target.value)}
            placeholder={F.aboutPlaceholder}
          />
        </div>
      </fieldset>

      <fieldset className="card-arch space-y-4 px-5 pt-7 pb-6 sm:px-7">
        <legend className="sr-only">{F.area}</legend>
        <h2 className="text-lg font-bold">{F.area}</h2>
        <TextField id="pp-city" label={F.city} value={city} onChange={setCity} autoComplete="address-level2" />
        <LocationField
          idPrefix="pp-pin"
          title={F.base}
          lat={lat}
          lng={lng}
          onChange={(a, b) => {
            setLat(a);
            setLng(b);
          }}
          onPlace={(s) => setCity((c) => (c.trim() ? c : (s.city ?? c)))}
          radiusKm={radius}
          required
          emptyHint={F.baseRequired}
        />
        <div>
          <label htmlFor="pp-radius" className="label flex justify-between">
            <span>{F.radius}</span>
            <span className="text-saffron-dark">{fmt(t.common.km, { n: radius })}</span>
          </label>
          <input id="pp-radius" type="range" min={1} max={200} value={radius} onChange={(e) => setRadius(Number(e.target.value))} className="w-full accent-saffron" />
          <div className="flex justify-between text-xs text-muted">
            <span>{fmt(t.common.km, { n: 1 })}</span>
            <span>{fmt(t.common.km, { n: 200 })}</span>
          </div>
        </div>
      </fieldset>

      <fieldset className="card-arch space-y-3 px-5 pt-7 pb-6 sm:px-7">
        <legend className="sr-only">{F.idProof}</legend>
        <h2 className="text-lg font-bold">{F.idProof}</h2>
        <p className="text-sm text-sandalwood-soft">
          {F.idHint}
        </p>
        {priest?.id_proof_path && !file && (
          <p className="inline-flex items-center gap-1.5 text-sm text-success">
            <FileCheck2 className="h-4 w-4" aria-hidden /> {rejected ? F.onFileRejected : F.onFile}
          </p>
        )}
        <label
          htmlFor="pp-file"
          className={cn(
            'flex cursor-pointer flex-col items-center justify-center gap-2 rounded-2xl border-2 border-dashed px-4 py-6 text-center text-sm transition has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-gold',
            file ? 'border-success bg-green-50' : 'border-gold/60 bg-white/60 hover:border-saffron',
          )}
        >
          <Upload className="h-6 w-6 text-saffron" aria-hidden />
          {file ? (
            <span className="font-semibold text-success">
              {file.name} · {(file.size / 1024 / 1024).toFixed(2)} MB
            </span>
          ) : (
            <span className="font-semibold text-sandalwood">{priest?.id_proof_path && !rejected ? F.replace : F.choose}</span>
          )}
          <input id="pp-file" type="file" accept=".jpg,.jpeg,.png,.webp,.pdf,image/jpeg,image/png,image/webp,application/pdf" className="sr-only" onChange={(e) => pickFile(e.target.files?.[0] ?? null)} />
        </label>
      </fieldset>

      {error && <Alert tone="error">{error}</Alert>}
      {success && <Alert tone="success">{success}</Alert>}

      <div className="flex flex-wrap items-center justify-end gap-3">
        {mode === 'onboarding' && <LegalAgree className="flex-1" />}
        <button type="submit" className="btn-primary min-w-52" disabled={busy !== null}>
          {busy ? <Spinner label={busy} /> : mode === 'onboarding' ? F.saveContinue : F.saveProfile}
        </button>
      </div>
    </form>
  );
}

function TextField({
  id,
  label,
  value,
  onChange,
  hint,
  ...rest
}: { id: string; label: string; value: string; onChange: (v: string) => void; hint?: string } & Omit<React.InputHTMLAttributes<HTMLInputElement>, 'id' | 'value' | 'onChange'>) {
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
