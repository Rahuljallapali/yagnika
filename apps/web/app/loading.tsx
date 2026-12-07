import { Diya } from '@/components/brand/Diya';

export default function Loading() {
  return (
    <div className="flex min-h-[50vh] flex-col items-center justify-center gap-3" role="status" aria-live="polite">
      <Diya size={56} />
      <p className="font-heading text-sm tracking-[0.2em] text-gold-deep uppercase">Lighting the lamp…</p>
    </div>
  );
}
