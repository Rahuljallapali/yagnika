import * as DocumentPicker from 'expo-document-picker';
import * as ImagePicker from 'expo-image-picker';
import { Camera, FileText, ImageUp, ShieldCheck } from 'lucide-react-native';
import { useState } from 'react';
import { Image, View } from 'react-native';

import { Text } from './ui/AppText';
import { Button } from './ui/Button';
import { ID_PROOF_MAX_BYTES } from '@/lib/api';
import { haptic } from '@/lib/haptics';
import { colors } from '@/lib/theme';
import { useI18n } from '@/providers/I18nProvider';

export interface PickedFile {
  uri: string;
  name: string | null;
  mimeType: string | null;
  size: number | null;
}

/** Choose an ID proof from photos, the camera or as a PDF (all work in Expo Go). */
export function IdProofPicker({
  value,
  onChange,
  existingPath,
  error,
  hint,
  onFileText,
}: {
  value: PickedFile | null;
  onChange: (f: PickedFile | null) => void;
  existingPath: string | null;
  error?: string | null;
  /** Replaces the default ID-proof hint */
  hint?: string;
  /** Replaces the default "on file" text */
  onFileText?: string;
}) {
  const { t } = useI18n();
  const [pickError, setPickError] = useState<string | null>(null);

  const accept = (f: PickedFile) => {
    if (f.size && f.size > ID_PROOF_MAX_BYTES) {
      setPickError(t.priestForm.errSize);
      haptic.error();
      return;
    }
    setPickError(null);
    haptic.success();
    onChange(f);
  };

  const fromLibrary = async () => {
    const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!perm.granted) {
      setPickError(t.idProof.photoDenied);
      return;
    }
    const res = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 0.7, allowsEditing: false });
    if (res.canceled || !res.assets[0]) return;
    const a = res.assets[0];
    accept({ uri: a.uri, name: a.fileName ?? null, mimeType: a.mimeType ?? 'image/jpeg', size: a.fileSize ?? null });
  };

  const fromCamera = async () => {
    const perm = await ImagePicker.requestCameraPermissionsAsync();
    if (!perm.granted) {
      setPickError(t.idProof.cameraDenied);
      return;
    }
    const res = await ImagePicker.launchCameraAsync({ mediaTypes: ['images'], quality: 0.7 });
    if (res.canceled || !res.assets[0]) return;
    const a = res.assets[0];
    accept({ uri: a.uri, name: a.fileName ?? null, mimeType: a.mimeType ?? 'image/jpeg', size: a.fileSize ?? null });
  };

  const fromFiles = async () => {
    const res = await DocumentPicker.getDocumentAsync({ type: ['application/pdf', 'image/jpeg', 'image/png', 'image/webp'], copyToCacheDirectory: true });
    if (res.canceled || !res.assets[0]) return;
    const a = res.assets[0];
    accept({ uri: a.uri, name: a.name, mimeType: a.mimeType ?? null, size: a.size ?? null });
  };

  const isImage = value && (value.mimeType ?? '').startsWith('image/');

  return (
    <View>
      {value ? (
        <View className="mb-3 flex-row items-center rounded-xl border border-success/40 bg-success/10 p-3">
          {isImage ? (
            <Image source={{ uri: value.uri }} style={{ width: 56, height: 56, borderRadius: 8 }} />
          ) : (
            <View className="h-14 w-14 items-center justify-center rounded-lg bg-white">
              <FileText size={26} color={colors.vermilion} />
            </View>
          )}
          <View className="ml-3 flex-1">
            <Text numberOfLines={1} className="font-body-bold text-[13px] text-sandalwood">
              {value.name ?? t.idProof.selected}
            </Text>
            <Text className="font-body text-xs text-success">{t.idProof.ready}</Text>
          </View>
          <Button title={t.app.remove} variant="ghost" size="sm" block={false} onPress={() => onChange(null)} />
        </View>
      ) : existingPath ? (
        <View className="mb-3 flex-row items-center gap-2 rounded-xl bg-sand p-3">
          <ShieldCheck size={18} color={colors.success} />
          <Text className="flex-1 font-body-medium text-[13px] text-sandalwood">{onFileText ?? t.idProof.onFile}</Text>
        </View>
      ) : null}
      <View className="flex-row gap-2">
        <View className="flex-1">
          <Button title={t.idProof.photos} icon={ImageUp} variant="outline" size="sm" onPress={() => void fromLibrary()} />
        </View>
        <View className="flex-1">
          <Button title={t.idProof.camera} icon={Camera} variant="outline" size="sm" onPress={() => void fromCamera()} />
        </View>
        <View className="flex-1">
          <Button title={t.idProof.pdf} icon={FileText} variant="outline" size="sm" onPress={() => void fromFiles()} />
        </View>
      </View>
      <Text className="mt-2 font-body text-xs leading-[18px] text-muted">{hint ?? t.priestForm.idHint}</Text>
      {pickError || error ? <Text className="mt-1.5 font-body-medium text-xs text-danger">{pickError ?? error}</Text> : null}
    </View>
  );
}
