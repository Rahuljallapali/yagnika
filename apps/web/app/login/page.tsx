import type { Metadata } from 'next';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { brand } from '@yagnika/shared';
import { getSession } from '@/lib/auth';
import { createClient } from '@/lib/supabase/server';
import { homeForRole, safeNext } from '@/lib/roles';
import { LoginForm } from './LoginForm';
import { LogoMark } from '@/components/brand/Logo';
import { Mandala } from '@/components/brand/Ornament';
import { getI18n } from '@/lib/i18n/server';
import { LanguageSwitcher } from '@/components/layout/LanguageSwitcher';

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getI18n();
  return { title: t.meta.signIn };
}

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ next?: string; error?: string }> }) {
  const sp = await searchParams;
  const next = safeNext(sp.next, '');
  const [{ user, profile }, { t }] = await Promise.all([getSession(), getI18n()]);
  if (user) redirect(profile?.role ? next || homeForRole(profile.role) : `/onboarding/role${next ? `?next=${encodeURIComponent(next)}` : ''}`);
  // "Mobile number" tab only once SMS is live (Admin → Settings)
  const { data: switches } = await (await createClient()).from('platform_settings').select('sms_login_enabled').eq('id', 1).maybeSingle();
  const smsEnabled = (switches as { sms_login_enabled?: boolean } | null)?.sms_login_enabled === true;

  return (
    <div className="relative overflow-hidden">
      <Mandala className="pointer-events-none absolute -top-40 -right-40 h-[560px] w-[560px] opacity-[0.07]" />
      <div className="mx-auto grid max-w-5xl items-center gap-10 px-4 py-12 sm:px-6 md:grid-cols-2 md:py-20">
        <div className="hidden md:block">
          <LogoMark size={120} />
          <h1 className="mt-6 text-4xl font-bold">{t.auth.namaste}</h1>
          <p className="mt-3 max-w-sm text-lg text-sandalwood-soft">
            {t.auth.loginIntro}
          </p>
          <p className="mt-8 font-deva text-2xl text-vermilion" lang="sa">
            {brand.mantra}
          </p>
          <p className="text-sm text-sandalwood-soft italic">{brand.mantraTransliteration}</p>
        </div>
        <div className="card-arch px-5 py-8 sm:px-8">
          <div className="text-center md:hidden">
            <LogoMark size={72} className="mx-auto" />
          </div>
          <div className="mb-4 flex justify-center">
            <LanguageSwitcher />
          </div>
          <h2 className="text-center text-2xl font-bold">{t.auth.signInTo}</h2>
          <p className="mt-1 text-center text-sm text-muted">{t.auth.sameSignIn}</p>
          <LoginForm next={next} initialError={sp.error ?? null} smsEnabled={smsEnabled} />
          <p className="mt-6 border-t border-line pt-4 text-center text-xs text-muted">
            <Link href="/admin/login" className="font-semibold hover:text-saffron hover:underline">
              {t.auth.staffSignIn}
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
}
