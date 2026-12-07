import { ImageResponse } from 'next/og';
import { brand, colors, logoMarkSvg } from '@yagnika/shared';

export const alt = `${brand.name} — ${brand.tagline}`;
export const size = { width: 1200, height: 630 };
export const contentType = 'image/png';

export default function OpengraphImage() {
  const logo = `data:image/svg+xml;base64,${Buffer.from(logoMarkSvg).toString('base64')}`;
  return new ImageResponse(
    (
      <div
        style={{
          width: '100%',
          height: '100%',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          background: `radial-gradient(circle at 50% 35%, ${colors.sand} 0%, ${colors.parchment} 60%)`,
          border: `16px solid ${colors.gold}`,
        }}
      >
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={logo} width={220} height={220} alt="" />
        <div style={{ marginTop: 24, fontSize: 96, fontWeight: 700, letterSpacing: 18, color: colors.vermilion }}>{brand.name.toUpperCase()}</div>
        <div style={{ marginTop: 8, fontSize: 34, letterSpacing: 6, color: colors.goldDeep }}>{brand.tagline.toUpperCase()}</div>
      </div>
    ),
    size,
  );
}
