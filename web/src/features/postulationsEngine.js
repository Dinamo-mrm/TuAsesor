/**
 * Motor de Elegibilidad de Postulaciones CNSC y Análisis de Mejora Continua (PDCA).
 * - Cruza el perfil del usuario (nivelEstudios, expAnios, ciudad, cargo, intereses, metaConvocatoria)
 *   contra noticias y convocatorias activas para destacar cualquier postulación donde pueda aplicar.
 * - Genera un análisis previo estructurado por usuario (Línea base -> Evolución -> Brechas -> Ciclo PDCA)
 *   para seguimiento continuo del aspirante y del equipo asesor.
 */
import { computeProfileCompleteness } from '../widgets/dashboardWidgets.js';

export const NIVELES_LABEL = [
  'Bachiller / Asistencial (sin exp.)',
  'Técnico laboral / profesional',
  'Tecnólogo',
  'Profesional / Especialista',
];

/**
 * Catálogo curado de postulaciones CNSC con criterios de elegibilidad reales.
 * Se fusiona automáticamente con las noticias publicadas en Firestore (/noticias).
 */
export const POSTULACIONES_CURADAS = [
  {
    id: 'cur-cvc-4178',
    titulo: 'Convocatoria Entidades del Orden Territorial — Empleos Nivel Asistencial sin experiencia (ej. Secretario Cód. 4178)',
    entidad: 'CNSC · Territoriales / CVC',
    fuente: 'CNSC / SIMO',
    url: 'https://www.cnsc.gov.co/convocatorias',
    resumen: 'Vacantes en carrera administrativa abiertas para jóvenes bachilleres sin experiencia previa. Ideal para primer empleo público estable.',
    nivelMinimo: 0,
    expMinima: 0,
    etiquetas: 'asistencial,bachiller,sin experiencia,cvc,territorial,secretario,cali,valle,bogota,medellin',
    vacantes: 1450,
    cierreInscripcion: '2026-12-30',
  },
  {
    id: 'cur-dian-2026',
    titulo: 'Proceso de Selección DIAN — Analistas, Gestores y Facilitadores (Niveles Técnico y Profesional)',
    entidad: 'DIAN · CNSC',
    fuente: 'CNSC Oficial',
    url: 'https://www.cnsc.gov.co/convocatorias',
    resumen: 'Alta ponderación en pruebas funcionales tributarias, Ley 909, CPACA y Juicio Situacional (PJS). Incluye vacantes desde nivel técnico.',
    nivelMinimo: 1,
    expMinima: 0,
    etiquetas: 'dian,tributaria,analista,profesional,tecnico,bogota,nacional,fiscal',
    vacantes: 2100,
    cierreInscripcion: '2027-01-25',
  },
  {
    id: 'cur-ese-salud',
    titulo: 'Convocatoria Empresas Sociales del Estado (ESE) y Sector Salud — Asistencial, Técnico y Profesional',
    entidad: 'ESE Hospitales · CNSC',
    fuente: 'CNSC / SIMO',
    url: 'https://www.cnsc.gov.co/convocatorias',
    resumen: 'Oportunidades en hospitales públicos del país con enfoque en SGSSS, atención al usuario, gestión documental y ética pública.',
    nivelMinimo: 0,
    expMinima: 0,
    etiquetas: 'ese,salud,sgsss,hospital,asistencial,tecnico,profesional,cali,medellin,barranquilla',
    vacantes: 1850,
    cierreInscripcion: '2027-02-10',
  },
  {
    id: 'cur-sena-nacion',
    titulo: 'SENA y Entidades del Orden Nacional — Perfiles Tecnólogos, Instructores y Profesionales Especializados',
    entidad: 'SENA / Nación · CNSC',
    fuente: 'CNSC / SIMO',
    url: 'https://simo.cnsc.gov.co/',
    resumen: 'Requiere validación cuidadosa de certificaciones con funciones en SIMO para superar Verificación de Requisitos Mínimos (VRM) y sumar +10 pts en HV.',
    nivelMinimo: 2,
    expMinima: 1,
    etiquetas: 'sena,nacion,tecnologo,profesional,instructor,formacion,administrativo,bogota',
    vacantes: 980,
    cierreInscripcion: '2027-02-28',
  },
  {
    id: 'cur-docentes-pgn',
    titulo: 'Procuraduría, Fiscalía y Carrera Docente — Convocatorias Profesionales de Alto Impacto',
    entidad: 'PGN / FGN / MEN',
    fuente: 'CNSC / Entidades',
    url: 'https://www.cnsc.gov.co/',
    resumen: 'Enfoque riguroso en Constitución Política, Código Disciplinario, Derecho de Petición y Taxonomía de Bloom.',
    nivelMinimo: 3,
    expMinima: 1,
    etiquetas: 'procuraduria,pgn,fiscalia,docente,derecho,profesional,especialista,nacional',
    vacantes: 1320,
    cierreInscripcion: '2027-03-15',
  },
];

function normalizeText(str) {
  return String(str || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');
}

/**
 * Calcula si el usuario puede aplicar a una postulación/noticia CNSC y su porcentaje de afinidad.
 * @param {object} profile
 * @param {object} opp
 * @returns {{ eligible: boolean, score: number, reasons: string[], missing: string[], levelLabel: string }}
 */
export function computePostulationMatch(profile = {}, opp = {}) {
  const userLevel = Math.max(0, Math.min(3, Number(profile?.nivelEstudios) || 0));
  const userExp = Math.max(0, Number(profile?.expAnios) || 0);
  const reqLevel = Math.max(0, Math.min(3, Number(opp?.nivelMinimo ?? 0) || 0));
  const reqExp = Math.max(0, Number(opp?.expMinima ?? 0) || 0);

  const meetsLevel = userLevel >= reqLevel;
  const meetsExp = userExp >= reqExp;
  const eligible = meetsLevel && meetsExp;

  const reasons = [];
  const missing = [];

  if (meetsLevel) {
    reasons.push(`Cumples escolaridad (${NIVELES_LABEL[reqLevel] || 'Nivel base'})`);
  } else {
    missing.push(`Requiere mínimo: ${NIVELES_LABEL[reqLevel]}`);
  }

  if (meetsExp) {
    reasons.push(reqExp === 0 ? 'Abierta desde 0 años de experiencia' : `Cumples experiencia (≥ ${reqExp} año(s))`);
  } else {
    missing.push(`Requiere mínimo ${reqExp} año(s) de experiencia`);
  }

  // Afinidad semántica con ciudad, cargo, intereses y metaConvocatoria
  const profileTokens = normalizeText(
    `${profile?.ciudad || ''} ${profile?.cargo || ''} ${profile?.intereses || ''} ${profile?.metaConvocatoria || ''}`
  )
    .split(/[^a-z0-9]+/)
    .filter((w) => w.length >= 3);

  const oppHaystack = normalizeText(
    `${opp?.titulo || ''} ${opp?.entidad || ''} ${opp?.resumen || ''} ${opp?.etiquetas || ''} ${opp?.fuente || ''}`
  );

  let keywordHits = 0;
  for (const tok of new Set(profileTokens)) {
    if (oppHaystack.includes(tok)) keywordHits += 1;
  }
  if (keywordHits > 0) {
    reasons.push(`Coincide con tu perfil e intereses (${keywordHits} afinidad${keywordHits > 1 ? 'es' : ''})`);
  }

  let score = 42;
  if (meetsLevel) score += 28;
  if (meetsExp) score += 16;
  score += Math.min(14, keywordHits * 5);
  if (!eligible) score = Math.min(score, 54);

  return {
    eligible,
    score: Math.max(20, Math.min(99, Math.round(score))),
    reasons,
    missing,
    levelLabel: NIVELES_LABEL[reqLevel] || NIVELES_LABEL[0],
  };
}

/**
 * Fusiona noticias de Firestore + catálogo curado y las ordena priorizando postulaciones compatibles.
 */
export function getMatchedPostulations(profile = {}, liveNews = []) {
  const seenUrls = new Set();
  const merged = [];

  for (const item of [...liveNews, ...POSTULACIONES_CURADAS]) {
    const key = `${item.id || ''}_${item.titulo || ''}`;
    if (seenUrls.has(key)) continue;
    seenUrls.add(key);
    const match = computePostulationMatch(profile, item);
    merged.push({
      ...item,
      id: item.id || `news-${merged.length + 1}`,
      isLive: !String(item.id || '').startsWith('cur-'),
      match,
    });
  }

  return merged.sort((a, b) => {
    if (a.match.eligible !== b.match.eligible) return a.match.eligible ? -1 : 1;
    if (a.isLive !== b.isLive) return a.isLive ? -1 : 1;
    return b.match.score - a.match.score;
  });
}

/**
 * Construye el Análisis Previo de Mejora Continua (PDCA) por usuario.
 * Combina resultados históricos, perfil, tareas, pagos/mensualidad y hábitos.
 */
export function buildContinuousImprovementAnalysis({
  profile = {},
  results = [],
  tasks = [],
  appointments = [],
  payments = [],
  habit = null,
}) {
  const myResults = results
    .filter((r) => !profile?.uid || r.usuarioId === profile.uid)
    .map((r) => ({
      ...r,
      pct: r.total ? Math.round((r.puntaje / r.total) * 100) : 0,
      ts: new Date(r.creadoEn || 0).getTime() || 0,
    }))
    .sort((a, b) => a.ts - b.ts);

  const baselinePct = myResults.length ? myResults[0].pct : 0;
  const latestPct = myResults.length ? myResults[myResults.length - 1].pct : 0;
  const avgPct = myResults.length
    ? Math.round(myResults.reduce((acc, r) => acc + r.pct, 0) / myResults.length)
    : 0;
  const deltaPct = myResults.length >= 2 ? latestPct - baselinePct : 0;

  let trendLabel = 'Sin línea base aún';
  let trendTone = 'info';
  if (myResults.length === 1) {
    trendLabel = `Línea base fijada (${baselinePct} %)`;
    trendTone = baselinePct >= 70 ? 'ok' : 'warn';
  } else if (myResults.length >= 2) {
    if (deltaPct > 0) {
      trendLabel = `Mejora sostenida (+${deltaPct} pts vs. inicio)`;
      trendTone = 'ok';
    } else if (deltaPct === 0) {
      trendLabel = `Estable en ${latestPct} % (hora de subir dificultad)`;
      trendTone = 'info';
    } else {
      trendLabel = `Descenso de ${deltaPct} pts (requiere refuerzo focalizado)`;
      trendTone = 'err';
    }
  }

  const completeness = computeProfileCompleteness(profile);
  const doneTasks = tasks.filter((t) => t.completada).length;
  const pendingTasks = tasks.length - doneTasks;
  const approvedPayments = payments.filter((p) => p.estado === 'aprobado');
  const pendingPayments = payments.filter((p) => p.estado === 'pendiente' || p.estado === 'en_proceso');
  const futureCitas = appointments.filter(
    (c) => c.estado !== 'cancelada' && new Date(c.inicio || 0).getTime() > Date.now()
  );

  const gaps = [];
  if (completeness < 80) {
    gaps.push('Completar perfil CNSC (ciudad, cargo, experiencia y nivel) para activar alertas exactas de postulación.');
  }
  if (!myResults.length) {
    gaps.push('Presentar primer simulacro evaluado para establecer línea base de mejora continua.');
  } else if (avgPct < 70) {
    gaps.push(`Elevar promedio actual (${avgPct} %) por encima del umbral competitivo (≥ 75 %) reforzando subtemas débiles.`);
  }
  if (!profile?.puedePruebas && profile?.rol === 'usuario') {
    gaps.push('Evaluaciones en servidor desactivadas: requiere activación desde Control de Usuario.');
  }
  if (profile?.controlPagosActivo && (profile?.estadoMensualidad === 'pendiente' || profile?.estadoMensualidad === 'por_vencer')) {
    gaps.push(`Mensualidad (${profile.planMensualidad || 'plan activo'}) en estado "${profile.estadoMensualidad}". Regularizar en Tienda / Mercado Pago.`);
  }
  if (habit && Number(habit.rachaDias || 0) < 3) {
    gaps.push('Consolidar hábito diario estilo Duolingo (meta inicial: 3 días seguidos + 1 cápsula del pódcast).');
  }
  if (!gaps.length) {
    gaps.push('Ritmo sólido y competitivo: mantén simulacros cronometrados y revisa nuevas postulaciones semanales.');
  }

  const pdca = [
    {
      step: '1. Plan (Diagnóstico)',
      status: completeness >= 80 && myResults.length >= 1 ? 'ok' : 'warn',
      detail: myResults.length
        ? `Perfil ${completeness} % · Línea base ${baselinePct} % · Meta: ${profile.metaConvocatoria || profile.intereses || 'OPEC CNSC'}.`
        : `Perfil ${completeness} % · Falta prueba diagnóstica inicial en #entrenamiento.`,
    },
    {
      step: '2. Práctica (Hábito)',
      status: (habit?.rachaDias || 0) >= 3 || myResults.length >= 2 ? 'ok' : 'info',
      detail: `${myResults.length} evaluación(es) analizadas · ${doneTasks}/${tasks.length} tareas hechas · Racha: ${habit?.rachaDias || 0} días.`,
    },
    {
      step: '3. Revisión (Control)',
      status: latestPct >= 70 ? 'ok' : myResults.length ? 'warn' : 'info',
      detail: `${trendLabel} · Pagos aprobados: ${approvedPayments.length} · Pendientes: ${pendingPayments.length}.`,
    },
    {
      step: '4. Ajuste (Acción)',
      status: futureCitas.length > 0 ? 'ok' : 'info',
      detail:
        profile?.notaSeguimiento ||
        (avgPct >= 75
          ? 'Escalar a simulacros de 30–60 preguntas y blindar certificados SIMO.'
          : 'Enfocar 15 min/día en Ley 909, Comprensión Lectora y 1 episodio del pódcast Spotify.'),
    },
  ];

  const maturityIndex = Math.min(
    100,
    Math.round(
      completeness * 0.25 +
        (myResults.length ? avgPct * 0.45 : 15) +
        Math.min(15, (habit?.rachaDias || 0) * 3) +
        (pendingTasks <= 3 ? 15 : 8)
    )
  );

  return {
    baselinePct,
    latestPct,
    avgPct,
    deltaPct,
    testsCount: myResults.length,
    completeness,
    trendLabel,
    trendTone,
    maturityIndex,
    gaps,
    pdca,
    billingSummary: {
      active: Boolean(profile?.controlPagosActivo),
      plan: profile?.planMensualidad || 'basico',
      amount: Number(profile?.montoMensualidad) || 0,
      state: profile?.estadoMensualidad || 'exento',
      dueDate: profile?.proximoVencimiento || '',
    },
  };
}
