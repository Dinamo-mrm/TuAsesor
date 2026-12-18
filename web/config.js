/**
 * Configuración pública de TuAsesorCM (Firebase Hosting + Auth + Firestore + Mercado Pago + Play Store).
 * REGLA INMUTABLE: Solo claves públicas del cliente web. NUNCA service_role ni MERCADOPAGO_ACCESS_TOKEN privado.
 */
export const CFG = {
  appName: 'TuAsesorCM',
  brandTag: 'Concursos de Mérito · Colombia',
  version: '4.1.0',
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
  // Configuración pública de Mercado Pago (la clave privada Access Token vive exclusivamente en Cloud Functions)
  mercadoPago: {
    publicKey: '',
    currency: 'COP',
    country: 'CO',
    checkoutEndpoint: '/api/pagos/mercadopago/preferencia',
    merchantName: 'TuAsesorCM — César Augusto Montes Camino',
    methodsLabel: 'Tarjetas débito/crédito · PSE · Nequi · Efecty (Mercado Pago)',
  },
  // Catálogo oficial de la Tienda TuAsesorCM (enlaces mpLink opcionales para Checkout Pro directo en modo Spark)
  store: {
    products: [
      {
        id: 'pack-simulacros-64',
        nombre: 'Acceso Total 64 Simulacros CNSC + 6 Cursos',
        categoria: 'Entrenamiento',
        badge: 'Más vendido',
        destacado: true,
        precioCOP: 95000,
        precioAnteriorCOP: 130000,
        demandaTrend: [18, 24, 21, 30, 36, 44, 52],
        crecimientoPct: 24,
        resumen: '3.260 preguntas TRI y juicio situacional (PJS) con diagnóstico por subtema, 6 cursos interactivos y 125 documentos normativos.',
        incluye: ['64 simulacros por ley, nivel y convocatoria', '6 cursos interactivos (Bloom, Lectura, DIAN 21 días)', 'Informe estadístico de evolución por competencia'],
        mpLink: '',
      },
      {
        id: 'diagnostico-hv-opec',
        nombre: 'Diagnóstico Estratégico de Perfil + Selección OPEC',
        categoria: 'Asesoría 1:1',
        badge: 'Paso 1',
        destacado: false,
        precioCOP: 85000,
        precioAnteriorCOP: null,
        demandaTrend: [12, 16, 15, 22, 26, 29, 34],
        crecimientoPct: 16,
        resumen: 'Análisis profundo de tu hoja de vida, validación de equivalencias y selección estratégica de la vacante con mayor probabilidad real.',
        incluye: ['Auditoría de requisitos mínimos (VRM)', 'Comparativa de hasta 3 vacantes OPEC', 'Sesión personalizada 1:1 con César Montes'],
        mpLink: '',
      },
      {
        id: 'auditoria-simo-vrm',
        nombre: 'Blindaje y Optimización Hoja de Vida SIMO',
        categoria: 'SIMO / VRM',
        badge: 'Evita inadmisión',
        destacado: false,
        precioCOP: 120000,
        precioAnteriorCOP: 150000,
        demandaTrend: [14, 18, 22, 20, 28, 35, 39],
        crecimientoPct: 19,
        resumen: 'Revisión técnica de certificados laborales, funciones alineadas al manual y carga correcta en SIMO para blindar VRM y antecedentes.',
        incluye: ['Revisión línea a línea de certificados y fechas', 'Guía de corrección ante empleadores', 'Checklist completo de carga SIMO'],
        mpLink: '',
      },
      {
        id: 'formacion-10pts-hv',
        nombre: 'Acción de Formación Certificable (+10 pts HV)',
        categoria: 'Formación HV',
        badge: '+10 pts HV',
        destacado: false,
        precioCOP: 65000,
        precioAnteriorCOP: null,
        demandaTrend: [20, 25, 28, 31, 35, 41, 48],
        crecimientoPct: 28,
        resumen: 'Potencia tu puntaje en Valoración de Antecedentes (donde 0,5 a 4,5 puntos definen nombramiento directo en lista de elegibles).',
        incluye: ['Certificación alineada a competencias públicas', 'Acompañamiento para cargue en SIMO', 'Registro directo en formulario oficial'],
        externalFormUrl: 'https://forms.gle/BqNCcMcSwnZzPkLMA',
        mpLink: '',
      },
      {
        id: 'pack-joven-asistencial',
        nombre: 'Pack Primer Empleo Público (Nivel Asistencial · 0 Exp.)',
        categoria: 'Jóvenes / Bachilleres',
        badge: 'Sin experiencia',
        destacado: false,
        precioCOP: 75000,
        precioAnteriorCOP: null,
        demandaTrend: [9, 13, 17, 21, 25, 30, 38],
        crecimientoPct: 31,
        resumen: 'Ruta guiada para jóvenes bachilleres y recién egresados hacia empleos asistenciales sin experiencia (ej. CVC Cód. 4178 y Territoriales).',
        incluye: ['Guía de inscripción SIMO desde cero', 'Simulacros Nivel Asistencial + PJS', 'Mentoría de orientación inicial'],
        mpLink: '',
      },
      {
        id: 'acompanamiento-360-vip',
        nombre: 'Acompañamiento Integral 360° hasta Nombramiento',
        categoria: 'Mentoría VIP',
        badge: 'Plan 360°',
        destacado: true,
        precioCOP: 240000,
        precioAnteriorCOP: 310000,
        demandaTrend: [6, 8, 11, 14, 15, 19, 24],
        crecimientoPct: 22,
        resumen: 'Acompañamiento completo en todas las fases del concurso: diagnóstico, SIMO, 64 simulacros, apoyo emocional/motriz y reclamaciones.',
        incluye: ['Todo el Centro de Entrenamiento + 125 normas', '4 sesiones 1:1 agendables en Google Calendar', 'Seguimiento continuo y apoyo en reclamaciones'],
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
