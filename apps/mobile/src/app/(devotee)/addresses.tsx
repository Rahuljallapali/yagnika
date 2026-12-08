import { normalizeIndianMobile, type Address } from '@yagnika/shared';
import { MapPin, MapPinPlus, Star, Trash2 } from 'lucide-react-native';
import { useState } from 'react';
import { Alert, Pressable, View } from 'react-native';

import { AddressForm, emptyAddress, validateAddress, type AddressDraft, type AddressErrors } from '@/components/AddressForm';
import { Text } from '@/components/ui/AppText';
import { Button } from '@/components/ui/Button';
import { Badge, Card } from '@/components/ui/Card';
import { AppHeader, Screen } from '@/components/ui/Screen';
import { Sheet } from '@/components/ui/Sheet';
import { Banner, BannerText, EmptyState, ErrorView, LoadingView } from '@/components/ui/States';
import { Caption } from '@/components/ui/Text';
import { useAsync } from '@/hooks/useAsync';
import { createAddress, deleteAddress, fetchAddresses, setDefaultAddress } from '@/lib/api';
import { errorMessage } from '@/lib/errors';
import { haptic } from '@/lib/haptics';
import { colors } from '@/lib/theme';
import { useSignedInUser } from '@/providers/AuthProvider';
import { useI18n } from '@/providers/I18nProvider';

export default function Addresses() {
  const { t, fmt } = useI18n();
  const B = t.address.book;
  const { userId, profile } = useSignedInUser();
  const { data, error, loading, refreshing, reload } = useAsync(fetchAddresses, [userId]);
  const [adding, setAdding] = useState(false);
  const [draft, setDraft] = useState<AddressDraft>(() => emptyAddress(profile?.full_name ?? '', profile?.phone ?? '', t.addressApp.labels[0]));
  const [errors, setErrors] = useState<AddressErrors>({});
  const [busyId, setBusyId] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);

  const openAdd = () => {
    setDraft(emptyAddress(profile?.full_name ?? '', profile?.phone ?? '', t.addressApp.labels[0]));
    setErrors({});
    setActionError(null);
    setAdding(true);
  };

  const save = async () => {
    const errs = validateAddress(draft, t, true);
    setErrors(errs);
    if (Object.keys(errs).length || draft.lat == null || draft.lng == null) {
      haptic.warning();
      return;
    }
    setSaving(true);
    setActionError(null);
    try {
      await createAddress(userId, {
        label: draft.label.trim() || t.address.homeLabel,
        contact_name: draft.contact_name.trim(),
        contact_phone: normalizeIndianMobile(draft.contact_phone) ?? draft.contact_phone.trim(),
        address_line: draft.address_line.trim(),
        locality: draft.locality.trim(),
        city: draft.city.trim(),
        pincode: draft.pincode.trim(),
        lat: draft.lat,
        lng: draft.lng,
        is_default: (data?.length ?? 0) === 0,
      });
      haptic.success();
      setAdding(false);
      await reload({ silent: true });
    } catch (e) {
      setActionError(fmt(t.address.errSave, { error: errorMessage(e) }));
    } finally {
      setSaving(false);
    }
  };

  const makeDefault = async (a: Address) => {
    setBusyId(a.id);
    setActionError(null);
    try {
      await setDefaultAddress(userId, a.id);
      haptic.success();
      await reload({ silent: true });
    } catch (e) {
      setActionError(errorMessage(e));
    } finally {
      setBusyId(null);
    }
  };

  const remove = (a: Address) => {
    Alert.alert(fmt(B.confirmDelete, { label: a.label }), `${a.address_line}, ${a.locality}`, [
      { text: t.app.keep, style: 'cancel' },
      {
        text: t.common.delete,
        style: 'destructive',
        onPress: async () => {
          setBusyId(a.id);
          setActionError(null);
          try {
            await deleteAddress(a.id);
            haptic.warning();
            await reload({ silent: true });
          } catch (e) {
            setActionError(errorMessage(e));
          } finally {
            setBusyId(null);
          }
        },
      },
    ]);
  };

  return (
    <Screen
      header={<AppHeader title={B.title} fallback="/profile" />}
      refreshing={refreshing}
      onRefresh={() => void reload()}
      footer={<Button title={B.add} icon={MapPinPlus} onPress={openAdd} />}>
      {actionError && !adding ? (
        <Banner tone="error">
          <BannerText tone="error">{actionError}</BannerText>
        </Banner>
      ) : null}
      {loading ? (
        <LoadingView />
      ) : error ? (
        <ErrorView message={error} onRetry={() => void reload()} />
      ) : !data?.length ? (
        <EmptyState icon={MapPin} title={B.emptyTitle} body={B.emptyText} />
      ) : (
        data.map((a) => (
          <Card key={a.id} className="mb-3">
            <View className="flex-row items-center gap-2">
              <Text className="font-body-bold text-[15px] text-sandalwood">{a.label}</Text>
              {a.is_default ? <Badge label={t.address.default} tone="gold" /> : null}
            </View>
            <Text className="mt-1 font-body text-[14px] text-ink">
              {a.address_line}, {a.locality}, {a.city} {a.pincode}
            </Text>
            <Caption className="mt-0.5">
              {a.contact_name} · +91 {a.contact_phone}
            </Caption>
            <View className="mt-3 flex-row items-center gap-4">
              {!a.is_default ? (
                <Pressable disabled={busyId === a.id} onPress={() => void makeDefault(a)} className="flex-row items-center gap-1">
                  <Star size={14} color={colors.saffronDark} />
                  <Text className="font-body-bold text-[13px] text-saffron-dark">{B.makeDefault}</Text>
                </Pressable>
              ) : null}
              <Pressable disabled={busyId === a.id} onPress={() => remove(a)} className="flex-row items-center gap-1">
                <Trash2 size={14} color={colors.danger} />
                <Text className="font-body-bold text-[13px] text-danger">{t.common.delete}</Text>
              </Pressable>
            </View>
          </Card>
        ))
      )}

      <Sheet visible={adding} onClose={() => setAdding(false)} title={B.addTitle}>
        <AddressForm value={draft} onChange={setDraft} errors={errors} phoneHint={t.privacy.contactHintBooking} />
        {actionError ? (
          <Banner tone="error">
            <BannerText tone="error">{actionError}</BannerText>
          </Banner>
        ) : null}
        <Button title={B.saveAddress} loading={saving} onPress={() => void save()} />
      </Sheet>
    </Screen>
  );
}
