// Große Dateien (Modelle, Bibliotheken) lokal behalten; App-Dateien immer frisch vom Server holen
const BIG = 'ep-big-v1', APP = 'ep-app-v1';
self.addEventListener('install', e => self.skipWaiting());
self.addEventListener('activate', e => e.waitUntil(self.clients.claim()));
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (u.origin !== location.origin || e.request.method !== 'GET') return;
  if (/\/(models|ort|lib|lang)\//.test(u.pathname)) {
    e.respondWith(caches.open(BIG).then(async c => {
      const hit = await c.match(e.request); if (hit) return hit;
      const r = await fetch(e.request); if (r.ok) c.put(e.request, r.clone()); return r;
    }));
    return;
  }
  // Seite, Code und Daten: frisch vom Server, damit Updates sofort ankommen. Braucht das Netz zu lange
  // (Bahn, schwaches Netz), kommt sofort die zuletzt geladene Fassung vom Gerät; die neue wird im Hintergrund gespeichert.
  const net = fetch(e.request, { cache: 'no-cache' }).then(r => { if (r.ok && r.type === 'basic') { const c = r.clone(); caches.open(APP).then(x => x.put(e.request, c)); } return r; });
  e.waitUntil(net.catch(() => { }));
  e.respondWith(new Promise(done => {
    let over = false; const fin = r => { if (!over && r) { over = true; done(r); } };
    const slow = setTimeout(() => caches.match(e.request).then(fin), 1200);
    net.then(r => { clearTimeout(slow); fin(r); }, () => { clearTimeout(slow); caches.match(e.request).then(r => fin(r || Response.error())); });
  }));
});

// Mitteilungen (Erinnerungen und Anstupser), kommen von der Supabase-Funktion "push"
self.addEventListener('push', e => {
  let d = {}; try { d = e.data ? e.data.json() : {}; } catch (_) { d = { title: e.data && e.data.text() }; }
  e.waitUntil(self.registration.showNotification(d.title || 'Essensplan', { body: d.body || '', tag: d.tag || undefined, icon: 'icons/icon-192.png', badge: 'icons/icon-192.png', data: { url: d.url || './' } }));
});
self.addEventListener('notificationclick', e => {
  e.notification.close();
  const url = new URL((e.notification.data && e.notification.data.url) || './', self.registration.scope).href;
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(cs => {
    const c = cs[0];
    if (c) { c.postMessage({ type: 'open', url }); return c.focus(); }
    return self.clients.openWindow(url);
  }));
});
