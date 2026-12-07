'use client';

import { useState } from 'react';
import { Check, Flame, HandHeart } from 'lucide-react';
import { friendlyError } from '@yagnika/shared';
import { createClient } from '@/lib/supabase/client';
import { homeForRole, rolesForPath } from '@/lib/roles';
import { cn } from '@/lib/utils';
import { Alert, Spinner } from '@/components/ui/Feedback';

type Choice = 'USER' | 'PRIEST';

const OPTIONS: { role: Choice; title: string; sub: string; points: string[]; Icon: typeof Flame }[] = [
  {
    role: 'USER',
    title: 'I am a Devotee',
    sub: 'Book a Pandit for a pooja at home',
    points: ['Muhurat-aware booking with live Panchang', 'Verified Pandits near you', 'Samagri checklists & kits', 'Live status, chat and OTP-secured arrival'],
    Icon: HandHeart,
  },
  {
    role: 'PRIEST',
    title: 'I am a Pandit',
    sub: 'Perform poojas for devotees nearby',
    points: ['Receive nearby leads in real time', 'Set your own service radius', 'Direct requests from devotees', 'Digital Dakshina and tips'],
    Icon: Flame,
  },
];

export function RoleChooser({ next, suggested }: { next: string; suggested: Choice | null }) {
  const [choice, setChoice] = useState<Choice | null>(suggested);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function confirm() {
    if (!choice) return;
    setBusy(true);
    setError(null);
    const { error: err } = await createClient().rpc('set_my_role', { p_role: choice });
    if (err) {
      setBusy(false);
      setError(friendlyError(err));
      return;
    }
    const allowed = next ? rolesForPath(next.split('?')[0]) : null;
    const target = next && (!allowed || allowed.includes(choice)) ? next : choice === 'PRIEST' ? '/priest/onboarding' : homeForRole(choice);
    window.location.assign(target);
  }

  return (
    <div className="mt-10">
      <div className="grid gap-5 md:grid-cols-2" role="radiogroup" aria-label="Account type">
        {OPTIONS.map(({ role, title, sub, points, Icon }) => {
          const selected = choice === role;
          return (
            <button
              key={role}
              type="button"
              role="radio"
              aria-checked={selected}
              onClick={() => setChoice(role)}
              className={cn(
                'card-arch group px-6 pt-8 pb-6 text-left transition hover:-translate-y-0.5',
                selected && 'border-saffron ring-4 ring-saffron/20',
              )}
            >
              <span className={cn('inline-flex h-14 w-14 items-center justify-center rounded-full', selected ? 'bg-saffron text-white' : 'bg-sand text-saffron')}>
                <Icon className="h-7 w-7" aria-hidden />
              </span>
              <span className="mt-4 block font-heading text-xl font-bold text-sandalwood">{title}</span>
              <span className="block text-sm text-muted">{sub}</span>
              <ul className="mt-4 space-y-2 text-sm text-sandalwood-soft">
                {points.map((p) => (
                  <li key={p} className="flex gap-2">
                    <Check className="mt-0.5 h-4 w-4 shrink-0 text-success" aria-hidden />
                    {p}
                  </li>
                ))}
              </ul>
            </button>
          );
        })}
      </div>
      {error && <Alert tone="error" className="mt-6">{error}</Alert>}
      <div className="mt-8 text-center">
        <button type="button" className="btn-primary min-w-56" disabled={!choice || busy} onClick={confirm}>
          {busy ? <Spinner label="Saving…" /> : choice === 'PRIEST' ? 'Continue as Pandit' : choice === 'USER' ? 'Continue as Devotee' : 'Choose an option'}
        </button>
      </div>
    </div>
  );
}
