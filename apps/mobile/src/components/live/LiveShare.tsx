import * as Location from 'expo-location';
import { useKeepAwake } from 'expo-keep-awake';
import { RadioTower, Settings } from 'lucide-react-native';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Linking, View } from 'react-native';

import { Text } from '../ui/AppText';
import { Button } from '../ui/Button';
import { Caption } from '../ui/Text';
import { useAgo } from '@/hooks/useAgo';
import { updateMyLiveLocation } from '@/lib/api';
import { errorMessage } from '@/lib/errors';
import { colors } from '@/lib/theme';
import { useI18n } from '@/providers/I18nProvider';

const HEARTBEAT_MS = 30_000;

type State = 'starting' | 'sharing' | 'denied' | 'error';

/**
 * Mounted on the Pandit's job screen only while the booking is PRIEST_EN_ROUTE: foreground GPS
 * (~10 s / 25 m) → update_my_live_location, and the screen kept awake. Stops on unmount (status
 * change, leaving the screen). No background location — that permission stays blocked.
 */
export function LiveShare({ bookingId, onStopped }: { bookingId: string; onStopped?: () => void }) {
  useKeepAwake('yagnika-live-location');
  const { t, fmt } = useI18n();
  const [state, setState] = useState<State>('starting');
  const [error, setError] = useState<string | null>(null);
  const [sentAt, setSentAt] = useState<string | null>(null);
  const [accuracy, setAccuracy] = useState<number | null>(null);
  const [attempt, setAttempt] = useState(0);
  const last = useRef<Location.LocationObject | null>(null);
  const stoppedRef = useRef(onStopped);
  stoppedRef.current = onStopped;

  const send = useCallback(
    async (pos: Location.LocationObject) => {
      last.current = pos;
      const c = pos.coords;
      try {
        await updateMyLiveLocation(bookingId, {
          lat: c.latitude,
          lng: c.longitude,
          accuracy: c.accuracy != null && c.accuracy >= 0 ? Math.round(c.accuracy) : null,
          heading: c.heading != null && c.heading >= 0 ? c.heading : null,
          speed: c.speed != null && c.speed >= 0 ? c.speed : null,
        });
        setSentAt(new Date().toISOString());
        setAccuracy(c.accuracy ?? null);
        setState('sharing');
        setError(null);
      } catch (e) {
        const raw = e && typeof e === 'object' && 'message' in e ? String((e as { message: unknown }).message) : '';
        if (/LOCATION_NOT_ALLOWED|FORBIDDEN/.test(raw)) {
          stoppedRef.current?.();
          return;
        }
        setError(errorMessage(e));
      }
    },
    [bookingId],
  );

  useEffect(() => {
    let sub: Location.LocationSubscription | null = null;
    let cancelled = false;
    let heartbeat: ReturnType<typeof setInterval> | null = null;
    (async () => {
      setState('starting');
      const perm = await Location.requestForegroundPermissionsAsync();
      if (cancelled) return;
      if (perm.status !== 'granted') {
        setState('denied');
        return;
      }
      try {
        sub = await Location.watchPositionAsync(
          { accuracy: Location.Accuracy.High, timeInterval: 10_000, distanceInterval: 25 },
          (pos) => void send(pos),
        );
        if (cancelled) {
          sub.remove();
          return;
        }
        // A first fix straight away, and a heartbeat while standing still (watch only fires on movement).
        Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced })
          .then((pos) => {
            if (!cancelled) void send(pos);
          })
          .catch(() => undefined);
        heartbeat = setInterval(() => {
          if (last.current) void send({ ...last.current, timestamp: Date.now() });
        }, HEARTBEAT_MS);
      } catch (e) {
        if (!cancelled) {
          setState('error');
          setError(errorMessage(e));
        }
      }
    })();
    return () => {
      cancelled = true;
      sub?.remove();
      if (heartbeat) clearInterval(heartbeat);
    };
  }, [send, attempt]);

  const ago = useAgo(sentAt);

  if (state === 'denied') {
    return (
      <View className="mb-4 rounded-2xl border border-danger/30 bg-danger/10 p-4">
        <Text className="font-body-bold text-[14px] text-danger">{t.live.sharingTitle}</Text>
        <Text className="mt-1 font-body text-[13px] leading-5 text-danger">{t.live.denied}</Text>
        <View className="mt-3 flex-row gap-2">
          <View className="flex-1">
            <Button title={t.live.openSettings} icon={Settings} variant="outline" size="sm" onPress={() => void Linking.openSettings()} />
          </View>
          <View className="flex-1">
            <Button title={t.live.retry} variant="ghost" size="sm" onPress={() => setAttempt((n) => n + 1)} />
          </View>
        </View>
      </View>
    );
  }

  return (
    <View className="mb-4 rounded-2xl border-2 border-success/50 bg-success/10 p-4">
      <View className="flex-row items-center gap-2">
        <RadioTower size={18} color={colors.success} />
        <Text className="flex-1 font-body-bold text-[15px] text-success">{state === 'starting' && !sentAt ? t.live.starting : t.live.sharingTitle}</Text>
        <View style={{ width: 10, height: 10, borderRadius: 5, backgroundColor: sentAt ? colors.success : colors.gold }} />
      </View>
      <Text className="mt-1 font-body-semibold text-[13px] leading-5 text-sandalwood">{t.live.sharingText}</Text>
      {ago ? (
        <Caption className="mt-1">
          {fmt(t.live.lastSent, { ago })}
          {accuracy != null ? ` · ${fmt(t.live.accuracy, { m: Math.round(accuracy) })}` : ''}
        </Caption>
      ) : null}
      {error ? (
        <View className="mt-2">
          <Text className="font-body-medium text-xs text-danger">{fmt(t.live.failed, { error })}</Text>
          {state === 'error' ? <Button title={t.live.retry} variant="ghost" size="sm" block={false} onPress={() => setAttempt((n) => n + 1)} /> : null}
        </View>
      ) : null}
      <Caption className="mt-2 text-[11px]">{t.live.foregroundOnly}</Caption>
    </View>
  );
}
