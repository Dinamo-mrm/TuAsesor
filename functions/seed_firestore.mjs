/**
 * Script idempotente de inicialización en Cloud Firestore (Admin SDK).
 * - Siembra las 3 preguntas iniciales CNSC en /preguntas y sus respuestas en /claves.
 * - Siembra las noticias curadas iniciales en /noticias.
 * - Opcional: asigna Custom Claim { rol: "root" } y perfil al correo pasado en --root-email=<correo>.
 *
 * Uso (requiere GOOGLE_APPLICATION_CREDENTIALS o gcloud/firebase auth application-default):
 *   node functions/seed_firestore.mjs --project=<PROJECT_ID> [--root-email=admin@dominio.com]
 */
import admin from 'firebase-admin';

const args = Object.fromEntries(
  process.argv.slice(2).map((a) => {
    const [k, ...rest] = a.replace(/^--/, '').split('=');
    return [k, rest.join('=') || 'true'];
  })
);

const projectId = args.project || process.env.GCLOUD_PROJECT || process.env.FIREBASE_PROJECT_ID;
if (!projectId) {
  console.error('Uso: node functions/seed_firestore.mjs --project=<PROJECT_ID> [--root-email=correo@dominio.com]');
  process.exit(1);
}

admin.initializeApp({ projectId });
const db = admin.firestore();
const auth = admin.auth();
const FieldValue = admin.firestore.FieldValue;

const PREGUNTAS_SEED = [
  {
    id: 'cnsc_merito_01',
    enunciado: '¿Qué principio constitucional rige el ingreso y ascenso en los empleos de carrera administrativa en Colombia?',
    opciones: ['El mérito', 'La antigüedad automática', 'El sorteo público'],
    categoria: 'Fundamentos CNSC',
    activa: true,
    correcta: 0,
    explicacion: 'El artículo 125 de la Constitución Política establece el mérito como principio rector del empleo público.',
  },
  {
    id: 'cnsc_simo_02',
    enunciado: '¿Cuál es la plataforma oficial administrada por la CNSC para gestionar inscripciones y soportes de hoja de vida?',
    opciones: ['SECOP', 'SIMO', 'SIGEP'],
    categoria: 'Plataforma SIMO',
    activa: true,
    correcta: 1,
    explicacion: 'SIMO (Sistema de Apoyo para la Igualdad, el Mérito y la Oportunidad) centraliza inscripciones y documentos.',
  },
  {
    id: 'cnsc_ley909_03',
    enunciado: '¿Qué ley expide normas que regulan el empleo público, la carrera administrativa y la gerencia pública?',
    opciones: ['Ley 100 de 1993', 'Ley 80 de 1993', 'Ley 909 de 2004'],
    categoria: 'Normativa',
    activa: true,
    correcta: 2,
    explicacion: 'La Ley 909 de 2004 regula el empleo público y la carrera administrativa en Colombia.',
  },
];

const NOTICIAS_SEED = [
  {
    id: 'cnsc_docente_2027',
    titulo: 'Concurso docente: inscripciones reprogramadas hacia 2027 (RCN Radio)',
    fuente: 'RCN Radio',
    url: 'https://newsroom.rcnradio.com/colombia/concurso-docente-2026-cnsc-cambia-fechas-de-inscripcion-y-asi-queda-el-cronograma',
  },
  {
    id: 'cnsc_vacantes_2026',
    titulo: 'Cifras de vacantes reportadas por la CNSC en 2026 (Pulzo)',
    fuente: 'Pulzo',
    url: 'https://www.pulzo.com/nacion/cnsc-reporto-65000-vacantes-2026-PP5371893',
  },
];

async function run() {
  const batch = db.batch();
  for (const q of PREGUNTAS_SEED) {
    batch.set(
      db.collection('preguntas').doc(q.id),
      {
        enunciado: q.enunciado,
        opciones: q.opciones,
        categoria: q.categoria,
        activa: q.activa,
      },
      { merge: true }
    );
    batch.set(
      db.collection('claves').doc(q.id),
      {
        correcta: q.correcta,
        explicacion: q.explicacion,
      },
      { merge: true }
    );
  }
  for (const n of NOTICIAS_SEED) {
    batch.set(
      db.collection('noticias').doc(n.id),
      {
        titulo: n.titulo,
        fuente: n.fuente,
        url: n.url,
        fechaPublicacion: FieldValue.serverTimestamp(),
        creadoEn: FieldValue.serverTimestamp(),
      },
      { merge: true }
    );
  }
  await batch.commit();
  console.log(`Seed completado: ${PREGUNTAS_SEED.length} preguntas/claves y ${NOTICIAS_SEED.length} noticias.`);

  if (args['root-email']) {
    const user = await auth.getUserByEmail(args['root-email']);
    await auth.setCustomUserClaims(user.uid, { rol: 'root' });
    await db.collection('perfiles').doc(user.uid).set(
      {
        nombre: user.displayName || 'Dirección Tú Asesor',
        ciudad: '',
        cargo: 'Administrador Root',
        expAnios: 0,
        intereses: '',
        nivelEstudios: 3,
        autoevaluacion: [5, 5, 5],
        rol: 'root',
        puedePruebas: true,
        preferenciasWidget: {},
        creadoEn: FieldValue.serverTimestamp(),
        actualizadoEn: FieldValue.serverTimestamp(),
      },
      { merge: true }
    );
    console.log(`Custom Claim { rol: "root" } asignado a ${user.email} (uid=${user.uid}).`);
  }
}

run().catch((err) => {
  console.error('Error ejecutando seed_firestore.mjs:', err.message);
  process.exit(1);
});
