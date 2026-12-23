/**
 * Dashboard Principal Público (#inicio) de TuAsesorCM (v4.2).
 * Convierte la entrada principal en un Dashboard ejecutivo real desde el primer segundo:
 *  - 4 tarjetas KPI con sparklines SVG nativos
 *  - Gráficos interactivos de cobertura CNSC (barras doradas + dona de fases)
 *  - Montaje perezoso del Proyector 3D (<canvas width="402" height="515">) al abrir su pestaña
 *  - Escaparate interactivo de Tienda y Mercado Pago + Postulaciones públicas
 *  - 100 % createElement / textContent (CERO innerHTML), cero PII.
 */
import { CFG } from '../../config.js';
import { createBarChart, createDonutChart, createSparklineSvg } from '../core/charts.js';
import { $, clear, el } from '../core/dom.js';
import { destroyEmbeddingProjectors, mountEmbeddingProjector } from './embeddingProjector.js';
import { POSTULACIONES_CURADAS } from './postulationsEngine.js';
import { formatCOP, getStoreProducts, openMercadoPagoCheckout } from './storePayments.js';

let publicProjectorMounted = false;

export function destroyPublicDashboardWidgets() {
  if (publicProjectorMounted) {
    destroyEmbeddingProjectors('public-projector');
    publicProjectorMounted = false;
  }
}

/**
 * Inicializa KPIs, analítica visual y pestañas interactivas del Dashboard Principal (#inicio).
 */
export function initPublicDashboard({ onOpenLogin } = {}) {
  renderPublicKpis();
  renderPublicCharts();
  renderPublicStoreTab();
  renderPublicPostulationsTab();
  bindPublicDashboardTabs({ onOpenLogin });
}

function renderPublicKpis() {
  const host = $('public-dashboard-kpis');
  if (!host) return;
  clear(host);

  const cards = [
    {
      prestige: true,
      label: 'Banco Oficial CNSC',
      value: '64 Simulacros',
      delta: '3.260 ítems TRI / PJS · 6 cursos',
      trend: [18, 26, 34, 42, 50, 58, 64],
      stroke: '#f0b94a',
    },
    {
      prestige: false,
      label: 'Pruebas Gratis Hoy',
      value: '11 (7 min)',
      delta: '66 casos reales con retroalimentación',
      trend: [3, 5, 6, 8, 9, 10, 11],
      stroke: '#3ee08f',
    },
    {
      prestige: false,
      label: 'Impulso Hoja de Vida',
      value: '+10 pts HV',
      delta: 'Formación certificable · Blindaje VRM',
      trend: [2, 3, 5, 6, 8, 9, 10],
      stroke: '#38bdf8',
    },
    {
      prestige: false,
      label: 'Asesoría y Pagos',
      value: '1 a 1 · 360°',
      delta: 'César Montes · Mercado Pago COP',
      trend: [40, 52, 58, 66, 74, 86, 95],
      stroke: '#a78bfa',
    },
  ];

  for (const k of cards) {
    const card = el('article', null, host, {
      className: `exec-kpi-card${k.prestige ? ' is-prestige' : ''}`,
    });
    el('span', k.label, card, { className: 'exec-kpi-label' });
    const row = el('div', null, card, { className: 'exec-kpi-main' });
    const left = el('div', null, row);
    el('strong', k.value, left, { className: 'exec-kpi-val' });
    el('span', k.delta, left, { className: 'exec-kpi-delta is-up' });
    row.appendChild(createSparklineSvg(k.trend, { stroke: k.stroke, width: 82, height: 30, ariaLabel: k.label }));
  }
}

function renderPublicCharts() {
  const host = $('public-dashboard-charts');
  if (!host) return;
  clear(host);

  const leftCard = el('article', null, host, { className: 'card exec-chart-card' });
  const lHead = el('div', null, leftCard, { className: 'widget-head' });
  el('h3', 'Cobertura de Simulacros por Eje CNSC', lHead, { className: 'u-mb-0' });
  el('span', '3.260 ítems', lHead, { className: 'widget-badge' });
  leftCard.appendChild(
    createBarChart({
      orientation: 'vertical',
      unit: '%',
      ariaLabel: 'Cobertura temática de bancos CNSC',
      items: [
        { label: 'Ley 909', value: 94 },
        { label: 'CPACA', value: 88 },
        { label: 'SIMO/VRM', value: 96 },
        { label: 'PJS', value: 91 },
        { label: 'Bloom', value: 87 },
      ],
    })
  );

  const rightCard = el('article', null, host, { className: 'card exec-chart-card' });
  const rHead = el('div', null, rightCard, { className: 'widget-head' });
  el('h3', 'Ecosistema de Preparación 360°', rHead, { className: 'u-mb-0' });
  el('span', 'TuAsesorCM', rHead, { className: 'widget-badge' });
  rightCard.appendChild(
    createDonutChart({
      centerValue: '360°',
      centerLabel: 'Ruta Mérito',
      ariaLabel: 'Distribución del ecosistema de preparación',
      segments: [
        { label: '64 Simulacros TRI / PJS', value: 42, color: '#f0b94a' },
        { label: 'Auditoría SIMO y VRM', value: 24, color: '#3ee08f' },
        { label: '6 Cursos + 125 Normas', value: 20, color: '#38bdf8' },
        { label: 'Hábitos + Pódcast + Red', value: 14, color: '#a78bfa' },
      ],
    })
  );
}

function renderPublicStoreTab() {
  const host = $('public-store-host');
  if (!host) return;
  clear(host);

  const grid = el('div', null, host, { className: 'store-grid' });
  for (const prod of getStoreProducts()) {
    const card = el('article', null, grid, {
      className: `card store-card${prod.destacado ? ' is-featured' : ''}`,
    });
    const top = el('div', null, card, { className: 'widget-head' });
    el('span', prod.badge || prod.categoria, top, { className: 'card-tag u-mb-0' });
    el('span', `+${prod.crecimientoPct || 16}% demanda`, top, { className: 'delta-pill is-up' });
    el('h3', prod.nombre, card, { className: 'u-mt-8' });
    el('p', prod.resumen, card, { className: 'hint' });

    const priceRow = el('div', null, card, { className: 'store-price-row' });
    const pWrap = el('div', null, priceRow);
    el('strong', formatCOP(prod.precioCOP), pWrap, { className: 'store-price' });
    if (prod.precioAnteriorCOP) {
      el('span', formatCOP(prod.precioAnteriorCOP), pWrap, { className: 'store-price-old' });
    }
    priceRow.appendChild(
      createSparklineSvg(prod.demandaTrend, {
        stroke: prod.destacado ? '#f0b94a' : '#3ee08f',
        width: 72,
        height: 26,
        ariaLabel: prod.nombre,
      })
    );

    const actions = el('div', null, card, { className: 'cta-row u-mt-12' });
    const mpBtn = el('button', 'Mercado Pago', actions, {
      type: 'button',
      className: 'btn-mp btn-compact',
      dataset: { pubMpBuy: prod.id },
    });
    mpBtn.addEventListener('click', () => openMercadoPagoCheckout(prod));
    el('a', 'Consultar WhatsApp', actions, {
      href: `https://wa.me/${CFG.contact.whatsappNumber}?text=${encodeURIComponent(`Hola César (TuAsesorCM), me interesa "${prod.nombre}" (${formatCOP(prod.precioCOP)}).`)}`,
      target: '_blank',
      rel: 'noopener noreferrer',
      className: 'btn btn-secondary btn-compact',
    });
  }
}

function renderPublicPostulationsTab() {
  const host = $('public-postulations-host');
  if (!host) return;
  clear(host);

  const grid = el('div', null, host, { className: 'store-grid' });
  for (const opp of POSTULACIONES_CURADAS.slice(0, 4)) {
    const card = el('article', null, grid, { className: 'card store-card' });
    const top = el('div', null, card, { className: 'widget-head' });
    el('span', opp.entidad, top, { className: 'card-tag u-mb-0' });
    el('span', `${opp.vacantes.toLocaleString('es-CO')} vacantes`, top, { className: 'status-pill is-ok' });
    el('h3', opp.titulo, card, { className: 'u-mt-8' });
    el('p', opp.resumen, card, { className: 'hint' });
    const foot = el('div', null, card, { className: 'cta-row widget-foot-cta' });
    el('a', 'Ver en CNSC ↗', foot, {
      href: opp.url,
      target: '_blank',
      rel: 'noopener noreferrer',
      className: 'btn btn-secondary btn-compact',
    });
    el('a', 'Activar alertas en mi panel', foot, {
      href: '#login',
      className: 'btn btn-compact',
      dataset: { openLogin: '' },
    });
  }
}

function mountPublicProjectorIfNeeded() {
  if (publicProjectorMounted) return;
  const host = $('public-embedding-host');
  if (!host) return;
  publicProjectorMounted = true;
  mountEmbeddingProjector(host, {
    id: 'public-projector',
    canvasId: 'public-embedding-canvas',
    title: 'Proyector 3D de Embeddings · Ecosistema CNSC',
    subtitle: 'Explora convocatorias, leyes, Taxonomía de Bloom y perfiles OPEC en espacio 3D (PCA · t-SNE · UMAP).',
    compact: true,
  });
}

function bindPublicDashboardTabs({ onOpenLogin } = {}) {
  const tab3d = $('pub-dash-tab-proyector');
  if (tab3d && !tab3d.dataset.projBound) {
    tab3d.dataset.projBound = '1';
    tab3d.addEventListener('click', () => mountPublicProjectorIfNeeded());
    tab3d.addEventListener('focus', () => mountPublicProjectorIfNeeded());
  }

  // Enlaces con data-pub-tab permiten saltar a una pestaña específica del Dashboard Principal
  document.querySelectorAll('[data-pub-tab]').forEach((elLink) => {
    if (elLink.dataset.pubTabBound === '1') return;
    elLink.dataset.pubTabBound = '1';
    elLink.addEventListener('click', (e) => {
      const targetTab = elLink.dataset.pubTab;
      const btn = document.querySelector(`#public-dash-tabs [data-tab-target="${targetTab}"]`);
      if (btn instanceof HTMLElement) {
        e.preventDefault();
        btn.click();
        if (targetTab === 'pub-panel-proyector') mountPublicProjectorIfNeeded();
        btn.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
      }
    });
  });

  if (typeof onOpenLogin === 'function') {
    document.querySelectorAll('#public-postulations-host [data-open-login]').forEach((a) => {
      a.addEventListener('click', (e) => {
        e.preventDefault();
        onOpenLogin();
      });
    });
  }
}

export function selectPublicDashboardTab(panelId) {
  const btn = document.querySelector(`#public-dash-tabs [data-tab-target="${panelId}"]`);
  if (btn instanceof HTMLElement) {
    btn.click();
    if (panelId === 'pub-panel-proyector') mountPublicProjectorIfNeeded();
  }
}
