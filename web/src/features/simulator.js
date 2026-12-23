/**
 * Motor Nativo de Simulacros CNSC / TRI / Comportamental / PJS (Zero-Trust).
 * - Carga únicamente enunciados, casos y opciones desde web/data/simulacros/<id>.json (CERO claves en cliente).
 * - Envía respuestas al servidor (/api/calificar) y renderiza puntaje, diagnóstico por subtema
 *   y retroalimentación normativa ítem por ítem ÚNICAMENTE después de calificar en servidor.
 * - 100 % createElement / textContent (CERO innerHTML).
 */
import { clear, el, setStatus } from '../core/dom.js';
import { api } from '../services/api.js';
import { renderLockedAttributeCard } from './hvAnalyzer.js';
import { createProgressRing } from './wellnessCoach.js';

let activeTimerId = null;

export function destroyActiveSimulator() {
  if (activeTimerId !== null) {
    clearInterval(activeTimerId);
    activeTimerId = null;
  }
}

function formatClock(totalSeconds) {
  const safe = Math.max(0, Math.floor(totalSeconds));
  const m = Math.floor(safe / 60);
  const s = safe % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

/**
 * Renderiza el briefing, ejecución cronometrada y diagnóstico post-envío de un simulacro del catálogo.
 * @param {HTMLElement} container
 * @param {{ simulacroId: string, onBack?: () => void, onTaskCreated?: () => void }} opts
 */
export async function mountTrainingSimulator(container, { simulacroId, onBack, onTaskCreated }) {
  if (!container) return;
  destroyActiveSimulator();
  clear(container);

  const prefs = api.getProfilePreferences();
  if (!prefs.allowFullSimulators) {
    renderLockedAttributeCard(container, {
      id: 'sim-optin-locked',
      title: 'Simuladores completos sin bloqueo',
      description:
        'Habilita el atributo de simuladores completos en tu perfil para presentar cualquiera de los 64 bancos (3.260 ítems) sin el límite promocional de 7 minutos.',
      benefit: 'Acceso directo a simulacros completos cronometrados y retroalimentación normativa en servidor.',
      attrKey: 'allowFullSimulators',
      onEnabled: () => mountTrainingSimulator(container, { simulacroId, onBack, onTaskCreated }),
    });
    if (typeof onBack === 'function') {
      const backBtn = el('button', '← Volver al Centro de Entrenamiento', container, {
        type: 'button',
        className: 'btn-secondary btn-compact u-mt-12',
      });
      backBtn.addEventListener('click', onBack);
    }
    return;
  }

  const canTake = api.profile?.rol === 'root' || api.profile?.rol === 'admin' || Boolean(api.profile?.puedePruebas);
  if (!canTake) {
    const card = el('article', null, container, { className: 'card' });
    el('h3', 'Permiso de pruebas requerido', card);
    el('p', 'Aún no tienes habilitado el permiso para presentar simulacros evaluados en servidor.', card);
    el('p', 'Solicita la activación al administrador de Tú Asesor por WhatsApp.', card, { className: 'hint' });
    if (typeof onBack === 'function') {
      const backBtn = el('button', '← Volver al Centro de Entrenamiento', card, {
        type: 'button',
        className: 'btn-secondary btn-compact',
      });
      backBtn.addEventListener('click', onBack);
    }
    return;
  }

  el('p', 'Cargando simulacro seguro (sin claves en cliente)...', container, { className: 'hint' });

  let sim;
  try {
    sim = await api.loadSimulacro(simulacroId);
  } catch (err) {
    clear(container);
    const errCard = el('article', null, container, { className: 'card' });
    el('p', err.message || 'No se pudo cargar el simulacro.', errCard, {
      className: 'status-msg is-error',
      role: 'alert',
    });
    if (typeof onBack === 'function') {
      const b = el('button', '← Volver', errCard, { type: 'button', className: 'btn-secondary btn-compact' });
      b.addEventListener('click', onBack);
    }
    return;
  }

  renderBriefing(container, sim, { onBack, onTaskCreated });
}

function renderBriefing(container, sim, callbacks) {
  destroyActiveSimulator();
  clear(container);

  const topBar = el('div', null, container, { className: 'training-toolbar' });
  if (typeof callbacks.onBack === 'function') {
    const backBtn = el('button', '← Volver al catálogo', topBar, {
      type: 'button',
      className: 'btn-secondary btn-compact',
      id: 'sim-back-btn',
    });
    backBtn.addEventListener('click', () => {
      destroyActiveSimulator();
      callbacks.onBack();
    });
  }

  const card = el('article', null, container, { className: 'card sim-briefing' });
  const badges = el('div', null, card, { className: 'badge-row' });
  el('span', sim.categoria, badges, { className: 'widget-badge' });
  el('span', `Nivel: ${sim.nivel}`, badges, { className: 'widget-badge' });
  el('span', sim.tipo, badges, { className: 'widget-badge' });

  el('h3', sim.titulo, card, { style: 'margin-top:10px;font-size:1.45rem' });
  el(
    'p',
    'Calificación 100 % en servidor (Zero-Trust). Las claves oficiales y la retroalimentación normativa se revelan exclusivamente después de enviar tus respuestas.',
    card,
    { className: 'hint' }
  );

  const metrics = el('div', null, card, { className: 'kpi-strip' });
  const addMetric = (val, lbl) => {
    const tile = el('div', null, metrics, { className: 'kpi-tile' });
    el('strong', String(val), tile);
    el('span', lbl, tile);
  };
  addMetric(sim.totalPreguntas, 'Preguntas totales');
  addMetric(`${sim.tiempoMinutos} min`, 'Tiempo oficial');
  addMetric('Servidor', 'Calificación');

  if (Array.isArray(sim.marcoNormativo) && sim.marcoNormativo.length) {
    const details = el('details', null, card, { className: 'ta-accordion', open: false });
    el('summary', `Marco normativo cubierto (${sim.marcoNormativo.length} referencias)`, details);
    const body = el('div', null, details, { className: 'accordion-body' });
    const ul = el('ul', null, body, { className: 'clean-list' });
    for (const norm of sim.marcoNormativo) {
      el('li', norm, ul);
    }
  }

  const modeField = el('div', null, card, { className: 'field', style: 'margin-top:16px' });
  el('label', 'Modalidad de entrenamiento', modeField, { for: 'sim-mode-select' });
  const modeSelect = el('select', null, modeField, { id: 'sim-mode-select', name: 'mode' });

  const options = [];
  if (sim.totalPreguntas > 10) {
    options.push({
      count: 10,
      mins: 15,
      label: `Sesión rápida (10 preguntas · 15 min)`,
    });
  }
  if (sim.totalPreguntas > 30) {
    options.push({
      count: 30,
      mins: 38,
      label: `Bloque intermedio (30 preguntas · 38 min)`,
    });
  }
  options.push({
    count: sim.totalPreguntas,
    mins: sim.tiempoMinutos,
    label: `Simulacro completo (${sim.totalPreguntas} preguntas · ${sim.tiempoMinutos} min)`,
  });

  options.forEach((opt, idx) => {
    el('option', opt.label, modeSelect, { value: String(idx) });
  });
  // Por defecto: sesión rápida si es muy largo o completo si es corto
  modeSelect.value = sim.totalPreguntas <= 30 ? String(options.length - 1) : '0';

  const actions = el('div', null, card, { className: 'cta-row' });
  const startBtn = el('button', 'Comenzar simulacro ahora', actions, {
    type: 'button',
    id: 'sim-start-btn',
  });
  startBtn.addEventListener('click', () => {
    const picked = options[Number(modeSelect.value)] || options[options.length - 1];
    const slice = sim.preguntas.slice(0, picked.count);
    runActiveSimulator(container, sim, slice, picked.mins * 60, callbacks);
  });
}

function runActiveSimulator(container, sim, preguntas, durationSec, callbacks) {
  destroyActiveSimulator();
  clear(container);

  const answers = new Map(); // preguntaId -> seleccion (int)
  let currentIdx = 0;
  let remainingSec = durationSec;
  let submitted = false;

  const hud = el('div', null, container, { className: 'card sim-hud' });
  const hudTop = el('div', null, hud, { className: 'sim-hud-top' });
  const titleWrap = el('div', null, hudTop);
  el('strong', sim.titulo, titleWrap);
  const progressText = el('div', '', titleWrap, { className: 'hint', id: 'sim-progress-label' });

  const hudRight = el('div', null, hudTop, { className: 'sim-hud-right' });
  const clockEl = el('span', formatClock(remainingSec), hudRight, {
    className: 'widget-badge sim-clock',
    id: 'sim-clock',
    'aria-label': 'Tiempo restante',
  });
  const exitBtn = el('button', 'Salir', hudRight, {
    type: 'button',
    className: 'btn-secondary btn-compact',
  });
  exitBtn.addEventListener('click', () => {
    destroyActiveSimulator();
    renderBriefing(container, sim, callbacks);
  });

  const progBar = el('progress', '0%', hud, {
    max: preguntas.length,
    value: 0,
    'aria-label': 'Progreso de respuestas',
  });

  const questionMount = el('div', null, container, { id: 'sim-question-mount' });
  const navGridWrap = el('details', null, container, { className: 'card ta-accordion', open: false });
  const navSummary = el('summary', `Mapa de preguntas (0/${preguntas.length} respondidas)`, navGridWrap);
  const navGridBody = el('div', null, navGridWrap, { className: 'accordion-body' });
  const navGrid = el('div', null, navGridBody, { className: 'sim-nav-grid', role: 'group', 'aria-label': 'Saltar a pregunta' });

  const statusMsg = el('p', '', container, {
    id: 'sim-status-msg',
    className: 'status-msg',
    role: 'status',
    'aria-live': 'polite',
  });

  const updateHud = () => {
    const answered = answers.size;
    progressText.textContent = `Pregunta ${currentIdx + 1} de ${preguntas.length} · Respondidas: ${answered}/${preguntas.length}`;
    progBar.value = answered;
    navSummary.textContent = `Mapa de preguntas (${answered}/${preguntas.length} respondidas)`;
  };

  const renderNavDots = () => {
    clear(navGrid);
    preguntas.forEach((q, idx) => {
      const isAnswered = answers.has(q.id);
      const isCurrent = idx === currentIdx;
      const dot = el('button', String(idx + 1), navGrid, {
        type: 'button',
        className: `sim-dot${isAnswered ? ' is-answered' : ''}${isCurrent ? ' is-current' : ''}`,
        'aria-label': `Ir a pregunta ${idx + 1}${isAnswered ? ' (respondida)' : ''}`,
        'aria-current': isCurrent ? 'step' : undefined,
      });
      dot.addEventListener('click', () => {
        currentIdx = idx;
        renderQuestion();
      });
    });
  };

  const submitAll = async (autoByTimeout = false) => {
    if (submitted) return;
    const respuestas = [];
    for (const q of preguntas) {
      if (answers.has(q.id)) {
        respuestas.push({ preguntaId: q.id, seleccion: answers.get(q.id) });
      }
    }
    if (!respuestas.length) {
      setStatus(statusMsg, 'Selecciona al menos una respuesta antes de enviar a calificación.', 'error');
      return;
    }
    if (!autoByTimeout && respuestas.length < preguntas.length) {
      setStatus(
        statusMsg,
        `Te faltan ${preguntas.length - respuestas.length} pregunta(s) por responder. Complétalas o pulsa de nuevo Enviar para calificar las ${respuestas.length} respondidas.`,
        'error'
      );
      if (!submitAll._warnedIncomplete) {
        submitAll._warnedIncomplete = true;
        return;
      }
    }

    submitted = true;
    destroyActiveSimulator();
    const elapsedSec = Math.max(1, durationSec - remainingSec);
    setStatus(statusMsg, 'Calificando respuestas en servidor seguro...');

    try {
      const result = await api.submitQuiz(respuestas, sim.id);
      renderResults(container, sim, preguntas, result, elapsedSec, callbacks);
    } catch (err) {
      submitted = false;
      submitAll._warnedIncomplete = false;
      setStatus(statusMsg, err.message || 'No se pudo calificar el simulacro en el servidor.', 'error');
    }
  };

  const renderQuestion = () => {
    const q = preguntas[currentIdx];
    clear(questionMount);
    updateHud();
    renderNavDots();

    const card = el('article', null, questionMount, { className: 'card sim-qcard' });
    const metaRow = el('div', null, card, { className: 'badge-row' });
    el('span', `Ítem ${currentIdx + 1}/${preguntas.length}`, metaRow, { className: 'widget-badge' });
    if (q.cargo) el('span', q.cargo, metaRow, { className: 'widget-badge' });
    if (q.subtema) el('span', q.subtema, metaRow, { className: 'widget-badge' });
    if (q.dificultad) el('span', q.dificultad, metaRow, { className: 'widget-badge' });

    if (q.caso) {
      const casoBox = el('div', null, card, { className: 'sim-caso' });
      el('strong', 'Contexto / Caso casuístico', casoBox, { className: 'sim-caso-label' });
      el('p', q.caso, casoBox);
    }

    const fs = el('fieldset', null, card, { className: 'sim-fieldset' });
    el('legend', q.enunciado, fs, { className: 'sim-stem' });

    const selectedVal = answers.has(q.id) ? answers.get(q.id) : null;
    (q.opciones || []).forEach((optText, optIdx) => {
      const letter = String.fromCharCode(65 + optIdx);
      const label = el('label', null, fs, {
        className: `sim-option${selectedVal === optIdx ? ' is-selected' : ''}`,
      });
      const radio = el('input', null, label, {
        type: 'radio',
        name: `sim_q_${q.id}`,
        value: String(optIdx),
        checked: selectedVal === optIdx,
      });
      radio.addEventListener('change', () => {
        answers.set(q.id, optIdx);
        submitAll._warnedIncomplete = false;
        setStatus(statusMsg, '');
        fs.querySelectorAll('.sim-option').forEach((n, i) => n.classList.toggle('is-selected', i === optIdx));
        updateHud();
        renderNavDots();
      });
      el('span', `${letter}.`, label, { className: 'sim-opt-key' });
      el('span', optText, label, { className: 'sim-opt-text' });
    });

    const footer = el('div', null, card, { className: 'sim-q-footer' });
    const prevBtn = el('button', '← Anterior', footer, {
      type: 'button',
      className: 'btn-secondary btn-compact',
      disabled: currentIdx === 0,
    });
    prevBtn.addEventListener('click', () => {
      if (currentIdx > 0) {
        currentIdx -= 1;
        renderQuestion();
      }
    });

    const rightBtns = el('div', null, footer, { className: 'cta-row', style: 'margin-top:0' });
    if (currentIdx < preguntas.length - 1) {
      const nextBtn = el('button', 'Siguiente →', rightBtns, {
        type: 'button',
        className: 'btn-compact',
        id: 'sim-next-btn',
      });
      nextBtn.addEventListener('click', () => {
        currentIdx += 1;
        renderQuestion();
      });
    }
    const finishBtn = el('button', 'Finalizar y calificar', rightBtns, {
      type: 'button',
      className: currentIdx === preguntas.length - 1 ? 'btn-compact' : 'btn-secondary btn-compact',
      id: 'sim-finish-btn',
    });
    finishBtn.addEventListener('click', () => submitAll(false));
  };

  activeTimerId = setInterval(() => {
    remainingSec -= 1;
    clockEl.textContent = formatClock(remainingSec);
    if (remainingSec <= 300) clockEl.classList.add('is-danger');
    if (remainingSec <= 0) {
      destroyActiveSimulator();
      submitAll(true);
    }
  }, 1000);

  renderQuestion();
}

function renderResults(container, sim, preguntas, result, elapsedSec, callbacks) {
  clear(container);
  if (typeof window !== 'undefined') {
    window.scrollTo({ top: 0, behavior: 'instant' });
  }
  const qById = new Map(preguntas.map((q) => [q.id, q]));

  const hero = el('article', null, container, { className: 'card sim-result-hero', id: 'sim-results-card' });
  const resultGrid = el('div', null, hero, { className: 'promo-result-grid' });
  resultGrid.appendChild(
    createProgressRing(result.porcentaje, `Puntaje del simulacro ${sim.titulo}`, {
      size: '132px',
      thickness: '14px',
      sublabel: `${result.puntaje}/${result.total}`,
    })
  );

  const infoCol = el('div', null, resultGrid);
  const badges = el('div', null, infoCol, { className: 'badge-row' });
  el('span', 'Calificado en servidor', badges, { className: 'widget-badge' });
  if (result.nivelDesempeno?.nivel) {
    el('span', `Nivel: ${result.nivelDesempeno.nivel}`, badges, { className: 'widget-badge' });
  }

  el('h3', sim.titulo, infoCol, { style: 'margin-top:8px' });
  el(
    'p',
    `Aciertos verificados: ${result.puntaje} de ${result.total} (${result.porcentaje} %) · Tiempo empleado: ${formatClock(elapsedSec)}.`,
    infoCol
  );
  if (result.nivelDesempeno?.recomendacion) {
    el('p', result.nivelDesempeno.recomendacion, infoCol, { className: 'hint' });
  }

  const actions = el('div', null, infoCol, { className: 'cta-row' });
  const retryBtn = el('button', 'Repetir simulacro', actions, { type: 'button', className: 'btn-compact' });
  retryBtn.addEventListener('click', () => renderBriefing(container, sim, callbacks));
  el('a', 'Ver historial en Informes', actions, { href: '#informes', className: 'btn btn-secondary btn-compact' });
  el('a', 'Pausa emocional / motriz', actions, { href: '#mio', className: 'btn btn-secondary btn-compact' });
  if (typeof callbacks.onBack === 'function') {
    const backBtn = el('button', '← Volver al Centro de Entrenamiento', actions, {
      type: 'button',
      className: 'btn-secondary btn-compact',
    });
    backBtn.addEventListener('click', callbacks.onBack);
  }

  // Diagnóstico por subtema + envío directo a Plan de Estudio (Tareas en Mi Panel)
  if (Array.isArray(result.resumenSubtemas) && result.resumenSubtemas.length) {
    const subCard = el('article', null, container, { className: 'card' });
    el('h3', 'Diagnóstico por subtema / competencia', subCard);
    for (const s of result.resumenSubtemas) {
      const row = el('div', null, subCard, { className: 'subtema-row' });
      const head = el('div', null, row, { className: 'widget-head', style: 'margin-bottom:4px' });
      el('span', s.subtema, head, { style: 'font-weight:600' });
      el('span', `${s.correctas}/${s.total} (${s.porcentaje} %)`, head, { className: 'widget-badge' });
      el('progress', `${s.porcentaje}%`, row, { max: 100, value: s.porcentaje, 'aria-label': s.subtema });
    }

    const weakTopics = result.resumenSubtemas.filter((s) => s.porcentaje < 70).slice(0, 3);
    if (weakTopics.length) {
      const taskBtn = el('button', `Agregar ${weakTopics.length} tema(s) débil(es) a mi Plan de Estudio`, subCard, {
        type: 'button',
        className: 'btn-secondary btn-compact',
        id: 'sim-add-weak-tasks',
        style: 'margin-top:12px',
      });
      const taskStatus = el('p', '', subCard, { className: 'status-msg', role: 'status', 'aria-live': 'polite' });
      taskBtn.addEventListener('click', async () => {
        taskBtn.disabled = true;
        setStatus(taskStatus, 'Agregando metas de refuerzo a Mi Panel...');
        try {
          const shortTitle =
            sim.titulo.length > 52 ? `${sim.titulo.slice(0, 52).replace(/\s+\S*$/, '')}…` : sim.titulo;
          for (const wt of weakTopics) {
            await api.createTask(`Reforzar: ${wt.subtema} (${shortTitle})`, 'alta');
          }
          setStatus(taskStatus, 'Temas agregados a tu Plan de Estudio en Mi Panel.', 'ok');
          if (typeof callbacks.onTaskCreated === 'function') callbacks.onTaskCreated();
        } catch (err) {
          setStatus(taskStatus, err.message || 'No se pudieron crear las tareas.', 'error');
          taskBtn.disabled = false;
        }
      });
    }
  }

  // Retroalimentación normativa ítem por ítem (solo recibida post-calificación)
  if (Array.isArray(result.detalle) && result.detalle.length) {
    const revCard = el('article', null, container, { className: 'card' });
    el('h3', 'Retroalimentación normativa ítem por ítem', revCard);
    result.detalle.forEach((item, idx) => {
      const q = qById.get(item.preguntaId);
      const det = el('details', null, revCard, { className: 'ta-accordion', open: !item.acierto && idx < 5 });
      const statusTxt = item.acierto ? 'Correcta' : 'Por reforzar';
      el('summary', `#${idx + 1} · ${statusTxt} · ${item.subtema || 'General'}`, det, {
        className: item.acierto ? 'is-ok-sum' : 'is-err-sum',
      });
      const body = el('div', null, det, { className: 'accordion-body' });
      if (q?.enunciado) el('p', q.enunciado, body, { style: 'font-weight:600' });
      const selTxt = q?.opciones?.[item.seleccion] ?? `Opción ${item.seleccion + 1}`;
      const corrTxt = q?.opciones?.[item.correcta] ?? `Opción ${item.correcta + 1}`;
      el('p', `Tu respuesta: ${String.fromCharCode(65 + item.seleccion)}. ${selTxt}`, body, { className: 'hint' });
      if (!item.acierto) {
        el('p', `Respuesta correcta: ${String.fromCharCode(65 + item.correcta)}. ${corrTxt}`, body, {
          style: 'font-weight:600;color:var(--ok)',
        });
      }
      if (item.norma) el('span', `Norma: ${item.norma}`, body, { className: 'widget-badge' });
      if (item.explicacion) el('p', item.explicacion, body, { style: 'margin-top:8px' });
    });
  }
}
