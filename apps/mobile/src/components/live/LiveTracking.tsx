import { etaMinutes, haversineKm, type BookingLiveLocation } from '@yagnika/shared';
import { Navigation } from 'lucide-react-native';
import { useEffect, useMemo, useState } from 'react';
import { View } from 'react-native';

import { Diya } from '../brand/Diya';
import { LiveMap } from '../map/LiveMap';
import { Text } from '../ui/AppText';
import { Card } from '../ui/Card';
import { Banner, BannerText } from '../ui/States';
import { Caption, Overline } from '../ui/Text';
import { useAgo } from '@/hooks/useAgo';
import { useAsync } from '@/hooks/useAsync';
import { useRealtime } from '@/hooks/useRealtime';
import { fetchBookingPin, fetchLiveLocation } from '@/lib/api';
import { colors } from '@/lib/theme';
import { useI18n } from '@/providers/I18nProvider';

const POLL_MS = 30_000;
const STALE_MS = 2 * 60_000;

/**
 * Devotee tracker while the booking is "On the way": the Pandit's live position (Realtime on
 * booking_live_locations + 30 s polling fallback), distance, a rough ETA and the live map.
 */
export function LiveTracking({ bookingId }: { bookingId: string }) {
  const { t, fmt } = useI18n();
  const pin = useAsync(() => fetchBookingPin(bookingId), [bookingId]);
  const [loc, setLoc] = useState<BookingLiveLocation | null>(null);
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    let cancelled = false;
    const load = () =>
      fetchLiveLocation(bookingId)
        .then((row) => {
          if (!cancelled && row) setLoc((cur) => (!cur || new Date(row.updated_at) >= new Date(cur.updated_at) ? row : cur));
        })
        .catch(() => undefined);
    void load();
    const timer = setInterval(() => {
      setNow(Date.now());
      void load();
    }, POLL_MS);
    return () => {
      cancelled = true;
      clearInterval(timer);
    };
  }, [bookingId]);

  useRealtime(`live:${bookingId}`, [{ table: 'booking_live_locations', event: '*', filter: `booking_id=eq.${bookingId}` }], (payload) => {
    const row = payload.new as Partial<BookingLiveLocation> | undefined;
    if (row && typeof row.lat === 'number' && typeof row.lng === 'number' && row.updated_at) {
      setLoc(row as BookingLiveLocation);
      setNow(Date.now());
    }
  });

  const point = useMemo(() => (loc ? { lat: loc.lat, lng: loc.lng, accuracy: loc.accuracy_m } : null), [loc]);
  const ago = useAgo(loc?.updated_at ?? null);
  const home = pin.data;
  const km = loc && home ? haversineKm(loc.lat, loc.lng, home.lat, home.lng) : null;
  const eta = km != null ? etaMinutes(km) : null;
  const stale = !!loc && now - new Date(loc.updated_at).getTime() > STALE_MS;

  return (
    <Card className="mb-4">
      <View className="mb-2 flex-row items-center gap-2">
        <Navigation size={16} color={colors.saffron} />
        <Overline className="flex-1">{t.live.trackTitle}</Overline>
        {loc && !stale ? (
          <View className="flex-row items-center gap-1">
            <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: colors.success }} />
            <Text className="font-body-bold text-[11px] text-success">{t.live.badge}</Text>
          </View>
        ) : null}
      </View>

      {!loc ? (
        <View className="items-center rounded-2xl bg-sand px-4 py-5">
          <Diya size={26} />
          <Text className="mt-2 text-center font-body-bold text-[14px] text-sandalwood">{t.live.waitingTitle}</Text>
          <Caption className="mt-1 text-center">{t.live.waitingText}</Caption>
        </View>
      ) : (
        <>
          <View className="mb-2 flex-row items-end justify-between">
            <View className="flex-1 pr-2">
              {km != null ? (
                <Text className="font-heading text-xl text-sandalwood">{km < 0.15 ? t.live.arriving : fmt(t.live.eta, { n: eta ?? 1 })}</Text>
              ) : null}
              {km != null ? <Caption>{fmt(t.live.away, { km: km < 10 ? km.toFixed(1) : Math.round(km) })}</Caption> : null}
            </View>
            {ago ? <Caption>{fmt(t.live.updated, { ago })}</Caption> : null}
          </View>
          {stale && ago ? (
            <Banner tone="warn">
              <BannerText tone="warn">{fmt(t.live.stale, { ago })}</BannerText>
            </Banner>
          ) : null}
          {home ? <LiveMap home={home} point={point} /> : null}
        </>
      )}
    </Card>
  );
}
