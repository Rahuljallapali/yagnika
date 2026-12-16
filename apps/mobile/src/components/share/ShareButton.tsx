import type { ShareCard } from '@yagnika/shared';
import * as Sharing from 'expo-sharing';
import { Share2 } from 'lucide-react-native';
import { useRef, useState, type ComponentRef } from 'react';
import { View } from 'react-native';
import { captureRef } from 'react-native-view-shot';

import { ShareCardImage } from './ShareCardImage';
import { Button } from '@/components/ui/Button';
import { haptic } from '@/lib/haptics';
import { useI18n } from '@/providers/I18nProvider';

/**
 * "Share" — lays the card out off-screen, captures it as a PNG and opens the share sheet
 * (WhatsApp, …). The card is built when tapped, so it always shows what is on screen.
 */
export function ShareButton({ card, className }: { card: () => ShareCard; className?: string }) {
  const { t } = useI18n();
  const ref = useRef<ComponentRef<typeof View>>(null);
  const capturing = useRef(false);
  const [job, setJob] = useState<{ card: ShareCard; n: number } | null>(null);
  const [failed, setFailed] = useState(false);

  function start() {
    setFailed(false);
    capturing.current = false;
    setJob((j) => ({ card: card(), n: (j?.n ?? 0) + 1 }));
  }

  async function capture() {
    if (capturing.current) return;
    capturing.current = true;
    try {
      await new Promise((r) => setTimeout(r, 180)); // let the symbols paint
      const uri = await captureRef(ref, { format: 'png', quality: 1, result: 'tmpfile' });
      setJob(null);
      if (await Sharing.isAvailableAsync()) {
        await Sharing.shareAsync(uri, { mimeType: 'image/png', dialogTitle: t.share.share, UTI: 'public.png' });
      }
    } catch {
      haptic.error();
      setFailed(true);
      setJob(null);
    }
  }

  return (
    <>
      <Button
        title={job ? t.share.preparing : failed ? t.share.failed : t.share.share}
        icon={Share2}
        variant="outline"
        size="sm"
        block={false}
        loading={!!job}
        onPress={start}
        className={className}
      />
      {job ? (
        <View pointerEvents="none" style={{ position: 'absolute', left: -4000, top: 0 }}>
          <ShareCardImage key={job.n} ref={ref} card={job.card} onLayout={() => void capture()} />
        </View>
      ) : null}
    </>
  );
}
