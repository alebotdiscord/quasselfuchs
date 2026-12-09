/* Quasselfuchs – Service Worker: startet sofort aus dem Cache, lädt Updates im Hintergrund */
const VERSION = 'qf-v3';
const AUDIO = 'qf-audio-v1';
const SHELL = ['./', 'index.html', 'style.css', 'manifest.webmanifest', 'js/config.js', 'js/content.js', 'js/art.js', 'js/app.js',
  'icons/icon.svg', 'icons/icon-192.png', 'icons/icon-512.png', 'icons/apple-touch-icon.png'];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(VERSION).then(c => c.addAll(SHELL)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k !== VERSION && k !== AUDIO).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', (e) => {
  const req = e.request; if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin === location.origin) {
    // Sprachaufnahmen: einmal laden, dann für immer aus dem Cache
    if (url.pathname.includes('/audio/') && url.pathname.endsWith('.mp3')) {
      e.respondWith(caches.open(AUDIO).then(c => c.match(req).then(r => r || fetch(req).then(res => { if (res.ok) c.put(req, res.clone()); return res; }))));
      return;
    }
    // Liste der Aufnahmen: immer frisch, offline aus dem Cache
    if (url.pathname.endsWith('/audio/index.json')) {
      e.respondWith(fetch(req).then(res => { const cp = res.clone(); caches.open(VERSION).then(c => c.put(req, cp)); return res; }).catch(() => caches.match(req)));
      return;
    }
    // App-Dateien: sofort aus dem Cache, im Hintergrund aktualisieren
    e.respondWith(caches.open(VERSION).then(c => c.match(req, { ignoreSearch: true }).then(cached => {
      const net = fetch(req).then(res => { if (res.ok) c.put(req, res.clone()); return res; }).catch(() => cached || c.match('index.html'));
      return cached || net;
    })));
    return;
  }
  if (url.hostname === 'cdn.jsdelivr.net') {
    e.respondWith(caches.match(req).then(r => r || fetch(req).then(res => { const cp = res.clone(); caches.open(VERSION).then(c => c.put(req, cp)); return res; })));
  }
});
