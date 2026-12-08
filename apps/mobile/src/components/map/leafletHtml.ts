/**
 * The page hosted in MapPicker's WebView: Leaflet + OpenStreetMap tiles (free, no API key, works in
 * Expo Go). Pure string building with no imports so it can also be opened in a desktop browser for
 * testing (D:\tmp\mobile\map-test).
 *
 * Messages
 *   page → app : {type:'ready'} · {type:'pin', lat, lng} (drag end / tap) · {type:'tiles-failed'} · {type:'error', message}
 *   app → page : window.yagnikaMap.set({lat, lng, zoom?, radiusKm?}) via injectJavaScript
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
