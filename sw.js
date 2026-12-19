/* ── Nyla OS service worker ────────────────────────────────────────
   What makes it installable, and what keeps it working with no signal.
   The app itself is network-first: online you always get the newest
   version, offline you get the last one that loaded. The libraries and
   fonts it pulls from other sites are served from cache and refreshed
   in the background. Firebase sync calls are never cached.

   Bump VERSION when you change the app, so old caches are cleared.
──────────────────────────────────────────────────────────────── */
const VERSION = 'nyla-os-2026-12-18-13';
const APP_SHELL = [
  './nyla-os.html', './agent-uploads.js', './manifest.webmanifest', './pwa.js', './js/energy.jsx', './js/goals.jsx', './js/brief.jsx', './js/memories.jsx', './js/agent-edit.jsx', './js/agent-hub.jsx', './js/agent-prompts.jsx', './js/capture.jsx', './js/nyla-pdf.js', './js/daily.jsx', './js/weekly-review.jsx', './js/smart-add.jsx', './js/smart-parse.js', './js/boot.js', './js/sync-merge.js', './js/tasks-core.js', './js/biz-link-core.js', './js/biz-link.js', './js/biz-link.jsx', './js/safety.js', './js/safety-panel.jsx', './js/people.jsx', './js/patterns.jsx', './js/cosmic-timing.jsx', './js/cosmic-timing-core.js', './js/money-sky-core.js', './js/money-sky-view.js', './js/vault-bridge.js', './js/money-sky.jsx', './js/close-day.jsx', './js/coach-core.js', './js/coach-ai.js', './js/coach-ui.jsx', './js/coach-glow.jsx', './css/coach-glow.css', './js/coach-chat.jsx', './js/coach-dreams.jsx', './js/coach-plan-core.js', './js/coach-plan.jsx', './js/coach-today.jsx', './js/coach-week.jsx', './js/coach-page.jsx', './js/university.jsx', './js/books.jsx', './js/hubs-core.js', './js/hub-ui.jsx', './js/network.jsx', './js/radar.jsx', './js/internship-kit.jsx', './js/studio.jsx', './js/money.jsx', './js/brand-vault.jsx', './js/school.jsx', './js/learning.jsx', './js/wellness.jsx', './js/space.jsx', './js/numerology-data.js', './js/developer-core.js', './js/developer.jsx', './js/dev-redesigns.jsx', './js/quick-links.jsx', './js/look-core.js', './js/notebook-templates.js', './js/notebook-paper.jsx', './css/notebook-paper.css', './js/look-store.js', './js/look-sync-core.js', './js/look-cloud.js', './js/look.jsx', './js/look-drag.jsx', './js/look-settings.jsx', './js/shell.jsx', './js/plan-week.jsx', './js/plan-year.jsx', './css/look.css', './js/coach-glance.jsx', './js/coach-studio-core.js', './js/coach-ideas.jsx', './js/coach-clarity.jsx', './js/coach-decide.jsx',
  './icons/icon-192.png', './icons/icon-512.png', './icons/apple-touch-icon.png',
];
const CDN_HOSTS = ['fonts.googleapis.com', 'fonts.gstatic.com', 'unpkg.com', 'cdnjs.cloudflare.com', 'cdn.jsdelivr.net', 'www.gstatic.com'];

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(VERSION).then(cache => Promise.all(
    APP_SHELL.map(url => cache.add(new Request(url, { cache: 'reload' })).catch(() => {}))
  )).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.filter(k => k !== VERSION).map(k => caches.delete(k)));
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin === self.location.origin) { event.respondWith(networkFirst(req)); return; }
  if (CDN_HOSTS.includes(url.hostname)) event.respondWith(staleWhileRevalidate(req));
  // Everything else (Firestore, Auth): straight to the network.
});

async function networkFirst(req) {
  const cache = await caches.open(VERSION);
  try {
    const res = await fetchWithTimeout(req, 6000);
    if (res && res.ok) cache.put(req, res.clone());
    return res;
  } catch {
    const cached = await cache.match(req, { ignoreSearch: true });
    if (cached) return cached;
    if (req.mode === 'navigate') {
      const shell = await cache.match('./nyla-os.html');
      if (shell) return shell;
    }
    return new Response('You’re offline and this page hasn’t been saved yet.', { status: 503, headers: { 'content-type': 'text/plain; charset=utf-8' } });
  }
}
async function staleWhileRevalidate(req) {
  const cache = await caches.open(VERSION);
  const cached = await cache.match(req);
  const refresh = fetch(req).then(res => { if (res && (res.ok || res.type === 'opaque')) cache.put(req, res.clone()); return res; }).catch(() => null);
  return cached || (await refresh) || new Response('', { status: 504 });
}
function fetchWithTimeout(req, ms) {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error('timeout')), ms);
    fetch(req).then(r => { clearTimeout(timer); resolve(r); }, e => { clearTimeout(timer); reject(e); });
  });
}
