/**
 * Simulacro Promocional de 7 Minutos integrado en la portada (index.html).
 * - Propósito: experiencia demostrativa inmediata para jóvenes salientes del colegio,
 *   universitarios y profesionales antes de pasar al banco completo de 64 simulacros (3.260 ítems Zero-Trust).
 * - Incluye caso práctico basado en Manual Específico de Funciones Nivel Asistencial sin experiencia
 *   (CVC — Secretario Código 4178 Grado 11) + VRM/SIMO + Ley 909 + Competencias Comportamentales.
 * - 100 % createElement / textContent (CERO innerHTML).
 */
import { CFG } from '../../config.js';
import { $, clear, el } from '../core/dom.js';
import { createProgressRing } from './wellnessCoach.js';

const PROMO_DURATION_SEC = CFG.training?.promoDurationSeconds || 420; // 7 minutos exactos

const PROMO_QUESTIONS = [
  {
    id: 'promo-1',
    area: 'Nivel Asistencial · Gestión Documental (Caso CVC Cód. 4178)',
    caso:
      'Ingresas como Secretario Grado 11 (empleo que no exige experiencia previa). Llega correspondencia externa urgente con solicitud ciudadana y una dependencia pide copia probatoria de la entrega.',
    enunciado:
      '¿Cuál actuación cumple con las funciones esenciales de correspondencia y gestión documental?',
    opciones: [
      'Asignar numeración consecutiva y cronológica, registrar en base de datos, controlar la prueba de entrega y dejar constancia de fiel copia.',
      'Entregar el sobre directamente sin radicar para ahorrar tiempo y avisar verbalmente al jefe.',
      'Archivar el documento original sin distribuirlo hasta fin de mes para consolidar estadísticas.',
    ],
    correcta: 0,
    explicacion:
      'El manual de funciones exige radicación consecutiva y cronológica, registro en base de datos, control de pruebas de entrega y constancia de fiel copia del documento probatorio.',
  },
  {
    id: 'promo-2',
    area: 'Verificación de Requisitos Mínimos (VRM) · SIMO',
    caso:
      'Un aspirante carga en SIMO una certificación laboral que solo indica fechas y cargo, pero omite las funciones desempeñadas.',
    enunciado:
      'Cuando la OPEC exige experiencia relacionada, ¿qué ocurre habitualmente en la etapa de VRM?',
    opciones: [
      'La CNSC presume las funciones según el título del cargo y lo admite automáticamente.',
      'Puede quedar INADMITIDO si no es posible verificar la relación entre sus funciones y el empleo ofertado.',
      'El certificado se valida solo si tiene firma digital, sin importar las funciones.',
    ],
    correcta: 1,
    explicacion:
      'En experiencia relacionada es crítico que la certificación contenga funciones verificables conforme al acuerdo de convocatoria y Decreto 1083 de 2015.',
  },
  {
    id: 'promo-3',
    area: 'Carrera Administrativa · Ley 909 de 2004',
    caso:
      'Un estudiante recién egresado del colegio duda si puede presentarse a un empleo público sin palancas políticas.',
    enunciado:
      '¿Qué principio constitucional y legal garantiza el ingreso en igualdad de condiciones a la carrera administrativa?',
    opciones: [
      'El principio del mérito evaluado mediante concurso público y abierto administrado por la CNSC.',
      'La recomendación exclusiva de un directivo de la entidad territorial.',
      'El sorteo aleatorio entre los primeros inscritos en SIMO.',
    ],
    correcta: 0,
    explicacion:
      'El artículo 125 de la Constitución y la Ley 909 de 2004 consagran el mérito y la igualdad de oportunidades, incluyendo empleos asistenciales sin requisito de experiencia.',
  },
  {
    id: 'promo-4',
    area: 'Competencias Comportamentales · Orientación al Ciudadano',
    caso:
      'En la ventanilla de atención llega un ciudadano molesto porque lleva dos semanas esperando respuesta a su petición.',
    enunciado:
      '¿Qué conducta demuestra mayor nivel en "Orientación al usuario y al ciudadano" y "Manejo de la información"?',
    opciones: [
      'Explicarle que la demora es culpa de otra oficina y pedirle que vuelva la siguiente semana.',
      'Escuchar con respeto, verificar el número de radicado en el aplicativo, informar el estado real y orientar el seguimiento oportuno.',
      'Recibirle una nueva carta idéntica sin revisar el historial para que se retire tranquilo.',
    ],
    correcta: 1,
    explicacion:
      'En pruebas de juicio situacional CNSC se valora la empatía activa, la verificación trazable en aplicativos y la respuesta clara dentro de términos legales.',
  },
  {
    id: 'promo-5',
    area: 'Estrategia Cognitiva y Manejo Emocional en Prueba',
    caso:
      'A mitad del examen escrito te encuentras con un caso extenso que genera ansiedad y sientes que pierdes concentración.',
    enunciado:
      '¿Cuál es la estrategia más efectiva para proteger tu rendimiento y tiempo total?',
    opciones: [
      'Quedarte 12 minutos releyendo la misma pregunta hasta asegurarte al 100 %.',
      'Aplicar una exhalación lenta (4 segundos), descartar distractores extremos, marcar tu mejor opción con criterio normativo y continuar con ritmo.',
      'Responder el resto de la prueba al azar para salir rápido del salón.',
    ],
    correcta: 1,
    explicacion:
      'La regulación respiratoria breve corta el bloqueo por cortisol y la técnica de descarte evita sacrificar preguntas posteriores de mayor seguridad.',
  },
];

let promoTimerId = null;

function formatTimer(sec) {
  const s = Math.max(0, sec);
  const m = Math.floor(s / 60);
  const r = s % 60;
  return `${String(m).padStart(2, '0')}:${String(r).padStart(2, '0')}`;
}

export function destroyPromoSimulator() {
  if (promoTimerId) {
    clearInterval(promoTimerId);
    promoTimerId = null;
  }
}

export function initPromoSimulator() {
  const host = $('promo-simulator-box');
  if (!host) return;
  renderPromoIntro(host);
}

function renderPromoIntro(host) {
  destroyPromoSimulator();
  clear(host);

  const head = el('div', null, host, { className: 'widget-head' });
  el('span', 'Prueba Abierta · 7 Minutos', head, { className: 'card-tag', style: 'margin-bottom:0' });
  el('span', '5 casos reales · Resultado inmediato', head, { className: 'widget-badge' });

  el('h3', 'Simulacro Promocional CNSC (7:00 min)', host, { style: 'margin-top:8px' });
  el(
    'p',
    'Experimenta el formato situacional CNSC directamente aquí sin registro. Incluye un caso real de Nivel Asistencial sin experiencia (CVC Secretario Cód. 4178), verificación SIMO, Ley 909 y manejo emocional. Para acceder a los 64 simulacros completos (3.260 ítems evaluados en servidor), solicita tu acceso oficial.',
    host,
    { className: 'hint' }
  );

  const pills = el('div', null, host, { className: 'badge-row', style: 'margin:10px 0 14px' });
  ['⏱ 7:00 minutos cronometrados', '🎯 Ideal jóvenes, universitarios y profesionales', '🧠 Diagnóstico + tip emocional'].forEach(
    (txt) => el('span', txt, pills, { className: 'widget-badge' })
  );

  const row = el('div', null, host, { className: 'cta-row', style: 'margin-top:6px' });
  const startBtn = el('button', 'Iniciar simulacro gratis (7 min)', row, {
    type: 'button',
    id: 'promo-sim-start',
    className: 'btn-primary-glow',
  });
  el('a', 'Desbloquear 64 simulacros (Catálogo)', row, {
    href: CFG.contact.whatsappCatalogUrl,
    target: '_blank',
    rel: 'noopener noreferrer',
    className: 'btn btn-secondary',
  });

  startBtn.addEventListener('click', () => startPromoRun(host));
}

function startPromoRun(host) {
  destroyPromoSimulator();
  clear(host);

  let remaining = PROMO_DURATION_SEC;
  let idx = 0;
  const answers = new Map();

  const hud = el('div', null, host, { className: 'promo-hud' });
  const stepLabel = el('strong', '', hud);
  const clockBadge = el('span', `⏱ ${formatTimer(remaining)}`, hud, {
    className: 'widget-badge sim-clock',
    id: 'promo-sim-clock',
    role: 'timer',
    'aria-live': 'off',
  });

  const bar = el('progress', '', host, {
    max: PROMO_QUESTIONS.length,
    value: 0,
    'aria-label': 'Avance del simulacro promocional',
    style: 'margin-bottom:14px',
  });

  const stage = el('div', null, host, { id: 'promo-sim-stage' });
  const msg = el('p', '', host, { className: 'status-msg', role: 'status', 'aria-live': 'polite' });

  const finish = (expired = false) => {
    destroyPromoSimulator();
    renderPromoResults(host, answers, PROMO_DURATION_SEC - remaining, expired);
  };

  const renderStep = () => {
    clear(stage);
    msg.textContent = '';
    const q = PROMO_QUESTIONS[idx];
    stepLabel.textContent = `Pregunta ${idx + 1} de ${PROMO_QUESTIONS.length} · ${q.area}`;
    bar.value = answers.size;

    const casoBox = el('div', null, stage, { className: 'sim-caso' });
    el('span', 'Caso práctico CNSC', casoBox, { className: 'sim-caso-label' });
    el('p', q.caso, casoBox);

    const fs = el('fieldset', null, stage, { className: 'sim-fieldset' });
    el('legend', q.enunciado, fs, { className: 'sim-stem' });

    const currentAns = answers.get(q.id);
    q.opciones.forEach((opt, optIdx) => {
      const letter = String.fromCharCode(65 + optIdx);
      const label = el('label', null, fs, {
        className: `sim-option ${currentAns === optIdx ? 'is-selected' : ''}`,
      });
      const radio = el('input', null, label, {
        type: 'radio',
        name: `promo_${q.id}`,
        value: String(optIdx),
        checked: currentAns === optIdx,
      });
      radio.addEventListener('change', () => {
        answers.set(q.id, optIdx);
        bar.value = answers.size;
        fs.querySelectorAll('.sim-option').forEach((node, i) => node.classList.toggle('is-selected', i === optIdx));
      });
      el('span', `${letter}.`, label, { className: 'sim-opt-key' });
      el('span', opt, label, { className: 'sim-opt-text' });
    });

    const footer = el('div', null, stage, { className: 'sim-q-footer' });
    const leftGroup = el('div', null, footer, { className: 'badge-row' });
    const cancelBtn = el('button', 'Salir', leftGroup, { type: 'button', className: 'btn-secondary btn-compact' });
    cancelBtn.addEventListener('click', () => renderPromoIntro(host));
    if (idx > 0) {
      const prevBtn = el('button', '← Anterior', leftGroup, { type: 'button', className: 'btn-secondary btn-compact' });
      prevBtn.addEventListener('click', () => {
        idx -= 1;
        renderStep();
      });
    }

    const rightGroup = el('div', null, footer, { className: 'badge-row' });
    if (idx < PROMO_QUESTIONS.length - 1) {
      const nextBtn = el('button', 'Siguiente →', rightGroup, {
        type: 'button',
        id: 'promo-sim-next',
        className: 'btn-compact',
      });
      nextBtn.addEventListener('click', () => {
        idx += 1;
        renderStep();
      });
    }
    const doneBtn = el('button', 'Finalizar prueba (7 min)', rightGroup, {
      type: 'button',
      id: 'promo-sim-finish',
      className: idx === PROMO_QUESTIONS.length - 1 ? 'btn-compact btn-primary-glow' : 'btn-secondary btn-compact',
    });
    doneBtn.addEventListener('click', () => {
      if (answers.size < PROMO_QUESTIONS.length && !doneBtn.dataset.confirmed) {
        doneBtn.dataset.confirmed = '1';
        msg.textContent = `Te faltan ${PROMO_QUESTIONS.length - answers.size} pregunta(s). Pulsa de nuevo para calificar ahora.`;
        return;
      }
      finish(false);
    });
  };

  promoTimerId = setInterval(() => {
    remaining -= 1;
    clockBadge.textContent = `⏱ ${formatTimer(remaining)}`;
    if (remaining <= 60) clockBadge.classList.add('is-danger');
    if (remaining <= 0) {
      finish(true);
    }
  }, 1000);

  renderStep();
}

function renderPromoResults(host, answers, elapsedSec, expired) {
  clear(host);

  let hits = 0;
  for (const q of PROMO_QUESTIONS) {
    if (answers.get(q.id) === q.correcta) hits += 1;
  }
  const pct = Math.round((hits / PROMO_QUESTIONS.length) * 100);

  const summaryWrap = el('div', null, host, { className: 'promo-result-grid', id: 'promo-sim-results' });
  const ring = createProgressRing(pct, 'Resultado del simulacro promocional de 7 minutos', {
    size: '132px',
    thickness: '14px',
    sublabel: `${hits}/${PROMO_QUESTIONS.length}`,
  });
  summaryWrap.appendChild(ring);

  const info = el('div', null, summaryWrap);
  el('span', expired ? 'Tiempo promocional finalizado (7:00)' : 'Diagnóstico promocional completado', info, {
    className: 'widget-badge',
  });
  el(
    'h3',
    pct >= 80
      ? '¡Excelente base para competir por lista de elegibles!'
      : pct >= 60
        ? 'Buen punto de partida: afina tu estrategia CNSC'
        : 'Oportunidad clave de entrenamiento guiado',
    info,
    { style: 'margin-top:8px' }
  );
  el(
    'p',
    `Acertaste ${hits} de ${PROMO_QUESTIONS.length} casos (${pct} %) en ${formatTimer(elapsedSec)}. ${
      pct >= 80
        ? 'Estás listo para entrenar con nuestros 64 simulacros cronometrados de 3.260 preguntas y blindar tu VRM.'
        : 'Con revisión técnica de tu perfil SIMO, simulacros por convocatoria y acompañamiento emocional/motriz puedes subir tu puntaje rápidamente.'
    }`,
    info,
    { className: 'hint' }
  );

  const ctas = el('div', null, info, { className: 'cta-row', style: 'margin-top:12px' });
  el('a', 'Activar acceso a 64 simulacros por WhatsApp →', ctas, {
    href: `https://wa.me/${CFG.contact.whatsappNumber}?text=${encodeURIComponent(
      `Hola Tú Asesor, realicé el simulacro promocional de 7 minutos y obtuve ${pct}% (${hits}/${PROMO_QUESTIONS.length}). Quiero conocer los planes para acceder a los 64 simulacros completos y asesoría.`
    )}`,
    target: '_blank',
    rel: 'noopener noreferrer',
    className: 'btn btn-compact btn-primary-glow',
  });
  el('a', 'Ingresar a mi cuenta', ctas, { href: '#login', className: 'btn btn-secondary btn-compact' });
  const retry = el('button', 'Repetir prueba de 7 min', ctas, { type: 'button', className: 'btn-secondary btn-compact' });
  retry.addEventListener('click', () => startPromoRun(host));

  const reviewBox = el('div', null, host, { style: 'margin-top:16px' });
  el('p', 'Revisión rápida de cada caso:', reviewBox, { style: 'font-weight:700;margin-bottom:8px' });
  PROMO_QUESTIONS.forEach((q, i) => {
    const sel = answers.get(q.id);
    const ok = sel === q.correcta;
    const det = el('details', null, reviewBox, { className: 'ta-accordion', open: !ok });
    el('summary', `#${i + 1} · ${ok ? 'Correcta' : 'Por reforzar'} · ${q.area}`, det, {
      className: ok ? 'is-ok-sum' : 'is-err-sum',
    });
    const body = el('div', null, det, { className: 'accordion-body' });
    el('p', q.explicacion, body, { className: 'hint', style: 'margin:8px 0 0' });
  });
}
