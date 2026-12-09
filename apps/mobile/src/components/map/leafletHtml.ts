/**
 * The page hosted in MapPicker's WebView: Leaflet + OpenStreetMap tiles (free, no API key, works in
 * Expo Go). Pure string building with no imports so it can also be opened in a desktop browser for
 * testing (D:\tmp\mobile\map-test).
 *
 * Messages
 *   page → app : {type:'ready'} · {type:'pin', lat, lng} (drag end / tap) · {type:'tiles-failed'} · {type:'error', message}
 *   app → page : window.yagnikaMap.set({lat, lng, zoom?, radiusKm?}) via injectJavaScript (pick mode)
 *                WebView.postMessage('{"type":"track","lat":…,"lng":…,"accuracy":…}') (track mode;
 *                also callable as window.yagnikaMap.track(p) in a desktop browser)
 */
export interface LeafletPageOptions {
  lat: number;
  lng: number;
  zoom: number;
  /** Draws the Pandit's service area around the pin (km); null = none */
  radiusKm: number | null;
  /** Accent colour for the pin / circle */
  accent: string;
  /** Pin outline colour */
  ring: string;
  /** India bounding box the map is limited to */
  bounds: { south: number; north: number; west: number; east: number };
  /** Accessible label for the map */
  label: string;
  /**
   * 'pick' (default): one draggable pin. 'track': a fixed home pin (lat/lng) plus a moving Pandit
   * marker, a dashed line between them, updated by messages without reloading the page.
   */
  mode?: 'pick' | 'track';
  /** track mode: tooltip labels */
  homeLabel?: string;
  panditLabel?: string;
  /** track mode: the first Pandit point, if already known */
  point?: { lat: number; lng: number; accuracy?: number | null } | null;
}

const LEAFLET = 'https://unpkg.com/leaflet@1.9.4/dist';

export function leafletHtml(o: LeafletPageOptions): string {
  const init = JSON.stringify(o);
  return `<!doctype html>
<html><head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, maximum-scale=1, user-scalable=no">
<link rel="stylesheet" href="${LEAFLET}/leaflet.css" integrity="sha256-p4NxAoJBhIIN+hmNHrzRCf9tD/miZyoHS5obTRR9BMY=" crossorigin="">
<style>
  html, body, #map { margin: 0; padding: 0; width: 100%; height: 100%; background: #FEF3C7; }
  .leaflet-control-attribution { font: 10px/1.4 -apple-system, Roboto, sans-serif; }
  .pin { position: relative; width: 34px; height: 46px; }
  .pin svg { position: absolute; left: 0; top: 0; filter: drop-shadow(0 2px 3px rgba(69,26,3,.35)); }
  .pandit { position: relative; width: 40px; height: 40px; }
  .pandit .dot { position: absolute; left: 8px; top: 8px; width: 24px; height: 24px; border-radius: 12px; background: ${o.ring}; color: #FFFBEB;
    border: 3px solid #FFFBEB; box-shadow: 0 2px 6px rgba(69,26,3,.45); font: 700 13px/18px sans-serif; text-align: center; box-sizing: border-box; }
  .pandit .pulse { position: absolute; left: 0; top: 0; width: 40px; height: 40px; border-radius: 20px; background: ${o.accent}; opacity: .35;
    animation: pulse 1.8s ease-out infinite; }
  @keyframes pulse { 0% { transform: scale(.45); opacity: .55; } 100% { transform: scale(1.25); opacity: 0; } }
  .pandit-tip { font: 600 11px/1.3 -apple-system, Roboto, sans-serif; color: #451A03; }
</style>
</head><body>
<div id="map" role="application"></div>
<script src="${LEAFLET}/leaflet.js" integrity="sha256-20nQCchB9co0qIjJZRGuk2/Z9VM+kNiyxNV1lvTlZBo=" crossorigin=""></script>
<script>
(function () {
  var O = ${init};
  function send(msg) {
    var s = JSON.stringify(msg);
    if (window.ReactNativeWebView && window.ReactNativeWebView.postMessage) window.ReactNativeWebView.postMessage(s);
    else if (window.console) console.log('[map]', s);
  }
  window.onerror = function (m) { send({ type: 'error', message: String(m) }); };
  if (typeof L === 'undefined') { send({ type: 'error', message: 'leaflet-unavailable' }); return; }

  document.getElementById('map').setAttribute('aria-label', O.label);
  var india = L.latLngBounds([O.bounds.south, O.bounds.west], [O.bounds.north, O.bounds.east]);
  var map = L.map('map', { zoomControl: true, attributionControl: true, maxBounds: india.pad(0.15), maxBoundsViscosity: 0.8, minZoom: 4 })
    .setView([O.lat, O.lng], O.zoom);
  map.attributionControl.setPrefix('<a href="https://leafletjs.com">Leaflet</a>');

  var tileErrors = 0, tileLoads = 0, reported = false;
  L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
    maxZoom: 19,
    attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
  })
    .on('tileload', function () { tileLoads++; })
    .on('tileerror', function () {
      tileErrors++;
      if (!reported && tileLoads === 0 && tileErrors >= 6) { reported = true; send({ type: 'tiles-failed' }); }
    })
    .addTo(map);

  var icon = L.divIcon({
    className: '',
    iconSize: [34, 46],
    iconAnchor: [17, 44],
    html: '<div class="pin"><svg width="34" height="46" viewBox="0 0 34 46"><path d="M17 45C17 45 32 27.5 32 16.5A15 15 0 0 0 2 16.5C2 27.5 17 45 17 45Z" fill="' + O.accent + '" stroke="' + O.ring + '" stroke-width="2.5"/><circle cx="17" cy="16.5" r="6" fill="#FFFBEB"/></svg></div>'
  });

  if (O.mode === 'track') {
    // Home (the devotee's pin) stays put; the Pandit marker moves with each message.
    var home = L.latLng(O.lat, O.lng);
    L.marker(home, { icon: icon, keyboard: false, title: O.homeLabel || '' }).addTo(map)
      .bindTooltip(O.homeLabel || '', { direction: 'top', offset: [0, -40] });
    var panditIcon = L.divIcon({
      className: '',
      iconSize: [40, 40],
      iconAnchor: [20, 20],
      html: '<div class="pandit"><span class="pulse"></span><span class="dot">ॐ</span></div>'
    });
    var pandit = null, accuracy = null, line = null, userMoved = false, fitted = false;
    // Once the devotee pans the map themselves, stop re-fitting on every update.
    map.on('dragstart', function () { userMoved = true; });
    function track(p) {
      if (!p || typeof p.lat !== 'number' || typeof p.lng !== 'number') return;
      var ll = L.latLng(p.lat, p.lng);
      if (!pandit) {
        pandit = L.marker(ll, { icon: panditIcon, keyboard: false, title: O.panditLabel || '', zIndexOffset: 1000 }).addTo(map)
          .bindTooltip(O.panditLabel || '', { direction: 'top', offset: [0, -18], permanent: true, className: 'pandit-tip' });
        line = L.polyline([ll, home], { color: O.ring, weight: 3, opacity: 0.75, dashArray: '6 8', interactive: false }).addTo(map);
      } else {
        pandit.setLatLng(ll);
        line.setLatLngs([ll, home]);
      }
      if (p.accuracy && p.accuracy > 0) {
        if (!accuracy) accuracy = L.circle(ll, { radius: p.accuracy, color: O.accent, weight: 1, fillOpacity: 0.1, interactive: false }).addTo(map);
        else { accuracy.setLatLng(ll); accuracy.setRadius(p.accuracy); }
      }
      if (!userMoved || !fitted) {
        map.fitBounds(L.latLngBounds([ll, home]), { padding: [48, 48], maxZoom: 17, animate: fitted });
        fitted = true;
      }
      send({ type: 'tracked' });
    }
    function onMessage(e) {
      try {
        var m = typeof e.data === 'string' ? JSON.parse(e.data) : e.data;
        if (m && m.type === 'track') track(m);
        else if (m && m.type === 'recenter') { userMoved = false; if (pandit) map.fitBounds(L.latLngBounds([pandit.getLatLng(), home]), { padding: [48, 48], maxZoom: 17 }); }
      } catch (err) { /* not for us */ }
    }
    // react-native-webview delivers postMessage on window (iOS) or document (Android).
    window.addEventListener('message', onMessage);
    document.addEventListener('message', onMessage);
    window.yagnikaMap = { track: track };
    if (O.point) track(O.point);
    else map.setView(home, 15);
    send({ type: 'ready' });
    return;
  }

  var marker = L.marker([O.lat, O.lng], { draggable: true, autoPan: true, icon: icon, keyboard: true, title: O.label }).addTo(map);
  var circle = null;

  function drawCircle(km) {
    if (circle) { map.removeLayer(circle); circle = null; }
    if (km && km > 0) {
      circle = L.circle(marker.getLatLng(), { radius: km * 1000, color: O.accent, weight: 2, fillColor: O.accent, fillOpacity: 0.12, interactive: false }).addTo(map);
    }
  }
  function moved(latlng) {
    if (circle) circle.setLatLng(latlng);
    send({ type: 'pin', lat: latlng.lat, lng: latlng.lng });
  }
  marker.on('drag', function () { if (circle) circle.setLatLng(marker.getLatLng()); });
  marker.on('dragend', function () { moved(marker.getLatLng()); });
  map.on('click', function (e) { marker.setLatLng(e.latlng); moved(e.latlng); });

  drawCircle(O.radiusKm);
  if (circle && O.radiusKm > 3) map.fitBounds(circle.getBounds(), { padding: [16, 16] });

  window.yagnikaMap = {
    set: function (p) {
      var ll = L.latLng(p.lat, p.lng);
      marker.setLatLng(ll);
      if (p.radiusKm !== undefined) drawCircle(p.radiusKm);
      else if (circle) circle.setLatLng(ll);
      if (circle && p.fit) map.fitBounds(circle.getBounds(), { padding: [16, 16] });
      else map.setView(ll, p.zoom || Math.max(map.getZoom(), 16));
    }
  };
  send({ type: 'ready' });
})();
</script>
</body></html>`;
}
