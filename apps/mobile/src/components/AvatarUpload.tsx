import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import * as ImagePicker from 'expo-image-picker';
import { Camera, ImageUp, Trash2 } from 'lucide-react-native';
import { useState } from 'react';
import { View } from 'react-native';

import { PriestAvatar } from './PriestCard';
import { Text } from './ui/AppText';
import { Button } from './ui/Button';
import { Banner, BannerText } from './ui/States';
import { AVATAR_MAX_BYTES, removeAvatarFile, setMyAvatar, uploadAvatar } from '@/lib/api';
import { errorMessage } from '@/lib/errors';
import { haptic } from '@/lib/haptics';
import { colors } from '@/lib/theme';
import { useAuth } from '@/providers/AuthProvider';
import { useI18n } from '@/providers/I18nProvider';
import { DiyaSpinner } from '@/components/brand/Diya';

const MAX_DIM = 640;

/** Square-crops and shrinks a picked photo to ≤ 640 px JPEG (EXIF/GPS metadata is dropped). */
async function prepare(uri: string): Promise<{ uri: string; mimeType: string }> {
  const context = ImageManipulator.manipulate(uri).resize({ width: MAX_DIM });
  const image = await context.renderAsync();
  const saved = await image.saveAsync({ format: SaveFormat.JPEG, compress: 0.82 });
  return { uri: saved.uri, mimeType: 'image/jpeg' };
}

/**
 * The signed-in user's own photo (bucket `avatars`, path `<uid>/photo-<ts>.jpg`), saved to
 * `profiles.avatar_url` straight away. Pandits' photos appear on their cards, profile and the
 * devotee's booking tracker.
 */
export function AvatarUpload({ name, hint }: { name: string; hint?: string }) {
  const { userId, profile, setProfile } = useAuth();
  const { t, fmt } = useI18n();
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<{ tone: 'success' | 'error'; text: string } | null>(null);
  const url = profile?.avatar_url ?? null;

  const save = async (next: string | null) => {
    if (!userId) return;
    const previous = url;
    try {
      const updated = await setMyAvatar(userId, next);
      setProfile(updated);
      if (previous && previous !== next) await removeAvatarFile(previous);
      haptic.success();
      setNotice({ tone: 'success', text: next ? t.media.saved : t.media.removed });
    } catch (e) {
      if (next) await removeAvatarFile(next); // not referenced anywhere — tidy it up
      throw e;
    }
  };

  const pick = async (source: 'library' | 'camera') => {
    setNotice(null);
    // The library opens the system photo picker, which needs no permission
    // (and Play refuses READ_MEDIA_IMAGES for one-off uploads). Only the camera asks.
    if (source === 'camera' && !(await ImagePicker.requestCameraPermissionsAsync()).granted) {
      setNotice({ tone: 'error', text: t.profileApp.cameraDenied });
      return;
    }
    const options: ImagePicker.ImagePickerOptions = { mediaTypes: ['images'], allowsEditing: true, aspect: [1, 1], quality: 0.9 };
    const res = source === 'library' ? await ImagePicker.launchImageLibraryAsync(options) : await ImagePicker.launchCameraAsync(options);
    if (res.canceled || !res.assets[0] || !userId) return;
    setBusy(true);
    try {
      let file: { uri: string; mimeType: string };
      try {
        file = await prepare(res.assets[0].uri);
      } catch {
        // resizing unavailable: upload the picked photo as it is (still capped at 2 MB)
        file = { uri: res.assets[0].uri, mimeType: res.assets[0].mimeType ?? 'image/jpeg' };
      }
      const publicUrl = await uploadAvatar(userId, file);
      await save(publicUrl);
    } catch (e) {
      haptic.error();
      const raw = e instanceof Error ? e.message : '';
      setNotice({
        tone: 'error',
        text: raw === 'AVATAR_TOO_LARGE' ? fmt(t.media.errSize, { mb: AVATAR_MAX_BYTES / (1024 * 1024) }) : fmt(t.media.errUpload, { error: errorMessage(e) }),
      });
    } finally {
      setBusy(false);
    }
  };

  const remove = async () => {
    setBusy(true);
    setNotice(null);
    try {
      await save(null);
    } catch (e) {
      setNotice({ tone: 'error', text: errorMessage(e) });
    } finally {
      setBusy(false);
    }
  };

  return (
    <View>
      <View className="flex-row items-center">
        <View>
          <PriestAvatar name={name} url={url} size={76} />
          {busy ? (
            <View style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, alignItems: 'center', justifyContent: 'center', borderRadius: 38, backgroundColor: 'rgba(255,251,235,0.7)' }}>
              <DiyaSpinner />
            </View>
          ) : null}
        </View>
        <View className="ml-4 flex-1 gap-2">
          <Button title={url ? t.media.replace : t.profileApp.choosePhoto} icon={ImageUp} variant="outline" size="sm" disabled={busy} onPress={() => void pick('library')} />
          <View className="flex-row gap-2">
            <View className="flex-1">
              <Button title={t.profileApp.takePhoto} icon={Camera} variant="ghost" size="sm" disabled={busy} onPress={() => void pick('camera')} />
            </View>
            {url ? (
              <View className="flex-1">
                <Button title={t.media.remove} icon={Trash2} variant="ghost" size="sm" disabled={busy} onPress={() => void remove()} />
              </View>
            ) : null}
          </View>
        </View>
      </View>
      <Text className="mt-2 font-body text-xs text-muted">{hint ?? t.media.hint}</Text>
      {notice ? (
        <View className="mt-2">
          <Banner tone={notice.tone}>
            <BannerText tone={notice.tone}>{notice.text}</BannerText>
          </Banner>
        </View>
      ) : null}
    </View>
  );
}
