const CACHE_PREFIX = 'chest-priority-log-v';
// ponytail: shortcut: bump the version on shell changes, generate the precache list if the app adds a build step.
const CACHE = CACHE_PREFIX + '16';
const INDEX = '/index.html';
const APP_SHELL = [
  INDEX,
  '/styles.css',
  '/frontend/app.mjs',
  '/frontend/body-map.mjs',
  '/frontend/calculations.mjs',
  '/frontend/history.mjs',
  '/frontend/html.mjs',
  '/frontend/logbook.mjs',
  '/frontend/program-editor.mjs',
  '/frontend/program.mjs',
  '/frontend/progress.mjs',
  '/frontend/workouts.mjs',
  '/manifest.webmanifest',
  '/icon-192.svg',
  '/icon-512.svg'
];

self.addEventListener('install', event => {
  event.waitUntil(caches.open(CACHE).then(cache => cache.addAll(
    APP_SHELL.map(path => new Request(path, { cache: 'reload' }))
  )));
});

self.addEventListener('activate', event => {
  event.waitUntil(caches.keys().then(keys => Promise.all(
    keys.filter(key => key.startsWith(CACHE_PREFIX) && key !== CACHE).map(key => caches.delete(key))
  )));
});

self.addEventListener('fetch', event => {
  const { request } = event;
  const { origin, pathname } = new URL(request.url);
  if (request.method !== 'GET' || origin !== self.location.origin || pathname.startsWith('/api/')) return;

  const shellPath = request.mode === 'navigate' && pathname === '/' ? INDEX : pathname;
  if (!APP_SHELL.includes(shellPath)) return;
  // Keep a document and its imports on the active version until the next worker can activate.
  event.respondWith(caches.open(CACHE).then(cache => cache.match(shellPath))
    .then(response => response || fetch(request)));
});
