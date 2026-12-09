'use client';

import QRCode from 'qrcode';
import { useEffect, useState } from 'react';
import { Spinner } from '@/components/ui/Feedback';

/** QR code (SVG, generated in the browser) for a upi://pay link. */
export function UpiQr({ value, label, size = 208 }: { value: string; label: string; size?: number }) {
  const [svg, setSvg] = useState<{ value: string; markup: string } | null>(null);

  useEffect(() => {
    let live = true;
    QRCode.toString(value, { type: 'svg', errorCorrectionLevel: 'M', margin: 1, color: { dark: '#1c1208', light: '#ffffff' } })
      .then((markup) => {
        if (live) setSvg({ value, markup });
      })
      .catch(() => {
        if (live) setSvg({ value, markup: '' });
      });
    return () => {
      live = false;
    };
  }, [value]);

  const ready = svg?.value === value;
  return (
    <div
      role="img"
      aria-label={label}
      data-upi={value}
      data-testid="upi-qr"
      className="flex items-center justify-center rounded-xl border border-line bg-white p-2"
      style={{ width: size, height: size }}
    >
      {ready && svg.markup ? (
        // markup comes from the qrcode library (an <svg> of rectangles), not from user input
        <div className="h-full w-full [&>svg]:h-full [&>svg]:w-full" dangerouslySetInnerHTML={{ __html: svg.markup }} />
      ) : (
        <Spinner />
      )}
    </div>
  );
}
