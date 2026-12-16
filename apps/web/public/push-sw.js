/* Yagnika push service worker: shows Firebase Cloud Messaging web pushes and opens their link. */
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (event) => event.waitUntil(self.clients.claim()));

self.addEventListener('push', (event) => {
  let payload = {};
  try {
    payload = event.data ? event.data.json() : {};
  } catch (e) {
    payload = { notification: { title: 'Yagnika', body: event.data ? event.data.text() : '' } };
  }
  const n = payload.notification || {};
  const data = payload.data || {};
  const link = data.link || (payload.fcmOptions && payload.fcmOptions.link) || n.click_action || '/';
  event.waitUntil(
    self.registration.showNotification(n.title || 'Yagnika', {
      body: n.body || '',
      icon: n.icon || '/icon-192.png',
      badge: '/badge-72.png',
      tag: n.tag || data.tag || undefined,
      data: { link },
    }),
  );
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const link = (event.notification.data && event.notification.data.link) || '/';
  const target = new URL(link, self.location.origin).href;
  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((list) => {
      for (const c of list) {
        if (c.url === target && 'focus' in c) return c.focus();
      }
      return self.clients.openWindow(target);
    }),
  );
});
