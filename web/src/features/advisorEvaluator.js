/**
 * Panel de Evaluación del Asesorado (v4.3 — Rúbrica CNSC 6D, Dictamen, Plan de Acción e Historial).
 * Permite al asesor (root/admin) evaluar formalmente a cada asesorado con:
 *  - Selector de asesorado + contexto en vivo (simulacros, madurez PDCA, mensualidad)
 *  - Rúbrica interactiva de 6 competencias CNSC (sliders 1–5 con <output> y cálculo ponderado /100)
 *  - Prellenado inteligente desde la analítica real del aspirante
 *  - Gráfico SVG en tiempo real + anillo de calificación + dictamen de viabilidad
 *  - Historial evolutivo de evaluaciones en /perfiles/{uid}/evaluaciones_asesor
 *  - Tarjeta reutilizable para el asesorado en #informes y en el modal de informe individual
 *
 * REGLA CISO: 100 % createElement / textContent (CERO innerHTML), cero inline style=.
 */
import { CFG } from '../../config.js';
import { createBarChart } from '../core/charts.js';
import { clear, el, formatShortDateCO, setStatus } from '../core/dom.js';
import { enhanceAccessibleSwitches } from '../core/formA11y.js';
import { api } from '../services/api.js';
import { computeProfileCompleteness } from '../widgets/dashboardWidgets.js';
import { buildContinuousImprovementAnalysis } from './postulationsEngine.js';
import { createProgressRing } from './wellnessCoach.js';

export const RUBRICA_COMPETENCIAS = [
  {
    key: 'perfilSimoVrm',
    label: 'Cumplimiento VRM y Hoja de Vida SIMO',
    short: 'SIMO / VRM',
    hint: 'Certificados con funciones claras, fechas exactas, soportes académicos y sin riesgo de inadmisión.',
    weight: 0.2,
  },
  {
    key: 'dominioNormativo',
    label: 'Dominio Normativo CNSC',
    short: 'Normativa',
    hint: 'Manejo de Constitución, Ley 909, CPACA, Decreto 1083 y normativa específica de la convocatoria.',
    weight: 0.22,
  },
  {
    key: 'juicioSituacional',
    label: 'Juicio Situacional (PJS / Bloom)',
    short: 'Juicio PJS',
    hint: 'Aplicación práctica de casos funcionales y comportamentales según nivel jerárquico OPEC.',
    weight: 0.22,
  },
  {
    key: 'gestionTiempo',
    label: 'Gestión del Tiempo y Lectura Crítica',
    short: 'Tiempo',
    hint: 'Ritmo de respuesta en pruebas cronometradas (7 min y bancos completos) sin bloqueos.',
    weight: 0.14,
  },
  {
    key: 'constanciaHabito',
    label: 'Disciplina, Racha y Cumplimiento de Tareas',
    short: 'Constancia',
    hint: 'Asistencia a sesiones, racha semanal de estudio, tareas ejecutadas y escucha del pódcast.',
    weight: 0.12,
  },
  {
    key: 'preparacionEmocional',
    label: 'Temple Emocional y Estrategia de Examen',
    short: 'Temple',
    hint: 'Control de ansiedad ante evaluación, pausas activas y toma de decisiones bajo presión.',
    weight: 0.1,
  },
];

export const FASES_CONCURSO = [
  { value: 'diagnostico', label: '1. Diagnóstico y selección de vacante OPEC' },
  { value: 'vrm_simo', label: '2. Blindaje SIMO y Verificación VRM' },
  { value: 'simulacros', label: '3. Entrenamiento y simulacros temáticos' },
  { value: 'pruebas_escritas', label: '4. Recta final de pruebas escritas' },
  { value: 'antecedentes', label: '5. Valoración de antecedentes (+10 pts HV)' },
  { value: 'entrevista', label: '6. Preparación de entrevista / prueba práctica' },
  { value: 'lista_elegibles', label: '7. Lista de elegibles y nombramiento' },
];

export const DICTAMENES_ASESOR = {
  listo_competir: {
    label: 'Listo para competir',
    pillClass: 'is-ok',
    summary: 'Nivel competitivo consolidado para aspirar a los primeros puestos en lista de elegibles.',
  },
  en_progreso: {
    label: 'En progreso sólido',
    pillClass: 'is-info',
    summary: 'Avance consistente; requiere sostener simulacros y cerrar brechas específicas.',
  },
  requiere_refuerzo: {
    label: 'Requiere refuerzo focalizado',
    pillClass: 'is-warn',
    summary: 'Necesita plan intensivo en ejes normativos/PJS y seguimiento semanal cercano.',
  },
  riesgo_vrm: {
    label: 'Alerta prioritaria VRM / Base',
    pillClass: 'is-warn',
    summary: 'Prioridad inmediata en documentos SIMO o línea base antes de avanzar de fase.',
  },
};

const LEVEL_NAMES = {
  1: 'Inicial',
  2: 'En desarrollo',
  3: 'Intermedio',
  4: 'Competente',
  5: 'Sobresaliente',
};

function getFaseLabel(val) {
  return FASES_CONCURSO.find((f) => f.value === val)?.label || 'Diagnóstico';
}

function getDictamenMeta(val) {
  return DICTAMENES_ASESOR[val] || DICTAMENES_ASESOR.en_progreso;
}

/**
 * Calcula el puntaje general ponderado (0–100) y dictamen sugerido a partir de la rúbrica 6D (valores 1..5).
 */
export function computeAdvisorRubricScore(rubrica = {}) {
  let weighted = 0;
  let totalW = 0;
  for (const dim of RUBRICA_COMPETENCIAS) {
    const raw = Number(rubrica[dim.key]);
    const val = Number.isFinite(raw) ? Math.max(1, Math.min(5, Math.round(raw))) : 3;
    weighted += (val / 5) * 100 * dim.weight;
    totalW += dim.weight;
  }
  const puntajeGeneral = totalW > 0 ? Math.round(weighted / totalW) : 60;
  let suggestedDictamen = 'en_progreso';
  if (Number(rubrica.perfilSimoVrm) <= 1 || puntajeGeneral < 42) {
    suggestedDictamen = 'riesgo_vrm';
  } else if (puntajeGeneral >= 80) {
    suggestedDictamen = 'listo_competir';
  } else if (puntajeGeneral >= 60) {
    suggestedDictamen = 'en_progreso';
  } else {
    suggestedDictamen = 'requiere_refuerzo';
  }
  return { puntajeGeneral, suggestedDictamen };
}

/**
 * Sugiere valores iniciales de rúbrica (1..5) basados en analítica real del asesorado.
 */
export function suggestRubricFromAnalytics({ profile = {}, results = [], pdca = null, coach = null }) {
  const completeness = computeProfileCompleteness(profile);
  const avgPct = Number(coach?.avgPct || pdca?.avgPct || 0);
  const testsCount = Array.isArray(results) ? results.length : Number(coach?.testsCount || 0);
  const maturity = Number(pdca?.maturityIndex || 50);
  const act = Array.isArray(profile?.autoevaluacion) ? profile.autoevaluacion : [3, 3, 3];
  const actAvg = act.reduce((a, b) => a + (Number(b) || 3), 0) / Math.max(1, act.length);

  const toScale = (pct) => Math.max(1, Math.min(5, Math.round((pct / 100) * 4 + 1)));
  return {
    perfilSimoVrm: toScale(completeness),
    dominioNormativo: testsCount ? toScale(avgPct) : 2,
    juicioSituacional: testsCount ? toScale(Math.max(25, avgPct - 4)) : 2,
    gestionTiempo: testsCount >= 3 ? toScale(Math.min(95, avgPct + 5)) : testsCount >= 1 ? 3 : 2,
    constanciaHabito: toScale(maturity),
    preparacionEmocional: Math.max(1, Math.min(5, Math.round(actAvg))),
  };
}

/**
 * Renderiza el Panel de Evaluación del Asesorado completo dentro del Dashboard Ejecutivo (#panel).
 */
export function renderAdvisorEvaluationPanel(
  container,
  { userAnalytics = [], initialUid = '', onOpenUserReport = null, onProfileUpdated = null } = {}
) {
  clear(container);

  if (!userAnalytics.length) {
    el('p', 'Aún no hay asesorados registrados para evaluar.', container, { className: 'hint' });
    return;
  }

  // Priorizar asesorados (rol !== 'root') al inicio del selector
  const ordered = [...userAnalytics].sort((a, b) => {
    const aRoot = a.user.rol === 'root' ? 1 : 0;
    const bRoot = b.user.rol === 'root' ? 1 : 0;
    if (aRoot !== bRoot) return aRoot - bRoot;
    return String(a.user.nombre || a.user.email || '').localeCompare(String(b.user.nombre || b.user.email || ''), 'es');
  });

  let selectedUid =
    initialUid && ordered.some((x) => x.user.uid === initialUid) ? initialUid : ordered[0].user.uid;

  // 1. Barra superior: selector de asesorado + contexto instantáneo
  const topCard = el('article', null, container, { className: 'card eval-selector-card' });
  const topRow = el('div', null, topCard, { className: 'eval-selector-row' });

  const selField = el('div', null, topRow, { className: 'field eval-select-field u-mb-0' });
  el('label', 'Asesorado a evaluar', selField, { for: 'eval-mentee-select' });
  const menteeSelect = el('select', null, selField, { id: 'eval-mentee-select' });
  for (const item of ordered) {
    const u = item.user;
    const label = `${u.nombre || u.email || u.uid} · ${(u.rol || 'usuario').toUpperCase()} (${item.results.length} eval. · ${item.coach.avgPct}%)`;
    el('option', label, menteeSelect, { value: u.uid });
  }
  menteeSelect.value = selectedUid;

  const topActions = el('div', null, topRow, { className: 'cta-row eval-top-actions' });
  const suggestBtn = el('button', 'Sugerir desde analítica', topActions, {
    type: 'button',
    id: 'eval-auto-suggest-btn',
    className: 'btn-secondary btn-compact',
  });
  const openRepBtn = el('button', 'Ver informe completo', topActions, {
    type: 'button',
    id: 'eval-open-report-btn',
    className: 'btn-secondary btn-compact',
  });

  const contextStrip = el('div', null, topCard, { id: 'eval-mentee-context', className: 'eval-context-strip u-mt-12' });
  const statusMsg = el('p', '', container, {
    id: 'advisor-eval-status',
    className: 'status-msg',
    role: 'status',
    'aria-live': 'polite',
  });

  // 2. Grid principal de evaluación (Formulario Rúbrica izquierda | Vista previa + Historial derecha)
  const mainGrid = el('div', null, container, { className: 'eval-workspace-grid' });
  const leftCol = el('div', null, mainGrid, { className: 'eval-col-form' });
  const rightCol = el('div', null, mainGrid, { className: 'eval-col-preview' });

  // Estado local del formulario actual
  const rubricState = {
    perfilSimoVrm: 3,
    dominioNormativo: 3,
    juicioSituacional: 3,
    gestionTiempo: 3,
    constanciaHabito: 3,
    preparacionEmocional: 3,
  };
  let manualDictamen = false;
  let currentEvals = [];

  // Contenedores dinámicos
  const formCard = el('article', null, leftCol, { className: 'card' });
  el('h3', 'Rúbrica de evaluación CNSC y plan de acción', formCard, { className: 'u-mb-0' });
  el(
    'p',
    'Califica cada dimensión de 1 (Inicial) a 5 (Sobresaliente). El puntaje global y el dictamen sugerido se actualizan al instante.',
    formCard,
    { className: 'hint u-mt-8' }
  );

  const form = el('form', null, formCard, { id: 'advisor-eval-form' });

  // Metadatos del concurso
  const metaGrid = el('div', null, form, { className: 'eval-meta-grid' });

  const opecField = el('div', null, metaGrid, { className: 'field' });
  el('label', 'Convocatoria / OPEC objetivo', opecField, { for: 'eval-opec' });
  const opecInput = el('input', null, opecField, {
    id: 'eval-opec',
    name: 'convocatoriaOpec',
    type: 'text',
    maxLength: 140,
    placeholder: 'Ej. Territoriales 2026 · OPEC 198432 (Profesional)',
  });

  const faseField = el('div', null, metaGrid, { className: 'field' });
  el('label', 'Fase actual del proceso', faseField, { for: 'eval-fase' });
  const faseSelect = el('select', null, faseField, { id: 'eval-fase', name: 'faseConcurso' });
  for (const f of FASES_CONCURSO) {
    el('option', f.label, faseSelect, { value: f.value });
  }

  const dictField = el('div', null, metaGrid, { className: 'field' });
  el('label', 'Dictamen del asesor', dictField, { for: 'eval-dictamen' });
  const dictSelect = el('select', null, dictField, { id: 'eval-dictamen', name: 'dictamen' });
  for (const [k, meta] of Object.entries(DICTAMENES_ASESOR)) {
    el('option', meta.label, dictSelect, { value: k });
  }
  dictSelect.addEventListener('change', () => {
    manualDictamen = true;
    paintLivePreview();
  });

  const nextField = el('div', null, metaGrid, { className: 'field' });
  el('label', 'Próxima revisión sugerida', nextField, { for: 'eval-next-date' });
  const nextDateInput = el('input', null, nextField, {
    id: 'eval-next-date',
    name: 'proximaRevision',
    type: 'date',
  });

  // Sliders de la rúbrica 6D
  const rubricBox = el('fieldset', null, form, { className: 'eval-rubric-fieldset' });
  el('legend', 'Competencias evaluadas (escala 1 a 5)', rubricBox, { className: 'eval-rubric-legend' });

  const sliderRefs = {};
  const outputRefs = {};

  for (const dim of RUBRICA_COMPETENCIAS) {
    const row = el('div', null, rubricBox, { className: 'eval-rubric-row' });
    const head = el('div', null, row, { className: 'range-head' });
    const inputId = `eval-dim-${dim.key}`;
    el('label', `${dim.label} (${Math.round(dim.weight * 100)}%)`, head, { for: inputId });
    const out = el('output', `3/5 · ${LEVEL_NAMES[3]}`, head, {
      for: inputId,
      className: 'eval-score-output',
    });
    const slider = el('input', null, row, {
      id: inputId,
      name: dim.key,
      type: 'range',
      min: 1,
      max: 5,
      step: 1,
      value: 3,
      dataset: { rubricKey: dim.key },
    });
    el('small', dim.hint, row, { className: 'hint' });

    slider.addEventListener('input', () => {
      const val = Number(slider.value) || 3;
      rubricState[dim.key] = val;
      out.textContent = `${val}/5 · ${LEVEL_NAMES[val]}`;
      if (!manualDictamen) {
        dictSelect.value = computeAdvisorRubricScore(rubricState).suggestedDictamen;
      }
      paintLivePreview();
    });

    sliderRefs[dim.key] = slider;
    outputRefs[dim.key] = out;
  }

  // Campos cualitativos
  const fortField = el('div', null, form, { className: 'field u-mt-12' });
  el('label', 'Fortalezas observadas en el asesorado', fortField, { for: 'eval-fortalezas' });
  const fortInput = el('textarea', null, fortField, {
    id: 'eval-fortalezas',
    name: 'fortalezas',
    rows: 2,
    maxLength: 600,
    placeholder: 'Ej. Excelente comprensión de casos PJS, documentos laborales completos y disciplina diaria.',
  });

  const brechField = el('div', null, form, { className: 'field' });
  el('label', 'Brechas prioritarias a corregir', brechField, { for: 'eval-brechas' });
  const brechInput = el('textarea', null, brechField, {
    id: 'eval-brechas',
    name: 'brechas',
    rows: 2,
    maxLength: 600,
    placeholder: 'Ej. Reforzar términos del CPACA y tiempos de respuesta en preguntas largas de Ley 909.',
  });

  const planField = el('div', null, form, { className: 'field' });
  el('label', 'Plan de acción y compromisos para la próxima sesión', planField, { for: 'eval-plan' });
  const planInput = el('textarea', null, planField, {
    id: 'eval-plan',
    name: 'planAccion',
    rows: 3,
    maxLength: 800,
    required: true,
    placeholder: 'Ej. 1) Completar 2 simulacros de Ley 909 (>75%). 2) Cargar certificado actualizado en SIMO antes del viernes.',
  });

  // Interruptores de visibilidad y sincronización
  const switchesWrap = el('div', null, form, { className: 'user-control-switches u-mb-12' });

  const shareLbl = el('label', null, switchesWrap, { className: 'switch-chip' });
  const shareCb = el('input', null, shareLbl, {
    id: 'eval-share-switch',
    type: 'checkbox',
    checked: true,
  });
  shareCb.setAttribute('switch', '');
  el('span', 'Visible en el panel e informes del asesorado', shareLbl);

  const syncLbl = el('label', null, switchesWrap, { className: 'switch-chip' });
  const syncCb = el('input', null, syncLbl, {
    id: 'eval-sync-note-switch',
    type: 'checkbox',
    checked: true,
  });
  syncCb.setAttribute('switch', '');
  el('span', 'Sincronizar resumen en nota de seguimiento del perfil', syncLbl);

  enhanceAccessibleSwitches(switchesWrap);

  const formActions = el('div', null, form, { className: 'cta-row' });
  const submitBtn = el('button', 'Guardar evaluación oficial', formActions, {
    type: 'submit',
    id: 'eval-submit-btn',
    className: 'btn-primary-glow',
  });
  const waBtn = el('a', 'Enviar resumen por WhatsApp ↗', formActions, {
    id: 'eval-whatsapp-btn',
    href: `https://wa.me/${CFG.contact.whatsappNumber}`,
    target: '_blank',
    rel: 'noopener noreferrer',
    className: 'btn btn-secondary btn-compact',
  });
  const printBtn = el('button', 'Imprimir / PDF', formActions, {
    type: 'button',
    className: 'btn-secondary btn-compact',
  });
  printBtn.addEventListener('click', () => window.print());

  // Columna derecha: tarjeta de vista previa en vivo + historial de evaluaciones
  const previewCard = el('article', null, rightCol, { className: 'card eval-preview-card' });
  const previewHost = el('div', null, previewCard, { id: 'eval-live-preview' });

  const historyCard = el('article', null, rightCol, { className: 'card u-mt-16' });
  const historyHead = el('div', null, historyCard, { className: 'widget-head' });
  el('h3', 'Historial de evaluaciones del asesor', historyHead, { className: 'u-mb-0' });
  const historyCountBadge = el('span', '0', historyHead, { className: 'widget-badge' });
  const historyHost = el('div', null, historyCard, { id: 'eval-history-list', className: 'u-mt-12' });

  const getCurrentEntry = () => ordered.find((x) => x.user.uid === selectedUid) || ordered[0];

  function applyRubricValues(vals) {
    for (const dim of RUBRICA_COMPETENCIAS) {
      const v = Math.max(1, Math.min(5, Math.round(Number(vals[dim.key]) || 3)));
      rubricState[dim.key] = v;
      if (sliderRefs[dim.key]) sliderRefs[dim.key].value = String(v);
      if (outputRefs[dim.key]) outputRefs[dim.key].textContent = `${v}/5 · ${LEVEL_NAMES[v]}`;
    }
    const calc = computeAdvisorRubricScore(rubricState);
    if (!manualDictamen) dictSelect.value = calc.suggestedDictamen;
    paintLivePreview();
  }

  function updateWhatsAppHref() {
    const entry = getCurrentEntry();
    const u = entry.user;
    const calc = computeAdvisorRubricScore(rubricState);
    const dictMeta = getDictamenMeta(dictSelect.value);
    const summaryText = [
      `Hola ${u.nombre || 'aspirante'}, te comparto tu evaluación oficial en TuAsesorCM:`,
      `• Puntaje de preparación: ${calc.puntajeGeneral}/100 (${dictMeta.label})`,
      `• Fase: ${getFaseLabel(faseSelect.value)}`,
      opecInput.value.trim() ? `• Convocatoria/OPEC: ${opecInput.value.trim()}` : '',
      planInput.value.trim() ? `• Plan de acción: ${planInput.value.trim()}` : '',
    ]
      .filter(Boolean)
      .join('\n');
    waBtn.href = `https://wa.me/${CFG.contact.whatsappNumber}?text=${encodeURIComponent(summaryText)}`;
  }

  function paintLivePreview() {
    clear(previewHost);
    const entry = getCurrentEntry();
    const calc = computeAdvisorRubricScore(rubricState);
    const dictMeta = getDictamenMeta(dictSelect.value);

    const head = el('div', null, previewHost, { className: 'widget-head' });
    el('h3', 'Calificación en vivo', head, { className: 'u-mb-0' });
    el('span', dictMeta.label, head, { className: `status-pill ${dictMeta.pillClass}` });

    const hero = el('div', null, previewHost, { className: 'eval-preview-hero u-mt-12' });
    hero.appendChild(
      createProgressRing(calc.puntajeGeneral, `Puntaje de preparación de ${entry.user.nombre || 'asesorado'}`, {
        size: '112px',
        thickness: '12px',
        sublabel: 'Rúbrica 6D',
      })
    );
    const heroInfo = el('div', null, hero);
    el('strong', `${calc.puntajeGeneral} / 100 puntos`, heroInfo, { className: 'eval-score-big' });
    el('p', dictMeta.summary, heroInfo, { className: 'hint u-mt-8 u-mb-0' });

    const chartWrap = el('div', null, previewHost, { className: 'u-mt-12' });
    chartWrap.appendChild(
      createBarChart({
        orientation: 'horizontal',
        unit: '%',
        ariaLabel: 'Desempeño por competencia CNSC en la rúbrica',
        items: RUBRICA_COMPETENCIAS.map((dim) => ({
          label: dim.short,
          value: Math.round((rubricState[dim.key] / 5) * 100),
        })),
      })
    );

    updateWhatsAppHref();
  }

  function paintContextStrip() {
    clear(contextStrip);
    const entry = getCurrentEntry();
    const u = entry.user;
    const pdca = buildContinuousImprovementAnalysis({
      profile: u,
      results: entry.results,
      tasks: [],
      appointments: entry.appointments,
      payments: entry.payments,
    });
    const lastEval = currentEvals[0] || null;

    const tiles = [
      [
        'Asesorado',
        u.nombre || u.email || u.uid,
        `${u.ciudad || 'Colombia'} · ${(u.rol || 'usuario').toUpperCase()}`,
      ],
      [
        'Simulacros CNSC',
        `Promedio ${entry.coach.avgPct}%`,
        `${entry.results.length} evaluación(es) registrada(s)`,
      ],
      [
        'Madurez PDCA',
        `${pdca.maturityIndex} / 100`,
        pdca.trendLabel,
      ],
      [
        'Última evaluación asesor',
        lastEval ? `${lastEval.puntajeGeneral} / 100` : 'Sin registro',
        lastEval ? getDictamenMeta(lastEval.dictamen).label : 'Guarda la primera línea base',
      ],
    ];
    for (const [lbl, val, meta] of tiles) {
      const t = el('div', null, contextStrip, { className: 'eval-context-tile' });
      el('span', lbl, t, { className: 'eval-context-label' });
      el('strong', val, t, { className: 'eval-context-val' });
      el('small', meta, t, { className: 'eval-context-meta' });
    }
  }

  function paintHistory() {
    clear(historyHost);
    historyCountBadge.textContent = String(currentEvals.length);

    if (!currentEvals.length) {
      el(
        'p',
        'Aún no hay evaluaciones oficiales registradas para este asesorado. Completa la rúbrica y guarda la primera línea base.',
        historyHost,
        { className: 'hint u-mb-0' }
      );
      return;
    }

    currentEvals.forEach((ev, idx) => {
      const prev = currentEvals[idx + 1];
      const delta = prev ? ev.puntajeGeneral - prev.puntajeGeneral : null;
      const dictMeta = getDictamenMeta(ev.dictamen);

      const item = el('article', null, historyHost, { className: 'eval-history-item' });
      const head = el('div', null, item, { className: 'widget-head' });
      const left = el('div', null, head);
      el('strong', `${ev.puntajeGeneral}/100 · ${dictMeta.label}`, left);
      el(
        'div',
        `${formatShortDateCO(ev.creadoEn)} · ${getFaseLabel(ev.faseConcurso)}${ev.convocatoriaOpec ? ` · ${ev.convocatoriaOpec}` : ''}`,
        left,
        { className: 'hint' }
      );

      const badges = el('div', null, head, { className: 'badge-row' });
      if (delta !== null) {
        const sign = delta > 0 ? `+${delta}` : String(delta);
        el('span', `${sign} pts`, badges, {
          className: `status-pill ${delta > 0 ? 'is-ok' : delta < 0 ? 'is-warn' : 'is-info'}`,
        });
      }
      el('span', ev.compartirConAsesorado !== false ? 'Visible asesorado' : 'Interna', badges, {
        className: 'widget-badge',
      });

      if (ev.planAccion) {
        const planP = el('p', null, item, { className: 'eval-history-plan u-mt-8 u-mb-0' });
        el('strong', 'Plan de acción: ', planP);
        el('span', ev.planAccion, planP);
      }

      const det = el('details', null, item, { className: 'ta-accordion u-mt-8' });
      el('summary', 'Ver rúbrica detallada, fortalezas y brechas', det);
      const detBody = el('div', null, det, { className: 'accordion-body' });

      const chips = el('div', null, detBody, { className: 'badge-row u-mb-8' });
      for (const dim of RUBRICA_COMPETENCIAS) {
        const val = ev.rubrica?.[dim.key] ?? 3;
        el('span', `${dim.short}: ${val}/5`, chips, { className: 'widget-badge' });
      }
      if (ev.fortalezas) {
        const fp = el('p', null, detBody, { className: 'hint u-mb-4' });
        el('strong', 'Fortalezas: ', fp);
        el('span', ev.fortalezas, fp);
      }
      if (ev.brechas) {
        const bp = el('p', null, detBody, { className: 'hint u-mb-4' });
        el('strong', 'Brechas: ', bp);
        el('span', ev.brechas, bp);
      }
      if (ev.proximaRevision) {
        el('p', `Próxima revisión: ${ev.proximaRevision}`, detBody, { className: 'hint u-mb-0' });
      }

      const rowActions = el('div', null, item, { className: 'cta-row u-mt-8' });
      const cloneBtn = el('button', 'Usar como base', rowActions, {
        type: 'button',
        className: 'btn-secondary btn-compact',
      });
      cloneBtn.addEventListener('click', () => {
        manualDictamen = false;
        if (ev.rubrica) applyRubricValues(ev.rubrica);
        opecInput.value = ev.convocatoriaOpec || '';
        faseSelect.value = ev.faseConcurso || 'diagnostico';
        dictSelect.value = ev.dictamen || computeAdvisorRubricScore(rubricState).suggestedDictamen;
        fortInput.value = ev.fortalezas || '';
        brechInput.value = ev.brechas || '';
        planInput.value = ev.planAccion || '';
        nextDateInput.value = ev.proximaRevision || '';
        paintLivePreview();
        setStatus(statusMsg, 'Evaluación anterior cargada como base en el formulario.', 'ok');
      });

      const delBtn = el('button', 'Eliminar', rowActions, {
        type: 'button',
        className: 'btn-secondary btn-compact',
      });
      delBtn.addEventListener('click', async () => {
        delBtn.disabled = true;
        try {
          await api.deleteAdvisorEvaluation(selectedUid, ev.id);
          currentEvals = currentEvals.filter((x) => x.id !== ev.id);
          paintContextStrip();
          paintHistory();
          setStatus(statusMsg, 'Evaluación eliminada del historial.', 'ok');
        } catch (err) {
          setStatus(statusMsg, err.message || 'No se pudo eliminar la evaluación.', 'error');
          delBtn.disabled = false;
        }
      });
    });
  }

  async function loadSelectedMentee(uid) {
    selectedUid = uid;
    manualDictamen = false;
    const entry = getCurrentEntry();
    const u = entry.user;

    opecInput.value = u.metaConvocatoria || u.intereses || '';
    faseSelect.value = entry.results.length ? 'simulacros' : 'diagnostico';
    fortInput.value = '';
    brechInput.value = '';
    planInput.value = u.notaSeguimiento || '';

    const pdca = buildContinuousImprovementAnalysis({
      profile: u,
      results: entry.results,
      tasks: [],
      appointments: entry.appointments,
      payments: entry.payments,
    });
    applyRubricValues(suggestRubricFromAnalytics({ profile: u, results: entry.results, pdca, coach: entry.coach }));

    clear(historyHost);
    el('p', 'Cargando historial de evaluaciones del asesorado...', historyHost, { className: 'hint' });
    currentEvals = await api.listAdvisorEvaluations(uid);
    paintContextStrip();
    paintHistory();
  }

  menteeSelect.addEventListener('change', () => {
    setStatus(statusMsg, '');
    loadSelectedMentee(menteeSelect.value);
  });

  suggestBtn.addEventListener('click', () => {
    manualDictamen = false;
    const entry = getCurrentEntry();
    const pdca = buildContinuousImprovementAnalysis({
      profile: entry.user,
      results: entry.results,
      tasks: [],
      appointments: entry.appointments,
      payments: entry.payments,
    });
    applyRubricValues(
      suggestRubricFromAnalytics({ profile: entry.user, results: entry.results, pdca, coach: entry.coach })
    );
    if (!brechInput.value.trim() && pdca.gaps.length) {
      brechInput.value = pdca.gaps.slice(0, 2).join(' ');
    }
    setStatus(statusMsg, 'Rúbrica prellenada automáticamente con base en los simulacros y madurez PDCA.', 'ok');
  });

  openRepBtn.addEventListener('click', () => {
    if (typeof onOpenUserReport === 'function') {
      const entry = getCurrentEntry();
      onOpenUserReport(entry, currentEvals);
    }
  });

  [opecInput, faseSelect, planInput].forEach((node) => {
    node.addEventListener('input', updateWhatsAppHref);
    node.addEventListener('change', updateWhatsAppHref);
  });

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (!form.reportValidity()) return;
    submitBtn.disabled = true;
    setStatus(statusMsg, 'Guardando evaluación oficial del asesorado...');
    try {
      const calc = computeAdvisorRubricScore(rubricState);
      const saved = await api.createAdvisorEvaluation(selectedUid, {
        convocatoriaOpec: opecInput.value.trim(),
        faseConcurso: faseSelect.value,
        dictamen: dictSelect.value,
        puntajeGeneral: calc.puntajeGeneral,
        rubrica: { ...rubricState },
        fortalezas: fortInput.value.trim(),
        brechas: brechInput.value.trim(),
        planAccion: planInput.value.trim(),
        proximaRevision: nextDateInput.value || '',
        compartirConAsesorado: shareCb.checked,
      });

      if (syncCb.checked) {
        const entry = getCurrentEntry();
        const dictMeta = getDictamenMeta(saved.dictamen);
        const noteText = `[Eval ${saved.puntajeGeneral}/100 · ${dictMeta.label}] ${saved.planAccion}`.slice(0, 600);
        try {
          await api.updateAdminUser(selectedUid, { notaSeguimiento: noteText });
          entry.user.notaSeguimiento = noteText;
          if (typeof onProfileUpdated === 'function') onProfileUpdated(selectedUid, noteText);
        } catch {
          // La evaluación ya se guardó correctamente aunque no se sincronice la nota
        }
      }

      currentEvals = [saved, ...currentEvals.filter((x) => x.id !== saved.id)];
      paintContextStrip();
      paintHistory();
      setStatus(
        statusMsg,
        `Evaluación oficial (${saved.puntajeGeneral}/100 · ${getDictamenMeta(saved.dictamen).label}) guardada para ${getCurrentEntry().user.nombre || selectedUid}.`,
        'ok'
      );
    } catch (err) {
      setStatus(statusMsg, err.message || 'No se pudo guardar la evaluación del asesorado.', 'error');
    } finally {
      submitBtn.disabled = false;
    }
  });

  loadSelectedMentee(selectedUid);
}

/**
 * Tarjeta de solo lectura para mostrar al asesorado (en #informes o en el modal de informe individual)
 * la evaluación oficial más reciente emitida por su asesor.
 */
export function renderLatestAdvisorEvalCard(container, evaluations = []) {
  const visible = (evaluations || []).filter((e) => e.compartirConAsesorado !== false);
  if (!visible.length) return null;
  const latest = visible[0];
  const dictMeta = getDictamenMeta(latest.dictamen);

  const card = el('article', null, container, { className: 'card advisor-eval-summary-card' });
  const head = el('div', null, card, { className: 'widget-head' });
  const titleWrap = el('div', null, head);
  el('span', `Evaluación oficial del asesor · ${formatShortDateCO(latest.creadoEn)}`, titleWrap, {
    className: 'card-tag u-mb-0',
  });
  el('h3', `${latest.puntajeGeneral}/100 — ${dictMeta.label}`, titleWrap, { className: 'u-mt-8 u-mb-0' });
  el('span', getFaseLabel(latest.faseConcurso), head, { className: `status-pill ${dictMeta.pillClass}` });

  const bodyGrid = el('div', null, card, { className: 'eval-summary-grid u-mt-12' });
  const left = el('div', null, bodyGrid);
  if (latest.convocatoriaOpec) {
    el('p', `Convocatoria / OPEC: ${latest.convocatoriaOpec}`, left, { className: 'hint u-mt-0' });
  }
  if (latest.fortalezas) {
    const p1 = el('p', null, left, { className: 'u-mb-8' });
    el('strong', 'Fortalezas: ', p1);
    el('span', latest.fortalezas, p1);
  }
  if (latest.brechas) {
    const p2 = el('p', null, left, { className: 'u-mb-8' });
    el('strong', 'Brechas a trabajar: ', p2);
    el('span', latest.brechas, p2);
  }
  if (latest.planAccion) {
    const p3 = el('div', null, left, { className: 'coach-alert is-info' });
    el('strong', 'Plan de acción asignado: ', p3);
    el('span', latest.planAccion, p3);
  }
  if (latest.proximaRevision) {
    el('p', `Próxima revisión programada: ${latest.proximaRevision}`, left, { className: 'hint u-mt-8 u-mb-0' });
  }

  const right = el('div', null, bodyGrid);
  right.appendChild(
    createBarChart({
      orientation: 'horizontal',
      unit: '%',
      ariaLabel: 'Resultados de tu evaluación por competencia CNSC',
      items: RUBRICA_COMPETENCIAS.map((dim) => ({
        label: dim.short,
        value: Math.round(((latest.rubrica?.[dim.key] ?? 3) / 5) * 100),
      })),
    })
  );

  return card;
}
