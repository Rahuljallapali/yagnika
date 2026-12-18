'use client';

import { PANCHANG_NAMES, type BookingSankalpam } from '@yagnika/shared';
import { useI18n } from '@/lib/i18n/client';

/** Read-only sankalpam details: for the devotee after saving, the Pandit and the admin. */
export function SankalpamView({ s, className }: { s: Pick<BookingSankalpam, 'gotra' | 'members' | 'purpose'>; className?: string }) {
  const { t, locale } = useI18n();
  const tr = t.tracker;
  const stars = PANCHANG_NAMES[locale].nakshatra;
  return (
    <dl className={`space-y-2 text-sm ${className ?? ''}`}>
      {s.gotra && (
        <div className="flex gap-2">
          <dt className="text-sandalwood-soft">{t.priest.sankalpamGotra}:</dt>
          <dd className="font-semibold text-sandalwood">{s.gotra}</dd>
        </div>
      )}
      {s.members.length > 0 && (
        <div>
          <dt className="sr-only">{tr.sankalpamPeople}</dt>
          <dd>
            <ul className="space-y-1">
              {s.members.map((m, i) => (
                <li key={i} className="flex flex-wrap gap-x-2">
                  <span className="font-semibold text-sandalwood">{m.name}</span>
                  {m.nakshatra ? <span className="text-sandalwood-soft">· {stars[m.nakshatra - 1]}</span> : null}
                </li>
              ))}
            </ul>
          </dd>
        </div>
      )}
      {s.purpose && (
        <div className="flex gap-2">
          <dt className="text-sandalwood-soft">{t.priest.sankalpamPurpose}:</dt>
          <dd className="text-sandalwood">{s.purpose}</dd>
        </div>
      )}
    </dl>
  );
}
