/**
 * Service Worker de TuAsesorCM (PWA + Network-First con Fallback Offline Seguro v23).
 * Regla de privacidad: JAMÁS cachear /api/*, tokens Auth ni respuestas de Firestore con datos de usuario.
 * Estrategia Network-First: garantiza que cada despliegue en Hosting se vea al instante sin quedar atrapado en caché viejo.
 */
const CACHE_NAME = 'tuasesor-shell-v23';
const SHELL_ASSETS = [
  '/',
  '/index.html',
  '/styles/main.css',
  '/config.js',
  '/manifest.webmanifest',
  '/assets/icon.svg',
  '/assets/hero-editorial.webp',
  '/assets/app-icon.webp',
  '/src/app.js',
  '/src/core/dom.js',
  '/src/core/charts.js',
  '/src/core/formA11y.js',
  '/src/core/guardrails.js',
  '/src/core/tabs.js',
  '/src/core/cryptoVault.js',
  '/src/services/firebaseClient.js',
  '/src/services/api.js',
  '/src/widgets/dashboardWidgets.js',
  '/src/features/views.js',
  '/src/features/publicDashboard.js',
  '/src/features/advisorEvaluator.js',
  '/src/features/hvAnalyzer.js',
  '/src/features/promoCourses2027.js',
  '/src/features/training.js',
  '/src/features/simulator.js',
  '/src/features/promoSimulator.js',
  '/src/features/embeddingProjector.js',
  '/src/features/storePayments.js',
  '/src/features/postulationsEngine.js',
  '/src/features/habitNotifier.js',
  '/src/features/socialNetwork.js',
  '/src/features/wellnessCoach.js',
  '/src/features/adminCenter.js',
  '/src/features/courses.js',
  '/src/features/chatbot.js',
  '/src/features/consent.js',
  '/data/training-catalog.json',
  '/data/promo-simulators.json',
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(SHELL_ASSETS)).then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;
  if (url.hostname === '127.0.0.1' || url.hostname === 'localhost') return;
  if (url.pathname.startsWith('/api/') || url.pathname.startsWith('/material-local/')) return;

  event.respondWith(
    fetch(request)
      .then((resp) => {
        if (resp && resp.ok && resp.type === 'basic') {
          const copy = resp.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(request, copy));
        }
        return resp;
      })
      .catch(() => caches.match(request))
  );
});
