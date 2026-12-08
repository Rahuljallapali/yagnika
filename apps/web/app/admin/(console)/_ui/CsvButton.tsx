'use client';

import { Download } from 'lucide-react';

const cell = (v: string | number | null | undefined) => {
  const s = v === null || v === undefined ? '' : String(v);
  return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};

/** Downloads a table as CSV (UTF-8 with BOM so Excel shows ₹ and Indic text correctly). */
export function CsvButton({ filename, header, rows, className }: { filename: string; header: string[]; rows: (string | number | null | undefined)[][]; className?: string }) {
  function download() {
    const csv = [header, ...rows].map((r) => r.map(cell).join(',')).join('\r\n');
    const blob = new Blob(['﻿', csv], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
  return (
    <button type="button" className={className ?? 'btn-ghost btn-sm'} onClick={download} disabled={rows.length === 0}>
      <Download className="h-4 w-4" aria-hidden /> CSV
    </button>
  );
}
