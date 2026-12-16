import { PRIEST_GALLERY_MAX } from '@yagnika/shared';
import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import * as ImagePicker from 'expo-image-picker';
import { Camera, ImagePlus, X } from 'lucide-react-native';
import { useState } from 'react';
import { Alert, Image, Pressable, View } from 'react-native';

import { Text } from '@/components/ui/AppText';
import { Button } from '@/components/ui/Button';
import { Banner, BannerText } from '@/components/ui/States';
import { DiyaSpinner } from '@/components/brand/Diya';
import { AVATAR_MAX_BYTES, avatarFileUrl, removeGalleryFile, setMyGallery, uploadGalleryPhoto } from '@/lib/api';
import { errorMessage } from '@/lib/errors';
import { haptic } from '@/lib/haptics';
import { usePriest } from '@/providers/PriestProvider';
import { useAuth } from '@/providers/AuthProvider';
import { useI18n } from '@/providers/I18nProvider';

const MAX_DIM = 1600;

/** Shrinks a picked photo to ≤ 1600 px wide JPEG (EXIF/GPS metadata is dropped). */
async function prepare(asset: ImagePicker.ImagePickerAsset): Promise<{ uri: string; mimeType: string }> {
  const context = ImageManipulator.manipulate(asset.uri);
  if (asset.width > MAX_DIM) context.resize({ width: MAX_DIM });
  const image = await context.renderAsync();
  const saved = await image.saveAsync({ format: SaveFormat.JPEG, compress: 0.8 });
  return { uri: saved.uri, mimeType: 'image/jpeg' };
}

/**
 * The Pandit's pooja photos (up to 6), shown to devotees on their profile. Each change is saved
 * straight away through `set_my_priest_gallery`.
 */
export function GalleryEditor() {
  const { userId } = useAuth();
  const { priest, setPriest } = usePriest();
  const { t, fmt } = useI18n();
  const F = t.priestForm;
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const paths = priest?.gallery ?? [];
  const full = paths.length >= PRIEST_GALLERY_MAX;

  const save = async (next: string[]) => {
    const saved = await setMyGallery(next);
    if (priest) setPriest({ ...priest, gallery: saved });
  };

  const add = async (source: 'library' | 'camera') => {
    if (!userId || full) return;
    setError(null);
    // The library opens the system photo picker, which needs no permission. Only the camera asks.
    if (source === 'camera' && !(await ImagePicker.requestCameraPermissionsAsync()).granted) {
      setError(t.profileApp.cameraDenied);
      return;
    }
    const options: ImagePicker.ImagePickerOptions = { mediaTypes: ['images'], allowsEditing: true, aspect: [4, 3], quality: 0.9 };
    const res = source === 'library' ? await ImagePicker.launchImageLibraryAsync(options) : await ImagePicker.launchCameraAsync(options);
    if (res.canceled || !res.assets[0]) return;
    setBusy(true);
    let uploaded: string | null = null;
    try {
      let file: { uri: string; mimeType: string };
      try {
        file = await prepare(res.assets[0]);
      } catch {
        // resizing unavailable: upload the picked photo as it is (still capped at 2 MB)
        file = { uri: res.assets[0].uri, mimeType: res.assets[0].mimeType ?? 'image/jpeg' };
      }
      uploaded = await uploadGalleryPhoto(userId, file);
      await save([...paths, uploaded]);
      haptic.success();
    } catch (e) {
      if (uploaded) await removeGalleryFile(uploaded); // not listed anywhere — tidy it up
      haptic.error();
      const raw = e instanceof Error ? e.message : '';
      setError(raw === 'AVATAR_TOO_LARGE' ? fmt(t.media.errSize, { mb: AVATAR_MAX_BYTES / (1024 * 1024) }) : errorMessage(e));
    } finally {
      setBusy(false);
    }
  };

  const remove = (path: string) => {
    Alert.alert(F.removePhoto, undefined, [
      { text: t.common.cancel, style: 'cancel' },
      {
        text: F.removePhoto,
        style: 'destructive',
        onPress: () => {
          setBusy(true);
          setError(null);
          save(paths.filter((p) => p !== path))
            .then(() => removeGalleryFile(path))
            .catch((e: unknown) => setError(errorMessage(e)))
            .finally(() => setBusy(false));
        },
      },
    ]);
  };

  return (
    <View>
      {paths.length > 0 ? (
        <View className="mb-3 flex-row flex-wrap" style={{ gap: 8 }}>
          {paths.map((path, i) => (
            <View key={path} style={{ width: '31.5%', aspectRatio: 4 / 3 }} className="overflow-hidden rounded-lg border border-line bg-sand">
              <Image source={{ uri: avatarFileUrl(path) }} style={{ width: '100%', height: '100%' }} resizeMode="cover" />
              <Pressable
                onPress={() => remove(path)}
                disabled={busy}
                accessibilityRole="button"
                accessibilityLabel={`${F.removePhoto} ${i + 1}`}
                hitSlop={8}
                style={{ position: 'absolute', top: 4, right: 4, width: 28, height: 28, borderRadius: 14, backgroundColor: 'rgba(60,40,20,0.8)', alignItems: 'center', justifyContent: 'center' }}
              >
                <X size={16} color="#FFFFFF" />
              </Pressable>
            </View>
          ))}
        </View>
      ) : null}
      {busy ? (
        <View className="mb-2 flex-row items-center gap-2">
          <DiyaSpinner />
          <Text className="font-body text-sm text-sandalwood-soft">{F.galleryUploading}</Text>
        </View>
      ) : null}
      {!full ? (
        <View className="flex-row gap-2">
          <View className="flex-1">
            <Button title={F.addPhoto} icon={ImagePlus} variant="outline" size="sm" disabled={busy} onPress={() => void add('library')} />
          </View>
          <View className="flex-1">
            <Button title={t.profileApp.takePhoto} icon={Camera} variant="ghost" size="sm" disabled={busy} onPress={() => void add('camera')} />
          </View>
        </View>
      ) : null}
      <Text className="mt-2 font-body text-xs text-muted">{fmt(F.galleryCount, { n: paths.length })}</Text>
      {error ? (
        <View className="mt-2">
          <Banner tone="error">
            <BannerText tone="error">{error}</BannerText>
          </Banner>
        </View>
      ) : null}
    </View>
  );
}
