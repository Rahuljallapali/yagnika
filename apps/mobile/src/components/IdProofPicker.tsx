import * as DocumentPicker from 'expo-document-picker';
import * as ImagePicker from 'expo-image-picker';
import { Camera, FileText, ImageUp, ShieldCheck } from 'lucide-react-native';
import { useState } from 'react';
import { Image, Text, View } from 'react-native';

import { Button } from './ui/Button';
import { ID_PROOF_MAX_BYTES } from '@/lib/api';
import { haptic } from '@/lib/haptics';
import { colors } from '@/lib/theme';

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
}: {
  value: PickedFile | null;
  onChange: (f: PickedFile | null) => void;
  existingPath: string | null;
  error?: string | null;
}) {
  const [pickError, setPickError] = useState<string | null>(null);

  const accept = (f: PickedFile) => {
    if (f.size && f.size > ID_PROOF_MAX_BYTES) {
      setPickError('That file is larger than 5 MB. Please choose a smaller photo or PDF.');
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
      setPickError('Photo access was denied. Enable it in Settings, or upload a PDF instead.');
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
      setPickError('Camera access was denied. Enable it in Settings, or choose an existing photo.');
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
              {value.name ?? 'ID proof selected'}
            </Text>
            <Text className="font-body text-xs text-success">Ready to upload securely</Text>
          </View>
          <Button title="Remove" variant="ghost" size="sm" block={false} onPress={() => onChange(null)} />
        </View>
      ) : existingPath ? (
        <View className="mb-3 flex-row items-center gap-2 rounded-xl bg-sand p-3">
          <ShieldCheck size={18} color={colors.success} />
          <Text className="flex-1 font-body-medium text-[13px] text-sandalwood">ID proof on file. Choose a new one only if you need to replace it.</Text>
        </View>
      ) : null}
      <View className="flex-row gap-2">
        <View className="flex-1">
          <Button title="Photos" icon={ImageUp} variant="outline" size="sm" onPress={() => void fromLibrary()} />
        </View>
        <View className="flex-1">
          <Button title="Camera" icon={Camera} variant="outline" size="sm" onPress={() => void fromCamera()} />
        </View>
        <View className="flex-1">
          <Button title="PDF" icon={FileText} variant="outline" size="sm" onPress={() => void fromFiles()} />
        </View>
      </View>
      <Text className="mt-2 font-body text-xs text-muted">Aadhaar, PAN, Voter ID or Pathshala certificate · JPG, PNG, WebP or PDF up to 5 MB. Stored privately; only our verification team can view it.</Text>
      {pickError || error ? <Text className="mt-1.5 font-body-medium text-xs text-danger">{pickError ?? error}</Text> : null}
    </View>
  );
}
