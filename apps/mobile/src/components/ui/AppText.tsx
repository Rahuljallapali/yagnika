import { Children, isValidElement, type ReactNode } from 'react';
import { StyleSheet, Text as RNText, type TextProps, type TextStyle } from 'react-native';

import { fontFamily } from '@/lib/theme';

/**
 * Drop-in replacement for React Native's <Text> that renders Telugu and Devanagari in Noto Sans
 * (registered in app/_layout.tsx) and everything else in the brand fonts. The brand fonts have no
 * Indic glyphs, so without this the OS would substitute an arbitrary system font per glyph.
 *
 * The script is detected from the text itself, so English fallbacks (an untranslated pooja name,
 * a booking code, "₹5,000") keep the brand look even when the UI language is Telugu or Hindi.
 */

type Script = 'te' | 'hi';
type Weight = 400 | 500 | 600 | 700;

const TELUGU = /[ఀ-౿]/;
const DEVANAGARI = /[ऀ-ॿ꣠-ꣿ]/;

export const NOTO_FAMILIES: Record<Script, Record<Weight, string>> = {
  te: { 400: 'NotoSansTelugu_400Regular', 500: 'NotoSansTelugu_500Medium', 600: 'NotoSansTelugu_600SemiBold', 700: 'NotoSansTelugu_700Bold' },
  hi: { 400: 'NotoSansDevanagari_400Regular', 500: 'NotoSansDevanagari_500Medium', 600: 'NotoSansDevanagari_600SemiBold', 700: 'NotoSansDevanagari_700Bold' },
};

/** Brand family → weight of its Noto stand-in. */
const FAMILY_WEIGHT: Record<string, Weight> = {
  [fontFamily.heading]: 700,
  [fontFamily.headingMedium]: 600,
  [fontFamily.display]: 700,
  [fontFamily.displayItalic]: 400,
  [fontFamily.body]: 400,
  [fontFamily.bodyMedium]: 500,
  [fontFamily.bodySemibold]: 600,
  [fontFamily.bodyBold]: 700,
};

/** Tailwind font utilities (tailwind.config.ts) → weight. Longest names first. */
const CLASS_WEIGHT: [RegExp, Weight][] = [
  [/(^|\s)font-heading-regular(\s|$)/, 600],
  [/(^|\s)font-display-italic(\s|$)/, 400],
  [/(^|\s)font-body-semibold(\s|$)/, 600],
  [/(^|\s)font-body-medium(\s|$)/, 500],
  [/(^|\s)font-body-bold(\s|$)/, 700],
  [/(^|\s)font-heading(\s|$)/, 700],
  [/(^|\s)font-display(\s|$)/, 700],
  [/(^|\s)font-body(\s|$)/, 400],
];
const FONT_CLASS = /(^|\s)font-(heading-regular|display-italic|body-semibold|body-medium|body-bold|heading|display|body)(?=\s|$)/g;

/** Tailwind text-size utilities → px (Indic text gets a taller line box, set explicitly). */
const SIZE_CLASS = /(^|\s)text-(xs|sm|base|lg|xl|2xl|3xl|4xl|\[(\d+(?:\.\d+)?)px\])(?=\s|$)/;
const NAMED_SIZES: Record<string, number> = { xs: 12, sm: 14, base: 16, lg: 18, xl: 20, '2xl': 24, '3xl': 30, '4xl': 36 };
const LEADING_CLASS = /(^|\s)leading-(\S+)(?=\s|$)/g;
const TRACKING_CLASS = /(^|\s)tracking-(\S+)(?=\s|$)/g;

function textOf(children: ReactNode): string {
  let out = '';
  Children.forEach(children, (c) => {
    if (typeof c === 'string') out += c;
    else if (typeof c === 'number') out += String(c);
    else if (Array.isArray(c)) out += textOf(c);
    else if (isValidElement(c) && c.type === RNText) {
      // nested raw RN Text inherits our font; its content counts too
      out += textOf((c.props as { children?: ReactNode }).children);
    }
  });
  return out;
}

export function scriptOf(children: ReactNode): Script | null {
  const s = textOf(children);
  if (!s) return null;
  if (TELUGU.test(s)) return 'te';
  if (DEVANAGARI.test(s)) return 'hi';
  return null;
}

export function Text({ className, style, children, ...rest }: TextProps & { className?: string }) {
  const script = scriptOf(children);
  if (!script) {
    return (
      <RNText className={className} style={style} {...rest}>
        {children}
      </RNText>
    );
  }
  const flat = (StyleSheet.flatten(style) ?? {}) as TextStyle;
  const cls = className ?? '';
  const weight: Weight =
    (flat.fontFamily ? FAMILY_WEIGHT[flat.fontFamily] : undefined) ?? CLASS_WEIGHT.find(([re]) => re.test(cls))?.[1] ?? 400;
  const sizeMatch = cls.match(SIZE_CLASS);
  const fontSize = flat.fontSize ?? (sizeMatch ? (sizeMatch[3] ? Number(sizeMatch[3]) : NAMED_SIZES[sizeMatch[2]]) : 14);
  // Indic scripts carry tall vowel signs: give them room, drop letter-spacing (it breaks conjuncts).
  const indic: TextStyle = {
    fontFamily: NOTO_FAMILIES[script][weight],
    fontStyle: 'normal',
    fontSize,
    lineHeight: Math.round(fontSize * 1.6),
    letterSpacing: 0,
    textTransform: 'none',
  };
  const stripped = cls.replace(FONT_CLASS, ' ').replace(SIZE_CLASS, ' ').replace(LEADING_CLASS, ' ').replace(TRACKING_CLASS, ' ').replace(/\buppercase\b/g, ' ');
  return (
    <RNText className={stripped} style={[style, indic]} {...rest}>
      {children}
    </RNText>
  );
}
