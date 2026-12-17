/**
 * Cargador resiliente de Firebase Web Modular SDK v11 (Auth + Firestore).
 * Regla CISO: Si Firebase no está configurado o falla el CDN, muestra estado seguro;
 * JAMÁS cae a modo demo sin contraseña.
 * En pruebas locales (127.0.0.1 / localhost con scripts/dev_server.mjs y .local-dev/users.json),
 * utiliza el adaptador local Zero-Trust con verificación scrypt salvo que se indique ?cloud=1.
 */
import { CFG } from '../../config.js';

let cachedRuntime = null;

export function isFirebaseConfigured() {
  const f = CFG?.firebase || {};
  return Boolean(
    f.apiKey &&
      !String(f.apiKey).startsWith('REEMPLAZAR') &&
      f.projectId &&
      f.authDomain &&
      f.appId
  );
}

export async function loadFirebaseRuntime() {
  if (cachedRuntime) return cachedRuntime;

  const isLocalHost =
    typeof window !== 'undefined' &&
    (window.location.hostname === '127.0.0.1' || window.location.hostname === 'localhost');

  // 1. Backend de pruebas automatizadas inyectado (solo localhost)
  if (isLocalHost && window.__TUASESOR_TEST_BACKEND__) {
    cachedRuntime = { mode: 'injected', backend: window.__TUASESOR_TEST_BACKEND__ };
    return cachedRuntime;
  }

  // 2. Servidor de pruebas local con usuarios scrypt (.local-dev/users.json), salvo ?cloud=1
  const forceCloud =
    typeof window !== 'undefined' && new URLSearchParams(window.location.search).get('cloud') === '1';
  if (isLocalHost && !forceCloud) {
    try {
      const prefix = CFG.training?.localMaterialPrefix || '/material-local';
      const probe = await fetch(`${prefix}/__health`, { cache: 'no-store' });
      if (probe.ok) {
        const info = await probe.json().catch(() => ({}));
        if (info?.localAuth === true) {
          const { createLocalDevBackend } = await import('./localDevAdapter.js');
          cachedRuntime = { mode: 'injected', backend: createLocalDevBackend() };
          return cachedRuntime;
        }
      }
    } catch {
      // Continúa hacia Firebase Cloud o estado seguro
    }
  }

  // 3. Firebase Cloud real (producción o localhost con ?cloud=1)
  if (!isFirebaseConfigured()) {
    return {
      mode: 'unconfigured',
      error:
        'Firebase aún no está vinculado en web/config.js. Completa los datos de tu Web App en Firebase Console para habilitar el acceso seguro.',
    };
  }

  const ver = CFG.firebaseSdkVersion || '11.6.1';
  const base = `https://www.gstatic.com/firebasejs/${ver}`;
  try {
    const loaders = [
      import(`${base}/firebase-app.js`),
      import(`${base}/firebase-auth.js`),
      import(`${base}/firebase-firestore.js`),
    ];
    if (CFG.firebase.storageBucket) {
      loaders.push(import(`${base}/firebase-storage.js`).catch(() => null));
    }
    const [appMod, authMod, fsMod, storageMod = null] = await Promise.all(loaders);

    const app = appMod.initializeApp(CFG.firebase);
    const auth = authMod.getAuth(app);
    const db = fsMod.getFirestore(app);
    const storage = storageMod && CFG.firebase.storageBucket ? storageMod.getStorage(app) : null;

    cachedRuntime = {
      mode: 'firebase',
      app,
      auth,
      db,
      storage,
      authMod,
      fsMod,
      storageMod,
    };
    return cachedRuntime;
  } catch (err) {
    return {
      mode: 'error',
      error:
        'No fue posible conectar con el servicio de autenticación seguro (verifica tu conexión o firewall). Por seguridad el acceso sin contraseña está deshabilitado.',
      detail: err instanceof Error ? err.message : String(err),
    };
  }
}
