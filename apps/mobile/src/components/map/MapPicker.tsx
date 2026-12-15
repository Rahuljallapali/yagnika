import { LocateFixed, MapPin, Search, X } from 'lucide-react-native';
import { useEffect, useMemo, useRef, useState, type ComponentProps, type ComponentType, type Ref } from 'react';
import { Linking, Modal, Pressable, ScrollView, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { WebView, type WebViewMessageEvent } from 'react-native-webview';

import { leafletHtml } from './leafletHtml';
import { Button } from '../ui/Button';
import { Chip } from '../ui/Card';
import { Text } from '../ui/AppText';
import { useInputFont } from '../ui/Field';
import { Banner, BannerText } from '../ui/States';
import { getDeviceCoords } from '@/hooks/useDeviceLocation';
import { INDIA_BOUNDS, inIndia, OSM_REFERER, reversePlace, searchPlaces, type Place } from '@/lib/geocode';
import { haptic } from '@/lib/haptics';
import { colors } from '@/lib/theme';
import { useI18n } from '@/providers/I18nProvider';
import { DiyaSpinner } from '@/components/brand/Diya';

export interface PinResult {
  lat: number;
  lng: number;
  /** Reverse-geocoded address of the pin (null when unknown / offline) */
  place: Place | null;
}

/** The WebView's imperative handle (its published typings omit `ref`). */
interface WebViewHandle {
  injectJavaScript: (script: string) => void;
}
const MapWebView = WebView as unknown as ComponentType<ComponentProps<typeof WebView> & { ref?: Ref<WebViewHandle> }>;

/** Geographic centre of India, used when there is no pin yet. */
const INDIA_CENTER = { lat: 22.35, lng: 78.67 };
const READY_TIMEOUT_MS = 15000;

/**
 * Full-screen location picker: search an address / landmark / pincode (OpenStreetMap Nominatim,
 * on submit only), drag the pin or tap the map (Leaflet in a WebView), or use the phone's GPS.
 * The pin is reverse-geocoded so the caller can fill empty address fields. If the map cannot load
 * (offline, blocked), search and GPS still work. Pass `radiusKm` to draw a Pandit's service area.
 */
export function MapPicker({
  visible,
  title,
  initial,
  radiusKm = null,
  radiusOptions,
  onRadiusChange,
  onClose,
  onConfirm,
}: {
  visible: boolean;
  title: string;
  initial: { lat: number; lng: number } | null;
  radiusKm?: number | null;
  /** Radius chips shown under the map (km); requires onRadiusChange */
  radiusOptions?: number[];
  onRadiusChange?: (km: number) => void;
  onClose: () => void;
  onConfirm: (result: PinResult) => void;
}) {
  const { t, fmt, locale } = useI18n();
  const insets = useSafeAreaInsets();
  const inputFont = useInputFont();
  const web = useRef<WebViewHandle>(null);
  const [pin, setPin] = useState<{ lat: number; lng: number } | null>(initial);
  const [place, setPlace] = useState<Place | null>(null);
  const [mapState, setMapState] = useState<'loading' | 'ready' | 'failed'>('loading');
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<Place[] | null>(null);
  const [searching, setSearching] = useState(false);
  const [locating, setLocating] = useState(false);
  const [message, setMessage] = useState<{ tone: 'error' | 'warn'; text: string } | null>(null);

  // A fresh page each time the picker opens (centred on the current pin); later moves are injected.
  const [session, setSession] = useState(0);
  useEffect(() => {
    if (!visible) return;
    setSession((s) => s + 1);
    setPin(initial);
    setPlace(null);
    setResults(null);
    setQuery('');
    setMessage(null);
    setMapState('loading');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [visible]);

  const html = useMemo(
    () =>
      leafletHtml({
        lat: (initial ?? INDIA_CENTER).lat,
        lng: (initial ?? INDIA_CENTER).lng,
        zoom: initial ? 16 : 5,
        radiusKm: radiusKm ?? null,
        accent: colors.saffron,
        ring: colors.vermilion,
        bounds: INDIA_BOUNDS,
        label: t.map.mapLabel,
      }),
    // rebuilt only per opening; radius / pin changes are pushed with injectJavaScript
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [session],
  );

  useEffect(() => {
    if (!visible || mapState !== 'loading') return;
    const timer = setTimeout(() => setMapState((s) => (s === 'loading' ? 'failed' : s)), READY_TIMEOUT_MS);
    return () => clearTimeout(timer);
  }, [visible, mapState, session]);

  const push = (p: { lat: number; lng: number }, extra = '') =>
    web.current?.injectJavaScript(`window.yagnikaMap && window.yagnikaMap.set({lat:${p.lat},lng:${p.lng}${extra}});true;`);

  // Live service-area circle.
  useEffect(() => {
    if (mapState !== 'ready' || radiusKm == null || !pin) return;
    push(pin, `,radiusKm:${radiusKm},fit:true`);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [radiusKm, mapState]);

  // Reverse-geocode the pin (debounced; the geocoder itself queues and caches requests).
  useEffect(() => {
    if (!visible || !pin) return;
    let cancelled = false;
    const timer = setTimeout(() => {
      reversePlace(pin.lat, pin.lng, locale)
        .then((p) => {
          if (!cancelled) setPlace(p);
        })
        .catch(() => {
          if (!cancelled) setPlace(null);
        });
    }, 900);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [visible, pin, locale]);

  const movePin = (p: { lat: number; lng: number }, fromMap: boolean) => {
    if (!inIndia(p.lat, p.lng)) {
      setMessage({ tone: 'error', text: t.map.outsideIndia });
      if (fromMap && pin) push(pin);
      return;
    }
    setMessage(null);
    setPin(p);
    setPlace(null);
    if (!fromMap) push(p, ',zoom:17');
  };

  const onMessage = (e: WebViewMessageEvent) => {
    let msg: { type?: string; lat?: number; lng?: number } = {};
    try {
      msg = JSON.parse(e.nativeEvent.data) as typeof msg;
    } catch {
      return;
    }
    if (msg.type === 'ready') setMapState('ready');
    else if (msg.type === 'pin' && typeof msg.lat === 'number' && typeof msg.lng === 'number') {
      haptic.tap();
      movePin({ lat: msg.lat, lng: msg.lng }, true);
    } else if (msg.type === 'tiles-failed' || msg.type === 'error') setMapState('failed');
  };

  const search = async () => {
    const q = query.trim();
    if (!q || searching) return;
    setSearching(true);
    setMessage(null);
    try {
      const found = await searchPlaces(q, locale);
      setResults(found);
    } catch {
      setResults(null);
      setMessage({ tone: 'warn', text: t.map.offline });
    } finally {
      setSearching(false);
    }
  };

  const useMyLocation = async () => {
    setLocating(true);
    setMessage(null);
    try {
      const c = await getDeviceCoords({ precise: true });
      haptic.success();
      movePin(c, false);
    } catch (e) {
      haptic.error();
      setMessage({ tone: 'error', text: e instanceof Error && e.message === 'LOCATION_DENIED' ? t.mapApp.denied : t.mapApp.gpsFailed });
    } finally {
      setLocating(false);
    }
  };

  const confirm = () => {
    if (!pin) {
      setMessage({ tone: 'warn', text: t.mapApp.pinFirst });
      return;
    }
    haptic.success();
    const near = place && Math.abs(place.lat - pin.lat) < 0.0005 && Math.abs(place.lng - pin.lng) < 0.0005 ? place : null;
    onConfirm({ lat: pin.lat, lng: pin.lng, place: near });
  };

  // Links in the map (attribution) open in the browser instead of replacing the map.
  const onShouldStart = (req: { url: string }) => {
    if (req.url.startsWith('about:') || req.url.startsWith('data:') || req.url === OSM_REFERER) return true;
    if (/^https?:/i.test(req.url)) {
      void Linking.openURL(req.url);
      return false;
    }
    return false;
  };

  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onClose} presentationStyle="fullScreen" statusBarTranslucent>
      <View style={{ flex: 1, backgroundColor: colors.parchment, paddingTop: insets.top }}>
        <View className="flex-row items-center px-3 py-2">
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={t.common.close}
            onPress={onClose}
            hitSlop={10}
            style={{ width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.sand }}>
            <X size={20} color={colors.sandalwood} />
          </Pressable>
          <Text numberOfLines={1} className="ml-3 flex-1 font-heading text-lg text-sandalwood">
            {title}
          </Text>
        </View>

        <View className="px-3 pb-2">
          <Text className="mb-1 font-body-semibold text-xs text-sandalwood-soft">{t.map.searchLabel}</Text>
          <View className="flex-row items-center gap-2">
            <View className="h-11 flex-1 flex-row items-center rounded-full border border-line bg-white px-3.5">
              <Search size={16} color={colors.muted} />
              <TextInput
                value={query}
                onChangeText={(v) => {
                  setQuery(v);
                  if (!v) setResults(null);
                }}
                placeholder={t.map.searchPlaceholder}
                placeholderTextColor={colors.muted}
                returnKeyType="search"
                onSubmitEditing={() => void search()}
                style={{ flex: 1, marginLeft: 8, fontFamily: inputFont, fontSize: 14, color: colors.ink }}
              />
            </View>
            <Button title={searching ? t.map.searching : t.map.search} size="sm" block={false} loading={searching} onPress={() => void search()} />
          </View>
        </View>

        <View style={{ flex: 1 }}>
          {mapState !== 'failed' ? (
            <MapWebView
              key={session}
              ref={web}
              source={{ html, baseUrl: OSM_REFERER }}
              originWhitelist={['*']}
              onMessage={onMessage}
              onError={() => setMapState('failed')}
              onShouldStartLoadWithRequest={onShouldStart}
              javaScriptEnabled
              domStorageEnabled
              setSupportMultipleWindows={false}
              style={{ flex: 1, backgroundColor: colors.sand }}
            />
          ) : (
            <View className="flex-1 items-center justify-center bg-sand px-8">
              <MapPin size={34} color={colors.goldDeep} />
              <Text className="mt-2 text-center font-heading text-base text-sandalwood">{t.mapApp.fallbackTitle}</Text>
              <Text className="mt-1 text-center font-body text-[13px] leading-5 text-sandalwood-soft">{t.map.offline}</Text>
            </View>
          )}
          {mapState === 'loading' ? (
            <View pointerEvents="none" style={{ position: 'absolute', top: 12, alignSelf: 'center' }} className="flex-row items-center gap-2 rounded-full bg-white px-3 py-1.5">
              <DiyaSpinner size={14} />
              <Text className="font-body-medium text-xs text-sandalwood">{t.map.loading}</Text>
            </View>
          ) : null}
          {results ? (
            <View style={{ position: 'absolute', left: 12, right: 12, top: 0, maxHeight: '60%' }} className="rounded-2xl border border-line bg-white">
              <ScrollView keyboardShouldPersistTaps="handled">
                {results.length === 0 ? (
                  <Text className="px-4 py-3 font-body text-[13px] text-muted">{t.map.noResults}</Text>
                ) : (
                  results.map((r, i) => (
                    <Pressable
                      key={`${r.lat},${r.lng},${i}`}
                      onPress={() => {
                        haptic.tap();
                        setResults(null);
                        movePin({ lat: r.lat, lng: r.lng }, false);
                        setPlace(r);
                      }}
                      className="flex-row items-start gap-2 px-4 py-3 active:bg-sand"
                      style={{ borderTopWidth: i === 0 ? 0 : 1, borderTopColor: colors.sand }}>
                      <MapPin size={15} color={colors.saffron} style={{ marginTop: 2 }} />
                      <Text numberOfLines={2} className="flex-1 font-body text-[13px] leading-5 text-ink">
                        {r.label}
                      </Text>
                    </Pressable>
                  ))
                )}
              </ScrollView>
            </View>
          ) : null}
        </View>

        <View style={{ paddingBottom: Math.max(insets.bottom, 12) }} className="border-t border-line bg-parchment px-4 pt-3">
          {message ? (
            <Banner tone={message.tone}>
              <BannerText tone={message.tone}>{message.text}</BannerText>
            </Banner>
          ) : null}
          <Text numberOfLines={2} className="mb-2 font-body text-xs leading-[18px] text-sandalwood-soft">
            {place ? fmt(t.map.near, { place: place.label }) : pin ? fmt(t.address.pinned, { lat: pin.lat.toFixed(5), lng: pin.lng.toFixed(5) }) : t.map.hint}
          </Text>
          {radiusOptions && onRadiusChange ? (
            <>
              <Text className="mb-1.5 font-body-semibold text-xs text-sandalwood">{fmt(t.map.radiusLabel, { n: radiusKm ?? 0 })}</Text>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} className="mb-1">
                {radiusOptions.map((r) => (
                  <Chip key={r} label={fmt(t.common.km, { n: r })} selected={radiusKm === r} onPress={() => onRadiusChange(r)} />
                ))}
              </ScrollView>
            </>
          ) : null}
          <View className="flex-row gap-3">
            <View className="flex-1">
              <Button title={t.address.useLocation} icon={LocateFixed} variant="outline" size="sm" loading={locating} onPress={() => void useMyLocation()} />
            </View>
            <View className="flex-1">
              <Button title={t.mapApp.confirm} size="sm" disabled={!pin} onPress={confirm} />
            </View>
          </View>
          {mapState !== 'failed' ? <Text className="mt-2 text-center font-body text-[10px] text-muted">{t.mapApp.attribution}</Text> : null}
        </View>
      </View>
    </Modal>
  );
}
