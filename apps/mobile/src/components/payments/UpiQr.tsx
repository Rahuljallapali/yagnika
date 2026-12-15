import QRCode from 'qrcode';
import { useEffect, useState } from 'react';
import { View } from 'react-native';
import { SvgXml } from 'react-native-svg';

import { colors } from '@/lib/theme';
import { Diya } from '@/components/brand/Diya';

/** QR code of a upi://pay link — pure-JS encoder (qrcode) rendered as SVG, works in Expo Go. */
export function UpiQr({ value, label, size = 196 }: { value: string; label: string; size?: number }) {
  const [svg, setSvg] = useState<{ value: string; markup: string } | null>(null);

  useEffect(() => {
    let live = true;
    QRCode.toString(value, { type: 'svg', errorCorrectionLevel: 'M', margin: 1, color: { dark: '#1c1208', light: '#ffffff' } })
      .then((markup) => live && setSvg({ value, markup }))
      .catch(() => live && setSvg({ value, markup: '' }));
    return () => {
      live = false;
    };
  }, [value]);

  const ready = svg?.value === value && !!svg.markup;
  return (
    <View
      accessible
      accessibilityRole="image"
      accessibilityLabel={label}
      style={{ width: size, height: size, padding: 8, borderRadius: 14, borderWidth: 1, borderColor: colors.line, backgroundColor: colors.white, alignItems: 'center', justifyContent: 'center' }}>
      {ready ? <SvgXml xml={svg.markup} width={size - 16} height={size - 16} /> : <Diya size={30} igniting />}
    </View>
  );
}
