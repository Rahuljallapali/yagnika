import type { Metadata } from 'next';
import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { getI18n } from '@/lib/i18n/server';
import { adminClient } from '@/lib/notify/admin';
import { validUnsubscribe } from '@/lib/notify/unsubscribe';
import { Alert } from '@/components/ui/Feedback';

export const dynamic = 'force-dynamic';

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getI18n();
  return { title: t.notify.unsubTitle, robots: { index: false } };
}

async function unsubscribe(form: FormData) {
  'use server';
  const u = String(form.get('u') ?? '');
  const s = String(form.get('s') ?? '');
  if (!validUnsubscribe(u, s)) redirect('/unsubscribe');
  await adminClient()?.from('profiles').update({ reminder_emails: false }).eq('id', u);
  revalidatePath('/unsubscribe');
  redirect('/unsubscribe?done=1');
}

/** Reminder-email opt-out. A button (not the link itself) does it, so mail scanners can't. */
export default async function UnsubscribePage({ searchParams }: { searchParams: Promise<{ u?: string; s?: string; done?: string }> }) {
  const { t } = await getI18n();
  const N = t.notify;
  const sp = await searchParams;
  const valid = validUnsubscribe(sp.u, sp.s);
  return (
    <div className="mx-auto max-w-lg px-4 py-16 sm:px-6">
      <h1 className="text-2xl font-bold">{N.unsubTitle}</h1>
      <div className="mt-6">
        {sp.done ? (
          <Alert tone="success">{N.unsubDone}</Alert>
        ) : valid ? (
          <form action={unsubscribe} className="card space-y-4 p-5">
            <p className="text-sandalwood">{N.unsubText}</p>
            <input type="hidden" name="u" value={sp.u} />
            <input type="hidden" name="s" value={sp.s} />
            <button type="submit" className="btn-primary">
              {N.unsubConfirm}
            </button>
          </form>
        ) : (
          <Alert tone="error">{N.unsubInvalid}</Alert>
        )}
      </div>
    </div>
  );
}
