// Service Worker: Push-Benachrichtigungen anzeigen und beim Antippen die Seite öffnen
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', e => e.waitUntil(self.clients.claim()));
self.addEventListener('push', e => {
  let m = {};
  try { m = e.data ? e.data.json() : {} } catch { m = { body: e.data && e.data.text() } }
  e.waitUntil(self.registration.showNotification(m.title || 'LAN-Party', {
    body: m.body || '', tag: m.tag, renotify: !!m.tag, icon: '/icon-192.png', badge: '/badge-96.png',
    vibrate: [200, 100, 200], timestamp: Date.now(), data: { url: m.url || '/' }
  }));
});
self.addEventListener('notificationclick', e => {
  e.notification.close();
  const url = new URL((e.notification.data && e.notification.data.url) || '/', self.location.origin).href;
  e.waitUntil((async () => {
    const cs = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    for (const c of cs) if (new URL(c.url).origin === self.location.origin) { try { await c.navigate(url) } catch {} return c.focus() }
    return self.clients.openWindow(url);
  })());
});
self.addEventListener('pushsubscriptionchange', e => {
  e.waitUntil((async () => {
    const k = await (await fetch('/api/push/key')).json();
    const s = await self.registration.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: k.key });
    const old = e.oldSubscription && e.oldSubscription.endpoint;
    await fetch('/api/push/sub', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ sub: s.toJSON(), old }) });
  })());
});
