import type { Metadata } from 'next';
import Link from 'next/link';
import { HeartHandshake } from 'lucide-react';
import { getI18n } from '@/lib/i18n/server';

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getI18n();
  return { title: t.deleteAccount.goodbyeTitle, robots: { index: false } };
}

/** Shown after someone deletes their own account (they are already signed out). */
export default async function AccountDeletedPage() {
  const { t } = await getI18n();
  const D = t.deleteAccount;
  return (
    <div className="mx-auto max-w-xl px-4 py-16 sm:px-6">
      <div className="card-arch px-6 pt-10 pb-8 text-center">
        <span className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-linear-to-br from-saffron to-vermilion text-white shadow">
          <HeartHandshake className="h-6 w-6" aria-hidden />
        </span>
        <h1 className="mt-4 text-2xl font-bold sm:text-3xl">{D.goodbyeTitle}</h1>
        <p className="mt-3 text-sandalwood-soft">{D.goodbyeText}</p>
        <p className="mt-2 text-sm text-muted">{D.goodbyeKept}</p>
        <div className="mt-6 flex flex-wrap justify-center gap-3">
          <Link href="/" className="btn-primary">
            {D.goodbyeHome}
          </Link>
          <Link href="/account-deletion" className="btn-ghost">
            {D.learnMore}
          </Link>
        </div>
      </div>
    </div>
  );
}
