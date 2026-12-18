'use client';

import { useEffect, useState } from 'react';
import { ScrollText } from 'lucide-react';
import type { BookingSankalpam } from '@yagnika/shared';
import { createClient } from '@/lib/supabase/client';
import { useI18n } from '@/lib/i18n/client';
import { SankalpamView } from './SankalpamView';

/**
 * The Pandit's view of the devotee's sankalpam details (readable once he has accepted).
 * `refreshKey` reloads it, e.g. when a "details updated" message arrives.
 */
export function SankalpamPanel({ bookingId, refreshKey }: { bookingId: string; refreshKey?: string }) {
  const supabase = createClient();
  const { t } = useI18n();
  const P = t.priest;
  const [s, setS] = useState<BookingSankalpam | null | undefined>(undefined);

  useEffect(() => {
    let live = true;
    const load = () =>
      supabase
        .from('booking_sankalpam')
        .select('*')
        .eq('booking_id', bookingId)
        .maybeSingle()
        .then(({ data }) => {
          if (live) setS((data as BookingSankalpam | null) ?? null);
        });
    void load();
    // The devotee can change the details until the pooja starts: refresh when the Pandit comes back.
    const onFocus = () => void load();
    window.addEventListener('focus', onFocus);
    return () => {
      live = false;
      window.removeEventListener('focus', onFocus);
    };
  }, [bookingId, refreshKey, supabase]);

  if (s === undefined) return null;
  const empty = !s || (!s.gotra && !s.purpose && s.members.length === 0);
  return (
    <section className="card px-5 py-5" aria-labelledby="sankalpam-h">
      <h2 id="sankalpam-h" className="flex items-center gap-2 text-base font-bold">
        <ScrollText className="h-4 w-4 text-saffron" aria-hidden /> {P.sankalpamTitle}
      </h2>
      {empty ? <p className="mt-2 text-sm text-sandalwood-soft">{P.sankalpamNone}</p> : <SankalpamView s={s} className="mt-3" />}
    </section>
  );
}
