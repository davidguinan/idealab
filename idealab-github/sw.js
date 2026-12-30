// IdeaLab app: guarda la interfaz para abrir rápido; los datos siempre se piden en vivo.
const CACHE = 'idealab-v162';
const ARCHIVOS = ['./', './index.html', './map.js', './d3.min.js', './manifest.webmanifest', './icon-192.png', './icon-512.png', './jspdf.umd.min.js', './logo-3d.png', './three.min.js', './logo-tex.jpg', './css/app.css', './js/motor-datos.js', './js/calculos.js', './js/mapa-puntos.js', './fonts/KaushanScript.woff2', './js/menu.js', './js/avisos.js', './js/dia.js', './js/usuario.js', './js/resumen.js', './js/vistas.js', './js/analitica.js', './js/informe-pdf.js', './html2canvas.min.js', './js/palabra-dia.js', './js/notas.js', './js/boda.js', './js/revision-datos.js', './js/detalle-avisos.js'];
self.addEventListener('install', (e) => { e.waitUntil(caches.open(CACHE).then((c) => c.addAll(ARCHIVOS))); self.skipWaiting(); });
self.addEventListener('activate', (e) => { e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== CACHE).map((k) => caches.delete(k))))); self.clients.claim(); });
self.addEventListener('fetch', (e) => {
  const u = new URL(e.request.url);
  if (u.origin !== location.origin || e.request.method !== 'GET') return; // datos de Google/Meta: siempre en vivo
  // Siempre la versión más nueva (sin usar la copia vieja del navegador); sin internet, la guardada
  e.respondWith(fetch(e.request, { cache: 'no-cache' }).then((r) => { const c = r.clone(); caches.open(CACHE).then((k) => k.put(e.request, c)); return r; }).catch(() => caches.match(e.request)));
});
