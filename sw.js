// Große Dateien (Modelle, Bibliotheken) lokal behalten; App-Dateien vom Gerät, im Hintergrund aktualisiert
const BIG = 'ep-big-v1', APP = 'ep-app-v2';
self.addEventListener('install', e => self.skipWaiting());
self.addEventListener('activate', e => e.waitUntil(caches.delete('ep-app-v1').then(() => self.clients.claim())));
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
  // Seite, Code und Daten (Dez. 2026): sofort die gespeicherte Fassung vom Gerät, kein Warten aufs Netz.
  // Beim Öffnen holt der Hintergrund alle App-Dateien neu (fast immer nur „unverändert“ vom Server) und tauscht sie
  // erst aus, wenn alle da sind, damit nie alte und neue Dateien gemischt werden. Neues gilt ab dem nächsten Öffnen.
  const nav = e.request.mode === 'navigate', home = new URL('./', self.registration.scope).href;
  e.respondWith(caches.open(APP).then(async c => {
    const hit = nav ? await c.match(home) : await c.match(e.request);
    if (hit) { if (nav) e.waitUntil(refresh()); return hit; }
    const r = await fetch(e.request, { cache: 'no-cache' });
    if (r.ok && r.type === 'basic') c.put(nav ? home : e.request, r.clone());
    return r;
  }));
});
let refreshing = null;
// App kommt wieder nach vorne (ohne neu geöffnet zu werden): auch dann nach einer neuen Fassung sehen
self.addEventListener('message', e => { if (e.data && e.data.type === 'check') e.waitUntil(refresh()); });
const stamp = r => r && (r.headers.get('etag') || r.headers.get('last-modified'));
function refresh() { return refreshing || (refreshing = refreshAll().finally(() => { refreshing = null; })); }
async function refreshAll() {
  const c = await caches.open(APP), keys = await c.keys();
  let got;
  try {
    got = await Promise.all(keys.map(async k => {
      const r = await fetch(k.url, { cache: 'no-cache' });
      if (!r.ok || r.type !== 'basic') throw new Error('net');
      const a = stamp(await c.match(k)), b = stamp(r);
      return [k, r, !a || !b || a !== b];
    }));
  } catch (err) { return; }
  if (!got.some(x => x[2])) return;
  await Promise.all(got.map(([k, r]) => c.put(k, r)));
  (await self.clients.matchAll({ type: 'window' })).forEach(w => w.postMessage({ type: 'updated' }));
}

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
