/* Osho Gym Guide service worker.
 * Bump VERSION on every release: the browser sees a changed sw.js, installs the
 * new cache in the background, and the app shows an "Update" banner. */
const VERSION = '2.6.0';
const CACHE = `osho-gym-${VERSION}`;
/* The 3D models are large and rarely change, so they live in their own cache that
 * survives app updates. The page fills it (js/guide3d.js). Same name in both files. */
const MODELS = 'osho3d-1';
const ASSETS = [
  './',
  './index.html',
  './css/styles.css',
  './js/data.js',
  './js/clips.js',
  './js/guide3d.js',
  './js/player3d.js',
  './models/LICENSES.txt',
  './js/app.js',
  './manifest.json',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './icons/icon-maskable-512.png',
  './icons/apple-touch-icon.png',
  // Form demonstration videos (offline playback)
  './videos/pp-bridge.mp4',
  './videos/pp-squat.mp4'
];

/* <video> (especially iPhone Safari) asks for byte ranges. The Cache API stores
 * whole files, so build a 206 Partial Content reply from the cached copy. */
async function rangeResponse(req, cached) {
  const m = /^bytes=(\d*)-(\d*)$/.exec(req.headers.get('range') || '');
  if (!m || (m[1] === '' && m[2] === '')) return cached;
  const buf = await cached.arrayBuffer();
  const size = buf.byteLength;
  let start, end;
  if (m[1] === '') { // suffix range: last N bytes
    start = Math.max(0, size - Number(m[2])); end = size - 1;
  } else {
    start = Number(m[1]); end = m[2] === '' ? size - 1 : Math.min(Number(m[2]), size - 1);
  }
  if (start >= size || start > end) {
    return new Response(null, { status: 416, headers: { 'Content-Range': `bytes */${size}` } });
  }
  const body = buf.slice(start, end + 1);
  return new Response(body, {
    status: 206,
    statusText: 'Partial Content',
    headers: {
      'Content-Type': cached.headers.get('Content-Type') || 'video/mp4',
      'Content-Length': String(body.byteLength),
      'Content-Range': `bytes ${start}-${end}/${size}`,
      'Accept-Ranges': 'bytes'
    }
  });
}

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(CACHE).then((cache) => cache.addAll(ASSETS)));
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => (k.startsWith('osho-gym') && k !== CACHE) || (k.startsWith('osho3d') && k !== MODELS)).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('message', (event) => {
  if (event.data && event.data.type === 'SKIP_WAITING') self.skipWaiting();
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== self.location.origin) return;

  // Page loads: serve the cached app shell so it opens instantly offline.
  if (req.mode === 'navigate') {
    event.respondWith(
      caches.match('./index.html').then((cached) => cached || fetch(req))
    );
    return;
  }

  // Everything else: cache first, then network (and keep a copy).
  event.respondWith(
    caches.match(req, { ignoreSearch: true }).then((cached) => {
      if (cached) return req.headers.has('range') ? rangeResponse(req, cached) : cached;
      return fetch(req).then((res) => {
        if (res.ok && res.type === 'basic') {
          const copy = res.clone();
          const name = /\/models\/.+\.(bin|json|jpg)$/.test(new URL(req.url).pathname) ? MODELS : CACHE;
          caches.open(name).then((c) => c.put(req, copy));
        }
        return res;
      });
    })
  );
});
