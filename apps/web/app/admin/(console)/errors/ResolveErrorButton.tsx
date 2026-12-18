'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { CheckCircle2, RotateCcw } from 'lucide-react';
import { friendlyError } from '@yagnika/shared';
import { createClient } from '@/lib/supabase/client';
import { Spinner } from '@/components/ui/Feedback';

export function ResolveErrorButton({ id, resolved }: { id: string; resolved: boolean }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function toggle() {
    setBusy(true);
    setError(null);
    const { error: err } = await createClient().rpc('admin_set_error_resolved', { p_id: id, p_resolved: !resolved });
    setBusy(false);
    if (err) return setError(friendlyError(err));
    router.refresh();
  }

  return (
    <div className="text-right">
      <button type="button" className={resolved ? 'btn-ghost btn-sm' : 'btn-outline btn-sm'} onClick={toggle} disabled={busy}>
        {busy ? <Spinner /> : resolved ? <RotateCcw className="h-4 w-4" aria-hidden /> : <CheckCircle2 className="h-4 w-4" aria-hidden />}{' '}
        {resolved ? 'Reopen' : 'Mark fixed'}
      </button>
      {error && <p className="mt-1 text-xs text-danger">{error}</p>}
    </div>
  );
}
