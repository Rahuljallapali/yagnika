import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { brand } from '@yagnika/shared';
import { getSession } from '@/lib/auth';
import { homeForRole, safeNext } from '@/lib/roles';
import { LoginForm } from './LoginForm';
import { LogoMark } from '@/components/brand/Logo';
import { Mandala } from '@/components/brand/Ornament';

export const metadata: Metadata = { title: 'Sign in' };

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ next?: string; error?: string }> }) {
  const sp = await searchParams;
  const next = safeNext(sp.next, '');
  const { user, profile } = await getSession();
  if (user) redirect(profile?.role ? next || homeForRole(profile.role) : `/onboarding/role${next ? `?next=${encodeURIComponent(next)}` : ''}`);

  return (
    <div className="relative overflow-hidden">
      <Mandala className="pointer-events-none absolute -top-40 -right-40 h-[560px] w-[560px] opacity-[0.07]" />
      <div className="mx-auto grid max-w-5xl items-center gap-10 px-4 py-12 sm:px-6 md:grid-cols-2 md:py-20">
        <div className="hidden md:block">
          <LogoMark size={120} />
          <h1 className="mt-6 text-4xl font-bold">Namaste 🙏</h1>
          <p className="mt-3 max-w-sm text-lg text-sandalwood-soft">
            Sign in to book verified Vedic Pandits, track your pooja live and keep your Samagri lists in one place.
          </p>
          <p className="mt-8 font-deva text-2xl text-vermilion">{brand.mantra}</p>
          <p className="text-sm text-sandalwood-soft italic">{brand.mantraTransliteration}</p>
        </div>
        <div className="card-arch px-5 py-8 sm:px-8">
          <div className="text-center md:hidden">
            <LogoMark size={72} className="mx-auto" />
          </div>
          <h2 className="text-center text-2xl font-bold">Sign in to {brand.name}</h2>
          <p className="mt-1 text-center text-sm text-muted">Devotees and Pandits use the same sign-in.</p>
          <LoginForm next={next} initialError={sp.error ?? null} />
        </div>
      </div>
    </div>
  );
}
