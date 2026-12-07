import Link from 'next/link';
import { Mandala } from '@/components/brand/Ornament';

export default function NotFound() {
  return (
    <div className="relative mx-auto flex max-w-lg flex-col items-center overflow-hidden px-4 py-20 text-center">
      <Mandala className="pointer-events-none absolute top-0 h-96 w-96 opacity-10" />
      <p className="relative font-heading text-6xl font-bold text-gold">404</p>
      <h1 className="relative mt-3 text-2xl font-bold">This path leads nowhere</h1>
      <p className="relative mt-2 text-sandalwood-soft">The page you were looking for does not exist or is no longer available.</p>
      <div className="relative mt-6 flex gap-3">
        <Link href="/" className="btn-primary">
          Go home
        </Link>
        <Link href="/poojas" className="btn-outline">
          Browse poojas
        </Link>
      </div>
    </div>
  );
}
