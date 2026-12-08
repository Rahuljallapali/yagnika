'use client';

import { Printer } from 'lucide-react';

export function PrintButton({ label }: { label: string }) {
  return (
    <button type="button" className="btn-primary btn-sm no-print" onClick={() => window.print()}>
      <Printer className="h-4 w-4" aria-hidden /> {label}
    </button>
  );
}
