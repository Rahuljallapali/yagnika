import type { PriestKyc } from '@yagnika/shared';
import * as WebBrowser from 'expo-web-browser';
import { Building2, ExternalLink, FilePenLine, IdCard, Landmark, ShieldCheck, Smartphone } from 'lucide-react-native';
import { useEffect, useState } from 'react';
import { View } from 'react-native';

import { IdProofPicker, type PickedFile } from '../IdProofPicker';
import { Text } from '../ui/AppText';
import { Button } from '../ui/Button';
import { Card, Row } from '../ui/Card';
import { Field } from '../ui/Field';
import { Banner, BannerText } from '../ui/States';
import { Caption, Overline } from '../ui/Text';
import { formatDateL } from '@/i18n/format';
import { lookupIfsc, uploadMaskedAadhaar, upsertMyKyc, type IfscInfo } from '@/lib/api';
import { errorMessage } from '@/lib/errors';
import { haptic } from '@/lib/haptics';
import { colors } from '@/lib/theme';
import { useI18n } from '@/providers/I18nProvider';
import { DiyaSpinner } from '@/components/brand/Diya';

const UIDAI_URL = 'https://myaadhaar.uidai.gov.in/';
const IFSC_RE = /^[A-Z]{4}0[A-Z0-9]{6}$/;
const ACCOUNT_RE = /^[0-9]{9,18}$/;
const UPI_RE = /^[a-z0-9._-]{2,64}@[a-z][a-z0-9.-]{1,64}$/;

/** "XXXX XXXX 1234" / "••••5678" — what the Pandit sees after saving. */
export const maskAccount = (n: string | null) => (n ? `•••• ${n.slice(-4)}` : null);

type Errors = Partial<Record<'last4' | 'doc' | 'holder' | 'account' | 'confirm' | 'ifsc' | 'upi' | 'payout', string>>;

/** Saved KYC, masked. */
export function KycSummary({ kyc, onEdit }: { kyc: PriestKyc; onEdit?: () => void }) {
  const { t, fmt, locale } = useI18n();
  const K = t.kyc;
  return (
    <View>
      <Row label={K.aadhaar} value={`XXXX XXXX ${kyc.aadhaar_last4}`} />
      {kyc.account_number ? (
        <>
          <Row label={K.account} value={`${maskAccount(kyc.account_number)} · ${kyc.ifsc ?? ''}`} />
          <Row label={K.holder} value={kyc.account_holder_name ?? '—'} />
          {kyc.bank_name ? <Row label={K.bank} value={kyc.bank_name} /> : null}
        </>
      ) : null}
      {kyc.upi_id ? <Row label={K.upi} value={kyc.upi_id} /> : null}
      <Caption className="mt-1">{fmt(K.updated, { date: formatDateL(kyc.updated_at, locale) })}</Caption>
      {onEdit ? <Button title={K.edit} icon={FilePenLine} variant="outline" size="sm" className="mt-3" onPress={onEdit} /> : null}
    </View>
  );
}

/**
 * Masked Aadhaar (document + last 4 digits only) and a bank account and/or UPI ID, saved with
 * upsert_my_priest_kyc. The IFSC is looked up (Razorpay's public IFSC API) to show bank / branch.
 */
export function KycForm({
  userId,
  existing,
  onSaved,
  saveLabel,
}: {
  userId: string;
  existing: PriestKyc | null;
  onSaved: (kyc: PriestKyc) => void;
  saveLabel?: string;
}) {
  const { t } = useI18n();
  const K = t.kyc;
  const [last4, setLast4] = useState(existing?.aadhaar_last4 ?? '');
  const [doc, setDoc] = useState<PickedFile | null>(null);
  const [holder, setHolder] = useState(existing?.account_holder_name ?? '');
  const [account, setAccount] = useState(existing?.account_number ?? '');
  const [confirm, setConfirm] = useState(existing?.account_number ?? '');
  const [ifsc, setIfsc] = useState(existing?.ifsc ?? '');
  const [upi, setUpi] = useState(existing?.upi_id ?? '');
  const [bank, setBank] = useState<{ state: 'idle' | 'checking' | 'found' | 'missing' | 'offline'; info: IfscInfo | null }>({
    state: existing?.bank_name ? 'found' : 'idle',
    info: existing?.bank_name ? { bank: existing.bank_name, branch: '', city: null } : null,
  });
  const [errors, setErrors] = useState<Errors>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  // IFSC lookup once the code looks complete.
  useEffect(() => {
    const code = ifsc.trim().toUpperCase();
    if (!IFSC_RE.test(code)) {
      setBank((b) => (b.state === 'idle' ? b : { state: 'idle', info: null }));
      return;
    }
    let cancelled = false;
    setBank({ state: 'checking', info: null });
    const timer = setTimeout(() => {
      lookupIfsc(code)
        .then((info) => !cancelled && setBank({ state: info ? 'found' : 'missing', info }))
        .catch(() => !cancelled && setBank({ state: 'offline', info: null }));
    }, 400);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ifsc]);

  const submit = async () => {
    setFormError(null);
    const e: Errors = {};
    const acc = account.replace(/\s/g, '');
    const code = ifsc.trim().toUpperCase();
    const upiId = upi.trim().toLowerCase();
    const anyBank = !!(acc || code || holder.trim());
    if (!/^[0-9]{4}$/.test(last4)) e.last4 = K.errLast4;
    if (!doc && !existing?.aadhaar_doc_path) e.doc = K.errDoc;
    if (anyBank) {
      if (holder.trim().length < 2) e.holder = K.errHolder;
      if (!ACCOUNT_RE.test(acc)) e.account = K.errAccount;
      else if (confirm.replace(/\s/g, '') !== acc) e.confirm = K.errMismatch;
      if (!IFSC_RE.test(code)) e.ifsc = K.errIfsc;
    }
    if (upiId && !UPI_RE.test(upiId)) e.upi = K.errUpi;
    if (!anyBank && !upiId) e.payout = K.errPayout;
    setErrors(e);
    if (Object.keys(e).length) {
      haptic.warning();
      setFormError(t.onboardApp.fixFields);
      return;
    }
    setSaving(true);
    try {
      const path = doc ? await uploadMaskedAadhaar(userId, doc) : existing!.aadhaar_doc_path;
      const row = await upsertMyKyc({
        aadhaarLast4: last4,
        aadhaarDocPath: path,
        accountHolderName: anyBank ? holder.trim() : null,
        accountNumber: anyBank ? acc : null,
        ifsc: anyBank ? code : null,
        bankName: anyBank ? (bank.info?.bank ?? (existing?.ifsc === code ? existing.bank_name : null)) : null,
        upiId: upiId || null,
      });
      haptic.success();
      setDoc(null);
      onSaved(row);
    } catch (err) {
      haptic.error();
      setFormError(err instanceof Error && err.message === 'ID_PROOF_TOO_LARGE' ? t.priestForm.errSize : errorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  return (
    <View>
      <Card className="mb-4">
        <View className="mb-2 flex-row items-center gap-2">
          <IdCard size={18} color={colors.saffron} />
          <Overline>{K.aadhaarTitle}</Overline>
        </View>
        <View className="mb-3 rounded-xl border border-gold/50 bg-sand px-3.5 py-3">
          <Text className="font-body-bold text-[13px] text-sandalwood">{K.howTo}</Text>
          {K.howToSteps.map((s, i) => (
            <Text key={s} className="mt-1 font-body text-[13px] leading-5 text-sandalwood">
              {i + 1}. {s}
            </Text>
          ))}
          <Text className="mt-2 font-body-semibold text-[12px] leading-[18px] text-vermilion">{K.howToNote}</Text>
          <Button
            title={K.openUidai}
            icon={ExternalLink}
            variant="ghost"
            size="sm"
            block={false}
            className="mt-1 self-start"
            onPress={() => void WebBrowser.openBrowserAsync(UIDAI_URL)}
          />
        </View>
        <IdProofPicker value={doc} onChange={setDoc} existingPath={existing?.aadhaar_doc_path ?? null} error={errors.doc} hint={K.docHint} onFileText={K.docOnFile} />
        <Field
          containerClassName="mt-4"
          label={K.last4}
          value={last4}
          onChangeText={(v) => setLast4(v.replace(/\D/g, '').slice(0, 4))}
          keyboardType="number-pad"
          maxLength={4}
          prefix="XXXX XXXX"
          error={errors.last4}
          hint={K.last4Hint}
        />
      </Card>

      <Card className="mb-4">
        <View className="mb-1 flex-row items-center gap-2">
          <Landmark size={18} color={colors.saffron} />
          <Overline>{K.payoutTitle}</Overline>
        </View>
        <Caption className="mb-3">{K.payoutIntro}</Caption>
        {errors.payout ? (
          <Banner tone="error">
            <BannerText tone="error">{errors.payout}</BannerText>
          </Banner>
        ) : null}

        <View className="mb-2 flex-row items-center gap-1.5">
          <Building2 size={15} color={colors.goldDeep} />
          <Text className="font-body-bold text-[14px] text-sandalwood">{K.bankTitle}</Text>
        </View>
        <Field label={K.holder} value={holder} onChangeText={setHolder} autoCapitalize="words" error={errors.holder} maxLength={120} />
        <Field
          label={K.accountNumber}
          value={account}
          onChangeText={(v) => setAccount(v.replace(/\D/g, '').slice(0, 18))}
          keyboardType="number-pad"
          error={errors.account}
          secureTextEntry={false}
        />
        <Field
          label={K.confirmAccount}
          value={confirm}
          onChangeText={(v) => setConfirm(v.replace(/\D/g, '').slice(0, 18))}
          keyboardType="number-pad"
          error={errors.confirm}
          contextMenuHidden
        />
        <Field
          label={K.ifsc}
          value={ifsc}
          onChangeText={(v) => setIfsc(v.replace(/[^A-Za-z0-9]/g, '').toUpperCase().slice(0, 11))}
          autoCapitalize="characters"
          autoCorrect={false}
          placeholder="SBIN0001234"
          error={errors.ifsc}
        />
        {bank.state === 'checking' ? (
          <View className="-mt-2 mb-3 flex-row items-center gap-2">
            <DiyaSpinner size={14} />
            <Caption>{K.ifscChecking}</Caption>
          </View>
        ) : bank.state === 'found' && bank.info ? (
          <View className="-mt-2 mb-3 flex-row items-start gap-1.5">
            <ShieldCheck size={14} color={colors.success} style={{ marginTop: 2 }} />
            <Text className="flex-1 font-body-semibold text-xs text-success">
              {[bank.info.bank, bank.info.branch, bank.info.city].filter(Boolean).join(' · ')}
            </Text>
          </View>
        ) : bank.state === 'missing' ? (
          <Text className="-mt-2 mb-3 font-body-medium text-xs text-danger">{K.ifscNotFound}</Text>
        ) : bank.state === 'offline' ? (
          <Caption className="-mt-2 mb-3">{K.ifscOffline}</Caption>
        ) : null}

        <View className="mb-2 mt-2 flex-row items-center gap-1.5">
          <Smartphone size={15} color={colors.goldDeep} />
          <Text className="font-body-bold text-[14px] text-sandalwood">{K.upiTitle}</Text>
        </View>
        <Field
          value={upi}
          onChangeText={(v) => setUpi(v.trim())}
          autoCapitalize="none"
          autoCorrect={false}
          keyboardType="email-address"
          placeholder={K.upiPlaceholder}
          error={errors.upi}
        />
        <View className="flex-row items-start gap-1.5">
          <ShieldCheck size={13} color={colors.success} style={{ marginTop: 2 }} />
          <Caption className="flex-1">{K.privacy}</Caption>
        </View>
      </Card>

      {formError ? (
        <Banner tone="error">
          <BannerText tone="error">{formError}</BannerText>
        </Banner>
      ) : null}
      <Button title={saveLabel ?? K.save} loading={saving} onPress={() => void submit()} />
    </View>
  );
}
