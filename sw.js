// Guarda todos os ficheiros no aparelho. A versão muda sempre que algum ficheiro muda.
const PRE = 'escola-xadrez-', NAME = PRE + 'ca1a03d945';
const FILES = ["./", "app.js", "apple-touch-icon.png", "content.js", "engine.js", "figtree.woff2", "finals.js", "icon-192.png", "icon-512.png", "icon-maskable.png", "index.html", "manifest.webmanifest", "openings2.js", "pieces.js", "puzzles.js", "review.js", "strategy.js", "young-serif.woff2"];
const ENG = 'motor-xadrez-stockfish-19.0.2', ENGF = ['stockfish.js', 'stockfish.wasm'];
const motor = () => caches.open(ENG).then(async c => { for (const f of ENGF) if (!await c.match(f)) await c.add(f); });
self.addEventListener('install', e => e.waitUntil(caches.open(NAME).then(c => c.addAll(FILES.map(f => new Request(f, { cache: 'reload' })))).then(() => motor().catch(() => {}))));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith(PRE) && k !== NAME).map(k => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener('message', e => { if (e.data === 'go') self.skipWaiting(); if (e.data === 'motor') e.waitUntil(motor().catch(() => {})); });
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin) return;
  if (ENGF.some(f => u.pathname.endsWith('/' + f))) { e.respondWith(caches.open(ENG).then(c => c.match(u.pathname)).then(r => r || fetch(e.request))); return; }
  e.respondWith(caches.open(NAME).then(c => c.match(e.request.mode === 'navigate' ? './' : e.request, { ignoreSearch: true })).then(r => r || fetch(e.request)));
});
