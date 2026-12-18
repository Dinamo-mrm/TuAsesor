/**
 * Simuladores Promocionales de 7 Minutos — Fuente Oficial TuAsesorCM (https://tuasesorcm.blogspot.com/).
 * v4.0:
 *  - Buscador rápido entre los 11 simuladores oficiales.
 *  - Etiquetas temáticas reales extraídas de cada simulador (ejes/normas).
 *  - Tarjeta #12 de conversión a Tienda & Mercado Pago cerrando la grilla 3x4 sin huecos vacíos.
 *  - Comparativa explícita "Tu respuesta vs. Respuesta correcta" + scroll suave al finalizar.
 *  - 100 % createElement / textContent (CERO innerHTML) y CSP style-src 'self'.
 */
import { CFG } from '../../config.js';
import { $, clear, el } from '../core/dom.js';
import { createProgressRing } from './wellnessCoach.js';

const PROMO_DURATION_SEC = CFG.training?.promoDurationSeconds || 420;
const PROMO_DATA_URL = 'data/promo-simulators.json';

let promoTimerId = null;
let promoCatalogCache = null;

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

async function loadPromoCatalog() {
  if (promoCatalogCache) return promoCatalogCache;
  const resp = await fetch(PROMO_DATA_URL, { credentials: 'same-origin' });
  if (!resp.ok) {
    throw new Error('No se pudo cargar el banco de simuladores promocionales de 7 minutos.');
  }
  promoCatalogCache = await resp.json();
  return promoCatalogCache;
}

export async function initPromoSimulator() {
  const host = $('promo-simulator-box');
  if (!host) return;
  try {
    const catalog = await loadPromoCatalog();
    renderPromoSelector(host, catalog.simuladores || []);
  } catch (err) {
    clear(host);
    el('p', err.message || 'No fue posible cargar los simuladores de 7 minutos.', host, {
      className: 'status-msg is-error',
      role: 'alert',
    });
  }
}

function extractTopicSummary(sim) {
  const ejes = [...new Set((sim.preguntas || []).map((q) => q.eje).filter(Boolean))].slice(0, 2);
  if (ejes.length) return `Ejes evaluados: ${ejes.join(' · ')}. Banco completo: ${sim.totalBancoOriginal} ítems.`;
  return `Prueba promocional cronometrada (banco completo: ${sim.totalBancoOriginal} preguntas en plataforma).`;
}

function renderPromoSelector(host, simuladores) {
  destroyPromoSimulator();
  clear(host);

  const head = el('div', null, host, { className: 'widget-head promo-selector-head' });
  const metaWrap = el('div', null, head);
  el('span', `Pruebas Promocionales · 7 Minutos (${simuladores.length} simuladores)`, metaWrap, {
    className: 'card-tag u-mb-0',
  });
  const searchWrap = el('div', null, head, { className: 'promo-search-wrap' });
  el('label', 'Filtrar simulador', searchWrap, { for: 'promo-sim-filter', className: 'visually-hidden' });
  const filterIn = el('input', null, searchWrap, {
    id: 'promo-sim-filter',
    type: 'search',
    placeholder: 'Filtrar tema (Ley 909, Petición, Salud, ESE)...',
    className: 'promo-filter-input',
  });

  const grid = el('div', null, host, { className: 'promo-sim-grid', role: 'list' });

  const paintGrid = () => {
    clear(grid);
    const q = filterIn.value.trim().toLowerCase();
    const list = simuladores.filter((sim) => {
      if (!q) return true;
      const hay = `${sim.titulo} ${(sim.preguntas || []).map((p) => `${p.eje || ''} ${p.norma || ''}`).join(' ')}`.toLowerCase();
      return hay.includes(q);
    });

    list.forEach((sim, index) => {
      const origIdx = simuladores.indexOf(sim);
      const item = el('article', null, grid, { className: 'promo-sim-item', role: 'listitem' });
      const top = el('div', null, item, { className: 'promo-sim-item-top' });
      el('span', String(origIdx + 1).padStart(2, '0'), top, { className: 'promo-sim-num', 'aria-hidden': 'true' });
      el('span', `${sim.preguntas.length} casos · 7:00 min`, top, { className: 'widget-badge' });

      el('h3', sim.titulo, item, { className: 'promo-sim-title' });
      el('p', extractTopicSummary(sim), item, { className: 'hint promo-sim-meta' });

      const actions = el('div', null, item, { className: 'promo-sim-actions' });
      const btn = el('button', 'Iniciar prueba (7 min)', actions, {
        type: 'button',
        id: origIdx === 0 && index === 0 ? 'promo-sim-start' : undefined,
        className: origIdx === 0 ? 'btn-primary-glow btn-compact' : 'btn-navy btn-compact',
        dataset: { promoSimId: sim.id },
      });
      btn.addEventListener('click', () => startPromoRun(host, sim, simuladores));
    });

    // Tarjeta #12 de conversión cerrando la grilla 3x4 sin hueco vacío (cuando no hay filtro activo)
    if (!q) {
      const upsell = el('article', null, grid, { className: 'promo-sim-upsell card-prestige' });
      el('span', '64 Simulacros · 3.260 Ítems', upsell, { className: 'card-tag u-mb-0' });
      el('h3', '¿Buscas tu convocatoria específica?', upsell, { className: 'promo-sim-title u-mt-8' });
      el(
        'p',
        'Accede a los 64 bancos completos (DIAN, SENA, CVC, Fiscalía, PGN, Docente, ESE), 6 cursos interactivos e informe por competencia.',
        upsell,
        { className: 'hint promo-sim-meta' }
      );
      const upActions = el('div', null, upsell, { className: 'promo-sim-actions badge-row' });
      el('a', 'Ingresar a mi panel (64 bancos) →', upActions, {
        href: '#login',
        className: 'btn btn-primary-glow btn-compact',
        dataset: { openLogin: '1' },
      });
    }
  };

  filterIn.addEventListener('input', paintGrid);
  paintGrid();
}

function startPromoRun(host, sim, allSimuladores) {
  destroyPromoSimulator();
  clear(host);

  const questions = sim.preguntas || [];
  let remaining = sim.duracionSegundos || PROMO_DURATION_SEC;
  let idx = 0;
  const answers = new Map();

  const hud = el('div', null, host, { className: 'promo-hud' });
  const titleWrap = el('div', null, hud, { className: 'promo-hud-title' });
  el('span', sim.titulo, titleWrap, { className: 'promo-sim-active-name' });
  const stepLabel = el('strong', '', titleWrap);
  const clockBadge = el('span', `⏱ ${formatTimer(remaining)}`, hud, {
    className: 'widget-badge sim-clock',
    id: 'promo-sim-clock',
    role: 'timer',
    'aria-live': 'off',
  });

  const bar = el('progress', '', host, {
    max: questions.length,
    value: 0,
    className: 'promo-progress-bar',
    'aria-label': `Avance de la prueba ${sim.titulo}`,
  });

  const stage = el('div', null, host, { id: 'promo-sim-stage' });
  const msg = el('p', '', host, { className: 'status-msg', role: 'status', 'aria-live': 'polite' });

  const finish = (expired = false) => {
    destroyPromoSimulator();
    renderPromoResults(host, sim, answers, (sim.duracionSegundos || PROMO_DURATION_SEC) - remaining, expired, allSimuladores);
  };

  const renderStep = () => {
    clear(stage);
    msg.textContent = '';
    const q = questions[idx];
    stepLabel.textContent = `Pregunta ${idx + 1} de ${questions.length} · ${q.eje || 'Eje normativo'}`;
    bar.value = answers.size;

    if (q.caso) {
      const casoBox = el('div', null, stage, { className: 'sim-caso' });
      el('span', q.cargo ? `Caso práctico · ${q.cargo}` : 'Caso práctico CNSC', casoBox, {
        className: 'sim-caso-label',
      });
      el('p', q.caso, casoBox);
    }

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
    const backBtn = el('button', '← Ver todos los simuladores', leftGroup, {
      type: 'button',
      className: 'btn-secondary btn-compact',
    });
    backBtn.addEventListener('click', () => renderPromoSelector(host, allSimuladores));
    if (idx > 0) {
      const prevBtn = el('button', 'Anterior', leftGroup, {
        type: 'button',
        className: 'btn-secondary btn-compact',
      });
      prevBtn.addEventListener('click', () => {
        idx -= 1;
        renderStep();
      });
    }

    const rightGroup = el('div', null, footer, { className: 'badge-row' });
    if (idx < questions.length - 1) {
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
      className: idx === questions.length - 1 ? 'btn-compact btn-primary-glow' : 'btn-secondary btn-compact',
    });
    doneBtn.addEventListener('click', () => {
      if (answers.size < questions.length && !doneBtn.dataset.confirmed) {
        doneBtn.dataset.confirmed = '1';
        msg.textContent = `Te faltan ${questions.length - answers.size} pregunta(s). Pulsa de nuevo para calificar ahora.`;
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

function renderPromoResults(host, sim, answers, elapsedSec, expired, allSimuladores) {
  clear(host);
  const questions = sim.preguntas || [];

  let hits = 0;
  for (const q of questions) {
    if (answers.get(q.id) === q.correcta) hits += 1;
  }
  const pct = questions.length ? Math.round((hits / questions.length) * 100) : 0;

  const summaryWrap = el('div', null, host, { className: 'promo-result-grid', id: 'promo-sim-results' });
  const ring = createProgressRing(pct, `Resultado de ${sim.titulo} (7 minutos)`, {
    size: '132px',
    thickness: '14px',
    sublabel: `${hits}/${questions.length}`,
  });
  summaryWrap.appendChild(ring);

  const info = el('div', null, summaryWrap);
  el('span', expired ? 'Tiempo promocional finalizado (7:00)' : `Prueba completada · ${sim.titulo}`, info, {
    className: 'widget-badge',
  });
  el(
    'h3',
    pct >= 80
      ? '¡Excelente desempeño en esta prueba de 7 minutos!'
      : pct >= 60
        ? 'Buena base: enfoca tu estudio según el manual de funciones'
        : 'Oportunidad clave para preparar este eje estratégicamente',
    info,
    { className: 'u-mt-8' }
  );
  el(
    'p',
    `Acertaste ${hits} de ${questions.length} casos (${pct} %) en ${formatTimer(elapsedSec)}. El banco completo incluye ${sim.totalBancoOriginal} preguntas y acompañamiento personalizado con César Augusto Montes Camino.`,
    info,
    { className: 'hint' }
  );

  const ctas = el('div', null, info, { className: 'cta-row u-mt-12' });
  el('a', 'Desbloquear 64 Simulacros (Mercado Pago) →', ctas, {
    href: '#tienda',
    className: 'btn btn-mp btn-compact',
  });
  el('a', 'Continuar por WhatsApp', ctas, {
    href: `https://wa.me/${CFG.contact.whatsappNumber}?text=${encodeURIComponent(
      `Hola César (TuAsesorCM), hice la prueba promocional de 7 minutos de "${sim.titulo}" y obtuve ${pct}% (${hits}/${questions.length}). Quiero información sobre el acompañamiento y banco completo.`
    )}`,
    target: '_blank',
    rel: 'noopener noreferrer',
    className: 'btn btn-primary-glow btn-compact',
  });
  const retry = el('button', 'Repetir este simulador', ctas, { type: 'button', className: 'btn-secondary btn-compact' });
  retry.addEventListener('click', () => startPromoRun(host, sim, allSimuladores));
  const other = el('button', 'Elegir otro simulador (11)', ctas, {
    type: 'button',
    className: 'btn-secondary btn-compact',
  });
  other.addEventListener('click', () => renderPromoSelector(host, allSimuladores));

  const reviewBox = el('div', null, host, { className: 'u-mt-16' });
  el('p', 'Revisión normativa de cada caso (Tu respuesta vs. Clave oficial):', reviewBox, { className: 'promo-review-title' });
  questions.forEach((q, i) => {
    const sel = answers.get(q.id);
    const ok = sel === q.correcta;
    const det = el('details', null, reviewBox, { className: 'ta-accordion', open: !ok });
    el('summary', `#${i + 1} · ${ok ? 'Correcta' : 'Por reforzar'} · ${q.eje || sim.titulo}`, det, {
      className: ok ? 'is-ok-sum' : 'is-err-sum',
    });
    const body = el('div', null, det, { className: 'accordion-body' });
    const selTxt = sel !== undefined ? `${String.fromCharCode(65 + sel)}. ${q.opciones?.[sel] || ''}` : 'Sin responder';
    const corrTxt = `${String.fromCharCode(65 + q.correcta)}. ${q.opciones?.[q.correcta] || ''}`;
    el('p', `Tu respuesta: ${selTxt}`, body, { className: 'hint u-mt-8 u-mb-0' });
    if (!ok) {
      el('p', `Respuesta correcta: ${corrTxt}`, body, { className: 'status-msg is-ok u-mt-8 u-mb-8' });
    }
    if (q.norma) {
      el('span', q.norma, body, { className: 'widget-badge u-mt-8' });
    }
    el('p', q.explicacion || 'Revisa el sustento normativo del caso.', body, { className: 'hint u-mt-8 u-mb-0' });
  });

  const sec = $('simulacro-promocional');
  if (sec && typeof sec.scrollIntoView === 'function') {
    const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    sec.scrollIntoView({ behavior: reduced ? 'instant' : 'smooth', block: 'start' });
  }
}
