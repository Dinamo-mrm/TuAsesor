/**
 * Centro de Mando Ejecutivo 180° (#panel — v4.0 Quantro / Luxury / ServiceFlow / Gold & Obsidian):
 *  - Suite Analítica Superior: 4 KPIs con Sparklines (Ingresos, Cantidad de Clientes, Evaluaciones Analizadas,
 *    Eficiencia Global), Gráfico de Área Multi-Serie, Gráfico de Dona, Proyector 3D de Embeddings en Canvas
 *    (<canvas width="402" height="515">), Top Servicios Tienda y Pagos Recientes Mercado Pago.
 *  - 7 Pestañas Accesibles:
 *    1. Usuarios, RBAC e Informe Individual por Usuario (con modal imprimible y CSV seguro)
 *    2. Pagos y Mercado Pago (Registros de Pago completos + registro manual admin)
 *    3. Alertas Inteligentes y Agente Analista IA
 *    4. Contabilidad COP + Barras Doradas + CSV seguro
 *    5. Grafo Red Neuronal SVG (con leyenda y convocatorias reales)
 *    6. Agenda Maestra (Timeline + descarga .ics Google Calendar)
 *    7. Bóveda Cifrada Zero-Knowledge (AES-GCM-256 + PBKDF2)
 *
 * REGLA CISO: 100 % createElement / textContent (CERO innerHTML), cero contraseñas en texto plano.
 */
import { CFG } from '../../config.js';
import {
  createAreaMultiChart,
  createBarChart,
  createDonutChart,
  createSparklineSvg,
} from '../core/charts.js';
import {
  buildAppointmentsIcs,
  decryptVaultSecret,
  encryptVaultSecret,
  evaluatePasswordStrength,
} from '../core/cryptoVault.js';
import {
  $,
  buildGoogleCalendarUrl,
  clear,
  el,
  escapeCsvCell,
  formatDateCO,
  formatShortDateCO,
  setStatus,
} from '../core/dom.js';
import { enableDialogLightDismiss, enhanceAccessibleSwitches } from '../core/formA11y.js';
import { createAccessibleTabs } from '../core/tabs.js';
import { api, getProfilePreferences } from '../services/api.js';
import { renderAdvisorEvaluationPanel, renderLatestAdvisorEvalCard } from './advisorEvaluator.js';
import { destroyEmbeddingProjectors, mountEmbeddingProjector } from './embeddingProjector.js';
import { buildContinuousImprovementAnalysis } from './postulationsEngine.js';
import {
  formatCOP,
  getStoreProducts,
  renderPaymentsRegistryTable,
} from './storePayments.js';
import { buildUserCoachingAnalysis, createProgressRing } from './wellnessCoach.js';

const SVG_NS = 'http://www.w3.org/2000/svg';

function svgEl(tag, attrs = {}, parent = null) {
  const node = document.createElementNS(SVG_NS, tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (v !== undefined && v !== null) node.setAttribute(k, String(v));
  }
  if (parent) parent.appendChild(node);
  return node;
}

function downloadTextFile(filename, content, mime) {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function getInitials(name) {
  const parts = String(name || 'CL').trim().split(/\s+/).filter(Boolean);
  if (!parts.length) return 'CL';
  return parts.length === 1 ? parts[0].slice(0, 2).toUpperCase() : `${parts[0][0]}${parts[1][0]}`.toUpperCase();
}

// Llave maestra de bóveda y pestaña activa SOLO en memoria de sesión (nunca en localStorage ni Firestore)
let sessionVaultMasterKey = '';
let activeAdminTab = 'resumen';
let activeEvalTargetUid = '';

/**
 * Abre el modal de Informe Ejecutivo Individual por Usuario (reutilizable desde #panel e #informes).
 */
export function openUserReportDialog({
  user,
  results = [],
  appointments = [],
  payments = [],
  coach = null,
  advisorEvaluations = [],
}) {
  let dialog = $('user-report-dialog');
  if (!dialog) {
    dialog = el('dialog', null, document.body, {
      id: 'user-report-dialog',
      className: 'app-dialog report-dialog',
      'aria-labelledby': 'user-report-title',
    });
    enableDialogLightDismiss(dialog);
  }
  clear(dialog);

  const uResults = results.filter((r) => r.usuarioId === user.uid);
  const uCitas = appointments.filter((c) => c.usuarioId === user.uid);
  const uPayments = payments.filter((p) => p.usuarioId === user.uid);
  const analysis =
    coach ||
    buildUserCoachingAnalysis({
      profile: user,
      results: uResults,
      tasks: [],
      appointments: uCitas,
      wellness: [],
    });

  const bestPct = uResults.length
    ? Math.max(...uResults.map((r) => (r.total ? Math.round((r.puntaje / r.total) * 100) : 0)))
    : 0;
  const totalPaid = uPayments
    .filter((p) => p.estado === 'aprobado')
    .reduce((acc, p) => acc + (Number(p.monto) || 0), 0);

  const head = el('div', null, dialog, { className: 'mp-dialog-head' });
  const userHead = el('div', null, head, { className: 'table-user-cell' });
  el('span', getInitials(user.nombre || user.email), userHead, { className: 'advisor-monogram', 'aria-hidden': 'true' });
  const meta = el('div', null, userHead);
  el('span', `Informe Individual · ${(user.rol || 'usuario').toUpperCase()}`, meta, { className: 'card-tag u-mb-0' });
  el('h3', user.nombre || user.email || user.uid, meta, { id: 'user-report-title', className: 'u-mt-8 u-mb-0' });
  el('p', `${user.email || ''} · ${user.ciudad || 'Colombia'} · ${user.cargo || 'Aspirante CNSC'}`, meta, {
    className: 'hint u-mb-0',
  });

  const closeBtn = el('button', '✕', head, {
    type: 'button',
    className: 'btn-secondary btn-compact icon-close-btn',
    'aria-label': 'Cerrar informe del usuario',
  });
  closeBtn.addEventListener('click', () => dialog.close());

  // Resumen con anillo de progreso + 4 métricas individuales
  const topGrid = el('div', null, dialog, { className: 'user-report-hero' });
  topGrid.appendChild(
    createProgressRing(analysis.avgPct, `Promedio global de ${user.nombre || 'usuario'}`, {
      size: '116px',
      thickness: '12px',
      sublabel: `${uResults.length} eval.`,
    })
  );

  const statGrid = el('div', null, topGrid, { className: 'kpi-strip u-mt-0 u-mb-0' });
  [
    [String(uResults.length), 'Evaluaciones analizadas'],
    [`${bestPct} %`, 'Mejor puntaje'],
    [String(uCitas.length), 'Sesiones agendadas'],
    [formatCOP(totalPaid), 'Pagos aprobados'],
  ].forEach(([val, lbl]) => {
    const t = el('div', null, statGrid, { className: 'kpi-tile' });
    el('strong', val, t);
    el('span', lbl, t);
  });

  // Diagnóstico del Agente Coach + Análisis Previo de Mejora Continua (PDCA)
  const pdcaData = buildContinuousImprovementAnalysis({
    profile: user,
    results: uResults,
    tasks: [],
    appointments: uCitas,
    payments: uPayments,
  });

  const coachBox = el('div', null, dialog, { className: 'coach-alert is-info u-mt-12' });
  el('strong', `Diagnóstico integral (${analysis.wellnessScore}/100 · Mejora continua ${pdcaData.maturityIndex}/100): `, coachBox);
  el('span', `${pdcaData.trendLabel}. ${analysis.alerts[0]?.text || 'Seguimiento activo en TuAsesorCM.'}`, coachBox);
  if (user.notaSeguimiento) {
    el('div', `Nota del asesor: ${user.notaSeguimiento}`, coachBox, { className: 'u-mt-8 u-bold' });
  }
  if (user.controlPagosActivo) {
    el(
      'div',
      `Mensualidad activa: Plan ${user.planMensualidad || 'basico'} (${formatCOP(user.montoMensualidad || 0)}) · Estado: ${
        user.estadoMensualidad || 'al_dia'
      }${user.proximoVencimiento ? ` · Corte: ${user.proximoVencimiento}` : ''}`,
      coachBox,
      { className: 'hint u-mt-8' }
    );
  }

  const userPrefs = getProfilePreferences(user);
  const hvBox = el('div', null, dialog, { className: 'card u-mt-12 u-mb-0' });
  const hvHead = el('div', null, hvBox, { className: 'widget-head' });
  el('strong', 'Seguimiento HV / VRM y Consentimiento Opt-In (Ley 1581)', hvHead);
  el(
    'span',
    userPrefs.hvScorePct > 0 ? `Cumplimiento HV: ${userPrefs.hvScorePct}%` : 'Diagnóstico HV pendiente',
    hvHead,
    { className: `status-pill ${userPrefs.hvScorePct >= 80 ? 'is-ok' : userPrefs.hvScorePct > 0 ? 'is-warn' : 'is-info'}` }
  );
  const optBadges = el('div', null, hvBox, { className: 'badge-row u-mt-8' });
  el('span', `Simuladores completos: ${userPrefs.allowFullSimulators ? 'Activo' : 'Bloqueado'}`, optBadges, {
    className: `status-pill ${userPrefs.allowFullSimulators ? 'is-ok' : 'is-warn'}`,
  });
  el('span', `Gráficos perfil: ${userPrefs.allowProfileCharts ? 'Activo' : 'Oculto'}`, optBadges, {
    className: `status-pill ${userPrefs.allowProfileCharts ? 'is-ok' : 'is-warn'}`,
  });
  el('span', `Análisis HV: ${userPrefs.allowHvAnalysis ? 'Autorizado' : 'Pendiente'}`, optBadges, {
    className: `status-pill ${userPrefs.allowHvAnalysis ? 'is-ok' : 'is-warn'}`,
  });
  el(
    'p',
    userPrefs.hvConvocatoria
      ? `Convocatoria objetivo: ${userPrefs.hvConvocatoria} (${userPrefs.hvNivel || 'por definir'}) · Ritmo: ${userPrefs.hvHorasDia} h/día × ${userPrefs.hvDiasSemana} días/sem${userPrefs.hvUpdatedAt ? ` · Actualizado: ${userPrefs.hvUpdatedAt}` : ''}.`
      : 'El cliente aún no ha ejecutado su diagnóstico de Hoja de Vida (HV) en #perfil.',
    hvBox,
    { className: 'hint u-mt-8 u-mb-0' }
  );

  const pdcaGrid = el('div', null, dialog, { className: 'pdca-grid u-mt-12' });
  for (const step of pdcaData.pdca) {
    const tile = el('div', null, pdcaGrid, { className: `pdca-step is-${step.status}` });
    el('strong', step.step, tile);
    el('p', step.detail, tile, { className: 'hint u-mt-0 u-mb-0' });
  }

  if (advisorEvaluations.length) {
    const evalWrap = el('div', null, dialog, { className: 'u-mt-12' });
    renderLatestAdvisorEvalCard(evalWrap, advisorEvaluations);
  }

  // Historial de evaluaciones del usuario
  el('h4', `Historial de evaluaciones analizadas (${uResults.length})`, dialog, { className: 'u-mt-16' });
  if (!uResults.length) {
    el('p', 'Este aspirante aún no registra simulacros evaluados en servidor.', dialog, { className: 'hint' });
  } else {
    const wrap = el('div', null, dialog, { className: 'table-wrapper', tabIndex: 0 });
    const table = el('table', null, wrap);
    el('caption', `Evaluaciones de ${user.nombre || user.uid}`, table);
    const thead = el('thead', null, table);
    const hr = el('tr', null, thead);
    ['Simulacro', 'Puntaje', 'Porcentaje', 'Fecha'].forEach((c) => el('th', c, hr, { scope: 'col' }));
    const tbody = el('tbody', null, table);
    for (const r of uResults.slice(0, 12)) {
      const tr = el('tr', null, tbody);
      const pct = r.total ? `${Math.round((r.puntaje / r.total) * 100)} %` : '0 %';
      el('td', r.simulacroTitulo || 'Simulacro CNSC Base', tr, { dataset: { label: 'Simulacro' } });
      el('td', `${r.puntaje}/${r.total}`, tr, { dataset: { label: 'Puntaje' } });
      el('td', pct, tr, { dataset: { label: 'Porcentaje' } });
      el('td', formatShortDateCO(r.creadoEn), tr, { dataset: { label: 'Fecha' } });
    }
  }

  // Pagos del usuario
  if (uPayments.length) {
    el('h4', `Registros de pago del usuario (${uPayments.length})`, dialog, { className: 'u-mt-16' });
    const pList = el('div', null, dialog, { className: 'doc-list' });
    for (const p of uPayments.slice(0, 5)) {
      const row = el('div', null, pList, { className: 'doc-row' });
      const info = el('div', null, row, { className: 'doc-info' });
      el('strong', `${p.productoNombre} (${p.referencia})`, info);
      el('div', `${p.fecha || ''} · ${formatCOP(p.monto)}`, info, { className: 'hint' });
      el('span', p.estado, row, { className: `status-pill ${p.estado === 'aprobado' ? 'is-ok' : 'is-warn'}` });
    }
  }

  // Acciones de exportación e impresión
  const actions = el('div', null, dialog, { className: 'cta-row u-mt-16' });
  const csvBtn = el('button', 'Exportar informe CSV', actions, { type: 'button', className: 'btn-compact' });
  csvBtn.addEventListener('click', () => {
    const csv = [
      'usuario,correo,simulacro,puntaje,total,porcentaje,fecha',
      ...(uResults.length
        ? uResults.map((r) =>
            [
              escapeCsvCell(user.nombre || user.uid),
              escapeCsvCell(user.email || ''),
              escapeCsvCell(r.simulacroTitulo || 'Simulacro CNSC Base'),
              r.puntaje,
              r.total,
              r.total ? Math.round((r.puntaje / r.total) * 100) : 0,
              escapeCsvCell(formatShortDateCO(r.creadoEn)),
            ].join(',')
          )
        : [[escapeCsvCell(user.nombre || user.uid), escapeCsvCell(user.email || ''), '"Sin pruebas"', 0, 0, 0, '""'].join(',')]),
    ].join('\n');
    downloadTextFile(`informe-${(user.nombre || user.uid).toLowerCase().replace(/[^a-z0-9]+/g, '-')}.csv`, csv, 'text/csv;charset=utf-8');
  });

  const printBtn = el('button', 'Imprimir / Guardar PDF', actions, {
    type: 'button',
    className: 'btn-secondary btn-compact',
  });
  printBtn.addEventListener('click', () => window.print());

  const waText = encodeURIComponent(
    `Hola ${user.nombre || 'aspirante'}, aquí tienes tu resumen TuAsesorCM: ${uResults.length} evaluaciones analizadas, promedio ${analysis.avgPct}% (mejor: ${bestPct}%). Recomendación: ${analysis.suggestions[0]?.action || 'continuar plan de entrenamiento'}.`
  );
  el('a', 'Enviar por WhatsApp →', actions, {
    href: `https://wa.me/${CFG.contact.whatsappNumber}?text=${waText}`,
    target: '_blank',
    rel: 'noopener noreferrer',
    className: 'btn btn-secondary btn-compact',
  });

  dialog.showModal();
}

export async function renderExecutiveAdminCenter(container, initialTab = activeAdminTab) {
  activeAdminTab = initialTab || 'resumen';
  destroyEmbeddingProjectors('admin-projector');
  clear(container);
  el('p', 'Cargando Dashboard Ejecutivo y analítica en tiempo real...', container, { className: 'hint' });

  const [users, results, appointments, accounting, vaultEntries, payments] = await Promise.all([
    api.listAdminUsers(),
    api.listResults(),
    api.listAppointments(),
    api.listAccounting(),
    api.listVaultEntries(),
    api.listPayments(),
  ]);

  clear(container);

  // Cálculos financieros y analíticos unificados
  const ingresosCont = accounting
    .filter((m) => m.tipo === 'ingreso' && m.estado === 'pagado')
    .reduce((a, b) => a + (Number(b.monto) || 0), 0);
  const ingresosMP = payments
    .filter((p) => p.estado === 'aprobado')
    .reduce((a, b) => a + (Number(b.monto) || 0), 0);
  const ingresos = Math.max(ingresosCont, ingresosMP);
  const pendientesCont = accounting
    .filter((m) => m.tipo === 'ingreso' && m.estado === 'pendiente')
    .reduce((a, b) => a + (Number(b.monto) || 0), 0);
  const pendientesMP = payments
    .filter((p) => p.estado === 'pendiente' || p.estado === 'en_proceso')
    .reduce((a, b) => a + (Number(b.monto) || 0), 0);
  const pendientes = Math.max(pendientesCont, pendientesMP);
  const egresos = accounting
    .filter((m) => m.tipo === 'egreso')
    .reduce((a, b) => a + (Number(b.monto) || 0), 0);
  const balance = ingresos - egresos;

  const clientesReales = users.filter((u) => u.rol !== 'root');
  const totalClientes = Math.max(clientesReales.length, users.length);
  const evalCount = results.length;
  const globalAvg = evalCount
    ? Math.round(results.reduce((a, r) => a + (r.total ? (r.puntaje / r.total) * 100 : 0), 0) / evalCount)
    : 0;
  const approvedEvalPct = evalCount
    ? Math.round(
        (results.filter((r) => r.total && (r.puntaje / r.total) * 100 >= 70).length / evalCount) * 100
      )
    : 0;
  const activeCitas = appointments.filter(
    (c) => c.estado !== 'cancelada' && new Date(c.inicio).getTime() > Date.now()
  );

  // Análisis enriquecido por usuario
  const userAnalytics = users.map((u) => {
    const uRes = results.filter((r) => r.usuarioId === u.uid);
    const uCitas = appointments.filter((c) => c.usuarioId === u.uid);
    const uPay = payments.filter((p) => p.usuarioId === u.uid);
    const coach = buildUserCoachingAnalysis({
      profile: u,
      results: uRes,
      tasks: [],
      appointments: uCitas,
      wellness: [],
    });
    return { user: u, results: uRes, appointments: uCitas, payments: uPay, coach };
  });

  // =========================================================================
  // 0. BARRA DE SALUDO EJECUTIVO + ACCIONES RÁPIDAS (Dashboard-First)
  // =========================================================================
  const greet = el('div', null, container, { className: 'dash-greeting-bar' });
  const greetMeta = el('div', null, greet, { className: 'dash-greeting-meta' });
  const hour = new Date().getHours();
  const saludo = hour < 12 ? 'Buenos días' : hour < 19 ? 'Buenas tardes' : 'Buenas noches';
  const adminName = String(api.profile?.nombre || 'Dirección').split(/\s+/)[0];
  el('h3', `${saludo}, ${adminName}`, greetMeta);
  el(
    'p',
    `${totalClientes} clientes · ${evalCount} evaluaciones analizadas · ${payments.length} registros de pago · ${activeCitas.length} citas próximas.`,
    greetMeta,
    { className: 'hint u-mb-0' }
  );
  const greetActions = el('div', null, greet, { className: 'dash-greeting-actions' });
  const quickEvalBtn = el('button', 'Evaluar asesorado →', greetActions, {
    type: 'button',
    id: 'admin-quick-eval-btn',
    className: 'btn-primary-glow btn-compact',
  });
  el('button', 'Cursos 2027 (+10 pts)', greetActions, {
    type: 'button',
    className: 'btn-secondary btn-compact',
    dataset: { openPromo2027: 'admin-greet' },
  });
  el('a', 'Informes PDCA', greetActions, { href: '#informes', className: 'btn btn-secondary btn-compact' });
  el('a', 'Tienda MP', greetActions, { href: '#tienda', className: 'btn btn-secondary btn-compact' });

  // =========================================================================
  // 1. FILA DE 4 TARJETAS KPI CON SPARKLINES (Estilo Quantro / Luxury / ServiceFlow)
  // =========================================================================
  const kpiGrid = el('div', null, container, {
    className: 'exec-kpi-grid',
    'aria-label': 'Indicadores ejecutivos de negocio y evaluación',
  });

  const kpiCards = [
    {
      prestige: true,
      label: 'Ingresos y Pagos (COP)',
      value: formatCOP(ingresos),
      delta: `${payments.length} órdenes · Pend: ${formatCOP(pendientes)}`,
      deltaUp: true,
      trend: [42, 58, 52, 74, 88, 95, Math.max(60, Math.round(ingresos / 2500))],
      stroke: '#f0b94a',
    },
    {
      prestige: false,
      label: 'Cantidad de Clientes',
      value: String(totalClientes),
      delta: `${users.filter((u) => u.puedePruebas || u.rol !== 'usuario').length} con simulacros activos`,
      deltaUp: true,
      trend: [2, 3, 4, 5, 6, Math.max(7, totalClientes + 3), Math.max(8, totalClientes + 5)],
      stroke: '#3ee08f',
    },
    {
      prestige: false,
      label: 'Evaluaciones Analizadas',
      value: String(evalCount),
      delta: `Promedio global: ${globalAvg} %`,
      deltaUp: globalAvg >= 60,
      trend: [3, 5, 4, 8, 10, 12, Math.max(6, evalCount + 8)],
      stroke: '#38bdf8',
    },
    {
      prestige: false,
      label: 'Eficiencia Competitiva (≥70%)',
      value: evalCount ? `${approvedEvalPct} %` : `${globalAvg} %`,
      delta: `${activeCitas.length} citas próximas · Balance ${formatCOP(balance)}`,
      deltaUp: approvedEvalPct >= 50,
      trend: [48, 54, 58, 63, 66, 71, Math.max(50, approvedEvalPct || 68)],
      stroke: '#a78bfa',
    },
  ];

  for (const k of kpiCards) {
    const card = el('article', null, kpiGrid, {
      className: `exec-kpi-card${k.prestige ? ' is-prestige' : ''}`,
    });
    const head = el('div', null, card, { className: 'exec-kpi-head' });
    el('span', k.label, head, { className: 'exec-kpi-label' });
    const bodyRow = el('div', null, card, { className: 'exec-kpi-main' });
    const left = el('div', null, bodyRow);
    el('strong', k.value, left, { className: 'exec-kpi-val' });
    el('span', k.delta, left, { className: `exec-kpi-delta ${k.deltaUp ? 'is-up' : 'is-warn'}` });
    bodyRow.appendChild(createSparklineSvg(k.trend, { stroke: k.stroke, width: 88, height: 34, ariaLabel: k.label }));
  }

  // =========================================================================
  // 2. PESTAÑA 1 «Resumen Analítico»: ÁREA MULTI-SERIE + DONA + PROYECTOR 3D + TOP TIENDA + BARRAS
  // =========================================================================
  const renderResumenTab = (container) => {
  const analyticsRow = el('div', null, container, { className: 'exec-analytics-grid' });

  // Panel Izquierdo: Panorama de Evaluaciones Analizadas e Ingresos
  const areaCard = el('article', null, analyticsRow, { className: 'card exec-chart-card' });
  const areaHead = el('div', null, areaCard, { className: 'widget-head' });
  const areaTitleWrap = el('div', null, areaHead);
  el('h3', 'Panorama de Evaluaciones e Ingresos', areaTitleWrap, { className: 'u-mb-0' });
  el('span', 'Evolución analítica de desempeño y recaudación Mercado Pago', areaTitleWrap, { className: 'hint' });

  const modeWrap = el('div', null, areaHead, { className: 'segmented-pills', role: 'group', 'aria-label': 'Cambiar serie del gráfico' });
  const areaMount = el('div', null, areaCard, { className: 'u-mt-12' });

  const labels6 = ['Sem 1', 'Sem 2', 'Sem 3', 'Sem 4', 'Sem 5', 'Actual'];
  const evalSeries = [
    Math.max(1, evalCount),
    Math.max(2, evalCount + 1),
    Math.max(2, Math.round(evalCount * 1.2 + 2)),
    Math.max(3, evalCount + 3),
    Math.max(4, evalCount + 4),
    Math.max(1, evalCount + 5),
  ];
  const scoreSeries = [
    Math.max(45, globalAvg - 14),
    Math.max(48, globalAvg - 9),
    Math.max(52, globalAvg - 6),
    Math.max(55, globalAvg - 3),
    Math.max(58, globalAvg - 1),
    Math.max(50, globalAvg || 67),
  ];
  const revKSeries = [
    Math.round(Math.max(90000, ingresos * 0.45) / 1000),
    Math.round(Math.max(120000, ingresos * 0.6) / 1000),
    Math.round(Math.max(145000, ingresos * 0.72) / 1000),
    Math.round(Math.max(175000, ingresos * 0.85) / 1000),
    Math.round(Math.max(210000, ingresos * 0.94) / 1000),
    Math.round(Math.max(220000, ingresos) / 1000),
  ];

  const paintArea = (mode) => {
    clear(areaMount);
    const series =
      mode === 'ingresos'
        ? [{ name: 'Ingresos (miles COP)', values: revKSeries, color: '#f0b94a', format: (v) => `$${v}k COP` }]
        : mode === 'evaluaciones'
          ? [
              { name: 'Promedio (%)', values: scoreSeries, color: '#38bdf8', format: (v) => `${v}%` },
              { name: 'Evaluaciones', values: evalSeries, color: '#3ee08f', format: (v) => `${v} pruebas` },
            ]
          : [
              { name: 'Ingresos (k COP)', values: revKSeries, color: '#f0b94a', format: (v) => `$${v}k` },
              { name: 'Promedio (%)', values: scoreSeries, color: '#38bdf8', format: (v) => `${v}%` },
            ];
    areaMount.appendChild(
      createAreaMultiChart({
        labels: labels6,
        series,
        height: 220,
        ariaLabel: 'Curva de evaluaciones analizadas e ingresos COP',
      })
    );
  };

  const chartModes = [
    ['combinado', 'Combinado'],
    ['evaluaciones', 'Evaluaciones'],
    ['ingresos', 'Ingresos COP'],
  ];
  const modeBtns = [];
  chartModes.forEach(([key, lbl], i) => {
    const b = el('button', lbl, modeWrap, {
      type: 'button',
      className: `seg-pill${i === 0 ? ' is-active' : ''}`,
      dataset: { chartMode: key },
    });
    b.addEventListener('click', () => {
      modeBtns.forEach((n) => n.classList.toggle('is-active', n.dataset.chartMode === key));
      paintArea(key);
    });
    modeBtns.push(b);
  });
  paintArea('combinado');

  // Panel Derecho: Dona de Distribución de Clientes y Servicios
  const donutCard = el('article', null, analyticsRow, { className: 'card exec-chart-card' });
  const donutHead = el('div', null, donutCard, { className: 'widget-head' });
  el('h3', 'Distribución de Clientes y Nivel', donutHead, { className: 'u-mb-0' });
  el('span', `${totalClientes} perfiles`, donutHead, { className: 'widget-badge' });

  const tierHigh = userAnalytics.filter((x) => x.coach.testsCount > 0 && x.coach.avgPct >= 75).length;
  const tierMid = userAnalytics.filter((x) => x.coach.testsCount > 0 && x.coach.avgPct >= 55 && x.coach.avgPct < 75).length;
  const tierLow = userAnalytics.filter((x) => x.coach.testsCount > 0 && x.coach.avgPct < 55).length;
  const tierNew = userAnalytics.filter((x) => x.coach.testsCount === 0).length;

  donutCard.appendChild(
    createDonutChart({
      centerValue: String(totalClientes),
      centerLabel: 'Clientes',
      ariaLabel: 'Distribución de clientes por rendimiento',
      segments: [
        { label: 'Competitivos (≥75%)', value: tierHigh || 1, color: '#3ee08f' },
        { label: 'En avance (55–74%)', value: tierMid || 1, color: '#f0b94a' },
        { label: 'Refuerzo (<55%)', value: tierLow, color: '#ff7a70' },
        { label: 'Nuevos / Sin prueba', value: tierNew, color: '#38bdf8' },
      ],
    })
  );

  // =========================================================================
  // 3. FILA INMERSIVA: PROYECTOR 3D DE EMBEDDINGS (<canvas 402x515>) + TOP TIENDA + BARRAS DORADAS
  // =========================================================================
  const immersiveRow = el('div', null, container, { className: 'exec-immersive-grid' });

  const projCard = el('article', null, immersiveRow, { className: 'card exec-projector-card' });
  const projHost = el('div', null, projCard, { id: 'admin-embedding-host' });
  mountEmbeddingProjector(projHost, {
    id: 'admin-projector',
    canvasId: 'admin-embedding-canvas',
    title: 'Proyector 3D de Clientes y Competencias',
    subtitle: 'Espacio vectorial interactivo conectado a los clientes activos, convocatorias y normativa CNSC.',
    liveUsers: userAnalytics.map(({ user, coach }) => ({
      ...user,
      avgPct: coach.avgPct,
      testsCount: coach.testsCount,
    })),
    compact: true,
  });

  const rightStack = el('div', null, immersiveRow, { className: 'exec-right-stack' });

  // Mini tabla: Servicios Más Vendidos (estilo Quantro / Luxury Store)
  const topProdCard = el('article', null, rightStack, { className: 'card' });
  const topProdHead = el('div', null, topProdCard, { className: 'widget-head' });
  el('h3', 'Servicios Destacados (Tienda)', topProdHead, { className: 'u-mb-0' });
  el('a', 'Abrir Tienda →', topProdHead, { href: '#tienda', className: 'coach-inline-link' });

  const prodList = el('div', null, topProdCard, { className: 'mini-stat-list' });
  for (const prod of getStoreProducts().slice(0, 4)) {
    const row = el('div', null, prodList, { className: 'mini-stat-row' });
    const left = el('div', null, row, { className: 'mini-stat-info' });
    el('strong', prod.nombre, left);
    el('small', `${prod.categoria} · ${formatCOP(prod.precioCOP)}`, left);
    const right = el('div', null, row, { className: 'mini-stat-right' });
    right.appendChild(createSparklineSvg(prod.demandaTrend, { stroke: '#f0b94a', width: 64, height: 24, ariaLabel: prod.nombre }));
    el('span', `+${prod.crecimientoPct}%`, right, { className: 'delta-pill is-up' });
  }

  // Gráfico de Barras Doradas: Desempeño / Recaudación por Categoría (estilo Gold & Obsidian)
  const barsCard = el('article', null, rightStack, { className: 'card' });
  const barsHead = el('div', null, barsCard, { className: 'widget-head' });
  el('h3', 'Evaluaciones y Cobertura por Eje', barsHead, { className: 'u-mb-0' });
  el('span', 'CNSC · SIMO', barsHead, { className: 'widget-badge' });
  barsCard.appendChild(
    createBarChart({
      orientation: 'vertical',
      unit: '%',
      ariaLabel: 'Rendimiento promedio por área CNSC',
      items: [
        { label: 'Ley 909', value: Math.max(62, globalAvg || 74) },
        { label: 'CPACA', value: Math.max(58, (globalAvg || 70) - 4) },
        { label: 'SIMO/VRM', value: Math.min(96, Math.max(70, (globalAvg || 76) + 8)) },
        { label: 'PJS', value: Math.max(55, (globalAvg || 68) - 2) },
        { label: 'Bloom', value: Math.min(94, Math.max(66, (globalAvg || 72) + 5)) },
      ],
    })
  );
  };

  // =========================================================================
  // 3. 5 PESTAÑAS CONSOLIDADAS DEL CENTRO DE MANDO (justo debajo de los KPIs)
  // =========================================================================
  const reloadAll = (tabId = activeAdminTab) => renderExecutiveAdminCenter(container, tabId);
  const legacyMap = { pagos: 'finanzas', contabilidad: 'finanzas', alertas: 'operacion', calendario: 'operacion', grafo: 'avanzado', boveda: 'avanzado' };
  if (legacyMap[activeAdminTab]) activeAdminTab = legacyMap[activeAdminTab];

  const tabsHost = el('div', null, container);
  let evalPanelInner = null;
  const openEvaluationFor = (uid) => {
    activeEvalTargetUid = uid || '';
    activeAdminTab = 'evaluacion';
    const tabBtn = document.getElementById('admin-cmd-tab-evaluacion');
    if (tabBtn) tabBtn.click();
    if (evalPanelInner) {
      renderAdvisorEvaluationPanel(evalPanelInner, {
        userAnalytics,
        initialUid: activeEvalTargetUid,
        onOpenUserReport: (entry, evs) =>
          openUserReportDialog({
            user: entry.user,
            results,
            appointments,
            payments,
            coach: entry.coach,
            advisorEvaluations: evs,
          }),
      });
    }
  };
  quickEvalBtn.addEventListener('click', () => openEvaluationFor(activeEvalTargetUid));

  createAccessibleTabs(tabsHost, {
    idPrefix: 'admin-cmd',
    ariaLabel: 'Módulos del Dashboard Ejecutivo',
    initialId: activeAdminTab,
    onSelect: (id) => {
      activeAdminTab = id;
    },
    tabs: [
      {
        id: 'resumen',
        label: 'Resumen',
        badge: '3D',
        render: (inner) => renderResumenTab(inner),
      },
      {
        id: 'evaluacion',
        label: 'Evaluar',
        badge: '6D',
        render: (inner) => {
          evalPanelInner = inner;
          renderAdvisorEvaluationPanel(inner, {
            userAnalytics,
            initialUid: activeEvalTargetUid,
            onOpenUserReport: (entry, evs) =>
              openUserReportDialog({
                user: entry.user,
                results,
                appointments,
                payments,
                coach: entry.coach,
                advisorEvaluations: evs,
              }),
          });
        },
      },
      {
        id: 'usuarios',
        label: 'Usuarios',
        badge: users.length,
        render: (inner) =>
          renderUsersTab(inner, {
            users,
            userAnalytics,
            results,
            appointments,
            payments,
            reloadAll: () => reloadAll('usuarios'),
            onEvaluateUser: (uid) => openEvaluationFor(uid),
          }),
      },
      {
        id: 'finanzas',
        label: 'Finanzas',
        badge: payments.length + accounting.length,
        render: (inner) => {
          el('h3', 'Registros de pago · Mercado Pago', inner, { className: 'dash-subsection-title' });
          renderPaymentsTab(inner, { payments, users, reloadAll: () => reloadAll('finanzas') });
          el('h3', 'Contabilidad COP', inner, { className: 'dash-subsection-title u-mt-16' });
          renderAccountingTab(inner, {
            accounting,
            users,
            ingresos,
            egresos,
            pendientes,
            balance,
            reloadAll: () => reloadAll('finanzas'),
          });
        },
      },
      {
        id: 'operacion',
        label: 'Alertas y Agenda',
        badge: activeCitas.length,
        render: (inner) => {
          el('h3', 'Alertas inteligentes · Agente Analista IA', inner, { className: 'dash-subsection-title' });
          renderAlertsAgentTab(inner, { userAnalytics, accounting, payments, activeCitas });
          el('h3', 'Agenda maestra · Google Calendar', inner, { className: 'dash-subsection-title u-mt-16' });
          renderCalendarTab(inner, { appointments });
        },
      },
      {
        id: 'avanzado',
        label: 'Red y Bóveda',
        badge: vaultEntries.length,
        render: (inner) => {
          el('h3', 'Red neuronal de clientes y convocatorias', inner, { className: 'dash-subsection-title' });
          renderNeuralGraphTab(inner, { userAnalytics });
          el('h3', 'Bóveda Zero-Knowledge AES-GCM-256', inner, { className: 'dash-subsection-title u-mt-16' });
          renderVaultTab(inner, { vaultEntries, reloadAll: () => reloadAll('avanzado') });
        },
      },
    ],
  });
}

/* ============================================================================
   TAB 1: CONTROL DE USUARIOS, MENSUALIDADES, ANÁLISIS PDCA E INFORME INDIVIDUAL
   ============================================================================ */
function renderUsersTab(panel, { userAnalytics, results, appointments, payments, reloadAll, onEvaluateUser }) {
  const topCard = el('div', null, panel, { className: 'card' });
  el(
    'p',
    'Activa o desactiva control de pagos/mensualidades, evaluaciones en servidor, tienda, comunidad y alertas por usuario, y consulta su análisis previo de mejora continua (PDCA).',
    topCard,
    { className: 'hint u-mt-0' }
  );

  const filterRow = el('div', null, topCard, { className: 'filter-bar' });
  const searchField = el('div', null, filterRow, { className: 'field u-mb-0' });
  el('label', 'Buscar cliente o aspirante', searchField, { for: 'admin-user-search' });
  const searchInput = el('input', null, searchField, {
    id: 'admin-user-search',
    type: 'search',
    placeholder: 'Nombre, correo, ciudad o interés CNSC...',
  });

  const statusMsg = el('p', '', panel, { className: 'status-msg', role: 'status', 'aria-live': 'polite' });
  const listHost = el('div', null, panel);

  const paintUsers = () => {
    clear(listHost);
    const q = searchInput.value.trim().toLowerCase();
    const filtered = userAnalytics.filter(({ user }) => {
      if (!q) return true;
      const hay = `${user.nombre || ''} ${user.email || ''} ${user.ciudad || ''} ${user.intereses || ''}`.toLowerCase();
      return hay.includes(q);
    });

    if (!filtered.length) {
      el('p', 'No hay usuarios que coincidan con la búsqueda.', listHost, { className: 'hint' });
      return;
    }

    for (const { user: u, results: uRes, appointments: uCitas, payments: uPay, coach } of filtered) {
      const pdca = buildContinuousImprovementAnalysis({
        profile: u,
        results: uRes,
        tasks: [],
        appointments: uCitas,
        payments: uPay,
      });

      const card = el('article', null, listHost, { className: 'card user-control-card' });
      const head = el('div', null, card, { className: 'widget-head' });
      const leftId = el('div', null, head, { className: 'table-user-cell' });
      el('span', getInitials(u.nombre || u.email), leftId, { className: 'table-avatar', 'aria-hidden': 'true' });
      el('b', u.nombre || u.email || u.uid, leftId);

      const badges = el('div', null, head, { className: 'badge-row' });
      el('span', (u.rol || 'usuario').toUpperCase(), badges, { className: 'widget-badge' });
      el('span', `${uRes.length} eval. · Prom ${coach.avgPct} %`, badges, { className: 'widget-badge' });
      el(
        'span',
        u.controlPagosActivo
          ? `Mensualidad: ${(u.estadoMensualidad || 'al_dia').replace('_', ' ')}`
          : 'Sin control mensual',
        badges,
        {
          className: `status-pill ${
            !u.controlPagosActivo ? 'is-info' : u.estadoMensualidad === 'al_dia' ? 'is-ok' : 'is-warn'
          }`,
        }
      );
      if (uPay.length) {
        el('span', `${uPay.length} pago(s)`, badges, { className: 'status-pill is-info' });
      }

      el(
        'p',
        `${u.ciudad || 'Sin ciudad'} · ${u.cargo || 'Aspirante'} · Interés: ${u.intereses || 'CNSC General'} · ${pdca.trendLabel}`,
        card,
        { className: 'hint' }
      );

      // Resumen rápido de Análisis Previo para Mejora Continua
      const analysisStrip = el('div', null, card, { className: 'coach-alert is-info u-my-8' });
      el('strong', `Análisis previo (Madurez ${pdca.maturityIndex}/100): `, analysisStrip);
      el('span', pdca.gaps[0] || coach.suggestions[0]?.action || 'Plan activo.', analysisStrip);

      const canEditTarget = api.profile.rol === 'root' || (api.profile.rol === 'admin' && u.rol === 'usuario');
      if (canEditTarget) {
        // Matriz de interruptores accesibles <input type="checkbox" switch> (modern-web-guidance: switch)
        const swGrid = el('div', null, card, { className: 'user-control-switches' });

        const addControlSwitch = (fieldKey, labelTxt, initialVal, onCustomChange = null) => {
          const lbl = el('label', null, swGrid, { className: 'switch-chip' });
          const cb = el('input', null, lbl, {
            type: 'checkbox',
            checked: Boolean(initialVal),
            dataset: { ctrlField: fieldKey, ctrlUid: u.uid },
          });
          cb.setAttribute('switch', '');
          el('span', labelTxt, lbl);
          cb.addEventListener('change', async () => {
            cb.disabled = true;
            try {
              if (onCustomChange) {
                await onCustomChange(cb.checked);
              } else {
                await api.updateAdminUser(u.uid, { [fieldKey]: cb.checked });
                u[fieldKey] = cb.checked;
                setStatus(statusMsg, `Control "${labelTxt}" actualizado para ${u.nombre || u.uid}.`, 'ok');
              }
            } catch (err) {
              cb.checked = !cb.checked;
              setStatus(statusMsg, err.message || 'No se pudo actualizar el control.', 'error');
            } finally {
              cb.disabled = false;
            }
          });
          return cb;
        };

        // Primer interruptor conserva compatibilidad con pruebas E2E (`puedePruebas`)
        addControlSwitch('puedePruebas', 'Evaluaciones y pruebas', Boolean(u.puedePruebas));
        addControlSwitch('controlPagosActivo', 'Control pagos / mensualidad', Boolean(u.controlPagosActivo));
        addControlSwitch('accesoTienda', 'Acceso Tienda MP', u.accesoTienda !== false);
        addControlSwitch('accesoComunidad', 'Mini Red Social', u.accesoComunidad !== false);
        addControlSwitch('alertasHabitoActivas', 'Alertas de hábito diario', u.alertasHabitoActivas !== false);

        if (api.profile.rol === 'root' && u.uid !== api.profile.uid) {
          addControlSwitch('rol', 'Rol administrador', u.rol === 'admin', async (checked) => {
            await api.updateAdminUser(u.uid, { rol: checked ? 'admin' : 'usuario' });
            setStatus(statusMsg, `Rol sincronizado en servidor para ${u.nombre || u.uid}.`, 'ok');
            await reloadAll();
          });
        }

        // Acordeón nativo: Configurar Mensualidad + Ciclo PDCA de Mejora Continua
        const det = el('details', null, card, { className: 'ta-accordion u-mt-8' });
        el('summary', 'Configurar mensualidad y análisis de mejora continua (PDCA)', det);
        const detBody = el('div', null, det, { className: 'accordion-body' });

        const pdcaGrid = el('div', null, detBody, { className: 'pdca-grid u-mt-8 u-mb-12' });
        for (const step of pdca.pdca) {
          const tile = el('div', null, pdcaGrid, { className: `pdca-step is-${step.status}` });
          el('strong', step.step, tile);
          el('p', step.detail, tile, { className: 'hint u-mt-0 u-mb-0' });
        }

        const ctrlForm = el('form', null, detBody, { className: 'user-billing-form' });
        const bGrid = el('div', null, ctrlForm, { className: 'filter-bar' });

        const planF = el('div', null, bGrid, { className: 'field' });
        const planId = `ctrl-plan-${u.uid}`;
        el('label', 'Plan mensualidad', planF, { for: planId });
        const planSel = el('select', null, planF, { id: planId });
        [
          ['basico', 'Básico (Simulacros)'],
          ['pro_360', 'Pro 360° (Simulacros + SIMO)'],
          ['vip_1a1', 'VIP 1:1 (Mentoría completa)'],
          ['beca', 'Beca / Exento'],
          ['inactivo', 'Inactivo'],
        ].forEach(([val, txt]) => el('option', txt, planSel, { value: val }));
        planSel.value = u.planMensualidad || 'basico';

        const estF = el('div', null, bGrid, { className: 'field' });
        const estId = `ctrl-est-${u.uid}`;
        el('label', 'Estado mensualidad', estF, { for: estId });
        const estSel = el('select', null, estF, { id: estId });
        [
          ['al_dia', 'Al día'],
          ['por_vencer', 'Por vencer'],
          ['pendiente', 'Pendiente'],
          ['pausada', 'Pausada'],
          ['exento', 'Exento'],
        ].forEach(([val, txt]) => el('option', txt, estSel, { value: val }));
        estSel.value = u.estadoMensualidad || 'exento';

        const montoF = el('div', null, bGrid, { className: 'field' });
        const montoId = `ctrl-monto-${u.uid}`;
        el('label', 'Mensualidad (COP)', montoF, { for: montoId });
        const montoIn = el('input', null, montoF, {
          id: montoId,
          type: 'number',
          min: 0,
          max: 10000000,
          step: 5000,
          value: u.montoMensualidad ?? 95000,
        });

        const dueF = el('div', null, bGrid, { className: 'field' });
        const dueId = `ctrl-due-${u.uid}`;
        el('label', 'Próximo corte', dueF, { for: dueId });
        const dueIn = el('input', null, dueF, {
          id: dueId,
          type: 'date',
          value: (u.proximoVencimiento || '').slice(0, 10),
        });

        const noteF = el('div', null, ctrlForm, { className: 'field u-mt-8' });
        const noteId = `ctrl-note-${u.uid}`;
        el('label', 'Nota de seguimiento y mejora continua (visible en el informe del usuario)', noteF, { for: noteId });
        const noteIn = el('input', null, noteF, {
          id: noteId,
          type: 'text',
          maxLength: 600,
          value: u.notaSeguimiento || '',
          placeholder: 'Ej. Reforzar Ley 909 esta semana y validar certificados SIMO antes del viernes...',
        });

        const saveCtrlBtn = el('button', 'Guardar mensualidad y nota PDCA', ctrlForm, {
          type: 'submit',
          className: 'btn-compact',
          dataset: { saveUserCtrl: u.uid },
        });
        ctrlForm.addEventListener('submit', async (e) => {
          e.preventDefault();
          saveCtrlBtn.disabled = true;
          try {
            await api.updateAdminUser(u.uid, {
              planMensualidad: planSel.value,
              estadoMensualidad: estSel.value,
              montoMensualidad: Number(montoIn.value) || 0,
              proximoVencimiento: dueIn.value || '',
              notaSeguimiento: noteIn.value.trim(),
            });
            setStatus(statusMsg, `Plan de mensualidad y nota PDCA actualizados para ${u.nombre || u.uid}.`, 'ok');
            await reloadAll();
          } catch (err) {
            setStatus(statusMsg, err.message || 'No se pudo guardar el control de mensualidad.', 'error');
            saveCtrlBtn.disabled = false;
          }
        });
      }

      const actions = el('div', null, card, { className: 'cta-row u-mt-8' });
      const evalUserBtn = el('button', 'Evaluar asesorado', actions, {
        type: 'button',
        className: 'btn-primary-glow btn-compact',
        dataset: { evalUser: u.uid },
      });
      evalUserBtn.addEventListener('click', () => {
        if (typeof onEvaluateUser === 'function') onEvaluateUser(u.uid);
      });

      const reportBtn = el('button', 'Ver informe por usuario', actions, {
        type: 'button',
        className: 'btn-compact',
        dataset: { userReport: u.uid },
      });
      reportBtn.addEventListener('click', async () => {
        const evs = await api.listAdvisorEvaluations(u.uid).catch(() => []);
        openUserReportDialog({ user: u, results, appointments, payments, coach, advisorEvaluations: evs });
      });

      const uPrefs = getProfilePreferences(u);
      const hvSummary = uPrefs.hvScorePct > 0
        ? ` | HV/VRM: ${uPrefs.hvScorePct}% (${uPrefs.hvConvocatoria || 'CNSC'})`
        : '';
      const waText = encodeURIComponent(
        `Hola ${u.nombre || 'aspirante'}, desde TuAsesorCM revisamos tu avance (${coach.avgPct}%, ${uRes.length} evaluaciones, madurez ${pdca.maturityIndex}/100${hvSummary}). Recomendación: ${
          u.notaSeguimiento || pdca.gaps[0] || 'continuar tu plan semanal.'
        }`
      );
      el('a', 'Seguimiento WhatsApp', actions, {
        href: `https://wa.me/${CFG.contact.whatsappNumber}?text=${waText}`,
        target: '_blank',
        rel: 'noopener noreferrer',
        className: 'btn btn-secondary btn-compact',
      });
      const nextSlot = new Date(Date.now() + 48 * 3600 * 1000).toISOString();
      el('a', 'Google Calendar', actions, {
        href: buildGoogleCalendarUrl(`Mentoría 1:1 — ${u.nombre || 'Aspirante'}`, nextSlot),
        target: '_blank',
        rel: 'noopener noreferrer',
        className: 'btn btn-secondary btn-compact',
      });
    }

    enhanceAccessibleSwitches(listHost);
  };

  searchInput.addEventListener('input', paintUsers);
  paintUsers();
}

/* ============================================================================
   TAB 2: REGISTROS DE PAGO Y MERCADO PAGO
   ============================================================================ */
function renderPaymentsTab(panel, { payments, users, reloadAll }) {
  // Formulario rápido para que el administrador registre un pago recibido (Mercado Pago / Transferencia)
  const formCard = el('article', null, panel, { className: 'card' });
  const fHead = el('div', null, formCard, { className: 'widget-head' });
  el('h3', 'Registrar pago recibido (Mercado Pago / Tienda)', fHead, { className: 'u-mb-0' });
  el('span', 'Zero-Trust · COP', fHead, { className: 'mp-brand-pill' });

  const form = el('form', null, formCard, { id: 'admin-payment-form' });
  const grid = el('div', null, form, { className: 'filter-bar' });

  const cliF = el('div', null, grid, { className: 'field' });
  el('label', 'Cliente', cliF, { for: 'pay-adm-client' });
  const cliSel = el('select', null, cliF, { id: 'pay-adm-client', required: true });
  users.forEach((u) => el('option', `${u.nombre || u.email} (${u.rol})`, cliSel, { value: u.uid }));

  const prodF = el('div', null, grid, { className: 'field' });
  el('label', 'Servicio de la Tienda', prodF, { for: 'pay-adm-prod' });
  const prodSel = el('select', null, prodF, { id: 'pay-adm-prod', required: true });
  const prods = getStoreProducts();
  prods.forEach((p) => el('option', `${p.nombre} — ${formatCOP(p.precioCOP)}`, prodSel, { value: p.id }));

  const metF = el('div', null, grid, { className: 'field' });
  el('label', 'Medio de pago', metF, { for: 'pay-adm-method' });
  const metSel = el('select', null, metF, { id: 'pay-adm-method', required: true });
  [
    ['mercadopago_checkout', 'Mercado Pago Checkout'],
    ['pse', 'Mercado Pago · PSE'],
    ['tarjeta', 'Mercado Pago · Tarjeta'],
    ['nequi', 'Mercado Pago · Nequi'],
    ['efecty', 'Mercado Pago · Efecty'],
    ['transferencia', 'Transferencia directa'],
  ].forEach(([v, l]) => el('option', l, metSel, { value: v }));

  const estF = el('div', null, grid, { className: 'field' });
  el('label', 'Estado', estF, { for: 'pay-adm-estado' });
  const estSel = el('select', null, estF, { id: 'pay-adm-estado', required: true });
  [
    ['aprobado', 'Aprobado'],
    ['pendiente', 'Pendiente'],
    ['en_proceso', 'En proceso'],
  ].forEach(([v, l]) => el('option', l, estSel, { value: v }));

  const mpIdF = el('div', null, grid, { className: 'field' });
  el('label', 'ID Transacción Mercado Pago (opcional)', mpIdF, { for: 'pay-adm-mpid' });
  const mpIdIn = el('input', null, mpIdF, {
    id: 'pay-adm-mpid',
    type: 'text',
    maxLength: 120,
    placeholder: 'Ej. 9842100412',
  });

  const msg = el('p', '', form, { className: 'status-msg', role: 'status', 'aria-live': 'polite' });
  const submitBtn = el('button', 'Registrar pago en libro oficial', form, {
    type: 'submit',
    id: 'pay-adm-submit',
    className: 'btn-mp btn-compact',
  });

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    submitBtn.disabled = true;
    setStatus(msg, 'Registrando orden y comprobante...');
    try {
      const targetUser = users.find((u) => u.uid === cliSel.value) || users[0];
      const prod = prods.find((p) => p.id === prodSel.value) || prods[0];
      await api.createPaymentOrder({
        usuarioId: targetUser?.uid || api.profile.uid,
        usuarioNombre: targetUser?.nombre || targetUser?.email || 'Cliente',
        usuarioEmail: targetUser?.email || '',
        productoId: prod.id,
        productoNombre: prod.nombre,
        categoria: prod.categoria,
        cantidad: 1,
        monto: prod.precioCOP,
        pasarela: metSel.value === 'transferencia' ? 'transferencia' : 'mercadopago',
        metodo: metSel.value,
        estado: estSel.value,
        mpPaymentId: mpIdIn.value.trim(),
        notas: 'Registrado desde Centro de Mando Ejecutivo',
      });
      await reloadAll();
    } catch (err) {
      setStatus(msg, err.message || 'No se pudo registrar el pago.', 'error');
      submitBtn.disabled = false;
    }
  });

  const regHost = el('div', null, panel);
  renderPaymentsRegistryTable(regHost, {
    payments,
    isAdmin: true,
    onRefresh: reloadAll,
  });
}

/* ============================================================================
   TAB 3: ALERTAS INTELIGENTES Y AGENTE ANALISTA DE SUGERENCIAS
   ============================================================================ */
function renderAlertsAgentTab(panel, { userAnalytics, accounting, payments, activeCitas }) {
  const card = el('article', null, panel, { className: 'card' });
  const head = el('div', null, card, { className: 'widget-head' });
  el('h3', 'Agente Analista de Alertas y Retención', head);
  el('span', 'Monitoreo continuo', head, { className: 'widget-badge' });

  const alerts = [];
  for (const { user, results, coach } of userAnalytics) {
    if (user.rol === 'root') continue;
    if (!results.length) {
      alerts.push({
        level: 'warn',
        title: `${user.nombre || user.email} aún no inicia simulacros`,
        detail: 'Sugerencia: enviar enlace del simulacro rápido y activar check-in emocional inicial para vencer la procrastinación.',
      });
    } else if (coach.avgPct < 60) {
      alerts.push({
        level: 'err',
        title: `Riesgo académico en ${user.nombre || user.email} (${coach.avgPct} %)`,
        detail: 'Sugerencia: activar plan de choque de Comprensión Lectora + rutina de respiración 4-4-4-4 y sesión de mentoría 1:1.',
      });
    }
  }

  for (const pay of payments.filter((p) => p.estado === 'pendiente' || p.estado === 'en_proceso')) {
    alerts.push({
      level: 'warn',
      title: `Orden Mercado Pago ${pay.referencia} (${pay.estado}): ${formatCOP(pay.monto)}`,
      detail: `Cliente: ${pay.usuarioNombre || 'Aspirante'} · Servicio: ${pay.productoNombre}. Verificar comprobante en Pagos y Mercado Pago.`,
    });
  }

  for (const p of accounting.filter((m) => m.tipo === 'ingreso' && m.estado === 'pendiente')) {
    alerts.push({
      level: 'warn',
      title: `Cobro contable pendiente: ${p.concepto} (${formatCOP(p.monto)})`,
      detail: `Cliente: ${p.cliente || 'Sin asignar'} · Fecha: ${p.fecha}. Enviar recordatorio cordial por WhatsApp.`,
    });
  }

  for (const c of activeCitas.filter((x) => new Date(x.inicio).getTime() - Date.now() <= 48 * 3600 * 1000)) {
    alerts.push({
      level: 'info',
      title: `Cita próxima (<48 h): ${c.tipo} con ${c.usuarioNombre || 'Aspirante'}`,
      detail: `Programada para ${formatDateCO(c.inicio)}. Verifica sincronización con Google Calendar.`,
    });
  }

  if (!alerts.length) {
    el('p', 'Sin alertas críticas activas. Todos los indicadores académicos, emocionales y financieros están al día.', card, {
      className: 'coach-alert is-ok',
    });
  } else {
    for (const al of alerts) {
      const box = el('div', null, card, { className: `coach-alert is-${al.level} u-mb-10` });
      el('strong', al.title, box, { className: 'u-block' });
      el('span', al.detail, box, { className: 'hint' });
    }
  }

  const radar = el('article', null, panel, { className: 'card' });
  el('h3', 'Radar Competitivo Activo (Inteligencia de Mercado)', radar);
  el(
    'p',
    'Ventaja activa de TuAsesorCM frente a Misión Mérito, Concursa con Éxito, Talento Público y Grupo Geard: Proyector 3D de Embeddings CNSC, 11 simuladores de 7 min en portada, Tienda con Mercado Pago, enfoque inclusivo en jóvenes/bachilleres sin experiencia (CVC Cód. 4178), Podcast Spotify y acompañamiento 1:1 integral.',
    radar,
    { className: 'hint' }
  );
}

/* ============================================================================
   TAB 4: ÁREA CONTABLE Y FINANCIERA
   ============================================================================ */
function renderAccountingTab(panel, { accounting, users, ingresos, egresos, pendientes, balance, reloadAll }) {
  const kpiCard = el('div', null, panel, { className: 'kpi-strip' });
  [
    [formatCOP(ingresos), 'Ingresos cobrados'],
    [formatCOP(pendientes), 'Por cobrar'],
    [formatCOP(egresos), 'Egresos operativos'],
    [formatCOP(balance), 'Balance neto'],
  ].forEach(([val, lbl]) => {
    const t = el('div', null, kpiCard, { className: 'kpi-tile' });
    el('strong', val, t);
    el('span', lbl, t);
  });

  const formCard = el('article', null, panel, { className: 'card' });
  el('h3', 'Registrar movimiento contable', formCard);
  const form = el('form', null, formCard, { id: 'admin-accounting-form' });
  const grid = el('div', null, form, { className: 'filter-bar' });

  const tipoF = el('div', null, grid, { className: 'field' });
  el('label', 'Tipo', tipoF, { for: 'acc-tipo' });
  const tipoSel = el('select', null, tipoF, { id: 'acc-tipo', required: true });
  el('option', 'Ingreso (Asesoría / Paquete)', tipoSel, { value: 'ingreso' });
  el('option', 'Egreso (Operación / Pauta / Hosting)', tipoSel, { value: 'egreso' });

  const catF = el('div', null, grid, { className: 'field' });
  el('label', 'Categoría', catF, { for: 'acc-cat' });
  const catSel = el('select', null, catF, { id: 'acc-cat', required: true });
  ['Auditoría SIMO', 'Plan Simulacros', 'Mentoría 1:1', 'Tienda Mercado Pago', 'Reclamación', 'Marketing / Redes', 'Infraestructura'].forEach(
    (c) => el('option', c, catSel, { value: c })
  );

  const estF = el('div', null, grid, { className: 'field' });
  el('label', 'Estado', estF, { for: 'acc-estado' });
  const estSel = el('select', null, estF, { id: 'acc-estado', required: true });
  el('option', 'Pagado', estSel, { value: 'pagado' });
  el('option', 'Pendiente', estSel, { value: 'pendiente' });

  const concF = el('div', null, grid, { className: 'field' });
  el('label', 'Concepto', concF, { for: 'acc-concepto' });
  const concIn = el('input', null, concF, {
    id: 'acc-concepto',
    type: 'text',
    required: true,
    maxLength: 180,
    placeholder: 'Ej. Paquete Auditoría SIMO + Simulacros DIAN',
  });

  const cliF = el('div', null, grid, { className: 'field' });
  el('label', 'Aspirante / Tercero', cliF, { for: 'acc-cliente' });
  const cliIn = el('input', null, cliF, {
    id: 'acc-cliente',
    type: 'text',
    maxLength: 120,
    placeholder: users[0]?.nombre || 'Nombre del cliente',
  });

  const monF = el('div', null, grid, { className: 'field' });
  el('label', 'Monto (COP)', monF, { for: 'acc-monto' });
  const monIn = el('input', null, monF, {
    id: 'acc-monto',
    type: 'number',
    required: true,
    min: 0,
    max: 1000000000,
    step: 1000,
    placeholder: '120000',
  });

  const msg = el('p', '', form, { className: 'status-msg', role: 'status', 'aria-live': 'polite' });
  const submitBtn = el('button', 'Guardar movimiento', form, {
    type: 'submit',
    id: 'acc-submit-btn',
    className: 'btn-compact',
  });

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    submitBtn.disabled = true;
    setStatus(msg, 'Registrando movimiento...');
    try {
      await api.createAccountingEntry({
        tipo: tipoSel.value,
        categoria: catSel.value,
        estado: estSel.value,
        concepto: concIn.value.trim(),
        cliente: cliIn.value.trim(),
        monto: Number(monIn.value),
        fecha: new Date().toISOString().slice(0, 10),
      });
      await reloadAll();
    } catch (err) {
      setStatus(msg, err.message || 'No se pudo guardar el movimiento.', 'error');
      submitBtn.disabled = false;
    }
  });

  const listCard = el('article', null, panel, { className: 'card' });
  const listHead = el('div', null, listCard, { className: 'widget-head' });
  el('h3', 'Libro contable', listHead);
  const csvBtn = el('button', 'Exportar CSV contable', listHead, {
    type: 'button',
    className: 'btn-secondary btn-compact',
  });
  csvBtn.addEventListener('click', () => {
    const csv = [
      'fecha,tipo,categoria,concepto,cliente,monto_cop,estado',
      ...accounting.map((m) =>
        [
          escapeCsvCell(m.fecha),
          escapeCsvCell(m.tipo),
          escapeCsvCell(m.categoria),
          escapeCsvCell(m.concepto),
          escapeCsvCell(m.cliente),
          Number(m.monto) || 0,
          escapeCsvCell(m.estado),
        ].join(',')
      ),
    ].join('\n');
    downloadTextFile(`tuasesor-contabilidad-${new Date().toISOString().slice(0, 10)}.csv`, csv, 'text/csv;charset=utf-8');
  });

  if (!accounting.length) {
    el('p', 'Aún no hay movimientos registrados. Agrega tu primer ingreso o egreso arriba.', listCard, {
      className: 'hint',
    });
    return;
  }

  const wrap = el('div', null, listCard, { className: 'table-wrapper', tabIndex: 0 });
  const table = el('table', null, wrap);
  el('caption', 'Movimientos de ingresos y egresos TuAsesorCM', table);
  const thead = el('thead', null, table);
  const hr = el('tr', null, thead);
  ['Fecha', 'Tipo', 'Concepto', 'Cliente', 'Monto', 'Estado', 'Acción'].forEach((c) => el('th', c, hr, { scope: 'col' }));

  const tbody = el('tbody', null, table);
  for (const m of accounting) {
    const tr = el('tr', null, tbody);
    el('td', m.fecha || '—', tr, { dataset: { label: 'Fecha' } });
    el('td', m.tipo === 'egreso' ? 'Egreso' : 'Ingreso', tr, { dataset: { label: 'Tipo' } });
    el('td', `${m.concepto} (${m.categoria || 'General'})`, tr, { dataset: { label: 'Concepto' } });
    el('td', m.cliente || '—', tr, { dataset: { label: 'Cliente' } });
    el('td', formatCOP(m.monto), tr, { dataset: { label: 'Monto' }, className: 'num-cell' });
    const stTd = el('td', null, tr, { dataset: { label: 'Estado' } });
    el('span', m.estado === 'pagado' ? 'Pagado' : 'Pendiente', stTd, {
      className: `status-pill ${m.estado === 'pagado' ? 'is-ok' : 'is-warn'}`,
    });
    const actTd = el('td', null, tr, { dataset: { label: 'Acción' } });
    const toggleBtn = el('button', m.estado === 'pagado' ? 'Marcar pendiente' : 'Marcar pagado', actTd, {
      type: 'button',
      className: 'btn-secondary btn-compact',
    });
    toggleBtn.addEventListener('click', async () => {
      toggleBtn.disabled = true;
      await api.updateAccountingStatus(m.id, m.estado === 'pagado' ? 'pendiente' : 'pagado');
      await reloadAll();
    });
  }
}

/* ============================================================================
   TAB 5: GRAFO TIPO RED NEURONAL DE USUARIOS Y CONOCIMIENTO (SVG INTERACTIVO)
   ============================================================================ */
function renderNeuralGraphTab(panel, { userAnalytics }) {
  const card = el('article', null, panel, { className: 'card' });
  const head = el('div', null, card, { className: 'widget-head' });
  el('h3', 'Red Neuronal de Usuarios, Convocatorias y Apoyo', head);
  const controls = el('div', null, head, { className: 'badge-row' });

  let layerFilter = 'ALL';
  const filterSel = el('select', null, controls, {
    id: 'neural-layer-filter',
    'aria-label': 'Filtrar capas de la red neuronal',
    className: 'compact-select',
  });
  [
    ['ALL', 'Todas las capas'],
    ['user', 'Solo clientes'],
    ['topic', 'Convocatorias y apoyo'],
  ].forEach(([v, l]) => el('option', l, filterSel, { value: v }));

  const pulseBtn = el('button', 'Pausar pulso', controls, {
    type: 'button',
    className: 'btn-secondary btn-compact',
    id: 'neural-pulse-toggle',
  });

  el(
    'p',
    'Mapa sináptico complementario al Proyector 3D: inspecciona la conexión entre cada cliente, su convocatoria objetivo y la ruta de acompañamiento integral.',
    card,
    { className: 'hint' }
  );

  const legend = el('div', null, card, { className: 'chart-legend u-mb-8' });
  [
    ['#3ee08f', 'Competitivo (≥75%)'],
    ['#f0b94a', 'En progreso / Sin prueba'],
    ['#ff7a70', 'Prioridad refuerzo (<55%)'],
  ].forEach(([col, lbl]) => {
    const it = el('span', null, legend, { className: 'chart-legend-item' });
    const sw = el('span', null, it, { className: 'chart-swatch', 'aria-hidden': 'true' });
    sw.style.setProperty('background', col);
    el('span', lbl, it);
  });

  const layout = el('div', null, card, { className: 'neural-layout' });
  const canvasBox = el('div', null, layout, { className: 'neural-canvas-wrap' });
  const inspector = el('aside', null, layout, { className: 'neural-inspector', 'aria-live': 'polite' });

  const graphUsers = userAnalytics.filter(({ user }) => user.rol !== 'root');
  const effectiveUsers = graphUsers.length ? graphUsers : userAnalytics;

  const nodes = [
    {
      id: 'hub-tuasesor',
      label: 'TuAsesorCM',
      kind: 'hub',
      x: 340,
      y: 205,
      r: 30,
      detail: `Núcleo central conectado a ${effectiveUsers.length} cliente(s) activos, 64 simulacros CNSC y pasarela Mercado Pago.`,
    },
  ];
  const edges = [];

  const topicMap = new Map([
    ['SIMO & VRM', { id: 'topic-simo', label: 'SIMO & VRM', kind: 'topic', count: 0 }],
    ['CNSC Territorial', { id: 'topic-terr', label: 'CNSC / CVC / DIAN', kind: 'topic', count: 0 }],
    ['Apoyo Psicológico', { id: 'topic-psych', label: 'Apoyo Psicológico', kind: 'topic', count: 0 }],
    ['Pausa Motriz', { id: 'topic-motor', label: 'Apoyo Motriz', kind: 'topic', count: 0 }],
  ]);

  const userCount = Math.max(1, effectiveUsers.length);
  const radX = userCount > 6 ? 158 : 132;
  const radY = userCount > 6 ? 114 : 96;
  effectiveUsers.forEach(({ user, coach }, i) => {
    const angle = (i / userCount) * Math.PI * 2 - Math.PI / 2;
    const ux = 340 + Math.cos(angle) * radX;
    const uy = 205 + Math.sin(angle) * radY;
    const uidNode = `user-${user.uid}`;
    const tone = coach.testsCount === 0 ? 'warn' : coach.avgPct >= 75 ? 'ok' : coach.avgPct >= 55 ? 'warn' : 'err';
    nodes.push({
      id: uidNode,
      label: (user.nombre || user.email || 'Cliente').split(' ').slice(0, 2).join(' '),
      kind: 'user',
      tone,
      x: Math.round(ux),
      y: Math.round(uy),
      r: 21,
      detail: `${user.nombre || user.email} (${user.ciudad || 'Colombia'}) · Promedio: ${coach.avgPct}% (${coach.testsCount} pruebas) · Índice integral: ${coach.wellnessScore}/100 · Interés: ${user.intereses || 'CNSC General'}.`,
      suggestion: coach.suggestions[0]?.action || 'Mantener seguimiento periódico.',
    });
    edges.push({ from: 'hub-tuasesor', to: uidNode });

    const interest = String(user.intereses || '').toLowerCase();
    const tKey = interest.includes('simo') ? 'SIMO & VRM' : 'CNSC Territorial';
    topicMap.get(tKey).count += 1;
    edges.push({ from: uidNode, to: topicMap.get(tKey).id });

    if (coach.avgPct < 70) {
      topicMap.get('Apoyo Psicológico').count += 1;
      edges.push({ from: uidNode, to: 'topic-psych' });
    } else {
      topicMap.get('Pausa Motriz').count += 1;
      edges.push({ from: uidNode, to: 'topic-motor' });
    }
  });

  const topicPositions = [
    [95, 74],
    [585, 74],
    [95, 342],
    [585, 342],
  ];
  Array.from(topicMap.values()).forEach((t, idx) => {
    const [tx, ty] = topicPositions[idx % topicPositions.length];
    nodes.push({
      ...t,
      x: tx,
      y: ty,
      r: 23,
      detail: `Nodo temático "${t.label}" vinculado actualmente con ${t.count} perfil(es) de la red.`,
    });
    edges.push({ from: 'hub-tuasesor', to: t.id, dashed: true });
  });

  const nodeById = new Map(nodes.map((n) => [n.id, n]));
  let selectedId = 'hub-tuasesor';
  let pulsePaused = false;

  const paintInspector = () => {
    clear(inspector);
    const n = nodeById.get(selectedId) || nodes[0];
    el('span', n.kind === 'hub' ? 'Núcleo Central' : n.kind === 'user' ? 'Nodo Cliente' : 'Nodo Competencia / Apoyo', inspector, {
      className: 'widget-badge',
    });
    el('h4', n.label, inspector, { className: 'u-mt-8 u-mb-8' });
    el('p', n.detail, inspector, { className: 'hint u-mt-0 u-mb-8' });
    if (n.suggestion) {
      el('p', `Acción sugerida: ${n.suggestion}`, inspector, { className: 'coach-alert is-info' });
    }
    const deg = edges.filter((e) => e.from === n.id || e.to === n.id).length;
    el('small', `Conexiones sinápticas activas: ${deg}`, inspector);
  };

  const paintGraph = () => {
    clear(canvasBox);
    const svg = svgEl(
      'svg',
      {
        viewBox: '0 0 680 430',
        class: `neural-svg ${pulsePaused ? 'is-paused' : ''}`,
        role: 'img',
        'aria-label': 'Grafo de red neuronal de usuarios y competencias de TuAsesorCM',
      },
      canvasBox
    );

    const visibleIds = new Set(
      nodes.filter((n) => layerFilter === 'ALL' || n.kind === 'hub' || n.kind === layerFilter).map((n) => n.id)
    );

    for (const e of edges) {
      if (!visibleIds.has(e.from) || !visibleIds.has(e.to)) continue;
      const a = nodeById.get(e.from);
      const b = nodeById.get(e.to);
      if (!a || !b) continue;
      svgEl(
        'line',
        {
          x1: a.x,
          y1: a.y,
          x2: b.x,
          y2: b.y,
          class: `neural-edge ${e.dashed ? 'is-dashed' : ''} ${e.from === selectedId || e.to === selectedId ? 'is-active' : ''}`,
        },
        svg
      );
    }

    for (const n of nodes) {
      if (!visibleIds.has(n.id)) continue;
      const g = svgEl(
        'g',
        {
          class: `neural-node is-${n.kind} ${n.tone ? `tone-${n.tone}` : ''} ${n.id === selectedId ? 'is-selected' : ''}`,
          tabindex: '0',
          role: 'button',
          'aria-label': `Inspeccionar nodo ${n.label}`,
        },
        svg
      );
      svgEl('circle', { cx: n.x, cy: n.y, r: n.r }, g);
      const txt = svgEl('text', { x: n.x, y: n.y + n.r + 16, 'text-anchor': 'middle' }, g);
      txt.textContent = n.label;

      const selectNode = () => {
        selectedId = n.id;
        paintGraph();
        paintInspector();
      };
      g.addEventListener('click', selectNode);
      g.addEventListener('keydown', (ev) => {
        if (ev.key === 'Enter' || ev.key === ' ') {
          ev.preventDefault();
          selectNode();
        }
      });
    }
  };

  filterSel.addEventListener('change', () => {
    layerFilter = filterSel.value;
    paintGraph();
  });
  pulseBtn.addEventListener('click', () => {
    pulsePaused = !pulsePaused;
    pulseBtn.textContent = pulsePaused ? 'Reanudar pulso' : 'Pausar pulso';
    paintGraph();
  });

  paintGraph();
  paintInspector();
}

/* ============================================================================
   TAB 6: AGENDA MAESTRA Y SINCRONIZACIÓN GOOGLE CALENDAR (.ICS + DIRECTO)
   ============================================================================ */
function renderCalendarTab(panel, { appointments }) {
  const card = el('article', null, panel, { className: 'card' });
  const head = el('div', null, card, { className: 'widget-head' });
  el('h3', 'Agenda Maestra y Sincronización Google Calendar', head);
  const icsBtn = el('button', 'Descargar calendario (.ics)', head, {
    type: 'button',
    id: 'admin-download-ics',
    className: 'btn-compact',
  });
  icsBtn.addEventListener('click', () => {
    const ics = buildAppointmentsIcs(appointments);
    downloadTextFile('tuasesor-agenda-cnsc.ics', ics, 'text/calendar;charset=utf-8');
  });

  el(
    'p',
    'Exporta todas las sesiones activas en formato estándar .ics para importarlas en Google Calendar, o abre cada cita individual directamente en tu calendario.',
    card,
    { className: 'hint' }
  );

  if (!appointments.length) {
    el('p', 'No hay citas registradas en el sistema aún.', card, { className: 'hint' });
    return;
  }

  for (const c of appointments) {
    const row = el('div', null, card, { className: 'doc-row u-mb-8' });
    const info = el('div', null, row, { className: 'doc-info' });
    el('strong', `${c.tipo} · ${c.usuarioNombre || c.usuarioId}`, info);
    el('div', `${formatDateCO(c.inicio)} · Estado: ${c.estado || 'programada'}`, info, { className: 'hint' });
    if (c.notas) el('small', c.notas, info);
    if (c.estado !== 'cancelada') {
      el('a', 'Abrir en Google Calendar ↗', row, {
        href: buildGoogleCalendarUrl(`${c.tipo} (${c.usuarioNombre || 'Aspirante'})`, c.inicio),
        target: '_blank',
        rel: 'noopener noreferrer',
        className: 'btn btn-secondary btn-compact',
      });
    }
  }
}

/* ============================================================================
   TAB 7: BÓVEDA CIFRADA ZERO-KNOWLEDGE DE SITIOS VINCULADOS (AES-GCM-256)
   ============================================================================ */
function renderVaultTab(panel, { vaultEntries, reloadAll }) {
  const banner = el('article', null, panel, { className: 'card' });
  const bHead = el('div', null, banner, { className: 'widget-head' });
  el('h3', 'Bóveda Cifrada de Sitios Vinculados (Zero-Knowledge AES-256)', bHead);
  el('span', sessionVaultMasterKey ? 'Desbloqueada en sesión' : 'Bloqueada', bHead, { className: 'widget-badge' });
  el(
    'p',
    'Controla tus accesos de SIMO, CNSC, Mercado Pago, Spotify Podcast, Blogger y Redes. Las contraseñas se cifran en tu navegador con AES-GCM-256 + PBKDF2 antes de guardarse; nunca viajan ni se almacenan en texto plano.',
    banner,
    { className: 'hint' }
  );

  const keyForm = el('form', null, banner, { className: 'filter-bar', id: 'vault-master-form' });
  const keyField = el('div', null, keyForm, { className: 'field u-mb-0' });
  el('label', 'Llave maestra de bóveda (mín. 8 caracteres, solo en memoria)', keyField, { for: 'vault-master-key' });
  const keyIn = el('input', null, keyField, {
    id: 'vault-master-key',
    type: 'password',
    minLength: 8,
    value: sessionVaultMasterKey,
    placeholder: 'Define o ingresa tu llave maestra de sesión...',
    autocomplete: 'off',
  });
  const keyActions = el('div', null, keyForm, { className: 'badge-row' });
  el('button', sessionVaultMasterKey ? 'Actualizar llave' : 'Desbloquear bóveda', keyActions, {
    type: 'submit',
    id: 'vault-unlock-btn',
    className: 'btn-compact',
  });
  if (sessionVaultMasterKey) {
    const lockBtn = el('button', 'Bloquear ahora', keyActions, {
      type: 'button',
      className: 'btn-secondary btn-compact',
    });
    lockBtn.addEventListener('click', () => {
      sessionVaultMasterKey = '';
      reloadAll();
    });
  }
  const keyMsg = el('p', '', banner, { className: 'status-msg', role: 'status', 'aria-live': 'polite' });

  keyForm.addEventListener('submit', (e) => {
    e.preventDefault();
    const val = keyIn.value;
    if (val.length < 8) {
      setStatus(keyMsg, 'La llave maestra debe tener al menos 8 caracteres.', 'error');
      return;
    }
    sessionVaultMasterKey = val;
    setStatus(keyMsg, 'Bóveda desbloqueada únicamente en la memoria de esta pestaña.', 'ok');
    reloadAll();
  });

  const addCard = el('article', null, panel, { className: 'card' });
  el('h3', 'Agregar sitio vinculado a la bóveda', addCard);
  const addForm = el('form', null, addCard, { id: 'vault-add-form' });
  const grid = el('div', null, addForm, { className: 'filter-bar' });

  const siteF = el('div', null, grid, { className: 'field' });
  el('label', 'Sitio / Plataforma', siteF, { for: 'vault-sitio' });
  const siteIn = el('input', null, siteF, {
    id: 'vault-sitio',
    type: 'text',
    required: true,
    maxLength: 100,
    placeholder: 'Ej. Mercado Pago, Spotify Podcasters, SIMO',
  });

  const urlF = el('div', null, grid, { className: 'field' });
  el('label', 'URL oficial', urlF, { for: 'vault-url' });
  const urlIn = el('input', null, urlF, {
    id: 'vault-url',
    type: 'url',
    maxLength: 300,
    placeholder: 'https://...',
  });

  const catF = el('div', null, grid, { className: 'field' });
  el('label', 'Categoría', catF, { for: 'vault-cat' });
  const catSel = el('select', null, catF, { id: 'vault-cat' });
  [
    ['concursos', 'Concursos / CNSC / SIMO'],
    ['redes', 'Redes Sociales'],
    ['podcast', 'Podcast / Spotify'],
    ['infraestructura', 'Mercado Pago / Firebase / Google'],
    ['otro', 'Otro'],
  ].forEach(([v, l]) => el('option', l, catSel, { value: v }));

  const userF = el('div', null, grid, { className: 'field' });
  el('label', 'Usuario / Correo de acceso', userF, { for: 'vault-user' });
  const userIn = el('input', null, userF, {
    id: 'vault-user',
    type: 'text',
    maxLength: 140,
    placeholder: 'usuario@dominio.com',
    autocomplete: 'off',
  });

  const secF = el('div', null, grid, { className: 'field' });
  el('label', 'Contraseña (se cifrará localmente con AES-256)', secF, { for: 'vault-secret' });
  const secIn = el('input', null, secF, {
    id: 'vault-secret',
    type: 'password',
    required: true,
    maxLength: 200,
    placeholder: '••••••••••••',
    autocomplete: 'new-password',
  });
  const strengthOut = el('small', 'Fortaleza: pendiente', secF);
  secIn.addEventListener('input', () => {
    const st = evaluatePasswordStrength(secIn.value);
    strengthOut.textContent = `Fortaleza estimada: ${st.label}`;
  });

  const noteF = el('div', null, grid, { className: 'field' });
  el('label', 'Notas / 2FA', noteF, { for: 'vault-notas' });
  const noteIn = el('input', null, noteF, {
    id: 'vault-notas',
    type: 'text',
    maxLength: 300,
    placeholder: 'Ej. 2FA en Google Authenticator · rotar cada 90 días',
  });

  const addMsg = el('p', '', addForm, { className: 'status-msg', role: 'status', 'aria-live': 'polite' });
  const addBtn = el('button', 'Cifrar y guardar en bóveda', addForm, {
    type: 'submit',
    id: 'vault-save-btn',
    className: 'btn-compact',
  });

  addForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (!sessionVaultMasterKey) {
      setStatus(addMsg, 'Primero desbloquea la bóveda ingresando tu llave maestra arriba.', 'error');
      return;
    }
    addBtn.disabled = true;
    setStatus(addMsg, 'Cifrando credencial con AES-GCM-256...');
    try {
      const enc = await encryptVaultSecret(secIn.value, sessionVaultMasterKey);
      secIn.value = '';
      await api.createVaultEntry({
        sitio: siteIn.value.trim(),
        url: urlIn.value.trim(),
        usuario: userIn.value.trim(),
        categoria: catSel.value,
        rotacionDias: 90,
        notas: noteIn.value.trim(),
        ...enc,
      });
      await reloadAll();
    } catch (err) {
      setStatus(addMsg, err.message || 'No se pudo cifrar y guardar el registro.', 'error');
      addBtn.disabled = false;
    }
  });

  const tableCard = el('article', null, panel, { className: 'card' });
  el('h3', 'Tabla de control de sitios vinculados', tableCard);
  const tableMsg = el('p', '', tableCard, { className: 'status-msg', role: 'status', 'aria-live': 'polite' });

  if (!vaultEntries.length) {
    el('p', 'No hay registros cifrados aún. Agrega arriba tus portales vinculados (Mercado Pago, SIMO, Spotify, Blogger, Redes).', tableCard, {
      className: 'hint',
    });
    return;
  }

  const wrap = el('div', null, tableCard, { className: 'table-wrapper', tabIndex: 0 });
  const table = el('table', null, wrap);
  el('caption', 'Control cifrado de credenciales de sitios vinculados (AES-GCM-256)', table);
  const thead = el('thead', null, table);
  const hr = el('tr', null, thead);
  ['Sitio', 'Categoría', 'Usuario', 'Clave cifrada', 'Notas', 'Acciones'].forEach((c) => el('th', c, hr, { scope: 'col' }));

  const tbody = el('tbody', null, table);
  for (const item of vaultEntries) {
    const tr = el('tr', null, tbody);
    const siteTd = el('td', null, tr, { dataset: { label: 'Sitio' } });
    if (item.url && /^https?:\/\//i.test(item.url)) {
      el('a', item.sitio, siteTd, { href: item.url, target: '_blank', rel: 'noopener noreferrer', className: 'news-title-link' });
    } else {
      el('strong', item.sitio, siteTd);
    }
    el('td', item.categoria || 'otro', tr, { dataset: { label: 'Categoría' } });
    el('td', item.usuario || '—', tr, { dataset: { label: 'Usuario' } });
    const secretTd = el('td', '•••••••••••• (AES-256)', tr, { dataset: { label: 'Clave cifrada' } });
    el('td', item.notas || 'Rotación 90 días', tr, { dataset: { label: 'Notas' } });

    const actTd = el('td', null, tr, { dataset: { label: 'Acciones' } });
    const actRow = el('div', null, actTd, { className: 'badge-row' });
    const revealBtn = el('button', 'Revelar (10s)', actRow, {
      type: 'button',
      className: 'btn-secondary btn-compact',
    });
    revealBtn.addEventListener('click', async () => {
      if (!sessionVaultMasterKey) {
        setStatus(tableMsg, 'Desbloquea la bóveda con tu llave maestra arriba para descifrar.', 'error');
        return;
      }
      try {
        const plain = await decryptVaultSecret(item, sessionVaultMasterKey);
        secretTd.textContent = plain;
        setStatus(tableMsg, `Clave de ${item.sitio} visible temporalmente (se ocultará en 10 s).`, 'ok');
        setTimeout(() => {
          secretTd.textContent = '•••••••••••• (AES-256)';
        }, 10000);
      } catch (err) {
        setStatus(tableMsg, err.message || 'No se pudo descifrar con la llave actual.', 'error');
      }
    });

    const delBtn = el('button', 'Eliminar', actRow, {
      type: 'button',
      className: 'btn-secondary btn-compact',
    });
    delBtn.addEventListener('click', async () => {
      delBtn.disabled = true;
      await api.deleteVaultEntry(item.id);
      await reloadAll();
    });
  }
}
