/**
 * Configuración pública de Tú Asesor (Firebase Hosting + Auth + Firestore + Play Store).
 * REGLA INMUTABLE: Solo claves públicas del cliente web. NUNCA service_role ni secretos privados.
 */
export const CFG = {
  appName: 'Tú Asesor',
  brandTag: 'Mérito Público · CNSC',
  version: '2.2.0',
  apiBase: '/api',
  firebaseSdkVersion: '11.6.1',
  // Configuración pública oficial de la Web App en Firebase Console (proyecto Tu Asesor dinamodev)
  firebase: {
    apiKey: 'AIzaSyAj31XdsCXod7dZmU4H7OkvwErYTJt5zYo',
    authDomain: 'studio-5397446431-138d8.firebaseapp.com',
    projectId: 'studio-5397446431-138d8',
    storageBucket: 'studio-5397446431-138d8.firebasestorage.app',
    messagingSenderId: '816545528787',
    appId: '1:816545528787:web:252e5eec60e51af0b58d26',
    measurementId: 'G-EZBLSYYNF9',
  },
  // Configuración del Centro de Entrenamiento (Material Concursos)
  training: {
    catalogUrl: 'data/training-catalog.json',
    localMaterialPrefix: '/material-local',
    // Opcional: URL base pública/CDN o carpeta compartida si no usas Firebase Storage
    externalMediaBaseUrl: '',
    // Duración del simulacro promocional abierto en portada (7 minutos = 420 segundos)
    promoDurationSeconds: 420,
  },
  // Google Analytics / Measurement ID (solo se carga si el usuario acepta la barra de consentimiento)
  analyticsId: 'G-EZBLSYYNF9',
  // Canales públicos oficiales del negocio y ecosistema multimedia
  contact: {
    whatsappNumber: '573176871395',
    whatsappDisplay: '+57 317 687 1395',
    whatsappCatalogUrl: 'https://wa.me/c/573176871395',
    whatsappPortfolioUrl: 'https://wa.me/c/573176871395',
    emailPublic: 'tuasesorcm@gmail.com',
    cnscOfficialUrl: 'https://www.cnsc.gov.co',
    simoOfficialUrl: 'https://simo.cnsc.gov.co',
    shareText: 'Prepárate para concursos de mérito CNSC con Tú Asesor CM (simulacro gratis de 7 min y acompañamiento 1:1)',
  },
  // Ecosistema de canales oficiales (Podcast, Blog y Redes Sociales sin scripts de rastreo)
  social: {
    spotifyPodcastUrl: 'https://open.spotify.com/show/1GzCSkzDix1jmQth5ZzvKK',
    spotifyShowName: 'Hablemos de Mérito — Tu Asesor CM',
    blogspotUrl: 'https://tuasesorcm.blogspot.com/',
    tiktokUrl: 'https://www.tiktok.com/@tuasesorcm',
    instagramUrl: 'https://www.instagram.com/tuasesorcm/',
    facebookUrl: 'https://www.facebook.com/tuasesorcm',
    youtubeUrl: 'https://www.youtube.com/@tuasesorcm',
  },
  // Centro de Aprendizaje y Fortalecimiento de Hoja de Vida (HV)
  learning: {
    formCertificableUrl: 'https://forms.gle/BqNCcMcSwnZzPkLMA',
    driveMaterialUrl: 'https://drive.google.com/drive/folders/1zP4cDIKB9_a-hGzCkVzOCC0pR_m7Scss?usp=sharing',
    driveRequirementNote: 'Solicita acceso únicamente desde una cuenta @gmail.com',
    hvMaxBonusPoints: 10,
  },
};

if (typeof window !== 'undefined') {
  window.CFG = CFG;
}
