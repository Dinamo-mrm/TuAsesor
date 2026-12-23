/**
 * Módulo de Análisis de Hoja de Vida (HV) CNSC/SIMO y Plan de Acción en 3 Fases (Zero-Trust / Ley 1581).
 * - Procesa archivos locales (.txt, .md, .csv, .json, .pdf textual) y datos estructurados 100 % en memoria.
 * - Cero innerHTML (100 % createElement / textContent) y cero PII en localStorage.
 * - Genera diagnóstico VRM / Valoración de Antecedentes, vacíos críticos, porcentaje de cumplimiento,
 *   Plan de 12 semanas (Modelo de las 4 Zonas 40/30/20/10 + Pomodoro extendido 50/10 min) y recursos TuAsesorCM.
 */
import { clear, el, setStatus } from '../core/dom.js';
import { showToastNotification } from '../core/formA11y.js';
import { api } from '../services/api.js';
import { createProgressRing } from './wellnessCoach.js';

export const OFFICIAL_RESOURCES = [
  {
    id: 'accion-formacion',
    tag: '+10 pts en HV',
    titulo: 'Acción de Formación Certificable',
    descripcion: 'Fortalece tu puntaje en Valoración de Antecedentes con formación certificable alineada a CNSC.',
    cta: 'Inscribirme al formulario ↗',
    url: 'https://forms.gle/BqNCcMcSwnZzPkLMA',
    tone: 'primary',
  },
  {
    id: 'drive-estudio',
    tag: 'Solo @gmail.com',
    titulo: 'Material de Estudio en Google Drive',
    descripcion: 'Guías normativas, ejes temáticos y manuales por convocatoria. Solicita acceso únicamente desde correo @gmail.com.',
    cta: 'Solicitar acceso en Drive ↗',
    url: 'https://drive.google.com/drive/folders/1zP4cDIKB9_a-hGzCkVzOCC0pR_m7Scss?usp=sharing',
    tone: 'navy',
  },
  {
    id: 'spotify-podcast',
    tag: 'Audio · Spotify',
    titulo: 'Cápsulas de Audio: Hablemos de Mérito',
    descripcion: 'Refuerza Juicio Situacional (PJS), criterios VRM y estrategia de examen en trayectos o bloques de recuperación.',
    cta: 'Escuchar en Spotify ↗',
    url: 'https://open.spotify.com/show/1GzCSkzDix1jmQth5ZzvKK?si=Z4CimTrIQluuiIil2jOPCg',
    tone: 'spotify',
  },
  {
    id: 'whatsapp-asesoria',
    tag: 'Asesoría 1:1',
    titulo: 'Catálogo y Revisión Personalizada SIMO',
    descripcion: 'Auditoría 1:1 de tus soportes laborales, selección de OPEC y acompañamiento estratégico hasta lista de elegibles.',
    cta: 'Abrir catálogo WhatsApp ↗',
    url: 'https://wa.me/c/573176871395',
    tone: 'secondary',
  },
];

const NIVEL_LABELS = {
  asistencial: 'Asistencial',
  tecnico: 'Técnico / Tecnólogo',
  profesional: 'Profesional',
};

const NIVEL_MIN_ESTUDIOS = {
  asistencial: 1,
  tecnico: 2,
  profesional: 3,
};

/**
 * Extrae texto legible de un archivo local (PDF textual, TXT, MD, CSV, JSON) sin subirlo a terceros.
 */
async function extractLocalFileText(file) {
  if (!file) return '';
  const name = String(file.name || '').toLowerCase();
  if (name.endsWith('.pdf') || file.type === 'application/pdf') {
    const buf = await file.arrayBuffer();
    const raw = new TextDecoder('latin1').decode(buf);
    const chunks = [];
    const regex = /\(([^()\\]{3,160})\)/g;
    let m;
    while ((m = regex.exec(raw)) !== null && chunks.length < 400) {
      const cleaned = m[1].replace(/[^\x20-\x7E\u00C0-\u017F]/g, ' ').trim();
      if (cleaned.length >= 3) chunks.push(cleaned);
    }
    return chunks.join(' ').slice(0, 8000);
  }
  const text = await file.text();
  return String(text || '').slice(0, 8000);
}

/**
 * Cruza los datos estructurados y texto libre de la HV contra los criterios CNSC / SIMO.
 * Función pura y determinística para garantizar trazabilidad y pruebas unitarias.
 */
export function analyzeHvProfile(input, profile = {}) {
  const convocatoria = String(input.convocatoria || profile.metaConvocatoria || 'Convocatoria CNSC objetivo').trim();
  const nivel = ['asistencial', 'tecnico', 'profesional'].includes(input.nivel) ? input.nivel : 'tecnico';
  const horasDia = Math.max(0.5, Math.min(12, Number(input.horasDia) || 2));
  const diasSemana = Math.max(1, Math.min(7, Number.parseInt(input.diasSemana, 10) || 5));
  const formacionFormal = String(input.formacionFormal || '').trim();
  const tieneDiplomaActa = Boolean(input.tieneDiplomaActa);
  const educacionInformal = String(input.educacionInformal || '').trim();
  const experienciaTexto = String(input.experienciaTexto || '').trim();
  const certsConFunciones = Boolean(input.certsConFunciones);
  const fechasExactas = Boolean(input.fechasExactas);
  const insignias = String(input.insignias || '').trim();
  const textoLibre = String(input.textoLibre || '').trim();
  const fullText = `${formacionFormal} ${educacionInformal} ${experienciaTexto} ${insignias} ${textoLibre}`.toLowerCase();

  const nivelEstudiosPerfil = Number(profile.nivelEstudios || 0);
  const reqEstudios = NIVEL_MIN_ESTUDIOS[nivel] || 2;
  const expAnios = Number(profile.expAnios || 0);

  const vaciosCriticos = [];
  const vrmRows = [];
  let score = 0;

  // 1. Formación formal + diploma/acta
  const hasFormalMention =
    formacionFormal.length >= 6 ||
    /\b(bachiller|t[eé]cnico|tecn[oó]logo|ingenier|profesional|pregrado|especializaci[oó]n|adso|sena|unad|universidad)\b/i.test(
      fullText
    );
  const formalOk = (hasFormalMention || nivelEstudiosPerfil >= reqEstudios) && tieneDiplomaActa;
  if (formalOk) {
    score += 30;
    vrmRows.push({
      criterio: 'Educación Formal (VRM)',
      soporte: formacionFormal || `Nivel registrado (${NIVEL_LABELS[nivel]})`,
      estado: 'Apto',
      observacion: 'Título alineado al nivel aspirado con diploma y acta de grado listos para cargue en SIMO.',
    });
  } else if (hasFormalMention || nivelEstudiosPerfil >= reqEstudios) {
    score += 18;
    vrmRows.push({
      criterio: 'Educación Formal (VRM)',
      soporte: formacionFormal || 'Formación declarada sin acta/diploma confirmados',
      estado: 'Ajustar soporte',
      observacion: 'Adjunta diploma y acta de grado (o constancia vigente de terminación/cursando si aplica equivalencia).',
    });
    vaciosCriticos.push(
      'Falta confirmar diploma y acta de grado (o constancia oficial de estudios en curso) en PDF legible para SIMO.'
    );
  } else {
    score += 6;
    vrmRows.push({
      criterio: 'Educación Formal (VRM)',
      soporte: 'Sin formación formal detallada',
      estado: 'Pendiente',
      observacion: `Registra tus títulos académicos requeridos para el nivel ${NIVEL_LABELS[nivel]}.`,
    });
    vaciosCriticos.push(`No se identificó soporte de educación formal acorde al nivel ${NIVEL_LABELS[nivel]}.`);
  }

  // 2. Experiencia laboral (funciones + fechas)
  const hasExpText = experienciaTexto.length >= 8 || expAnios > 0 || /\b(experiencia|cargo|empresa|s\.a\.s|contrato)\b/i.test(fullText);
  const hasDatePattern = /\b(20\d{2}|19\d{2})\b/.test(`${experienciaTexto} ${textoLibre}`);
  const expComplete = hasExpText && certsConFunciones && fechasExactas;
  if (expComplete) {
    score += 30;
    vrmRows.push({
      criterio: 'Experiencia Laboral / Relacionada (VRM)',
      soporte: experienciaTexto ? `${experienciaTexto.slice(0, 72)}${experienciaTexto.length > 72 ? '…' : ''}` : `${expAnios} año(s) registrados`,
      estado: 'Apto',
      observacion: 'Certificaciones con funciones explícitas y fechas exactas de inicio/terminación.',
    });
  } else if (hasExpText) {
    score += 15;
    const faltantes = [];
    if (!certsConFunciones) {
      faltantes.push('funciones explícitas');
      vaciosCriticos.push(
        'Certificados laborales sin relación de funciones: en VRM de la CNSC un certificado sin funciones puede descartarse para experiencia relacionada.'
      );
    }
    if (!fechasExactas || !hasDatePattern) {
      faltantes.push('fechas exactas (día/mes/año) sin incongruencias');
      vaciosCriticos.push(
        'Fechas laborales incompletas o pendientes de verificación (día/mes/año de ingreso y retiro) para evitar descuentos por traslape.'
      );
    }
    vrmRows.push({
      criterio: 'Experiencia Laboral / Relacionada (VRM)',
      soporte: experienciaTexto ? `${experienciaTexto.slice(0, 72)}${experienciaTexto.length > 72 ? '…' : ''}` : `${expAnios} año(s) registrados`,
      estado: 'Ajustar soporte',
      observacion: `Solicitar actualización con: ${faltantes.join(' y ')}.`,
    });
  } else {
    score += nivel === 'asistencial' ? 20 : 5;
    vrmRows.push({
      criterio: 'Experiencia Laboral / Relacionada (VRM)',
      soporte: 'Sin soportes laborales ingresados',
      estado: nivel === 'asistencial' ? 'Apto' : 'Pendiente',
      observacion:
        nivel === 'asistencial'
          ? 'Viable para vacantes Asistenciales sin experiencia (0 años); verifica el manual OPEC.'
          : 'Ingresa tus certificaciones laborales con fechas exactas, cargo y funciones.',
    });
    if (nivel !== 'asistencial') {
      vaciosCriticos.push('Sin certificaciones de experiencia laboral registradas para el nivel aspirado.');
    }
  }

  // 3. Educación informal / cursos certificables (+10 pts Valoración de Antecedentes)
  const hasInformal =
    educacionInformal.length >= 5 || /\b(curso|diplomado|sena|mintic|google|seminario|formaci[oó]n)\b/i.test(fullText);
  if (hasInformal) {
    score += 20;
    vrmRows.push({
      criterio: 'Educación Informal y Cursos (Antecedentes)',
      soporte: educacionInformal || 'Cursos detectados en HV',
      estado: 'Apto',
      observacion: 'Verifica que cada certificado indique intensidad horaria y vigencia (últimos 5 años) para sumar en Antecedentes.',
    });
  } else {
    score += 6;
    vrmRows.push({
      criterio: 'Educación Informal y Cursos (Antecedentes)',
      soporte: 'Sin cursos certificables registrados',
      estado: 'Pendiente',
      observacion: 'Puedes sumar hasta +10 puntos en Valoración de Antecedentes con una Acción de Formación certificable.',
    });
    vaciosCriticos.push('Sin educación informal certificable reciente: oportunidad directa de sumar hasta +10 puntos en HV.');
  }

  // 4. Insignias / certificaciones técnicas
  const hasBadges = insignias.length >= 4 || /\b(cisco|credly|insignia|certificaci[oó]n|aws|azure|scrum|itil)\b/i.test(fullText);
  if (hasBadges) {
    score += 10;
    vrmRows.push({
      criterio: 'Certificaciones Técnicas e Insignias',
      soporte: insignias || 'Insignias técnicas detectadas',
      estado: 'Apto',
      observacion: 'Respalda con certificado PDF descargado con fecha e intensidad horaria para carga formal en SIMO.',
    });
  } else {
    score += 4;
    vrmRows.push({
      criterio: 'Certificaciones Técnicas e Insignias',
      soporte: 'No registradas',
      estado: 'Ajustar soporte',
      observacion: 'Si cuentas con insignias digitales (Credly, Cisco, Google, SENA), descarga su soporte formal en PDF.',
    });
  }

  // 5. Alistamiento documental SIMO
  const simoReady = tieneDiplomaActa && certsConFunciones && fechasExactas;
  score += simoReady ? 10 : 5;
  vrmRows.push({
    criterio: 'Alistamiento y Validación en SIMO',
    soporte: simoReady ? 'Paquete documental consistente' : 'Pendiente consolidación final',
    estado: simoReady ? 'Apto' : 'Ajustar soporte',
    observacion: 'Cargar todos los PDFs en SIMO al menos 72 horas antes del cierre de inscripciones.',
  });

  const scorePct = Math.max(0, Math.min(100, Math.round(score)));
  const horasSemana = Number((horasDia * diasSemana).toFixed(1));
  const bloquesPomodoroSemana = Math.max(1, Math.round(horasSemana)); // 1 bloque 50/10 min = 60 min

  const zonas = [
    {
      zona: 'Zona 1 · Estudio Profundo',
      pct: 40,
      horasSem: Number((horasSemana * 0.4).toFixed(1)),
      bloques: Math.max(1, Math.round(bloquesPomodoroSemana * 0.4)),
      enfoque: 'Lectura normativa dirigida al manual de funciones OPEC, Constitución, Ley 909, MIPG y guías en Drive.',
    },
    {
      zona: 'Zona 2 · Práctica Activa',
      pct: 30,
      horasSem: Number((horasSemana * 0.3).toFixed(1)),
      bloques: Math.max(1, Math.round(bloquesPomodoroSemana * 0.3)),
      enfoque: 'Resolución de casos casuísticos, análisis de brechas N3–N6 y fichas activas de error.',
    },
    {
      zona: 'Zona 3 · Simulacros Completos',
      pct: 20,
      horasSem: Number((horasSemana * 0.2).toFixed(1)),
      bloques: Math.max(1, Math.round(bloquesPomodoroSemana * 0.2)),
      enfoque: 'Bancos cronometrados completos en TuAsesorCM (64 bancos / 3.260 ítems) bajo presión de tiempo.',
    },
    {
      zona: 'Zona 4 · Recuperación y Audio',
      pct: 10,
      horasSem: Number((horasSemana * 0.1).toFixed(1)),
      bloques: Math.max(1, Math.round(bloquesPomodoroSemana * 0.1)),
      enfoque: 'Pausas activas, sueño reparador y cápsulas auditivas en Spotify (Hablemos de Mérito).',
    },
  ];

  const planFases = [
    {
      fase: 'Fase 1 · Inmediato (0–7 días)',
      badge: 'Soportes y SIMO',
      acciones: [
        vaciosCriticos.length
          ? `Subsanar ${vaciosCriticos.length} vacío(s) crítico(s) detectado(s) en tus soportes antes de postularte.`
          : 'Verificar legibilidad, fechas y firmas de cada PDF cargado en tu perfil SIMO.',
        'Confirmar equivalencias de estudio/experiencia frente al acuerdo y manual de funciones de la OPEC.',
        'Activar Acción de Formación certificable si requieres sumar hasta +10 puntos en Valoración de Antecedentes.',
      ],
    },
    {
      fase: 'Fase 2 · Preparación (12 semanas · Modelo de las 4 Zonas)',
      badge: `${horasSemana} h/sem · ${bloquesPomodoroSemana} bloques 50/10`,
      acciones: [
        `Distribución semanal en Pomodoro extendido (50 min foco / 10 min pausa): Estudio 40% (${zonas[0].horasSem} h), Práctica 30% (${zonas[1].horasSem} h), Simulacros 20% (${zonas[2].horasSem} h) y Recuperación 10% (${zonas[3].horasSem} h).`,
        'Semanas 1–4: Fundamentos normativos y competencias funcionales del manual de funciones.',
        'Semanas 5–8: Práctica intensiva por subtemas débiles y Juicio Situacional (PJS).',
        'Semanas 9–10: Simulacros completos cronometrados con retroalimentación normativa en servidor.',
      ],
    },
    {
      fase: 'Fase 3 · Cierre (72 h antes cierre SIMO / Semanas 11–12 intocables)',
      badge: 'Blindaje final',
      acciones: [
        '72 horas antes del cierre SIMO: congelar cargue de documentos, descargar constancia de inscripción y validar PDFs.',
        'Semanas 11–12 intocables: prohibido iniciar temas nuevos; solo repaso ligero de notas de error, simulacro de calibración y descanso estratégico.',
        '48 horas antes de la prueba escrita: logística de citación, documento original y protocolo de regulación emocional.',
      ],
    },
  ];

  return {
    resumen: {
      aspirante: profile.nombre || profile.email || 'Aspirante CNSC',
      convocatoria,
      nivelLabel: NIVEL_LABELS[nivel],
      nivelKey: nivel,
      horasDia,
      diasSemana,
      horasSemana,
      bloquesPomodoroSemana,
    },
    scorePct,
    vrmRows,
    vaciosCriticos,
    zonas,
    planFases,
    recursos: OFFICIAL_RESOURCES,
  };
}

/**
 * Tarjeta reutilizable de estado bloqueado por consentimiento opt-in (Ley 1581 de 2012).
 */
export function renderLockedAttributeCard(container, { id, title, description, benefit, attrKey, onEnabled }) {
  const card = el('article', null, container, {
    className: 'card optin-locked-card',
    id: id || `locked-${attrKey}`,
  });
  const head = el('div', null, card, { className: 'widget-head' });
  const left = el('div', null, head);
  el('span', 'Atributo desactivado · Consentimiento Opt-In (Ley 1581)', left, { className: 'status-pill is-warn' });
  el('h3', title, left, { className: 'u-mt-8 u-mb-0' });

  el('p', description, card, { className: 'hint u-mt-8' });
  if (benefit) {
    el('p', `Beneficio: ${benefit}`, card, { className: 'optin-benefit-note' });
  }

  const actions = el('div', null, card, { className: 'cta-row u-mt-12' });
  const enableBtn = el('button', 'Habilitar atributo', actions, {
    type: 'button',
    className: 'btn-primary-glow btn-compact',
    dataset: { enableAttr: attrKey },
  });
  const msg = el('p', '', card, { className: 'status-msg', role: 'status', 'aria-live': 'polite' });

  enableBtn.addEventListener('click', async () => {
    enableBtn.disabled = true;
    setStatus(msg, 'Guardando consentimiento en Firestore...');
    try {
      await api.updateProfilePreferences({ [attrKey]: true });
      showToastNotification({
        title: 'Atributo habilitado',
        body: `Activaste "${title}" bajo tu consentimiento en Firestore.`,
        tone: 'ok',
      });
      if (typeof onEnabled === 'function') await onEnabled();
    } catch (err) {
      setStatus(msg, err.message || 'No se pudo habilitar el atributo.', 'error');
      enableBtn.disabled = false;
    }
  });

  return card;
}

/**
 * Renderiza el módulo completo de Carga y Análisis de HV dentro de #d-perfil.
 */
export function renderHvAnalyzerSection(container, { profile, prefs, onPreferencesChanged }) {
  const host = el('section', null, container, {
    id: 'perfil-hv-section',
    'aria-label': 'Carga y análisis de Hoja de Vida CNSC y SIMO',
  });

  if (!prefs.allowHvAnalysis) {
    renderLockedAttributeCard(host, {
      id: 'hv-locked-card',
      title: 'Análisis de Hoja de Vida (HV) y Plan de 12 Semanas',
      description:
        'Para analizar tu Hoja de Vida, soportes de educación/experiencia y generar tu diagnóstico VRM + Valoración de Antecedentes, requerimos tu autorización explícita (Ley 1581 de 2012).',
      benefit:
        'Cruce automático contra criterios CNSC/SIMO, detección de vacíos críticos y plan de acción en 3 fases (Modelo de las 4 Zonas).',
      attrKey: 'allowHvAnalysis',
      onEnabled: onPreferencesChanged,
    });
    return;
  }

  const card = el('article', null, host, { className: 'card hv-analyzer-card' });
  const head = el('div', null, card, { className: 'widget-head' });
  const headLeft = el('div', null, head);
  el('span', 'Módulo HV · CNSC / SIMO · Ley 1581 Activo', headLeft, { className: 'status-pill is-ok' });
  el('h3', 'Carga y Análisis Estratégico de Hoja de Vida (HV)', headLeft, { className: 'u-mt-8 u-mb-0' });

  el(
    'p',
    'Adjunta tu HV en PDF o texto (procesada localmente en tu navegador sin enviar datos a terceros) o ingresa tu información estructurada para evaluar VRM, Valoración de Antecedentes y generar tu plan de 12 semanas.',
    card,
    { className: 'hint u-mt-8' }
  );

  const formWrap = el('div', null, card, { id: 'hv-form-wrap' });
  const startRow = el('div', null, formWrap, { className: 'cta-row u-mt-8 u-mb-12' });
  const revealBtn = el('button', 'Ingresar mi información para empezar a analizar', startRow, {
    type: 'button',
    id: 'hv-open-form-btn',
    className: 'btn-primary-glow btn-compact',
  });
  const fileLabel = el('label', 'Adjuntar HV (PDF / TXT)', startRow, {
    for: 'hv-file-input',
    className: 'btn btn-secondary btn-compact hv-file-label',
  });
  const fileInput = el('input', null, fileLabel, {
    id: 'hv-file-input',
    type: 'file',
    accept: '.pdf,.txt,.md,.csv,.json',
    className: 'visually-hidden',
  });
  const fileStatus = el('p', '', formWrap, { className: 'status-msg', role: 'status', 'aria-live': 'polite' });

  const form = el('form', null, formWrap, { id: 'hv-analysis-form', className: 'hv-form', hidden: false });
  const grid = el('div', null, form, { className: 'hv-form-grid' });

  const convF = el('div', null, grid, { className: 'field' });
  el('label', 'Convocatoria, entidad objetivo o número OPEC', convF, { for: 'hv-convocatoria' });
  const convIn = el('input', null, convF, {
    id: 'hv-convocatoria',
    type: 'text',
    maxLength: 120,
    required: true,
    value: prefs.hvConvocatoria || profile.metaConvocatoria || '',
    placeholder: 'Ej. SENA 4, Territorial, CVC, DIAN · OPEC 123456',
  });

  const nivF = el('div', null, grid, { className: 'field' });
  el('label', 'Nivel jerárquico al que aspiras', nivF, { for: 'hv-nivel' });
  const nivSel = el('select', null, nivF, { id: 'hv-nivel' });
  [
    ['asistencial', 'Asistencial'],
    ['tecnico', 'Técnico / Tecnólogo'],
    ['profesional', 'Profesional'],
  ].forEach(([v, l]) => el('option', l, nivSel, { value: v }));
  nivSel.value = prefs.hvNivel || (profile.nivelEstudios >= 3 ? 'profesional' : profile.nivelEstudios === 2 ? 'tecnico' : 'asistencial');

  const hrsF = el('div', null, grid, { className: 'field' });
  el('label', 'Horas disponibles por día', hrsF, { for: 'hv-horas-dia' });
  const hrsIn = el('input', null, hrsF, {
    id: 'hv-horas-dia',
    type: 'number',
    min: 0.5,
    max: 12,
    step: 0.5,
    value: String(prefs.hvHorasDia || 2),
  });

  const diasF = el('div', null, grid, { className: 'field' });
  el('label', 'Días de estudio por semana', diasF, { for: 'hv-dias-semana' });
  const diasIn = el('input', null, diasF, {
    id: 'hv-dias-semana',
    type: 'number',
    min: 1,
    max: 7,
    value: String(prefs.hvDiasSemana || 5),
  });

  const formF = el('div', null, form, { className: 'field' });
  el('label', 'Formación formal (títulos SENA, técnicos, tecnólogos, pregrado, posgrado)', formF, { for: 'hv-formacion' });
  const formIn = el('input', null, formF, {
    id: 'hv-formacion',
    type: 'text',
    maxLength: 300,
    placeholder: 'Ej. Tecnólogo ADSO SENA, Ingeniería de Sistemas UNAD...',
  });

  const infF = el('div', null, form, { className: 'field' });
  el('label', 'Educación informal y cursos certificables (últimos 5 años)', infF, { for: 'hv-informal' });
  const infIn = el('input', null, infF, {
    id: 'hv-informal',
    type: 'text',
    maxLength: 300,
    placeholder: 'Ej. Diplomado MinTIC, cursos SENA / Google con intensidad horaria...',
  });

  const expF = el('div', null, form, { className: 'field' });
  el('label', 'Experiencia laboral (empresas, cargos y fechas)', expF, { for: 'hv-experiencia' });
  const expIn = el('textarea', null, expF, {
    id: 'hv-experiencia',
    rows: 3,
    maxLength: 1500,
    placeholder: 'Ej. Analista TIC en Empresa X (2022-03 a 2024-11) con funciones administrativas y soporte...',
  });

  const insF = el('div', null, form, { className: 'field' });
  el('label', 'Insignias digitales y certificaciones técnicas (opcional)', insF, { for: 'hv-insignias' });
  const insIn = el('input', null, insF, {
    id: 'hv-insignias',
    type: 'text',
    maxLength: 300,
    placeholder: 'Ej. 9 insignias Cisco en Credly, certificación Google Cloud...',
  });

  const checksWrap = el('div', null, form, { className: 'hv-checks-grid' });
  const addCheck = (id, labelTxt, checked) => {
    const lbl = el('label', null, checksWrap, { className: 'field-inline hv-check-item' });
    const inp = el('input', null, lbl, { id, type: 'checkbox', checked });
    el('span', labelTxt, lbl);
    return inp;
  };
  const chkDiploma = addCheck('hv-chk-diploma', 'Cuento con diploma y acta de grado (o constancia oficial)', true);
  const chkFunciones = addCheck('hv-chk-funciones', 'Mis certificados laborales especifican funciones del cargo', false);
  const chkFechas = addCheck('hv-chk-fechas', 'Todos mis certificados tienen fechas exactas (día/mes/año)', true);

  const rawF = el('div', null, form, { className: 'field u-mt-12' });
  el('label', 'Texto extraído o pegado de tu HV (opcional)', rawF, { for: 'hv-raw-text' });
  const rawIn = el('textarea', null, rawF, {
    id: 'hv-raw-text',
    rows: 3,
    maxLength: 8000,
    placeholder: 'Puedes pegar aquí el resumen de tu HV o adjuntar un archivo arriba para detección automática.',
  });

  const submitRow = el('div', null, form, { className: 'cta-row' });
  const analyzeBtn = el('button', 'Analizar HV y generar Plan de 12 Semanas', submitRow, {
    type: 'submit',
    id: 'hv-analyze-submit',
    className: 'btn-primary-glow',
  });
  const formMsg = el('p', '', form, { className: 'status-msg', role: 'status', 'aria-live': 'polite' });
  const resultsHost = el('div', null, card, { id: 'hv-results-host', className: 'u-mt-16' });

  revealBtn.addEventListener('click', () => {
    form.hidden = false;
    convIn.focus();
  });

  fileInput.addEventListener('change', async () => {
    const file = fileInput.files?.[0];
    if (!file) return;
    setStatus(fileStatus, `Leyendo "${file.name}" localmente (sin enviar a terceros)...`);
    try {
      const extracted = await extractLocalFileText(file);
      rawIn.value = extracted;
      setStatus(
        fileStatus,
        extracted
          ? `Archivo "${file.name}" procesado localmente (${extracted.length} caracteres). Pulsa Analizar HV.`
          : `Archivo "${file.name}" cargado. Si es un PDF escaneado como imagen, completa los campos estructurados abajo.`,
        'ok'
      );
    } catch {
      setStatus(fileStatus, 'No se pudo leer el archivo. Completa los campos estructurados o pega el texto de tu HV.', 'error');
    }
  });

  const paintResults = (analysis) => {
    clear(resultsHost);

    // 1. Resumen estructurado + Anillo de cumplimiento evaluativo
    const summaryCard = el('div', null, resultsHost, { className: 'hv-result-hero' });
    summaryCard.appendChild(
      createProgressRing(analysis.scorePct, `Cumplimiento evaluativo HV: ${analysis.scorePct}%`, {
        size: '124px',
        thickness: '13px',
        sublabel: 'Cumplimiento VRM',
      })
    );
    const sumCol = el('div', null, summaryCard);
    el('span', 'Resumen estructurado del aspirante', sumCol, { className: 'card-tag' });
    el('h4', `${analysis.resumen.aspirante} · ${analysis.resumen.convocatoria}`, sumCol, { className: 'u-mt-8 u-mb-0' });
    el(
      'p',
      `Nivel objetivo: ${analysis.resumen.nivelLabel} · Disponibilidad: ${analysis.resumen.horasDia} h/día × ${analysis.resumen.diasSemana} días (${analysis.resumen.horasSemana} h/semana · ${analysis.resumen.bloquesPomodoroSemana} bloques Pomodoro 50/10 min).`,
      sumCol,
      { className: 'hint u-mt-8' }
    );

    if (analysis.vaciosCriticos.length) {
      const gapsBox = el('div', null, resultsHost, { className: 'coach-alert is-warn u-mt-12' });
      el('strong', `Vacíos críticos detectados (${analysis.vaciosCriticos.length})`, gapsBox);
      const ul = el('ul', null, gapsBox, { className: 'clean-list u-mt-8' });
      for (const gap of analysis.vaciosCriticos) {
        el('li', gap, ul);
      }
    } else {
      el(
        'p',
        'Excelente: no se detectaron vacíos críticos bloqueantes en tus soportes declarados. Valida legibilidad final en SIMO.',
        resultsHost,
        { className: 'coach-alert is-ok u-mt-12' }
      );
    }

    // 2. Tabla de diagnóstico VRM / Valoración de Antecedentes
    const tableWrap = el('div', null, resultsHost, {
      className: 'table-wrapper u-mt-16',
      tabIndex: 0,
      role: 'region',
      'aria-label': 'Diagnóstico VRM y Valoración de Antecedentes',
    });
    const table = el('table', null, tableWrap);
    el('caption', 'Tabla de diagnóstico VRM y Valoración de Antecedentes (CNSC / SIMO)', table);
    const thead = el('thead', null, table);
    const htr = el('tr', null, thead);
    ['Criterio CNSC', 'Soporte evaluado', 'Estado', 'Acción recomendada'].forEach((col) =>
      el('th', col, htr, { scope: 'col' })
    );
    const tbody = el('tbody', null, table);
    for (const row of analysis.vrmRows) {
      const tr = el('tr', null, tbody);
      el('td', row.criterio, tr, { dataset: { label: 'Criterio CNSC' } });
      el('td', row.soporte, tr, { dataset: { label: 'Soporte evaluado' } });
      const stTd = el('td', null, tr, { dataset: { label: 'Estado' } });
      const pillTone = row.estado === 'Apto' ? 'is-ok' : row.estado === 'Ajustar soporte' ? 'is-warn' : 'is-info';
      el('span', row.estado, stTd, { className: `status-pill ${pillTone}` });
      el('td', row.observacion, tr, { dataset: { label: 'Acción recomendada' } });
    }

    // 3. Plan de acción priorizado en 3 fases + Modelo de las 4 Zonas
    el('h4', 'Plan de acción priorizado en 3 fases (12 semanas)', resultsHost, { className: 'u-mt-16 u-mb-8' });
    const phasesGrid = el('div', null, resultsHost, { className: 'hv-phases-grid' });
    for (const p of analysis.planFases) {
      const pCard = el('article', null, phasesGrid, { className: 'card hv-phase-card u-mb-0' });
      const pHead = el('div', null, pCard, { className: 'widget-head' });
      el('strong', p.fase, pHead);
      el('span', p.badge, pHead, { className: 'widget-badge' });
      const ul = el('ul', null, pCard, { className: 'clean-list u-mt-8' });
      for (const act of p.acciones) el('li', act, ul);
    }

    const zonasCard = el('div', null, resultsHost, { className: 'card u-mt-12 u-mb-0' });
    el('strong', 'Distribución semanal · Modelo de las 4 Zonas (Pomodoro extendido 50/10 min)', zonasCard);
    const zonasGrid = el('div', null, zonasCard, { className: 'hv-zones-grid u-mt-8' });
    for (const z of analysis.zonas) {
      const zTile = el('div', null, zonasGrid, { className: 'hv-zone-tile' });
      const zTop = el('div', null, zTile, { className: 'widget-head' });
      el('strong', z.zona, zTop);
      el('span', `${z.pct}% · ${z.horasSem} h`, zTop, { className: 'status-pill is-info' });
      el('p', `${z.bloques} bloque(s) de 50/10 min · ${z.enfoque}`, zTile, { className: 'hint u-mt-8 u-mb-0' });
    }

    // Acción para enviar prioridades a tareas de Mi Panel
    const planActions = el('div', null, resultsHost, { className: 'cta-row u-mt-12' });
    const saveTasksBtn = el('button', '+ Guardar fases prioritarias en mis tareas', planActions, {
      type: 'button',
      id: 'hv-save-tasks-btn',
      className: 'btn-secondary btn-compact',
    });
    saveTasksBtn.addEventListener('click', async () => {
      saveTasksBtn.disabled = true;
      try {
        await api.createTask(
          `HV SIMO (0–7 días): Validar soportes y funciones para ${analysis.resumen.convocatoria}`,
          'alta'
        );
        await api.createTask(
          `Plan 12 semanas (4 Zonas): ${analysis.resumen.horasSemana} h/sem en bloques 50/10 min`,
          'media'
        );
        saveTasksBtn.textContent = 'Metas guardadas en Mi Panel ✓';
        showToastNotification({
          title: 'Plan de acción guardado',
          body: 'Agregamos las metas prioritarias de tu HV a tus tareas en Mi Dashboard.',
          tone: 'ok',
          actionHref: '#mio',
          actionLabel: 'Ir a Mi Dashboard',
        });
      } catch {
        saveTasksBtn.disabled = false;
      }
    });

    // 4. Recursos oficiales TuAsesorCM según la etapa
    el('h4', 'Recursos oficiales TuAsesorCM recomendados para tu etapa', resultsHost, { className: 'u-mt-16 u-mb-8' });
    const resGrid = el('div', null, resultsHost, { className: 'hv-resources-grid' });
    for (const r of analysis.recursos) {
      const rCard = el('article', null, resGrid, { className: 'card service-card u-mb-0' });
      const body = el('div', null, rCard);
      el('span', r.tag, body, { className: 'card-tag' });
      el('h5', r.titulo, body, { className: 'u-mt-8 u-mb-0' });
      el('p', r.descripcion, body, { className: 'hint u-mt-8' });
      const btnClass =
        r.tone === 'primary'
          ? 'btn btn-primary-glow btn-compact'
          : r.tone === 'navy'
            ? 'btn btn-navy btn-compact'
            : r.tone === 'spotify'
              ? 'btn btn-spotify btn-compact'
              : 'btn btn-secondary btn-compact';
      el('a', r.cta, rCard, {
        href: r.url,
        target: '_blank',
        rel: 'noopener noreferrer',
        className: btnClass,
      });
    }
  };

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (!form.reportValidity()) return;
    analyzeBtn.disabled = true;
    setStatus(formMsg, 'Analizando tu Hoja de Vida contra criterios CNSC / SIMO...');
    try {
      const analysis = analyzeHvProfile(
        {
          convocatoria: convIn.value,
          nivel: nivSel.value,
          horasDia: hrsIn.value,
          diasSemana: diasIn.value,
          formacionFormal: formIn.value,
          tieneDiplomaActa: chkDiploma.checked,
          educacionInformal: infIn.value,
          experienciaTexto: expIn.value,
          certsConFunciones: chkFunciones.checked,
          fechasExactas: chkFechas.checked,
          insignias: insIn.value,
          textoLibre: rawIn.value,
        },
        profile
      );

      paintResults(analysis);

      // Persistir solo metadatos no sensibles en Firestore perfiles/{uid}.preferenciasWidget
      await api.updateProfilePreferences({
        hvConvocatoria: analysis.resumen.convocatoria,
        hvNivel: analysis.resumen.nivelKey,
        hvHorasDia: analysis.resumen.horasDia,
        hvDiasSemana: analysis.resumen.diasSemana,
        hvScorePct: analysis.scorePct,
        hvUpdatedAt: new Date().toISOString().slice(0, 10),
      });

      setStatus(
        formMsg,
        `Diagnóstico completado: ${analysis.scorePct}% de cumplimiento evaluativo (${analysis.vaciosCriticos.length} vacío(s) crítico(s)).`,
        'ok'
      );
    } catch (err) {
      setStatus(formMsg, err.message || 'No se pudo completar el análisis de HV.', 'error');
    } finally {
      analyzeBtn.disabled = false;
    }
  });
}
