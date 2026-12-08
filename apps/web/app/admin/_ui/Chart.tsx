'use client';

import { useId, useState } from 'react';
import { BarChart3, Table2 } from 'lucide-react';
import { cn } from '@/lib/utils';

export interface ChartSeries {
  key: string;
  label: string;
  color: string;
  values: number[];
  /** bars stack on each other; lines are drawn over them */
  kind: 'bar' | 'line';
  dashed?: boolean;
}

const W = 800;
const H = 260;
const PAD = { top: 12, right: 12, bottom: 30, left: 56 };

function niceMax(v: number): number {
  if (v <= 0) return 1;
  const p = 10 ** Math.floor(Math.log10(v));
  const n = v / p;
  return (n <= 1 ? 1 : n <= 2 ? 2 : n <= 2.5 ? 2.5 : n <= 5 ? 5 : 10) * p;
}

/**
 * Small hand-rolled SVG chart: stacked bars plus optional lines, a legend, hover / keyboard
 * tooltips, and a "Show as table" toggle for an accessible view of the same numbers.
 */
export function Chart({
  title,
  labels,
  series,
  format,
  className,
}: {
  title: string;
  labels: string[];
  series: ChartSeries[];
  format: (n: number) => string;
  className?: string;
}) {
  const id = useId();
  const [hover, setHover] = useState<number | null>(null);
  const [asTable, setAsTable] = useState(false);
  const bars = series.filter((s) => s.kind === 'bar');
  const lines = series.filter((s) => s.kind === 'line');
  const n = labels.length;
  const stackTotals = labels.map((_, i) => bars.reduce((sum, s) => sum + Math.max(0, s.values[i] ?? 0), 0));
  const max = niceMax(Math.max(1, ...stackTotals, ...lines.flatMap((s) => s.values)));
  const plotW = W - PAD.left - PAD.right;
  const plotH = H - PAD.top - PAD.bottom;
  const band = plotW / Math.max(1, n);
  const barW = Math.max(2, Math.min(42, band * 0.64));
  const y = (v: number) => PAD.top + plotH - (v / max) * plotH;
  const xc = (i: number) => PAD.left + band * i + band / 2;
  const every = Math.max(1, Math.ceil(n / 12));
  const ticks = [0, 0.25, 0.5, 0.75, 1].map((f) => f * max);

  return (
    <figure className={cn('card p-4', className)} aria-labelledby={`${id}-t`}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <figcaption id={`${id}-t`} className="text-base font-bold text-sandalwood">
          {title}
        </figcaption>
        <button type="button" className="btn-ghost btn-sm" onClick={() => setAsTable((v) => !v)} aria-pressed={asTable}>
          {asTable ? <BarChart3 className="h-4 w-4" aria-hidden /> : <Table2 className="h-4 w-4" aria-hidden />} {asTable ? 'Show chart' : 'Show as table'}
        </button>
      </div>
      <ul className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs text-sandalwood-soft">
        {series.map((s) => (
          <li key={s.key} className="inline-flex items-center gap-1.5">
            {s.kind === 'bar' ? (
              <span className="inline-block h-2.5 w-2.5 rounded-sm" style={{ background: s.color }} aria-hidden />
            ) : (
              <span className="inline-block h-0.5 w-4" style={{ background: s.color, borderTop: s.dashed ? `2px dashed ${s.color}` : undefined }} aria-hidden />
            )}
            {s.label}
          </li>
        ))}
      </ul>
      {asTable ? (
        <div className="mt-3 max-h-80 overflow-auto">
          <table className="w-full text-left text-xs">
            <thead className="sticky top-0 bg-sand text-gold-deep">
              <tr>
                <th className="px-2 py-1.5">Period</th>
                {series.map((s) => (
                  <th key={s.key} className="px-2 py-1.5 text-right">
                    {s.label}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {labels.map((l, i) => (
                <tr key={l + i}>
                  <td className="px-2 py-1">{l}</td>
                  {series.map((s) => (
                    <td key={s.key} className="px-2 py-1 text-right">
                      {format(s.values[i] ?? 0)}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="relative mt-2">
          <svg viewBox={`0 0 ${W} ${H}`} className="h-auto w-full" role="img" aria-label={`${title}: ${n} periods. Use “Show as table” for the numbers.`} onMouseLeave={() => setHover(null)}>
            {ticks.map((v) => (
              <g key={v}>
                <line x1={PAD.left} x2={W - PAD.right} y1={y(v)} y2={y(v)} stroke="#F3D9A4" strokeDasharray={v === 0 ? undefined : '3 4'} />
                <text x={PAD.left - 6} y={y(v) + 4} textAnchor="end" fontSize="11" fill="#78716C">
                  {format(v)}
                </text>
              </g>
            ))}
            {labels.map((l, i) => {
              let acc = 0;
              return (
                <g key={l + i}>
                  {hover === i && <rect x={PAD.left + band * i} y={PAD.top} width={band} height={plotH} fill="#FEF3C7" opacity="0.7" />}
                  {bars.map((s) => {
                    const v = Math.max(0, s.values[i] ?? 0);
                    const top = y(acc + v);
                    const h = y(acc) - top;
                    acc += v;
                    return h > 0 ? <rect key={s.key} x={xc(i) - barW / 2} y={top} width={barW} height={h} fill={s.color} rx={barW > 8 ? 2 : 0} /> : null;
                  })}
                  {i % every === 0 && (
                    <text x={xc(i)} y={H - 10} textAnchor="middle" fontSize="11" fill="#78716C">
                      {l}
                    </text>
                  )}
                  <rect
                    x={PAD.left + band * i}
                    y={PAD.top}
                    width={band}
                    height={plotH}
                    fill="transparent"
                    tabIndex={0}
                    aria-label={`${l}: ${series.map((s) => `${s.label} ${format(s.values[i] ?? 0)}`).join(', ')}`}
                    onMouseEnter={() => setHover(i)}
                    onFocus={() => setHover(i)}
                    onBlur={() => setHover(null)}
                    className="outline-none focus-visible:stroke-gold focus-visible:stroke-2"
                  />
                </g>
              );
            })}
            {lines.map((s) => (
              <polyline
                key={s.key}
                fill="none"
                stroke={s.color}
                strokeWidth="2.5"
                strokeDasharray={s.dashed ? '6 4' : undefined}
                strokeLinejoin="round"
                pointerEvents="none"
                points={s.values.map((v, i) => `${xc(i).toFixed(1)},${y(v).toFixed(1)}`).join(' ')}
              />
            ))}
          </svg>
          {hover !== null && (
            <div
              className="pointer-events-none absolute top-2 z-10 min-w-40 rounded-xl border border-line bg-white/95 px-3 py-2 text-xs shadow-lg"
              style={{ left: `${Math.min(70, Math.max(0, ((xc(hover) / W) * 100) - 8))}%` }}
              role="status"
            >
              <p className="font-semibold text-sandalwood">{labels[hover]}</p>
              {series.map((s) => (
                <p key={s.key} className="flex justify-between gap-3">
                  <span className="inline-flex items-center gap-1">
                    <span className="inline-block h-2 w-2 rounded-sm" style={{ background: s.color }} aria-hidden /> {s.label}
                  </span>
                  <span className="font-semibold">{format(s.values[hover] ?? 0)}</span>
                </p>
              ))}
            </div>
          )}
        </div>
      )}
    </figure>
  );
}
