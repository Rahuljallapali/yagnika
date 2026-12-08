import { absoluteDeityImageSrc, poojaArtworkSvg, poojaDeityImage, samagriArtworkSvg } from '@yagnika/shared';
import { useMemo, useState } from 'react';
import { Image, Linking, Pressable, View, type StyleProp, type ViewStyle } from 'react-native';
import { SvgXml } from 'react-native-svg';

import { Text } from '../ui/AppText';
import { env } from '@/lib/env';
import { colors } from '@/lib/theme';
import { useI18n } from '@/providers/I18nProvider';

export interface PoojaImageSource {
  slug: string;
  deity: string;
  image_url?: string | null;
  categorySlug?: string | null;
}

/** Which picture a pooja shows, in priority order: uploaded photo → deity picture → artwork. */
function sourcesFor(p: PoojaImageSource): { uri: string; deity: boolean }[] {
  const out: { uri: string; deity: boolean }[] = [];
  if (p.image_url?.trim()) out.push({ uri: p.image_url.trim(), deity: false });
  const deity = poojaDeityImage(p.slug);
  if (deity && env.siteUrl) out.push({ uri: absoluteDeityImageSrc(deity, env.siteUrl), deity: true });
  return out;
}

/**
 * A pooja's picture: the Admin-uploaded photo, else the default deity picture served by the website
 * (needs EXPO_PUBLIC_SITE_URL), else the generated artwork. A picture that fails to load falls
 * through to the next one. `credit` prints the licence line under a deity picture (CC BY / BY-SA
 * require it wherever the picture is shown large).
 */
export function PoojaImage({
  pooja,
  height,
  width,
  radius = 0,
  credit = false,
  style,
}: {
  pooja: PoojaImageSource;
  height: number;
  width?: number;
  radius?: number;
  credit?: boolean;
  style?: StyleProp<ViewStyle>;
}) {
  const { t, fmt } = useI18n();
  const sources = useMemo(() => sourcesFor(pooja), [pooja]);
  const [failed, setFailed] = useState(0);
  const current = sources[failed] ?? null;
  const svg = useMemo(
    () => (current ? null : poojaArtworkSvg({ slug: pooja.slug, deity: pooja.deity, categorySlug: pooja.categorySlug ?? null })),
    [current, pooja.slug, pooja.deity, pooja.categorySlug],
  );
  const deity = current?.deity ? poojaDeityImage(pooja.slug) : null;

  return (
    <View style={style}>
      <View style={{ height, width, borderRadius: radius, overflow: 'hidden', backgroundColor: colors.sand }}>
        {current ? (
          <Image
            key={current.uri}
            source={{ uri: current.uri }}
            style={{ width: '100%', height: '100%' }}
            resizeMode="cover"
            onError={() => setFailed((n) => n + 1)}
            accessibilityIgnoresInvertColors
          />
        ) : svg ? (
          <SvgXml xml={svg} width="100%" height="100%" preserveAspectRatio="xMidYMid slice" />
        ) : null}
      </View>
      {credit && deity ? (
        <Pressable onPress={() => void Linking.openURL(deity.sourceUrl)} accessibilityRole="link" hitSlop={6} className="px-[18px] pt-1.5">
          <Text numberOfLines={2} className="font-body text-[10px] leading-[14px] text-muted">
            {fmt(t.media.imageCredit, { credit: deity.credit, license: deity.license })}
          </Text>
        </Pressable>
      ) : null}
    </View>
  );
}

/** A Samagri item's picture (uploaded photo, else generated artwork) as a square thumbnail. */
export function SamagriImage({
  item,
  size = 44,
  dimmed = false,
}: {
  item: { slug: string; category: string; image_url?: string | null };
  size?: number;
  dimmed?: boolean;
}) {
  const [failed, setFailed] = useState(false);
  const uri = !failed && item.image_url?.trim() ? item.image_url.trim() : null;
  const svg = useMemo(() => (uri ? null : samagriArtworkSvg({ slug: item.slug, category: item.category })), [uri, item.slug, item.category]);
  return (
    <View
      style={{
        width: size,
        height: size,
        borderRadius: Math.round(size * 0.24),
        overflow: 'hidden',
        borderWidth: 1,
        borderColor: colors.line,
        backgroundColor: colors.sand,
        opacity: dimmed ? 0.55 : 1,
      }}>
      {uri ? (
        <Image source={{ uri }} style={{ width: '100%', height: '100%' }} resizeMode="cover" onError={() => setFailed(true)} />
      ) : svg ? (
        <SvgXml xml={svg} width="100%" height="100%" />
      ) : null}
    </View>
  );
}
