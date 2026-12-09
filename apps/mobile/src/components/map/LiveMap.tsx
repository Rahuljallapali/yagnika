import { LocateFixed } from 'lucide-react-native';
import { useEffect, useMemo, useRef, useState, type ComponentProps, type ComponentType, type Ref } from 'react';
import { Linking, Pressable, View } from 'react-native';
import { WebView, type WebViewMessageEvent } from 'react-native-webview';

import { leafletHtml } from './leafletHtml';
import { Text } from '../ui/AppText';
import { INDIA_BOUNDS, OSM_REFERER } from '@/lib/geocode';
import { colors } from '@/lib/theme';
import { useI18n } from '@/providers/I18nProvider';

interface WebViewHandle {
  postMessage: (data: string) => void;
}
const MapWebView = WebView as unknown as ComponentType<ComponentProps<typeof WebView> & { ref?: Ref<WebViewHandle> }>;

export interface LivePoint {
  lat: number;
  lng: number;
  accuracy: number | null;
}

/**
 * Read-only live map: the devotee's pin plus the Pandit's moving marker and a line between them.
 * The page is built once; each new point is sent with WebView.postMessage (no reload).
 */
export function LiveMap({ home, point, height = 260, onFailed }: { home: { lat: number; lng: number }; point: LivePoint | null; height?: number; onFailed?: () => void }) {
  const { t } = useI18n();
  const web = useRef<WebViewHandle>(null);
  const [ready, setReady] = useState(false);
  const [failed, setFailed] = useState(false);
  const firstPoint = useRef(point);

  const html = useMemo(
    () =>
      leafletHtml({
        mode: 'track',
        lat: home.lat,
        lng: home.lng,
        zoom: 15,
        radiusKm: null,
        accent: colors.saffron,
        ring: colors.vermilion,
        bounds: INDIA_BOUNDS,
        label: t.live.mapLabel,
        homeLabel: t.live.you,
        panditLabel: t.live.pandit,
        point: firstPoint.current,
      }),
    // built once per home pin; later points are posted
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [home.lat, home.lng],
  );

  useEffect(() => {
    if (!ready || !point) return;
    web.current?.postMessage(JSON.stringify({ type: 'track', lat: point.lat, lng: point.lng, accuracy: point.accuracy }));
  }, [ready, point]);

  // Never stuck on a blank box: give up after 15 s without the page's "ready".
  useEffect(() => {
    if (ready || failed) return;
    const timer = setTimeout(() => {
      setFailed(true);
      onFailed?.();
    }, 15000);
    return () => clearTimeout(timer);
  }, [ready, failed, onFailed]);

  const fail = () => {
    setFailed(true);
    onFailed?.();
  };

  const onMessage = (e: WebViewMessageEvent) => {
    try {
      const msg = JSON.parse(e.nativeEvent.data) as { type?: string };
      if (msg.type === 'ready') setReady(true);
      else if (msg.type === 'tiles-failed' || msg.type === 'error') fail();
    } catch {
      // ignore
    }
  };

  if (failed) {
    return (
      <View style={{ height: 64 }} className="items-center justify-center rounded-2xl bg-sand px-4">
        <Text className="text-center font-body text-[12px] text-sandalwood-soft">{t.live.mapUnavailable}</Text>
      </View>
    );
  }

  return (
    <View style={{ height, borderRadius: 16, overflow: 'hidden', borderWidth: 1, borderColor: colors.line }}>
      <MapWebView
        ref={web}
        source={{ html, baseUrl: OSM_REFERER }}
        originWhitelist={['*']}
        onMessage={onMessage}
        onError={fail}
        onShouldStartLoadWithRequest={(req: { url: string }) => {
          if (req.url.startsWith('about:') || req.url.startsWith('data:') || req.url === OSM_REFERER) return true;
          if (/^https?:/i.test(req.url)) void Linking.openURL(req.url);
          return false;
        }}
        javaScriptEnabled
        domStorageEnabled
        setSupportMultipleWindows={false}
        style={{ flex: 1, backgroundColor: colors.sand }}
      />
      {point ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t.live.mapLabel}
          onPress={() => web.current?.postMessage(JSON.stringify({ type: 'recenter' }))}
          style={{ position: 'absolute', right: 10, bottom: 22, width: 38, height: 38, borderRadius: 19, backgroundColor: colors.white, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: colors.line }}>
          <LocateFixed size={18} color={colors.saffronDark} />
        </Pressable>
      ) : null}
    </View>
  );
}
