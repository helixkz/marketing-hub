// Сервис-воркер хаба: даёт установку как приложение и быстрый старт.
// Данные (база Supabase) никогда не кэшируются — только оболочка сайта и картинки.
const VER = 'hub-v5';
const SHELL = ['./', './index.html', './manifest.webmanifest', './img/pwa/icon-192.png'];

self.addEventListener('install', e => { e.waitUntil(caches.open(VER).then(c => c.addAll(SHELL)).catch(() => {})); self.skipWaiting(); });
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== VER).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});

self.addEventListener('fetch', e => {
  const r = e.request;
  if (r.method !== 'GET') return;
  const u = new URL(r.url);
  if (u.origin !== location.origin) return;                // Supabase, шрифты и т.п. — напрямую
  if (u.pathname.endsWith('/config.js')) return;           // ключи всегда свежие
  const isPage = r.mode === 'navigate' || u.pathname.endsWith('/index.html');
  if (isPage) {                                            // страница: сначала сеть, без сети — копия
    e.respondWith(fetch(r).then(res => { if (res.ok) { const cp = res.clone(); caches.open(VER).then(c => c.put(r, cp)); } return res; }).catch(() => caches.match(r).then(m => m || caches.match('./index.html'))));
    return;
  }
  // картинки: сразу из копии, а свежая версия тихо подгружается к следующему разу
  e.respondWith(caches.match(r).then(m => {
    const net = fetch(r).then(res => { if (res.ok) { const cp = res.clone(); caches.open(VER).then(c => c.put(r, cp)); } return res; });
    if (m) { net.catch(() => {}); return m; }
    return net;
  }));
});
