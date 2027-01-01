const CACHE = 'sweatbuki-v5';
const ASSETS = ['./', './index.html', './manifest.json'];
const POLICIES = ['./privacy.html', './android-privacy.html']
  .map(path => new URL(path, self.registration.scope).href);

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(cache => cache.addAll([
    ...ASSETS,
    ...POLICIES.map(url => new Request(url, {cache: 'reload'}))
  ])).then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
  // GitHub Pages can share an origin with unrelated service workers.
  e.waitUntil(self.clients.claim());
});

// Refresh a policy online and use its latest canonical copy when offline.
async function policyResponse(request, url) {
  const cache = await caches.open(CACHE);
  try {
    const response = await fetch(request, {cache: 'no-cache'});
    if (response.ok) {
      await cache.put(url, response.clone()).catch(() => {});
      return response;
    }
    return (await cache.match(url)) || response;
  } catch (error) {
    return (await cache.match(url)) || Response.error();
  }
}

self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET') return;
  const url = new URL(e.request.url);
  url.search = '';
  url.hash = '';
  if (e.request.method === 'GET' && POLICIES.includes(url.href)) {
    e.respondWith(policyResponse(e.request, url.href));
    return;
  }
  e.respondWith(
    caches.match(e.request).then(cached => {
      if (cached) return cached;
      return fetch(e.request).then(res => {
        if (res && res.status === 200 && res.type === 'basic') {
          const clone = res.clone();
          caches.open(CACHE).then(c => c.put(e.request, clone));
        }
        return res;
      }).catch(() => cached);
    })
  );
});
