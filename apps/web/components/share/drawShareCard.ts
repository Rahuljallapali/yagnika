import { CALENDAR_SYMBOLS, THORANAM_UNIT, colors, type CalendarSymbol, type ShareCard, type SymbolShape } from '@yagnika/shared';

/**
 * Draws a ShareCard as a 1080-wide PNG (4:5, taller when the content needs it) with the page's own
 * web fonts, so Telugu and Devanagari are shaped by the browser exactly as on screen.
 */
const W = 1080;
const MIN_H = 1350;
const PAD = 84;

function cssFont(name: string, fallback: string) {
  const v = getComputedStyle(document.documentElement).getPropertyValue(name).trim();
  return v || fallback;
}

function fontStacks() {
  const te = cssFont('--font-te-sans', "'Noto Sans Telugu'");
  const deva = cssFont('--font-deva-sans', "'Noto Sans Devanagari'");
  return {
    heading: `${cssFont('--font-cinzel', 'serif')}, ${te}, ${deva}, serif`,
    body: `${cssFont('--font-jakarta', 'sans-serif')}, ${te}, ${deva}, sans-serif`,
  };
}

function drawShape(ctx: CanvasRenderingContext2D, s: SymbolShape) {
  ctx.save();
  if (s.o !== undefined) ctx.globalAlpha = s.o;
  let path: Path2D;
  if (s.k === 'path') path = new Path2D(s.d);
  else {
    path = new Path2D();
    if (s.k === 'circle') path.arc(s.cx, s.cy, s.r, 0, Math.PI * 2);
    else path.ellipse(s.cx, s.cy, s.rx, s.ry, 0, 0, Math.PI * 2);
  }
  if (s.fill && s.fill !== 'none') {
    ctx.fillStyle = s.fill;
    ctx.fill(path);
  }
  if (s.stroke) {
    ctx.strokeStyle = s.stroke;
    ctx.lineWidth = s.w ?? 1;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.stroke(path);
  }
  ctx.restore();
}

function drawSymbol(ctx: CanvasRenderingContext2D, symbol: CalendarSymbol, x: number, y: number, size: number) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(size / 24, size / 24);
  for (const s of CALENDAR_SYMBOLS[symbol]) drawShape(ctx, s);
  ctx.restore();
}

function drawThoranam(ctx: CanvasRenderingContext2D, x: number, y: number, width: number, scale: number) {
  const step = 28 * scale;
  ctx.save();
  ctx.beginPath();
  ctx.rect(x, y, width, 26 * scale);
  ctx.clip();
  for (let px = x; px < x + width; px += step) {
    ctx.save();
    ctx.translate(px, y);
    ctx.scale(scale * 1.1667, scale * 1.1818);
    for (const s of THORANAM_UNIT) drawShape(ctx, s);
    ctx.restore();
  }
  ctx.restore();
}

const isLatin = (text: string) => /^[\x00-\x7F’]*$/.test(text);

function wrap(ctx: CanvasRenderingContext2D, text: string, width: number): string[] {
  const lines: string[] = [];
  for (const para of text.split('\n')) {
    let line = '';
    for (const word of para.split(/\s+/).filter(Boolean)) {
      const next = line ? `${line} ${word}` : word;
      if (line && ctx.measureText(next).width > width) {
        lines.push(line);
        line = word;
      } else line = next;
    }
    if (line) lines.push(line);
  }
  return lines;
}

function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
}

/** Lays the card out; draws only when `draw` is true. Returns the height used. */
function paint(ctx: CanvasRenderingContext2D, card: ShareCard, f: ReturnType<typeof fontStacks>, H: number, draw: boolean): number {
  const inner = W - PAD * 2;
  const symbolSpace = card.symbols.length ? 210 : 0;

  // ---- saffron band --------------------------------------------------------------------------
  let y = 40 + 70;
  ctx.font = `600 28px ${f.heading}`;
  const eyebrowY = y;
  y += 30;
  ctx.font = `700 64px ${f.body}`;
  const titleLines = wrap(ctx, card.title, inner - symbolSpace);
  const titleY = y + 56;
  y += titleLines.length * 78;
  ctx.font = `500 30px ${f.body}`;
  const subLines = card.subtitle ? wrap(ctx, card.subtitle, inner - symbolSpace) : [];
  const subY = y + 30;
  y += subLines.length * 42 + 44;
  const bandBottom = Math.max(y, card.symbols.length ? 380 : 0);

  if (draw) {
    ctx.fillStyle = colors.parchment;
    ctx.fillRect(0, 0, W, H);
    const g = ctx.createLinearGradient(0, 40, W, bandBottom);
    g.addColorStop(0, colors.saffron);
    g.addColorStop(0.55, colors.saffronDark);
    g.addColorStop(1, colors.vermilion);
    ctx.fillStyle = g;
    ctx.fillRect(40, 40, W - 80, bandBottom - 40);

    ctx.fillStyle = colors.sandDeep;
    ctx.font = `600 28px ${f.heading}`;
    // spacing letters apart would break Telugu / Devanagari conjuncts — Latin only
    if ('letterSpacing' in ctx && isLatin(card.eyebrow)) ctx.letterSpacing = '6px';
    ctx.fillText(card.eyebrow.toUpperCase(), PAD, eyebrowY);
    if ('letterSpacing' in ctx) ctx.letterSpacing = '0px';

    ctx.fillStyle = colors.white;
    ctx.font = `700 64px ${f.body}`;
    titleLines.forEach((l, i) => ctx.fillText(l, PAD, titleY + i * 78));
    ctx.fillStyle = colors.sand;
    ctx.font = `500 30px ${f.body}`;
    subLines.forEach((l, i) => ctx.fillText(l, PAD, subY + i * 42));

    if (card.symbols.length) {
      const cx = W - PAD - 90;
      const cy = 40 + (bandBottom - 40) / 2;
      ctx.beginPath();
      ctx.arc(cx, cy, 92, 0, Math.PI * 2);
      ctx.fillStyle = '#FFF7ED';
      ctx.fill();
      ctx.lineWidth = 4;
      ctx.strokeStyle = colors.gold;
      ctx.stroke();
      const n = card.symbols.length;
      const size = n === 1 ? 120 : 82;
      card.symbols.forEach((s, i) => drawSymbol(ctx, s, cx - (n === 1 ? size / 2 : i === 0 ? size - 6 : -6), cy - size / 2, size));
    }
    drawThoranam(ctx, 40, bandBottom, W - 80, 2);
  }
  y = bandBottom + 52 + 40;

  // ---- highlight -----------------------------------------------------------------------------
  if (card.highlight) {
    ctx.font = `700 40px ${f.body}`;
    const lines = wrap(ctx, card.highlight, inner - 60);
    const h = lines.length * 54 + 40;
    if (draw) {
      roundRect(ctx, PAD, y, inner, h, 28);
      ctx.fillStyle = '#FFF7ED';
      ctx.fill();
      ctx.lineWidth = 3;
      ctx.strokeStyle = colors.saffron;
      ctx.stroke();
      ctx.fillStyle = colors.vermilion;
      ctx.textAlign = 'center';
      lines.forEach((l, i) => ctx.fillText(l, W / 2, y + 20 + 40 + i * 54));
      ctx.textAlign = 'left';
    }
    y += h + 28;
  }

  // ---- rows ------------------------------------------------------------------------------------
  for (const [i, r] of card.rows.entries()) {
    const rowH = r.note ? 98 : 74;
    if (draw) {
      ctx.fillStyle = colors.goldDeep;
      ctx.font = `600 28px ${f.body}`;
      ctx.fillText(r.label, PAD, y + 44);
      ctx.textAlign = 'right';
      ctx.fillStyle = r.tone === 'good' ? colors.success : r.tone === 'bad' ? colors.danger : colors.sandalwood;
      ctx.font = `700 36px ${f.body}`;
      ctx.fillText(r.value, W - PAD, y + 44);
      if (r.note) {
        ctx.fillStyle = colors.muted;
        ctx.font = `500 25px ${f.body}`;
        ctx.fillText(r.note, W - PAD, y + 80);
      }
      ctx.textAlign = 'left';
      if (i < card.rows.length - 1) {
        ctx.save();
        ctx.setLineDash([8, 8]);
        ctx.strokeStyle = colors.line;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(PAD, y + rowH);
        ctx.lineTo(W - PAD, y + rowH);
        ctx.stroke();
        ctx.restore();
      }
    }
    y += rowH;
  }

  // ---- paragraph -------------------------------------------------------------------------------
  if (card.text) {
    y += 24;
    ctx.font = `500 31px ${f.body}`;
    const lines = wrap(ctx, card.text, inner);
    if (draw) {
      ctx.fillStyle = colors.sandalwoodSoft;
      lines.forEach((l, i) => ctx.fillText(l, PAD, y + 34 + i * 46));
    }
    y += lines.length * 46 + 10;
  }

  // ---- footer ----------------------------------------------------------------------------------
  ctx.font = `700 40px ${f.heading}`;
  const brandW = 72 + ctx.measureText('YAGNIKA').width + 40;
  ctx.font = `700 30px ${f.body}`;
  const linkBelow = brandW + ctx.measureText(card.link).width > inner;
  const footerH = linkBelow ? 180 : 130;
  const footerY = Math.max(y + 40, H - footerH - 20);
  if (draw) {
    ctx.strokeStyle = colors.gold;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(PAD, footerY);
    ctx.lineTo(W - PAD, footerY);
    ctx.stroke();
    drawSymbol(ctx, 'DIYA', PAD - 4, footerY + 26, 64);
    ctx.fillStyle = colors.vermilion;
    ctx.font = `700 40px ${f.heading}`;
    if ('letterSpacing' in ctx) ctx.letterSpacing = '4px';
    ctx.fillText('YAGNIKA', PAD + 72, footerY + 68);
    if ('letterSpacing' in ctx) ctx.letterSpacing = '0px';
    ctx.fillStyle = colors.saffronDark;
    if (linkBelow) {
      ctx.font = `600 27px ${f.body}`;
      ctx.fillText(card.link, PAD, footerY + 122);
    } else {
      ctx.textAlign = 'right';
      ctx.font = `700 30px ${f.body}`;
      ctx.fillText(card.link, W - PAD, footerY + 66);
      ctx.textAlign = 'left';
    }

    // double gold frame
    ctx.strokeStyle = colors.gold;
    ctx.lineWidth = 6;
    ctx.strokeRect(20, 20, W - 40, H - 40);
    ctx.lineWidth = 2;
    ctx.strokeRect(34, 34, W - 68, H - 68);
  }
  return footerY + footerH;
}

export async function drawShareCard(card: ShareCard): Promise<Blob> {
  const f = fontStacks();
  const sample = [card.eyebrow, card.title, card.subtitle, card.highlight, card.text, ...card.rows.flatMap((r) => [r.label, r.value, r.note])].join(' ');
  await Promise.all([
    document.fonts.load(`700 40px ${f.body}`, sample),
    document.fonts.load(`500 40px ${f.body}`, sample),
    document.fonts.load(`600 40px ${f.heading}`, `YAGNIKA ${card.eyebrow}`),
  ]).catch(() => undefined);

  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('no canvas');
  canvas.width = W;
  const H = Math.max(MIN_H, paint(ctx, card, f, MIN_H, false));
  canvas.height = H; // resizing resets the context, so lay out again for real
  paint(ctx, card, f, H, true);
  return new Promise((resolve, reject) => canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('toBlob failed'))), 'image/png'));
}
