// NARAKU DROP Service Worker
// CACHE名は本体のVERSIONと揃える（版を上げたらここも上げること）
const CACHE = 'naraku-drop-v0.30';
const ASSETS = [
  './',
  './index.html',
  './fonts.css',
  './manifest.json',
  './fonts/orbitron-var.woff2',
  './fonts/mplus-rounded-500.woff2',
  './fonts/mplus-rounded-800.woff2',
  './fonts/zen-old-mincho-700.woff2',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './icons/icon-maskable-512.png',
  './icons/apple-touch-icon.png',
  './icons/favicon-32.png'
];
self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(ASSETS)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', (e) => {
  // 新版では古いキャッシュをすべて削除する
  e.waitUntil(
    caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});
self.addEventListener('fetch', (e) => {
  // POST（不具合報告の送信など）はキャッシュ対象外
  if (e.request.method !== 'GET') return;
  const url = new URL(e.request.url);
  // 他オリジン（script.google.com など）はキャッシュ対象外
  if (url.origin !== self.location.origin) return;
  const isPage = e.request.mode === 'navigate' || url.pathname.endsWith('/') || url.pathname.endsWith('/index.html');
  if (isPage) {
    // index.html はネットワーク優先（新版をすぐ反映）。オフライン時のみキャッシュを使う
    e.respondWith(
      fetch(e.request).then((res) => {
        const copy = res.clone();
        caches.open(CACHE).then((c) => c.put('./index.html', copy));
        return res;
      }).catch(() => caches.match('./index.html'))
    );
    return;
  }
  // それ以外の同一オリジン資産はキャッシュ優先
  e.respondWith(
    caches.match(e.request, {ignoreSearch: true}).then((hit) => {
      if (hit) return hit;
      return fetch(e.request).then((res) => {
        const copy = res.clone();
        caches.open(CACHE).then((c) => c.put(e.request, copy));
        return res;
      });
    })
  );
});
