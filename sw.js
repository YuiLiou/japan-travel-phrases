// 離線支援。頁面優先用網路版本，斷線或連線太慢時改用快取，所以更新內容不必改版號。
// 只有調整 ASSETS 清單或快取方式時，才需要更改 CACHE 的版號。
const PREFIX = 'japan-travel-phrases:';
const CACHE = PREFIX + 'v3';
const ASSETS = ['./', 'manifest.webmanifest', 'icon-192.png', 'icon-512.png'];
const FONT_HOSTS = ['fonts.googleapis.com', 'fonts.gstatic.com'];
const NETWORK_TIMEOUT_MS = 3000;

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE)
      .then((cache) => cache.addAll(ASSETS.map((url) => new Request(url, { cache: 'reload' }))))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  // 同一帳號的 GitHub Pages 網站共用快取空間，只能清除自己的舊版本
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(
        keys.filter((key) => key.startsWith(PREFIX) && key !== CACHE).map((key) => caches.delete(key))
      ))
      .then(() => self.clients.claim())
  );
});

async function loadPage(event) {
  const cache = await caches.open(CACHE);
  const scope = new URL(self.registration.scope).pathname;
  const { pathname } = new URL(event.request.url);
  const isHome = pathname === scope || pathname === scope + 'index.html';

  const network = fetch(event.request).then(async (response) => {
    if (isHome && response.ok) await cache.put('./', response.clone());
    return response;
  });
  event.waitUntil(network.catch(() => {}));

  const timeout = new Promise((resolve) => setTimeout(resolve, NETWORK_TIMEOUT_MS));
  const response = await Promise.race([network.catch(() => null), timeout]);
  return response || (await cache.match('./')) || network;
}

async function loadAsset(event) {
  const cache = await caches.open(CACHE);
  const cached = await cache.match(event.request);
  const network = fetch(event.request).then(async (response) => {
    if (response.ok) await cache.put(event.request, response.clone());
    return response;
  });
  if (!cached) return network;
  event.waitUntil(network.catch(() => {}));
  return cached;
}

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);
  if (request.mode === 'navigate') {
    event.respondWith(loadPage(event));
  } else if (url.origin === self.location.origin || FONT_HOSTS.includes(url.hostname)) {
    event.respondWith(loadAsset(event));
  }
});
