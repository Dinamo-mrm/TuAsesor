/**
 * Configuración pública de TuAsesorCM (Firebase Hosting + Auth + Firestore + Mercado Pago + Play Store).
 * REGLA INMUTABLE: Solo claves públicas del cliente web. NUNCA service_role ni MERCADOPAGO_ACCESS_TOKEN privado.
 */
export const CFG = {
  appName: 'TuAsesorCM',
  brandTag: 'Concursos de Mérito · Colombia',
  version: '4.5.0',
  apiBase: '/api',
  // Mientras el plan Blaze esté aplazado, usa evaluación y órdenes directas sobre Firestore Zero-Trust (0 errores 404 en consola)
  blazeFunctionsActive: false,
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
  // Configuración pública de Mercado Pago (la clave privada Access Token vive exclusivamente en Cloud Functions)
  mercadoPago: {
    publicKey: '',
    currency: 'COP',
    country: 'CO',
    checkoutEndpoint: '/api/pagos/mercadopago/preferencia',
    merchantName: 'TuAsesorCM — César Augusto Montes Camino',
    methodsLabel: 'Tarjetas débito/crédito · PSE · Nequi · Efecty (Mercado Pago)',
  },
  // Catálogo oficial de la Tienda TuAsesorCM (2 paquetes oficiales aprobados por el cliente)
  store: {
    products: [
      {
        id: 'pack-simulacros-64',
        nombre: 'Paquete 1 · Entrenamiento Total (64 Simulacros CNSC + 6 Cursos)',
        categoria: 'Entrenamiento CNSC',
        badge: 'Paquete 1 · Más elegido',
        destacado: true,
        precioCOP: 95000,
        precioAnteriorCOP: 130000,
        demandaTrend: [18, 24, 21, 30, 36, 44, 52],
        crecimientoPct: 24,
        resumen:
          '3.260 preguntas TRI y juicio situacional (PJS) con calificación inmediata, retroalimentación normativa ítem por ítem, 6 cursos interactivos y 125 documentos.',
        incluye: [
          '64 simulacros completos por ley, nivel y convocatoria con retroalimentación',
          '6 cursos interactivos (Bloom, Lectura Crítica, Plan DIAN 21 días, Emocional)',
          'Informe estadístico de evolución PDCA y prioridad en Cursos 2027 (+10 pts HV)',
        ],
        mpLink: '',
      },
      {
        id: 'acompanamiento-360-vip',
        nombre: 'Paquete 2 · Acompañamiento Integral 360° hasta Nombramiento',
        categoria: 'Mentoría 1:1 + SIMO',
        badge: 'Paquete 2 · Plan 360° VIP',
        destacado: true,
        precioCOP: 240000,
        precioAnteriorCOP: 310000,
        demandaTrend: [10, 14, 18, 23, 29, 36, 45],
        crecimientoPct: 28,
        resumen:
          'Ruta completa 1 a 1 con César Augusto Montes Camino en todas las fases: diagnóstico OPEC, blindaje de Hoja de Vida SIMO/VRM, 64 simulacros y reclamaciones.',
        incluye: [
          'Diagnóstico estratégico de perfil OPEC + Auditoría línea a línea en SIMO (VRM)',
          'Acceso total a los 64 simulacros CNSC, 6 cursos, 125 normas y ruta Cursos 2027 (+10 pts HV)',
          'Sesiones personalizadas 1:1 agendables en Google Calendar hasta lista de elegibles',
        ],
        mpLink: '',
      },
    ],
  },
  // Configuración del Centro de Entrenamiento (Material Concursos)
  training: {
    catalogUrl: 'data/training-catalog.json',
    localMaterialPrefix: '/material-local',
    externalMediaBaseUrl: '',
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
    shareText: 'Prepárate para concursos de mérito CNSC con TuAsesorCM (11 simuladores de 7 min, tienda y acompañamiento 1:1)',
  },
  // Ecosistema de canales oficiales (Podcast, Blog y Redes Sociales sin scripts de rastreo)
  social: {
    spotifyPodcastUrl: 'https://open.spotify.com/show/1GzCSkzDix1jmQth5ZzvKK',
    spotifyShowName: 'Hablemos de Mérito — TuAsesorCM',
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
