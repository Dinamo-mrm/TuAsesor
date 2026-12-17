/**
 * Módulo de Acompañamiento Integral del Aspirante (v2.2):
 * - Progress Ring accesible basado en <progress> + conic-gradient + @property (modern-web-guidance/progress-ring).
 * - Agente Coach de Análisis, Sugerencias y Alertas personalizadas según puntajes, perfil y agenda.
 * - Apoyo Psicológico (check-in emocional + respiración cuadrada 4-4-4-4 con botón Pausar/Detener WCAG 2.2.2 + anclaje 5-4-3-2-1).
 * - Apoyo Motriz y Ergonomía de Estudio (pausas activas guiadas de 3 minutos para sesiones largas).
 * - 100 % createElement / textContent (CERO innerHTML).
 */
import { CFG } from '../../config.js';
import { clear, el, setStatus } from '../core/dom.js';

const EMOTIONAL_STATES = [
  {
    id: 'sereno',
    label: 'Sereno y enfocado',
    tip: 'Aprovecha este estado de claridad para una sesión de 20 preguntas cronometradas de tu convocatoria objetivo.',
  },
  {
    id: 'motivado',
    label: 'Motivado',
    tip: 'Excelente impulso. Consolida hoy 1 subtema normativo difícil y anota 3 reglas clave en tus tareas.',
  },
  {
    id: 'ansioso',
    label: 'Ansioso / nervioso',
    tip: 'Antes de responder simulacros, realiza 4 ciclos de respiración cuadrada 4-4-4-4 abajo para bajar la activación fisiológica.',
  },
  {
    id: 'cansado',
    label: 'Cansado mentalmente',
    tip: 'Haz primero la pausa motriz de 3 minutos y repasa únicamente 10 tarjetas rápidas de Taxonomía de Bloom en lugar de exámenes largos.',
  },
  {
    id: 'bloqueado',
    label: 'Bloqueado / con dudas',
    tip: 'No estudies en soledad: aplica el anclaje 5-4-3-2-1 y agenda una mentoría 1:1 para destrabar tus dudas de OPEC o SIMO.',
  },
];

const MOTOR_BREAK_STEPS = [
  'Cuello y hombros: 5 rotaciones lentas hacia atrás y 2 inclinaciones suaves por lado (30 s).',
  'Muñecas y manos: abre y cierra los puños 10 veces y estira palmas al frente para liberar tensión de mouse/teclado (30 s).',
  'Regla visual 20-20-20: mira un punto a más de 6 metros durante 20 segundos y parpadea conscientemente.',
  'Espalda y postura: ponte de pie, estira brazos arriba inhalando profundo y ajusta el apoyo lumbar.',
  'Hidratación consciente: bebe medio vaso de agua antes de retomar la lectura casuística.',
];

let breathingIntervalId = null;

export function destroyWellnessTimers() {
  if (breathingIntervalId) {
    clearInterval(breathingIntervalId);
    breathingIntervalId = null;
  }
}

/**
 * Crea un anillo de progreso semántico (<progress class="progress-ring">) conforme a modern-web-guidance.
 * Incluye fallback MutationObserver cuando CSS `attr(value type(<number>))` no está soportado (ej. Safari).
 */
export function createProgressRing(value, ariaLabel, { size = '120px', thickness = '12px', sublabel = '' } = {}) {
  const safeVal = Math.max(0, Math.min(100, Math.round(Number(value) || 0)));
  const wrapper = document.createElement('div');
  wrapper.className = 'progress-ring-wrapper';

  const prog = document.createElement('progress');
  prog.className = 'progress-ring';
  prog.max = 100;
  prog.value = safeVal;
  prog.setAttribute('value', String(safeVal));
  prog.setAttribute('aria-label', ariaLabel || 'Progreso');
  prog.setAttribute('aria-valuetext', sublabel ? `${safeVal} % (${sublabel})` : `${safeVal} %`);
  prog.style.setProperty('--size', size);
  prog.style.setProperty('--thickness', thickness);
  prog.style.setProperty('--value', String(safeVal));

  // Color semántico según rendimiento
  if (safeVal >= 75) {
    prog.dataset.tone = 'ok';
  } else if (safeVal >= 55) {
    prog.dataset.tone = 'warn';
  } else if (safeVal > 0) {
    prog.dataset.tone = 'err';
  }

  // Fallback explícito cuando attr(value type(<number>)) no es soportado
  if (typeof CSS !== 'undefined' && typeof CSS.supports === 'function' && !CSS.supports('width: attr(value type(<number>))')) {
    const obs = new MutationObserver(() => {
      prog.style.setProperty('--value', prog.getAttribute('value') || '0');
    });
    obs.observe(prog, { attributes: true, attributeFilter: ['value'] });
  }

  const center = document.createElement('div');
  center.className = 'progress-ring-content';
  center.setAttribute('aria-hidden', 'true');
  el('strong', `${safeVal}%`, center);
  if (sublabel) {
    el('span', sublabel, center);
  }

  wrapper.append(prog, center);
  return wrapper;
}

/**
 * Motor determinista del Agente Coach: analiza estadísticas del usuario y genera sugerencias integrales.
 */
export function buildUserCoachingAnalysis({ profile, results = [], tasks = [], appointments = [], wellness = [] }) {
  const myResults = results.filter((r) => !profile?.uid || r.usuarioId === profile.uid);
  const avgPct = myResults.length
    ? Math.round(myResults.reduce((acc, r) => acc + (r.total ? (r.puntaje / r.total) * 100 : 0), 0) / myResults.length)
    : 0;
  const pendingTasks = tasks.filter((t) => !t.completada).length;
  const futureCitas = appointments.filter(
    (c) => (!profile?.uid || c.usuarioId === profile.uid) && c.estado !== 'cancelada' && new Date(c.inicio).getTime() > Date.now()
  );
  const lastMood = wellness[0] || null;

  const alerts = [];
  const suggestions = [];

  if (!myResults.length) {
    alerts.push({ level: 'info', text: 'Sin línea base: aún no presentas tu primer simulacro evaluado en servidor.' });
    suggestions.push({
      area: 'Académico',
      action: 'Inicia un simulacro rápido (10 ítems) en Ley 909 o en tu convocatoria para medir tu punto de partida.',
      href: '#entrenamiento',
      cta: 'Ir al Centro de Entrenamiento',
    });
  } else if (avgPct < 60) {
    alerts.push({
      level: 'err',
      text: `Desempeño en zona de refuerzo (${avgPct} % promedio). Prioriza lectura casuística y retroalimentación normativa.`,
    });
    suggestions.push({
      area: 'Académico + Psicológico',
      action: 'Combina bloques cortos de 10 preguntas con 2 minutos de respiración 4-4-4-4 para reducir fatiga cognitiva.',
      href: '#entrenamiento',
      cta: 'Abrir curso Comprensión Lectora',
    });
  } else if (avgPct < 78) {
    alerts.push({
      level: 'warn',
      text: `Avance intermedio (${avgPct} %). Estás cerca de zona competitiva para lista de elegibles.`,
    });
    suggestions.push({
      area: 'Estrategia CNSC',
      action: 'Refuerza los subtemas con menor porcentaje y sube a sesiones de 20 preguntas cronometradas.',
      href: '#entrenamiento',
      cta: 'Entrenar subtemas débiles',
    });
  } else {
    alerts.push({
      level: 'ok',
      text: `Alto rendimiento sostenido (${avgPct} %). Mantén simulacros completos y afina tu documentación SIMO.`,
    });
    suggestions.push({
      area: 'Consolidación',
      action: 'Programa una auditoría preventiva de hoja de vida SIMO y Valoración de Antecedentes.',
      href: '#agenda',
      cta: 'Agendar auditoría SIMO',
    });
  }

  if (lastMood && (lastMood.estadoEmocional === 'ansioso' || lastMood.estadoEmocional === 'bloqueado')) {
    alerts.push({
      level: 'warn',
      text: `Estado emocional reciente: "${lastMood.estadoEmocional}". Activa la rutina de calma y apoyo 1:1 antes de exámenes largos.`,
    });
  }

  if (pendingTasks >= 4) {
    suggestions.push({
      area: 'Organización',
      action: `Tienes ${pendingTasks} tareas abiertas. Elige hoy solo 2 prioritarias para evitar sobrecarga mental.`,
      href: '#mio',
      cta: 'Enfocar 2 tareas',
    });
  }

  if (!futureCitas.length) {
    suggestions.push({
      area: 'Acompañamiento 1:1',
      action: 'Sin sesiones futuras agendadas. Reserva una revisión personalizada de tu OPEC y sincronízala en Google Calendar.',
      href: '#agenda',
      cta: 'Programar sesión',
    });
  }

  const wellnessScore = Math.min(
    100,
    Math.round(
      (myResults.length ? avgPct * 0.55 : 25) +
        (pendingTasks <= 3 ? 20 : 10) +
        (lastMood?.pausaMotriz ? 15 : 5) +
        (futureCitas.length ? 10 : 5)
    )
  );

  return {
    avgPct,
    testsCount: myResults.length,
    pendingTasks,
    futureCitasCount: futureCitas.length,
    lastMood,
    wellnessScore,
    alerts,
    suggestions,
  };
}

/**
 * Renderiza el panel de Bienestar Integral, Apoyo Psicológico/Motriz y Agente Coach en Mi Panel (#mio).
 */
export function renderWellnessCoachSection(container, { profile, results, tasks, appointments, wellnessHistory = [], onSaveCheckin, onQuickTask }) {
  destroyWellnessTimers();

  const analysis = buildUserCoachingAnalysis({
    profile,
    results,
    tasks,
    appointments,
    wellness: wellnessHistory,
  });

  const section = el('section', null, container, {
    className: 'wellness-shell',
    'aria-label': 'Acompañamiento integral, apoyo psicológico, motriz y agente coach',
  });

  // 1. Tarjeta del Agente Coach (Análisis, Alertas y Sugerencias)
  const coachCard = el('article', null, section, { className: 'card coach-card' });
  const coachHead = el('div', null, coachCard, { className: 'widget-head' });
  el('h3', 'Agente Coach · Análisis y Sugerencias Personalizadas', coachHead);
  el('span', `Índice integral ${analysis.wellnessScore}/100`, coachHead, { className: 'widget-badge' });

  const coachTop = el('div', null, coachCard, { className: 'coach-overview' });
  coachTop.appendChild(
    createProgressRing(analysis.wellnessScore, 'Índice de preparación integral', {
      size: '112px',
      thickness: '12px',
      sublabel: 'Integral',
    })
  );

  const alertsCol = el('div', null, coachTop, { className: 'coach-alerts' });
  for (const al of analysis.alerts) {
    el('p', al.text, alertsCol, { className: `coach-alert is-${al.level}` });
  }
  const suggList = el('div', null, alertsCol, { className: 'coach-suggestions' });
  for (const s of analysis.suggestions.slice(0, 3)) {
    const item = el('div', null, suggList, { className: 'coach-sugg-item' });
    el('strong', `${s.area}: `, item);
    el('span', s.action, item, { className: 'hint' });
    if (s.href && s.cta) {
      el('a', s.cta, item, { href: s.href, className: 'coach-inline-link' });
    }
  }

  // 2. Grid dual: Apoyo Psicológico + Apoyo Motriz / Ergonomía
  const dualGrid = el('div', null, section, { className: 'wellness-grid' });

  // 2A. Apoyo Psicológico y Regulación Emocional
  const psychCard = el('article', null, dualGrid, { className: 'card' });
  const psychHead = el('div', null, psychCard, { className: 'widget-head' });
  el('h3', 'Apoyo Psicológico y Calma Pre-Prueba', psychHead);
  el('span', 'Bienestar emocional', psychHead, { className: 'widget-badge' });
  el('p', '¿Cómo te sientes hoy frente a tu proceso? Registra tu estado para ajustar tu plan:', psychCard, {
    className: 'hint',
  });

  const moodStrip = el('div', null, psychCard, { className: 'badge-row', style: 'margin:10px 0' });
  const moodFeedback = el('p', '', psychCard, { className: 'status-msg', role: 'status', 'aria-live': 'polite' });
  let selectedMood = wellnessHistory[0]?.estadoEmocional || 'sereno';

  EMOTIONAL_STATES.forEach((st) => {
    const b = el('button', st.label, moodStrip, {
      type: 'button',
      className: `chip-btn mood-btn ${selectedMood === st.id ? 'is-active' : ''}`,
      dataset: { mood: st.id },
    });
    b.addEventListener('click', async () => {
      selectedMood = st.id;
      moodStrip.querySelectorAll('.mood-btn').forEach((n) => n.classList.toggle('is-active', n.dataset.mood === st.id));
      setStatus(moodFeedback, st.tip, 'ok');
      if (typeof onSaveCheckin === 'function') {
        try {
          await onSaveCheckin({
            estadoEmocional: st.id,
            energia: st.id === 'cansado' || st.id === 'bloqueado' ? 2 : 4,
            pausaMotriz: false,
            nota: st.label,
          });
        } catch {
          // Mantiene feedback local si almacenamiento está temporalmente restringido
        }
      }
    });
  });

  // Respiración cuadrada 4-4-4-4 con control explícito Pausar/Detener (WCAG 2.2.2)
  const breathBox = el('div', null, psychCard, { className: 'breath-widget' });
  const breathPhase = el('strong', 'Respiración Cuadrada 4-4-4-4 · Lista para iniciar', breathBox, {
    id: 'breath-phase-label',
  });
  const breathSub = el(
    'p',
    'Reduce la ansiedad en 60 segundos: Inhala 4s → Sostén 4s → Exhala 4s → Pausa 4s.',
    breathBox,
    { className: 'hint', style: 'margin:4px 0 10px' }
  );
  const breathActions = el('div', null, breathBox, { className: 'badge-row' });
  const breathBtn = el('button', 'Iniciar respiración guiada', breathActions, {
    type: 'button',
    id: 'wellness-breath-toggle',
    className: 'btn-secondary btn-compact',
  });
  const breathReset = el('button', 'Detener', breathActions, {
    type: 'button',
    className: 'btn-secondary btn-compact',
  });

  const phases = [
    'Inhala suavemente por la nariz (4 s)',
    'Sostén el aire sin tensión (4 s)',
    'Exhala despacio por la boca (4 s)',
    'Descansa los hombros antes de inhalar (4 s)',
  ];
  let phaseIdx = 0;
  let secInPhase = 4;
  let running = false;

  const stopBreath = () => {
    destroyWellnessTimers();
    running = false;
    phaseIdx = 0;
    secInPhase = 4;
    breathBtn.textContent = 'Iniciar respiración guiada';
    breathPhase.textContent = 'Respiración Cuadrada 4-4-4-4 · Pausada';
    breathSub.textContent = 'Puedes retomarla en cualquier momento antes de presentar tus pruebas.';
  };

  breathBtn.addEventListener('click', () => {
    if (running) {
      destroyWellnessTimers();
      running = false;
      breathBtn.textContent = 'Reanudar respiración';
      breathPhase.textContent = 'Ejercicio en pausa';
      return;
    }
    running = true;
    breathBtn.textContent = 'Pausar respiración';
    breathPhase.textContent = `${phases[phaseIdx]} · ${secInPhase}s`;
    breathingIntervalId = setInterval(() => {
      secInPhase -= 1;
      if (secInPhase <= 0) {
        phaseIdx = (phaseIdx + 1) % phases.length;
        secInPhase = 4;
      }
      breathPhase.textContent = `${phases[phaseIdx]} · ${secInPhase}s`;
    }, 1000);
  });
  breathReset.addEventListener('click', stopBreath);

  // 2B. Apoyo Motriz y Ergonomía de Estudio
  const motorCard = el('article', null, dualGrid, { className: 'card' });
  const motorHead = el('div', null, motorCard, { className: 'widget-head' });
  el('h3', 'Apoyo Motriz y Pausas Activas (3 min)', motorHead);
  const motorBadge = el('span', '0/5 completados', motorHead, { className: 'widget-badge' });
  el('p', 'Protege tu postura, visión y manos en jornadas largas de lectura normativa:', motorCard, {
    className: 'hint',
  });

  const motorList = el('div', null, motorCard, { className: 'motor-checklist' });
  const motorMsg = el('p', '', motorCard, { className: 'status-msg', role: 'status', 'aria-live': 'polite' });
  let checkedCount = 0;

  MOTOR_BREAK_STEPS.forEach((stepTxt, i) => {
    const lbl = el('label', null, motorList, { className: 'field-inline motor-item' });
    const cb = el('input', null, lbl, { type: 'checkbox', id: `motor-step-${i}` });
    el('span', stepTxt, lbl);
    cb.addEventListener('change', async () => {
      checkedCount = motorList.querySelectorAll('input[type="checkbox"]:checked').length;
      motorBadge.textContent = `${checkedCount}/${MOTOR_BREAK_STEPS.length} completados`;
      if (checkedCount === MOTOR_BREAK_STEPS.length) {
        setStatus(motorMsg, '¡Pausa activa motriz completada! Tu cuerpo y mente están listos para continuar.', 'ok');
        if (typeof onSaveCheckin === 'function') {
          try {
            await onSaveCheckin({
              estadoEmocional: selectedMood,
              energia: 5,
              pausaMotriz: true,
              nota: 'Pausa motriz y ergonómica 5/5 completada',
            });
          } catch {
            // Silencioso si no hay Firestore activo
          }
        }
      }
    });
  });

  const motorActions = el('div', null, motorCard, { className: 'cta-row', style: 'margin-top:10px' });
  if (typeof onQuickTask === 'function') {
    const addRoutineBtn = el('button', 'Agregar pausa activa diaria a Tareas', motorActions, {
      type: 'button',
      className: 'btn-secondary btn-compact',
    });
    addRoutineBtn.addEventListener('click', async () => {
      addRoutineBtn.disabled = true;
      await onQuickTask('Realizar pausa motriz y respiración 4-4-4-4 antes del simulacro');
      setStatus(motorMsg, 'Rutina agregada a tu Plan de Estudio.', 'ok');
    });
  }
  el('a', 'Hablar con mi asesor por WhatsApp', motorActions, {
    href: `https://wa.me/${CFG.contact.whatsappNumber}?text=${encodeURIComponent(
      'Hola Tú Asesor, deseo acompañamiento personalizado para mi plan de estudio y preparación emocional CNSC.'
    )}`,
    target: '_blank',
    rel: 'noopener noreferrer',
    className: 'btn btn-secondary btn-compact',
  });
}
