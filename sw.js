/* Quaderno — service worker: l'app si apre anche senza rete.
   - la pagina (index.html): prima la rete, se manca la copia salvata (così gli aggiornamenti arrivano subito)
   - librerie e caratteri (unpkg, gstatic, Google Fonts) e icone: prima la copia salvata, la rete solo la prima volta
   I dati NON passano di qui: li gestisce l'app (copia sul dispositivo + coda delle modifiche). */
const CACHE = 'quaderno-v1';
const LIBRERIE = [
  'https://www.gstatic.com/firebasejs/10.12.2/firebase-app-compat.js',
  'https://www.gstatic.com/firebasejs/10.12.2/firebase-auth-compat.js',
  'https://www.gstatic.com/firebasejs/10.12.2/firebase-database-compat.js',
  'https://unpkg.com/react@18.3.1/umd/react.production.min.js',
  'https://unpkg.com/react-dom@18.3.1/umd/react-dom.production.min.js',
  'https://unpkg.com/@babel/standalone@7.26.4/babel.min.js'
];
self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => Promise.all(
    ['./', './index.html', ...LIBRERIE].map(u => fetch(u, {mode: u.startsWith('http') ? 'cors' : 'same-origin'}).then(r => { if(r.ok) return c.put(u, r); }).catch(()=>{}))
  )).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
const STATICI = /^https:\/\/(unpkg\.com|www\.gstatic\.com\/firebasejs|fonts\.googleapis\.com|fonts\.gstatic\.com)\//;
self.addEventListener('fetch', e => {
  const req = e.request;
  if(req.method !== 'GET') return;
  const url = new URL(req.url);
  // la pagina dell'app: rete prima, copia se offline
  if(req.mode === 'navigate' || (url.origin === location.origin && /\/(index\.html)?$/.test(url.pathname) && !url.search.includes('nocache'))){
    e.respondWith(fetch(req).then(r => {
      if(r.ok){ const cp = r.clone(); caches.open(CACHE).then(c => c.put('./index.html', cp)); }
      return r;
    }).catch(() => caches.match('./index.html').then(r => r || caches.match('./'))));
    return;
  }
  // librerie, caratteri, icone dell'app: copia prima
  if(STATICI.test(req.url) || (url.origin === location.origin && /\.(png|webmanifest|svg|ico)$/.test(url.pathname))){
    e.respondWith(caches.match(req).then(hit => hit || fetch(req).then(r => {
      if(r && (r.ok || r.type === 'opaque')){ const cp = r.clone(); caches.open(CACHE).then(c => c.put(req, cp)); }
      return r;
    })));
  }
});
