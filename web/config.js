/**
 * Configuración pública de Tú Asesor (Firebase Hosting + Auth + Firestore + Play Store).
 * REGLA INMUTABLE: Solo claves públicas del cliente web. NUNCA service_role ni secretos privados.
 */
export const CFG = {
  appName: 'Tú Asesor',
  version: '2.1.0',
  apiBase: '/api',
  firebaseSdkVersion: '11.6.1',
  // Reemplazar con la configuración Web App desde Firebase Console > Project Settings
  firebase: {
    apiKey: '',
    authDomain: '',
    projectId: '',
    storageBucket: '',
    messagingSenderId: '',
    appId: '',
    measurementId: '',
  },
  // Configuración del Centro de Entrenamiento (Material Concursos)
  training: {
    catalogUrl: 'data/training-catalog.json',
    localMaterialPrefix: '/material-local',
    // Opcional: URL base pública/CDN o carpeta compartida si no usas Firebase Storage
    externalMediaBaseUrl: '',
  },
  // Google Analytics / Measurement ID (solo se carga si el usuario acepta la barra de consentimiento)
  analyticsId: '',
  // Canales públicos oficiales del negocio
  contact: {
    whatsappNumber: '573176871395',
    whatsappDisplay: '+57 317 687 1395',
    whatsappPortfolioUrl: 'https://wa.me/p/26827593816894482/573176871395',
    cnscOfficialUrl: 'https://www.cnsc.gov.co',
    shareText: 'Prepárate para concursos de mérito CNSC con Tú Asesor',
  },
};

if (typeof window !== 'undefined') {
  window.CFG = CFG;
}
