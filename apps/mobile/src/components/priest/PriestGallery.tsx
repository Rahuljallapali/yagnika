import { X } from 'lucide-react-native';
import { useState } from 'react';
import { Image, Modal, Pressable, View } from 'react-native';

import { avatarFileUrl } from '@/lib/api';
import { useI18n } from '@/providers/I18nProvider';

/** A Pandit's pooja photos as a 3-column grid; tapping one opens it full screen. */
export function PriestGallery({ paths, name }: { paths: string[]; name: string }) {
  const { t, fmt } = useI18n();
  const [open, setOpen] = useState<string | null>(null);
  const alt = fmt(t.priestCard.photoAlt, { name });
  if (paths.length === 0) return null;

  return (
    <View>
      <View className="flex-row flex-wrap" style={{ gap: 8 }}>
        {paths.map((path) => (
          <Pressable
            key={path}
            onPress={() => setOpen(path)}
            accessibilityRole="imagebutton"
            accessibilityLabel={alt}
            style={{ width: '31.5%', aspectRatio: 4 / 3 }}
            className="overflow-hidden rounded-lg border border-line bg-sand"
          >
            <Image source={{ uri: avatarFileUrl(path) }} style={{ width: '100%', height: '100%' }} resizeMode="cover" />
          </Pressable>
        ))}
      </View>
      <Modal visible={open !== null} transparent animationType="fade" onRequestClose={() => setOpen(null)} statusBarTranslucent>
        <View style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.92)', justifyContent: 'center' }}>
          {open ? <Image source={{ uri: avatarFileUrl(open) }} style={{ width: '100%', height: '80%' }} resizeMode="contain" accessibilityLabel={alt} /> : null}
          <Pressable
            onPress={() => setOpen(null)}
            accessibilityRole="button"
            accessibilityLabel={t.share.close}
            hitSlop={12}
            style={{ position: 'absolute', top: 48, right: 20, width: 44, height: 44, borderRadius: 22, backgroundColor: 'rgba(255,255,255,0.15)', alignItems: 'center', justifyContent: 'center' }}
          >
            <X size={24} color="#FFFFFF" />
          </Pressable>
        </View>
      </Modal>
    </View>
  );
}
