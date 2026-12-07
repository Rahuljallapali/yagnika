'use client';

import { useRouter } from 'next/navigation';
import { useMemo, useState, type FormEvent } from 'react';
import { BadgeCheck, FileCheck2, LocateFixed, Upload } from 'lucide-react';
import { friendlyError, INDIAN_LANGUAGES, normalizeIndianMobile, VEDIC_SHAKHAS, type Priest } from '@yagnika/shared';
import { createClient } from '@/lib/supabase/client';
import { useGeolocation } from '@/lib/geo';
import { cn } from '@/lib/utils';
import { Alert, Spinner } from '@/components/ui/Feedback';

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
  poojas,
}: {
  mode: 'onboarding' | 'profile';
  userId: string;
  priest: Priest | null;
  defaults: { full_name: string; phone: string };
  poojas: { slug: string; name: string }[];
}) {
  const router = useRouter();
  const supabase = createClient();
  const geo = useGeolocation();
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

  async function pin() {
    const pt = await geo.locate();
    if (pt) {
      setLat(pt.lat);
      setLng(pt.lng);
    }
  }

  function pickFile(f: File | null) {
    setError(null);
    if (!f) return setFile(null);
    if (!ACCEPTED[f.type]) return setError('ID proof must be a JPG, PNG, WebP image or a PDF.');
    if (f.size > MAX_FILE_BYTES) return setError('ID proof must be 5 MB or smaller.');
    setFile(f);
  }

  async function submit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setSuccess(null);
    const normalized = normalizeIndianMobile(phone);
    const yrs = years === '' ? 0 : Number(years);
    if (fullName.trim().length < 3) return setError('Please enter your full name.');
    if (!normalized) return setError('Please enter a valid 10-digit mobile number.');
    if (!shakha) return setError('Please choose your Veda / Shakha.');
    if (shakha === OTHER && qualDetail.trim().length < 2) return setError('Please describe your Vedic qualification.');
    if (languages.length === 0) return setError('Choose at least one language.');
    if (!Number.isInteger(yrs) || yrs < 0 || yrs > 80) return setError('Experience must be between 0 and 80 years.');
    if (city.trim().length < 2) return setError('Please enter your base city.');
    if (lat === null || lng === null) return setError('Set your base location with “Use my current location”.');
    if (radius < 1 || radius > 200) return setError('Service radius must be between 1 and 200 km.');
    if (needsIdProof && !file) return setError(rejected ? 'Please upload a fresh, clear ID proof for re-verification.' : 'Please upload your ID proof.');

    let idProofPath: string | null = null;
    if (file) {
      setBusy('Uploading ID proof…');
      const ext = ACCEPTED[file.type];
      const path = `${userId}/id-proof-${Date.now()}.${ext}`;
      const { error: upErr } = await supabase.storage.from('priest-documents').upload(path, file, { contentType: file.type, upsert: false });
      if (upErr) {
        setBusy(null);
        return setError(`Upload failed: ${upErr.message}`);
      }
      idProofPath = path;
    }

    setBusy('Saving profile…');
    const qualification = shakha === OTHER ? qualDetail.trim() : qualDetail.trim() ? `${shakha}, ${qualDetail.trim()}` : shakha;
    const { error: rpcErr } = await supabase.rpc('upsert_my_priest_profile', {
      p_full_name: fullName.trim(),
      p_phone: normalized,
      p_gotra: gotra.trim(),
      p_vedic_school: school.trim(),
      p_vedic_qualification: qualification,
      p_languages: languages,
      p_specializations: specs,
      p_years_experience: yrs,
      p_bio: bio.trim(),
      p_base_city: city.trim(),
      p_lat: lat,
      p_lng: lng,
      p_service_radius_km: radius,
      p_id_proof_path: idProofPath,
    });
    setBusy(null);
    if (rpcErr) return setError(friendlyError(rpcErr));

    if (mode === 'onboarding') {
      setBusy('Continuing…');
      router.push('/priest/payment');
      return;
    }
    setFile(null);
    setSuccess('Profile updated.');
    router.refresh();
  }

  return (
    <form onSubmit={submit} noValidate className="space-y-8">
      {rejected && priest?.verification_notes && (
        <Alert tone="error" title="Your verification was not approved">
          {priest.verification_notes}
          <p className="mt-1">Update your details and upload a fresh ID proof to re-submit.</p>
        </Alert>
      )}

      <fieldset className="card-arch space-y-4 px-5 pt-7 pb-6 sm:px-7">
        <legend className="sr-only">Personal details</legend>
        <h2 className="text-lg font-bold">Personal details</h2>
        <div className="grid gap-4 sm:grid-cols-2">
          <TextField id="pp-name" label="Full name (as on ID)" value={fullName} onChange={setFullName} autoComplete="name" />
          <TextField id="pp-phone" label="Mobile number" value={phone} onChange={(v) => setPhone(v.replace(/[^\d+ ]/g, ''))} type="tel" inputMode="tel" />
          <TextField id="pp-gotra" label="Gotra" value={gotra} onChange={setGotra} placeholder="e.g. Bharadwaja" />
          <TextField id="pp-years" label="Years of experience" value={years} onChange={(v) => setYears(v.replace(/\D/g, '').slice(0, 2))} inputMode="numeric" />
        </div>
      </fieldset>

      <fieldset className="card-arch space-y-4 px-5 pt-7 pb-6 sm:px-7">
        <legend className="sr-only">Vedic training</legend>
        <h2 className="text-lg font-bold">Vedic training</h2>
        <TextField id="pp-school" label="Vedic Pathshala / Gurukula" value={school} onChange={setSchool} placeholder="e.g. Sri Shankara Veda Pathashala, Sringeri" />
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="pp-shakha" className="label">
              Veda / Shakha
            </label>
            <select id="pp-shakha" className="input" value={shakha} onChange={(e) => setShakha(e.target.value)}>
              <option value="">Select…</option>
              {VEDIC_SHAKHAS.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
              <option value={OTHER}>Other (describe)</option>
            </select>
          </div>
          <TextField
            id="pp-qual"
            label={shakha === OTHER ? 'Qualification' : 'Level / qualification'}
            value={qualDetail}
            onChange={setQualDetail}
            placeholder={shakha === OTHER ? 'Describe your training' : 'e.g. Kramanta, Ghanapathi, Shrauta'}
          />
        </div>
        <fieldset>
          <legend className="label">Languages</legend>
          <div className="flex flex-wrap gap-2">
            {knownLanguages.map((l) => (
              <button key={l} type="button" className="chip text-xs" aria-pressed={languages.includes(l)} onClick={() => setLanguages(toggle(languages, l))}>
                {l}
              </button>
            ))}
          </div>
        </fieldset>
        <fieldset>
          <legend className="label">Specialisations</legend>
          <p className="hint -mt-1 mb-2">Leave all unselected to receive leads for every pooja.</p>
          <div className="flex flex-wrap gap-2">
            {poojas.map((p) => (
              <button key={p.slug} type="button" className="chip text-xs" aria-pressed={specs.includes(p.slug)} onClick={() => setSpecs(toggle(specs, p.slug))}>
                {p.name}
              </button>
            ))}
          </div>
        </fieldset>
        <div>
          <label htmlFor="pp-bio" className="label">
            About you
          </label>
          <textarea
            id="pp-bio"
            rows={4}
            maxLength={1000}
            className="input"
            value={bio}
            onChange={(e) => setBio(e.target.value)}
            placeholder="Your parampara, the rituals you specialise in, and how you guide families through them."
          />
        </div>
      </fieldset>

      <fieldset className="card-arch space-y-4 px-5 pt-7 pb-6 sm:px-7">
        <legend className="sr-only">Service area</legend>
        <h2 className="text-lg font-bold">Service area</h2>
        <TextField id="pp-city" label="Base city" value={city} onChange={setCity} autoComplete="address-level2" />
        <div className="surface flex flex-wrap items-center justify-between gap-3 p-4 text-sm">
          <div>
            <p className="font-semibold text-sandalwood">Base location</p>
            {lat !== null && lng !== null ? (
              <p className="inline-flex items-center gap-1 text-success">
                <BadgeCheck className="h-4 w-4" aria-hidden /> Set ({lat.toFixed(5)}, {lng.toFixed(5)})
              </p>
            ) : (
              <p className="text-muted">Required — distance to each lead is measured from here.</p>
            )}
            {geo.state.status === 'error' && <p className="mt-1 text-danger">{geo.state.message}</p>}
          </div>
          <button type="button" className="btn-outline btn-sm" onClick={pin} disabled={geo.state.status === 'locating'}>
            {geo.state.status === 'locating' ? <Spinner /> : <LocateFixed className="h-4 w-4" aria-hidden />}
            {lat !== null ? 'Update to current location' : 'Use my current location'}
          </button>
        </div>
        <div>
          <label htmlFor="pp-radius" className="label flex justify-between">
            <span>Service radius</span>
            <span className="text-saffron-dark">{radius} km</span>
          </label>
          <input id="pp-radius" type="range" min={1} max={200} value={radius} onChange={(e) => setRadius(Number(e.target.value))} className="w-full accent-saffron" />
          <div className="flex justify-between text-xs text-muted">
            <span>1 km</span>
            <span>200 km</span>
          </div>
        </div>
      </fieldset>

      <fieldset className="card-arch space-y-3 px-5 pt-7 pb-6 sm:px-7">
        <legend className="sr-only">ID proof</legend>
        <h2 className="text-lg font-bold">ID proof</h2>
        <p className="text-sm text-sandalwood-soft">
          Aadhaar, PAN, Passport, Voter ID or Driving Licence. JPG, PNG, WebP or PDF up to 5 MB. Stored privately — only our verification team can view it.
        </p>
        {priest?.id_proof_path && !file && (
          <p className="inline-flex items-center gap-1.5 text-sm text-success">
            <FileCheck2 className="h-4 w-4" aria-hidden /> ID proof on file{rejected ? ' (rejected — please upload a new one)' : ''}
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
            <span className="font-semibold text-sandalwood">{priest?.id_proof_path && !rejected ? 'Replace ID proof (optional)' : 'Choose a file to upload'}</span>
          )}
          <input id="pp-file" type="file" accept=".jpg,.jpeg,.png,.webp,.pdf,image/jpeg,image/png,image/webp,application/pdf" className="sr-only" onChange={(e) => pickFile(e.target.files?.[0] ?? null)} />
        </label>
      </fieldset>

      {error && <Alert tone="error">{error}</Alert>}
      {success && <Alert tone="success">{success}</Alert>}

      <div className="flex justify-end">
        <button type="submit" className="btn-primary min-w-52" disabled={busy !== null}>
          {busy ? <Spinner label={busy} /> : mode === 'onboarding' ? 'Save & continue to verification' : 'Save profile'}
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
  ...rest
}: { id: string; label: string; value: string; onChange: (v: string) => void } & Omit<React.InputHTMLAttributes<HTMLInputElement>, 'id' | 'value' | 'onChange'>) {
  return (
    <div>
      <label htmlFor={id} className="label">
        {label}
      </label>
      <input id={id} className="input" value={value} onChange={(e) => onChange(e.target.value)} {...rest} />
    </div>
  );
}
