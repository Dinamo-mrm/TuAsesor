/**
 * Motor Nativo de Gráficos Estadísticos SVG (Zero-Dependencies, CSP-safe, 100 % createElementNS).
 * Inspirado en dashboards ejecutivos modernos (Quantro, Luxury Store, ServiceFlow, Gold & Obsidian):
 *  - Sparklines de área suave para tarjetas KPI y filas de productos
 *  - Gráfico de área multi-serie con curvas Bézier suaves y tooltip interactivo
 *  - Gráfico de dona segmentado con KPI central y leyenda de porcentajes
 *  - Gráfico de barras verticales doradas (con punto marcador) y barras horizontales
 */
import { el } from './dom.js';

const SVG_NS = 'http://www.w3.org/2000/svg';
let uidCounter = 0;

function nextId(prefix) {
  uidCounter += 1;
  return `${prefix}-${uidCounter}`;
}

function svgNode(tag, attrs = {}, parent = null) {
  const node = document.createElementNS(SVG_NS, tag);
  for (const [k, v] of Object.entries(attrs || {})) {
    if (v !== undefined && v !== null) node.setAttribute(k, String(v));
  }
  if (parent) parent.appendChild(node);
  return node;
}

function buildSmoothPath(points) {
  if (!points.length) return '';
  if (points.length === 1) return `M ${points[0].x} ${points[0].y}`;
  let d = `M ${points[0].x.toFixed(1)} ${points[0].y.toFixed(1)}`;
  for (let i = 0; i < points.length - 1; i += 1) {
    const p0 = points[Math.max(0, i - 1)];
    const p1 = points[i];
    const p2 = points[i + 1];
    const p3 = points[Math.min(points.length - 1, i + 2)];
    const cp1x = p1.x + (p2.x - p0.x) / 6;
    const cp1y = p1.y + (p2.y - p0.y) / 6;
    const cp2x = p2.x - (p3.x - p1.x) / 6;
    const cp2y = p2.y - (p3.y - p1.y) / 6;
    d += ` C ${cp1x.toFixed(1)} ${cp1y.toFixed(1)}, ${cp2x.toFixed(1)} ${cp2y.toFixed(1)}, ${p2.x.toFixed(1)} ${p2.y.toFixed(1)}`;
  }
  return d;
}

/**
 * Mini gráfico de área suave (Sparkline) para tarjetas KPI y tablas de productos.
 */
export function createSparklineSvg(values, { stroke = '#f0b94a', width = 92, height = 34, ariaLabel = 'Tendencia' } = {}) {
  const safe = Array.isArray(values) && values.length >= 2 ? values.map((n) => Number(n) || 0) : [2, 3, 4, 5];
  const min = Math.min(...safe);
  const max = Math.max(...safe);
  const span = max - min || 1;
  const padX = 3;
  const padY = 4;

  const pts = safe.map((v, i) => ({
    x: padX + (i / (safe.length - 1)) * (width - padX * 2),
    y: height - padY - ((v - min) / span) * (height - padY * 2),
  }));

  const gradId = nextId('spark-g');
  const svg = svgNode('svg', {
    viewBox: `0 0 ${width} ${height}`,
    class: 'sparkline-svg',
    role: 'img',
    'aria-label': ariaLabel,
  });

  const defs = svgNode('defs', {}, svg);
  const grad = svgNode('linearGradient', { id: gradId, x1: '0', y1: '0', x2: '0', y2: '1' }, defs);
  svgNode('stop', { offset: '0%', 'stop-color': stroke, 'stop-opacity': '0.35' }, grad);
  svgNode('stop', { offset: '100%', 'stop-color': stroke, 'stop-opacity': '0.0' }, grad);

  const lineD = buildSmoothPath(pts);
  const areaD = `${lineD} L ${pts[pts.length - 1].x.toFixed(1)} ${height} L ${pts[0].x.toFixed(1)} ${height} Z`;

  svgNode('path', { d: areaD, fill: `url(#${gradId})` }, svg);
  svgNode('path', { d: lineD, fill: 'none', stroke, 'stroke-width': '2', 'stroke-linecap': 'round' }, svg);
  const last = pts[pts.length - 1];
  svgNode('circle', { cx: last.x.toFixed(1), cy: last.y.toFixed(1), r: '2.6', fill: stroke }, svg);

  return svg;
}

/**
 * Gráfico de área multi-serie interactivo con tooltip accesible.
 * @param {{
 *   labels: string[],
 *   series: Array<{ name: string, values: number[], color: string, format?: (v:number)=>string }>,
 *   height?: number,
 *   ariaLabel?: string
 * }} config
 */
export function createAreaMultiChart({ labels = [], series = [], height = 230, ariaLabel = 'Gráfico de tendencia estadística' }) {
  const wrap = el('div', null, null, { className: 'chart-container' });
  const safeLabels = labels.length ? labels : ['S1', 'S2', 'S3', 'S4', 'S5', 'S6'];
  const safeSeries = series.length ? series : [{ name: 'Serie', values: [0, 0, 0, 0, 0, 0], color: '#f0b94a' }];

  const width = 620;
  const pad = { top: 22, right: 34, bottom: 32, left: 46 };
  const plotW = width - pad.left - pad.right;
  const plotH = height - pad.top - pad.bottom;

  const allVals = safeSeries.flatMap((s) => s.values.map((v) => Number(v) || 0));
  const rawMax = Math.max(1, ...allVals);
  const niceMax = rawMax <= 10 ? Math.ceil(rawMax / 2) * 2 : Math.ceil(rawMax / 10) * 10;

  const svg = svgNode(
    'svg',
    {
      viewBox: `0 0 ${width} ${height}`,
      class: 'chart-svg',
      role: 'img',
      'aria-label': ariaLabel,
    },
    wrap
  );

  const defs = svgNode('defs', {}, svg);
  const tooltipBox = el('div', '', wrap, { className: 'chart-tooltip', role: 'status', 'aria-live': 'polite' });

  // Rejilla horizontal
  const steps = 4;
  for (let i = 0; i <= steps; i += 1) {
    const val = Math.round((niceMax / steps) * (steps - i));
    const y = pad.top + (plotH / steps) * i;
    svgNode('line', { x1: pad.left, y1: y, x2: width - pad.right, y2: y, class: 'chart-grid-line' }, svg);
    const lbl = svgNode('text', { x: pad.left - 8, y: y + 4, 'text-anchor': 'end', class: 'chart-axis-text' }, svg);
    lbl.textContent = val >= 1000 ? `${Math.round(val / 1000)}k` : String(val);
  }

  // Etiquetas eje X (alineación limpia en extremos para evitar recortes SVG)
  const count = Math.max(2, safeLabels.length);
  safeLabels.forEach((lab, i) => {
    const x = pad.left + (i / (count - 1)) * plotW;
    const anchor = i === 0 ? 'start' : i === safeLabels.length - 1 ? 'end' : 'middle';
    const tx = svgNode('text', { x, y: height - 8, 'text-anchor': anchor, class: 'chart-axis-text' }, svg);
    tx.textContent = String(lab);
  });

  // Guía vertical activa
  const guide = svgNode('line', { x1: -10, y1: pad.top, x2: -10, y2: pad.top + plotH, class: 'chart-guide-line' }, svg);

  safeSeries.forEach((s, sIdx) => {
    const gradId = nextId(`area-g-${sIdx}`);
    const grad = svgNode('linearGradient', { id: gradId, x1: '0', y1: '0', x2: '0', y2: '1' }, defs);
    svgNode('stop', { offset: '0%', 'stop-color': s.color, 'stop-opacity': '0.32' }, grad);
    svgNode('stop', { offset: '100%', 'stop-color': s.color, 'stop-opacity': '0.0' }, grad);

    const pts = safeLabels.map((_, i) => {
      const v = Number(s.values[i]) || 0;
      return {
        x: pad.left + (i / (count - 1)) * plotW,
        y: pad.top + plotH - (v / niceMax) * plotH,
        v,
        label: safeLabels[i],
      };
    });

    const lineD = buildSmoothPath(pts);
    const areaD = `${lineD} L ${pts[pts.length - 1].x.toFixed(1)} ${(pad.top + plotH).toFixed(1)} L ${pts[0].x.toFixed(1)} ${(pad.top + plotH).toFixed(1)} Z`;

    svgNode('path', { d: areaD, fill: `url(#${gradId})` }, svg);
    svgNode('path', { d: lineD, fill: 'none', stroke: s.color, 'stroke-width': '2.5', 'stroke-linecap': 'round' }, svg);

    pts.forEach((pt, pIdx) => {
      const dot = svgNode(
        'circle',
        {
          cx: pt.x.toFixed(1),
          cy: pt.y.toFixed(1),
          r: '4.5',
          fill: s.color,
          class: 'chart-point',
          tabindex: '0',
          role: 'button',
          'aria-label': `${s.name} en ${pt.label}: ${s.format ? s.format(pt.v) : pt.v}`,
        },
        svg
      );
      const showTip = () => {
        guide.setAttribute('x1', pt.x.toFixed(1));
        guide.setAttribute('x2', pt.x.toFixed(1));
        const parts = safeSeries.map((ser) => {
          const sv = Number(ser.values[pIdx]) || 0;
          return `${ser.name}: ${ser.format ? ser.format(sv) : sv}`;
        });
        tooltipBox.textContent = `${pt.label} · ${parts.join(' | ')}`;
        tooltipBox.classList.add('is-visible');
      };
      dot.addEventListener('mouseenter', showTip);
      dot.addEventListener('focus', showTip);
    });
  });

  // Mostrar resumen inicial del último punto
  const lastIdx = safeLabels.length - 1;
  const initSummary = safeSeries
    .map((ser) => `${ser.name}: ${ser.format ? ser.format(Number(ser.values[lastIdx]) || 0) : Number(ser.values[lastIdx]) || 0}`)
    .join(' | ');
  tooltipBox.textContent = `Último período (${safeLabels[lastIdx]}): ${initSummary}`;

  // Leyenda
  const legend = el('div', null, wrap, { className: 'chart-legend' });
  for (const s of safeSeries) {
    const item = el('span', null, legend, { className: 'chart-legend-item' });
    const sw = el('span', null, item, { className: 'chart-swatch', 'aria-hidden': 'true' });
    sw.style.setProperty('background', s.color);
    el('span', s.name, item);
  }

  return wrap;
}

/**
 * Gráfico de Dona (Donut Chart) segmentado con KPI central y leyenda de porcentajes.
 */
export function createDonutChart({ segments = [], centerValue = '0', centerLabel = 'Total', ariaLabel = 'Distribución por categoría' }) {
  const wrap = el('div', null, null, { className: 'donut-layout' });
  const total = segments.reduce((acc, s) => acc + Math.max(0, Number(s.value) || 0), 0);

  const size = 164;
  const r = 60;
  const strokeW = 20;
  const circ = 2 * Math.PI * r;

  const figure = el('div', null, wrap, { className: 'donut-figure' });
  const svg = svgNode(
    'svg',
    {
      viewBox: `0 0 ${size} ${size}`,
      class: 'donut-svg',
      role: 'img',
      'aria-label': ariaLabel,
    },
    figure
  );

  svgNode('circle', { cx: size / 2, cy: size / 2, r, fill: 'none', class: 'donut-track', 'stroke-width': strokeW }, svg);

  let offset = 0;
  const normalized = segments.map((s) => {
    const val = Math.max(0, Number(s.value) || 0);
    const pct = total > 0 ? Math.round((val / total) * 100) : 0;
    return { ...s, value: val, pct };
  });

  if (total > 0) {
    for (const seg of normalized) {
      if (!seg.value) continue;
      const frac = seg.value / total;
      const dash = Math.max(2, frac * circ - 2);
      svgNode(
        'circle',
        {
          cx: size / 2,
          cy: size / 2,
          r,
          fill: 'none',
          stroke: seg.color || '#f0b94a',
          'stroke-width': strokeW,
          'stroke-dasharray': `${dash.toFixed(2)} ${(circ - dash).toFixed(2)}`,
          'stroke-dashoffset': (-offset).toFixed(2),
          transform: `rotate(-90 ${size / 2} ${size / 2})`,
        },
        svg
      );
      offset += frac * circ;
    }
  }

  const center = el('div', null, figure, { className: 'donut-center', 'aria-hidden': 'true' });
  el('strong', String(centerValue), center);
  el('span', String(centerLabel), center);

  const legend = el('ul', null, wrap, { className: 'donut-legend' });
  for (const seg of normalized) {
    const li = el('li', null, legend);
    const left = el('span', null, li, { className: 'donut-legend-left' });
    const sw = el('span', null, left, { className: 'chart-swatch', 'aria-hidden': 'true' });
    sw.style.setProperty('background', seg.color || '#f0b94a');
    el('span', seg.label, left);
    el('strong', `${seg.pct} %`, li);
  }

  return wrap;
}

/**
 * Gráfico de barras verticales doradas (estilo Gold & Obsidian) o barras horizontales (estilo ServiceFlow).
 */
export function createBarChart({ items = [], orientation = 'vertical', unit = '', ariaLabel = 'Gráfico comparativo de barras' }) {
  const safe = items.length ? items : [{ label: 'Sin datos', value: 0 }];
  const maxVal = Math.max(1, ...safe.map((i) => Number(i.value) || 0));

  if (orientation === 'horizontal') {
    const wrap = el('div', null, null, { className: 'hbar-list', role: 'list', 'aria-label': ariaLabel });
    for (const item of safe) {
      const val = Number(item.value) || 0;
      const pct = Math.max(4, Math.round((val / maxVal) * 100));
      const row = el('div', null, wrap, { className: 'hbar-row', role: 'listitem' });
      const head = el('div', null, row, { className: 'hbar-head' });
      el('span', item.label, head);
      el('strong', item.display || `${val}${unit}`, head);
      const track = el('div', null, row, { className: 'hbar-track' });
      const fill = el('div', null, track, { className: 'hbar-fill' });
      fill.style.setProperty('width', `${pct}%`);
      if (item.color) fill.style.setProperty('background', item.color);
    }
    return wrap;
  }

  const width = 460;
  const height = 185;
  const pad = { top: 22, right: 12, bottom: 30, left: 12 };
  const plotW = width - pad.left - pad.right;
  const plotH = height - pad.top - pad.bottom;

  const wrap = el('div', null, null, { className: 'chart-container' });
  const svg = svgNode('svg', { viewBox: `0 0 ${width} ${height}`, class: 'chart-svg', role: 'img', 'aria-label': ariaLabel }, wrap);
  const defs = svgNode('defs', {}, svg);
  const gId = nextId('vbar-gold');
  const grad = svgNode('linearGradient', { id: gId, x1: '0', y1: '0', x2: '0', y2: '1' }, defs);
  svgNode('stop', { offset: '0%', 'stop-color': '#f5ca6b' }, grad);
  svgNode('stop', { offset: '100%', 'stop-color': '#c78a1a' }, grad);

  const colW = plotW / safe.length;
  const barW = Math.min(34, Math.max(14, colW * 0.46));

  safe.forEach((item, idx) => {
    const val = Math.max(0, Number(item.value) || 0);
    const barH = Math.max(8, (val / maxVal) * plotH);
    const x = pad.left + colW * idx + (colW - barW) / 2;
    const y = pad.top + plotH - barH;

    svgNode('rect', { x, y, width: barW, height: barH, rx: Math.min(10, barW / 2), fill: item.color || `url(#${gId})` }, svg);
    svgNode('circle', { cx: x + barW / 2, cy: y + 7, r: '2.5', fill: '#061126' }, svg);

    const valTxt = svgNode('text', { x: x + barW / 2, y: y - 6, 'text-anchor': 'middle', class: 'chart-axis-text is-strong' }, svg);
    valTxt.textContent = item.display || `${val}${unit}`;

    const lblTxt = svgNode('text', { x: x + barW / 2, y: height - 8, 'text-anchor': 'middle', class: 'chart-axis-text' }, svg);
    lblTxt.textContent = String(item.label).slice(0, 12);
  });

  return wrap;
}
