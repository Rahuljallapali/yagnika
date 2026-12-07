import { LinearGradient } from 'expo-linear-gradient';
import { Text, View, type StyleProp, type ViewStyle } from 'react-native';
import Svg, { Path } from 'react-native-svg';

import { Mandala } from './Mandala';
import { colors, fontFamily } from '@/lib/theme';

type Palette = readonly [string, string, string];

const PALETTES: Palette[] = [
  [colors.gold, colors.saffron, colors.vermilion],
  [colors.saffron, colors.saffronDark, colors.sandalwood],
  [colors.marigold, colors.vermilion, colors.sandalwood],
  [colors.sandDeep, colors.gold, colors.saffronDark],
  [colors.saffronDark, colors.vermilion, '#5B1414'],
  [colors.gold, colors.goldDeep, colors.sandalwood],
];

/** Bija / sacred syllable shown for each deity. */
function glyphFor(deity: string): { glyph: string; caption: string } {
  const d = deity.toLowerCase();
  if (d.includes('ganesh') || d.includes('ganapati')) return { glyph: 'गं', caption: 'ॐ गं गणपतये नमः' };
  if (d.includes('shiva') || d.includes('rudra')) return { glyph: 'ॐ', caption: 'ॐ नमः शिवाय' };
  if (d.includes('vishnu') || d.includes('satyanarayan') || d.includes('narayana')) return { glyph: 'श्री', caption: 'ॐ नमो नारायणाय' };
  if (d.includes('graha') || d.includes('nine')) return { glyph: 'ग्रह', caption: 'ॐ नवग्रहाय नमः' };
  if (d.includes('vastu')) return { glyph: 'वास्तु', caption: 'ॐ वास्तुपुरुषाय नमः' };
  if (d.includes('lakshmi')) return { glyph: 'श्रीं', caption: 'ॐ श्रीं महालक्ष्म्यै नमः' };
  return { glyph: 'ॐ', caption: 'ॐ शान्तिः शान्तिः शान्तिः' };
}

function hash(s: string) {
  let h = 0;
  for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) | 0;
  return Math.abs(h);
}

interface PoojaArtProps {
  slug: string;
  deity: string;
  height?: number;
  radius?: number;
  caption?: boolean;
  style?: StyleProp<ViewStyle>;
}

/**
 * Generated pooja artwork: warm gradient, mandala, a glowing bija syllable and a toran of
 * mango-leaf scallops — no remote images.
 */
export function PoojaArt({ slug, deity, height = 140, radius = 18, caption = false, style }: PoojaArtProps) {
  const palette = PALETTES[hash(slug) % PALETTES.length];
  const { glyph, caption: mantra } = glyphFor(deity);
  const glyphSize = Math.min(height * 0.42, glyph.length > 2 ? height * 0.3 : height * 0.46);
  return (
    <View style={[{ height, borderRadius: radius, overflow: 'hidden' }, style]}>
      <LinearGradient colors={palette} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={{ flex: 1 }}>
        <Mandala
          size={height * 1.5}
          color={colors.sand}
          opacity={0.22}
          style={{ position: 'absolute', right: -height * 0.45, top: -height * 0.25 }}
        />
        <Mandala size={height * 0.9} color={colors.sandDeep} opacity={0.14} style={{ position: 'absolute', left: -height * 0.35, bottom: -height * 0.4 }} />
        {/* toran scallops along the top edge */}
        <Svg width="100%" height={14} viewBox="0 0 200 14" preserveAspectRatio="none" style={{ position: 'absolute', top: 0 }}>
          <Path
            d={Array.from({ length: 10 }, (_, i) => `M${i * 20} 0 Q${i * 20 + 10} 16 ${i * 20 + 20} 0`).join(' ')}
            fill={colors.sandDeep}
            opacity={0.35}
          />
        </Svg>
        <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
          <Text
            style={{
              fontSize: glyphSize,
              lineHeight: glyphSize * 1.35,
              color: colors.sand,
              textShadowColor: 'rgba(69,26,3,0.45)',
              textShadowRadius: 14,
              textShadowOffset: { width: 0, height: 2 },
            }}>
            {glyph}
          </Text>
          {caption ? (
            <Text style={{ fontFamily: fontFamily.bodyMedium, fontSize: 12, color: colors.sand, opacity: 0.9, marginTop: 2 }}>{mantra}</Text>
          ) : null}
        </View>
      </LinearGradient>
    </View>
  );
}
