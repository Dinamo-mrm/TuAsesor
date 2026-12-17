/**
 * Centro de Mando Ejecutivo del Cliente / Administrador (#panel — v2.2):
 * 1. Resumen Ejecutivo, Alertas Inteligentes y Agente Analista de Sugerencias.
 * 2. Control de Usuarios, Permisos RBAC (/api/admin/usuario) y Apoyo Integral (Psicológico/Motriz).
 * 3. Área Contable (Ingresos, Egresos, Pendientes, Balance COP, exportación CSV segura).
 * 4. Agenda Maestra y Sincronización Google Calendar (enlace directo + descarga .ics RFC 5545).
 * 5. Grafo Interactivo Tipo Red Neuronal de Usuarios, Convocatorias y Competencias (SVG nativo).
 * 6. Bóveda Cifrada Zero-Knowledge (AES-GCM-256 + PBKDF2) para Sitios Vinculados (SIMO, Spotify, Redes).
 *
 * REGLA CISO: 100 % createElement / textContent (CERO innerHTML), cero contraseñas en texto plano.
 */
import { CFG } from '../../config.js';
import {
  buildAppointmentsIcs,
  decryptVaultSecret,
  encryptVaultSecret,
  evaluatePasswordStrength,
} from '../core/cryptoVault.js';
import {
  buildGoogleCalendarUrl,
  clear,
  el,
  escapeCsvCell,
  formatDateCO,
  formatShortDateCO,
  setStatus,
} from '../core/dom.js';
import { createAccessibleTabs } from '../core/tabs.js';
import { api } from '../services/api.js';
import { buildUserCoachingAnalysis } from './wellnessCoach.js';

const SVG_NS = 'http://www.w3.org/2000/svg';

function svgEl(tag, attrs = {}, parent = null) {
  const node = document.createElementNS(SVG_NS, tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (v !== undefined && v !== null) node.setAttribute(k, String(v));
  }
  if (parent) parent.appendChild(node);
  return node;
}

function formatCOP(amount) {
  return new Intl.NumberFormat('es-CO', {
    style: 'currency',
    currency: 'COP',
    maximumFractionDigits: 0,
  }).format(Number(amount) || 0);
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

// Llave maestra de bóveda y pestaña activa SOLO en memoria de sesión (nunca en localStorage ni Firestore)
let sessionVaultMasterKey = '';
let activeAdminTab = 'usuarios';

export async function renderExecutiveAdminCenter(container, initialTab = activeAdminTab) {
  activeAdminTab = initialTab || 'usuarios';
  clear(container);
  el('p', 'Cargando Centro de Mando Ejecutivo...', container, { className: 'hint' });

  const [users, results, appointments, accounting, vaultEntries] = await Promise.all([
    api.listAdminUsers(),
    api.listResults(),
    api.listAppointments(),
    api.listAccounting(),
    api.listVaultEntries(),
  ]);

  clear(container);

  // KPIs Ejecutivos Superiores
  const ingresos = accounting
    .filter((m) => m.tipo === 'ingreso' && m.estado === 'pagado')
    .reduce((a, b) => a + (Number(b.monto) || 0), 0);
  const pendientes = accounting
    .filter((m) => m.tipo === 'ingreso' && m.estado === 'pendiente')
    .reduce((a, b) => a + (Number(b.monto) || 0), 0);
  const egresos = accounting
    .filter((m) => m.tipo === 'egreso')
    .reduce((a, b) => a + (Number(b.monto) || 0), 0);
  const balance = ingresos - egresos;
  const globalAvg = results.length
    ? Math.round(results.reduce((a, r) => a + (r.total ? (r.puntaje / r.total) * 100 : 0), 0) / results.length)
    : 0;
  const activeCitas = appointments.filter(
    (c) => c.estado !== 'cancelada' && new Date(c.inicio).getTime() > Date.now()
  );

  // Análisis por usuario para alertas, red neuronal y sugerencias
  const userAnalytics = users.map((u) => {
    const uRes = results.filter((r) => r.usuarioId === u.uid);
    const uCitas = appointments.filter((c) => c.usuarioId === u.uid);
    const coach = buildUserCoachingAnalysis({
      profile: u,
      results: uRes,
      tasks: [],
      appointments: uCitas,
      wellness: [],
    });
    return { user: u, results: uRes, appointments: uCitas, coach };
  });

  const kpiStrip = el('div', null, container, { className: 'kpi-strip', 'aria-label': 'Indicadores ejecutivos' });
  [
    [String(users.length), 'Usuarios registrados'],
    [`${globalAvg} %`, `Promedio (${results.length} pruebas)`],
    [String(activeCitas.length), 'Citas próximas'],
    [formatCOP(balance), 'Balance contable neto'],
    [formatCOP(pendientes), 'Cartera pendiente'],
  ].forEach(([val, lbl]) => {
    const tile = el('div', null, kpiStrip, { className: 'kpi-tile' });
    el('strong', val, tile);
    el('span', lbl, tile);
  });

  const reloadAll = (tabId = activeAdminTab) => renderExecutiveAdminCenter(container, tabId);

  // Pestañas del Centro de Mando (createAccessibleTabs — modern-web-guidance/tabs)
  const tabsHost = el('div', null, container);
  createAccessibleTabs(tabsHost, {
    idPrefix: 'admin-cmd',
    ariaLabel: 'Módulos del centro de mando ejecutivo',
    initialId: activeAdminTab,
    onSelect: (id) => {
      activeAdminTab = id;
    },
    tabs: [
      {
        id: 'usuarios',
        label: `Usuarios y Apoyo (${users.length})`,
        render: (inner) => renderUsersTab(inner, { users, userAnalytics, reloadAll: () => reloadAll('usuarios') }),
      },
      {
        id: 'alertas',
        label: 'Alertas y Agente IA',
        render: (inner) => renderAlertsAgentTab(inner, { userAnalytics, accounting, activeCitas }),
      },
      {
        id: 'contabilidad',
        label: `Contabilidad (${accounting.length})`,
        render: (inner) =>
          renderAccountingTab(inner, {
            accounting,
            users,
            ingresos,
            egresos,
            pendientes,
            balance,
            reloadAll: () => reloadAll('contabilidad'),
          }),
      },
      {
        id: 'grafo',
        label: 'Red Neuronal',
        render: (inner) => renderNeuralGraphTab(inner, { userAnalytics }),
      },
      {
        id: 'calendario',
        label: `Agenda & Calendar (${appointments.length})`,
        render: (inner) => renderCalendarTab(inner, { appointments }),
      },
      {
        id: 'boveda',
        label: `Bóveda Accesos (${vaultEntries.length})`,
        render: (inner) => renderVaultTab(inner, { vaultEntries, reloadAll: () => reloadAll('boveda') }),
      },
    ],
  });
}

/* ============================================================================
   TAB 1: CONTROL DE USUARIOS, PERMISOS RBAC Y APOYO INTEGRAL
   ============================================================================ */
function renderUsersTab(panel, { users, userAnalytics, reloadAll }) {
  const topCard = el('div', null, panel, { className: 'card' });
  el(
    'p',
    'Administra permisos de evaluación en servidor (Custom Claims RBAC), revisa estadísticas de desempeño y activa apoyo psicológico, motriz o académico personalizado.',
    topCard,
    { className: 'hint', style: 'margin-top:0' }
  );

  const filterRow = el('div', null, topCard, { className: 'filter-bar' });
  const searchField = el('div', null, filterRow, { className: 'field', style: 'margin-bottom:0' });
  el('label', 'Buscar aspirante', searchField, { for: 'admin-user-search' });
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

    for (const { user: u, results: uRes, coach } of filtered) {
      const card = el('article', null, listHost, { className: 'card' });
      const head = el('div', null, card, { className: 'widget-head' });
      el('b', u.nombre || u.email || u.uid, head);
      const badges = el('div', null, head, { className: 'badge-row' });
      el('span', (u.rol || 'usuario').toUpperCase(), badges, { className: 'widget-badge' });
      el('span', uRes.length ? `Promedio ${coach.avgPct} %` : 'Sin pruebas', badges, { className: 'widget-badge' });

      el(
        'p',
        `${u.ciudad || 'Sin ciudad'} · ${u.cargo || 'Aspirante'} · Interés: ${u.intereses || 'CNSC General'} · ${
          uRes.length ? `Última prueba: ${uRes[0].puntaje}/${uRes[0].total}` : 'Sin pruebas registradas'
        }`,
        card,
        { className: 'hint' }
      );

      // Diagnóstico y sugerencia rápida de apoyo integral
      const topSugg = coach.suggestions[0];
      if (topSugg) {
        el('p', `Sugerencia Agente Coach (${topSugg.area}): ${topSugg.action}`, card, {
          className: 'coach-alert is-info',
          style: 'margin:8px 0',
        });
      }

      const canEditTarget = api.profile.rol === 'root' || (api.profile.rol === 'admin' && u.rol === 'usuario');
      if (canEditTarget) {
        const permLabel = el('label', null, card, { className: 'field-inline' });
        const permCb = el('input', null, permLabel, { type: 'checkbox', checked: Boolean(u.puedePruebas) });
        el('span', 'Puede presentar pruebas', permLabel);
        permCb.addEventListener('change', async () => {
          permCb.disabled = true;
          try {
            await api.updateAdminUser(u.uid, { puedePruebas: permCb.checked });
            setStatus(statusMsg, `Permiso de pruebas actualizado para ${u.nombre || u.uid}.`, 'ok');
          } catch (err) {
            permCb.checked = !permCb.checked;
            setStatus(statusMsg, err.message || 'No se pudo actualizar permiso.', 'error');
          } finally {
            permCb.disabled = false;
          }
        });

        if (api.profile.rol === 'root' && u.uid !== api.profile.uid) {
          const roleLabel = el('label', null, card, { className: 'field-inline' });
          const roleCb = el('input', null, roleLabel, { type: 'checkbox', checked: u.rol === 'admin' });
          el('span', 'Rol administrador', roleLabel);
          roleCb.addEventListener('change', async () => {
            roleCb.disabled = true;
            try {
              await api.updateAdminUser(u.uid, { rol: roleCb.checked ? 'admin' : 'usuario' });
              setStatus(statusMsg, `Rol sincronizado en servidor para ${u.nombre || u.uid}.`, 'ok');
              await reloadAll();
            } catch (err) {
              roleCb.checked = !roleCb.checked;
              setStatus(statusMsg, err.message || 'No se pudo cambiar el rol.', 'error');
            } finally {
              roleCb.disabled = false;
            }
          });
        }
      }

      const actions = el('div', null, card, { className: 'cta-row', style: 'margin-top:8px' });
      const waText = encodeURIComponent(
        `Hola ${u.nombre || 'aspirante'}, desde Tú Asesor revisamos tu avance (${coach.avgPct}%). Te sugerimos: ${
          topSugg?.action || 'agendar sesión de seguimiento SIMO y apoyo emocional/motriz.'
        }`
      );
      el('a', 'Enviar seguimiento WhatsApp', actions, {
        href: `https://wa.me/${CFG.contact.whatsappNumber}?text=${waText}`,
        target: '_blank',
        rel: 'noopener noreferrer',
        className: 'btn btn-secondary btn-compact',
      });
      const nextSlot = new Date(Date.now() + 48 * 3600 * 1000).toISOString();
      el('a', 'Agendar en Google Calendar', actions, {
        href: buildGoogleCalendarUrl(`Mentoría 1:1 — ${u.nombre || 'Aspirante'}`, nextSlot),
        target: '_blank',
        rel: 'noopener noreferrer',
        className: 'btn btn-secondary btn-compact',
      });
    }
  };

  searchInput.addEventListener('input', paintUsers);
  paintUsers();
}

/* ============================================================================
   TAB 2: ALERTAS INTELIGENTES Y AGENTE ANALISTA DE SUGERENCIAS
   ============================================================================ */
function renderAlertsAgentTab(panel, { userAnalytics, accounting, activeCitas }) {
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

  const pendingPayments = accounting.filter((m) => m.tipo === 'ingreso' && m.estado === 'pendiente');
  for (const p of pendingPayments) {
    alerts.push({
      level: 'warn',
      title: `Cobro pendiente: ${p.concepto} (${formatCOP(p.monto)})`,
      detail: `Cliente: ${p.cliente || 'Sin asignar'} · Fecha: ${p.fecha}. Enviar recordatorio cordial por WhatsApp.`,
    });
  }

  const soonCitas = activeCitas.filter((c) => new Date(c.inicio).getTime() - Date.now() <= 48 * 3600 * 1000);
  for (const c of soonCitas) {
    alerts.push({
      level: 'info',
      title: `Cita próxima (<48 h): ${c.tipo} con ${c.usuarioNombre || 'Aspirante'}`,
      detail: `Programada para ${formatDateCO(c.inicio)}. Verifica sincronización con Google Calendar.`,
    });
  }

  if (!alerts.length) {
    el('p', 'Sin alertas críticas activas. Todos los indicadores académicos, emocionales y contables están al día.', card, {
      className: 'coach-alert is-ok',
    });
  } else {
    for (const al of alerts) {
      const box = el('div', null, card, { className: `coach-alert is-${al.level}`, style: 'margin-bottom:10px' });
      el('strong', al.title, box, { style: 'display:block' });
      el('span', al.detail, box, { className: 'hint' });
    }
  }

  // Radar de Mercado & Competencia (Memoria Gemelo)
  const radar = el('article', null, panel, { className: 'card' });
  el('h3', 'Radar Competitivo Activo (Inteligencia de Mercado)', radar);
  el(
    'p',
    'Ventaja activa de Tú Asesor frente a Misión Mérito, Concursa con Éxito, Talento Público y Grupo Geard: embudo con simulacro de 7 min en portada, enfoque en jóvenes bachilleres/universitarios (Nivel Asistencial sin experiencia como CVC Cód. 4178), Podcast Spotify "Hablemos de Mérito" y acompañamiento humano 1:1 con apoyo psicológico y motriz.',
    radar,
    { className: 'hint' }
  );
}

/* ============================================================================
   TAB 3: ÁREA CONTABLE Y FINANCIERA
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

  // Formulario nuevo movimiento contable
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
  ['Auditoría SIMO', 'Plan Simulacros', 'Mentoría 1:1', 'Reclamación', 'Marketing / Redes', 'Infraestructura'].forEach(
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

  // Tabla contable semántica + CSV seguro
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
  el('caption', 'Movimientos de ingresos y egresos Tú Asesor', table);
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
    el('td', formatCOP(m.monto), tr, { dataset: { label: 'Monto' } });
    el('td', m.estado === 'pagado' ? 'Pagado' : 'Pendiente', tr, { dataset: { label: 'Estado' } });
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
   TAB 4: GRAFO TIPO RED NEURONAL DE USUARIOS Y CONOCIMIENTO (SVG INTERACTIVO)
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
    style: 'width:auto;min-height:40px;padding:4px 10px',
  });
  [
    ['ALL', 'Todas las capas'],
    ['user', 'Solo aspirantes'],
    ['topic', 'Convocatorias y apoyo'],
  ].forEach(([v, l]) => el('option', l, filterSel, { value: v }));

  const pulseBtn = el('button', 'Pausar pulso', controls, {
    type: 'button',
    className: 'btn-secondary btn-compact',
    id: 'neural-pulse-toggle',
  });

  el(
    'p',
    'Explora las conexiones vivas entre tus usuarios, sus convocatorias objetivo, áreas de desempeño y rutas de acompañamiento psicológico/motriz. Haz clic en cualquier nodo para inspeccionar detalles.',
    card,
    { className: 'hint' }
  );

  const layout = el('div', null, card, { className: 'neural-layout' });
  const canvasBox = el('div', null, layout, { className: 'neural-canvas-wrap' });
  const inspector = el('aside', null, layout, { className: 'neural-inspector', 'aria-live': 'polite' });

  // Construir topología de red neuronal: Centro (Hub) + Capa Usuarios + Capa Convocatorias/Apoyo
  const nodes = [
    {
      id: 'hub-tuasesor',
      label: 'Tú Asesor CM',
      kind: 'hub',
      x: 340,
      y: 205,
      r: 32,
      detail: `Núcleo central conectado a ${userAnalytics.length} perfiles activos, 64 simulacros CNSC y motor de acompañamiento integral.`,
    },
  ];
  const edges = [];

  const topicMap = new Map([
    ['SIMO & VRM', { id: 'topic-simo', label: 'SIMO & VRM', kind: 'topic', count: 0 }],
    ['CNSC Territorial', { id: 'topic-terr', label: 'CNSC / CVC', kind: 'topic', count: 0 }],
    ['Apoyo Psicológico', { id: 'topic-psych', label: 'Apoyo Psicológico', kind: 'topic', count: 0 }],
    ['Pausa Motriz', { id: 'topic-motor', label: 'Apoyo Motriz', kind: 'topic', count: 0 }],
  ]);

  const userCount = Math.max(1, userAnalytics.length);
  userAnalytics.forEach(({ user, coach }, i) => {
    const angle = (i / userCount) * Math.PI * 2 - Math.PI / 2;
    const ux = 340 + Math.cos(angle) * 125;
    const uy = 205 + Math.sin(angle) * 95;
    const uidNode = `user-${user.uid}`;
    const tone = coach.testsCount === 0 ? 'warn' : coach.avgPct >= 75 ? 'ok' : coach.avgPct >= 55 ? 'warn' : 'err';
    nodes.push({
      id: uidNode,
      label: (user.nombre || user.email || 'Usuario').split(' ').slice(0, 2).join(' '),
      kind: 'user',
      tone,
      x: Math.round(ux),
      y: Math.round(uy),
      r: 22,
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
    [95, 78],
    [585, 78],
    [95, 332],
    [585, 332],
  ];
  Array.from(topicMap.values()).forEach((t, idx) => {
    const [tx, ty] = topicPositions[idx % topicPositions.length];
    nodes.push({
      ...t,
      x: tx,
      y: ty,
      r: 24,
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
    el('span', n.kind === 'hub' ? 'Núcleo Central' : n.kind === 'user' ? 'Nodo Aspirante' : 'Nodo Competencia / Apoyo', inspector, {
      className: 'widget-badge',
    });
    el('h4', n.label, inspector, { style: 'margin:8px 0 6px;font-family:Fraunces,serif' });
    el('p', n.detail, inspector, { className: 'hint', style: 'margin:0 0 8px' });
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
        'aria-label': 'Grafo de red neuronal de usuarios y competencias de Tú Asesor',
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
      const txt = svgEl('text', { x: n.x, y: n.y + n.r + 15, 'text-anchor': 'middle' }, g);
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
   TAB 5: AGENDA MAESTRA Y SINCRONIZACIÓN GOOGLE CALENDAR (.ICS + DIRECTO)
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
    const row = el('div', null, card, { className: 'doc-row', style: 'margin-bottom:8px' });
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
   TAB 6: BÓVEDA CIFRADA ZERO-KNOWLEDGE DE SITIOS VINCULADOS (AES-GCM-256)
   ============================================================================ */
function renderVaultTab(panel, { vaultEntries, reloadAll }) {
  const banner = el('article', null, panel, { className: 'card' });
  const bHead = el('div', null, banner, { className: 'widget-head' });
  el('h3', 'Bóveda Cifrada de Sitios Vinculados (Zero-Knowledge AES-256)', bHead);
  el('span', sessionVaultMasterKey ? 'Desbloqueada en sesión' : 'Bloqueada', bHead, { className: 'widget-badge' });
  el(
    'p',
    'Controla tus accesos de SIMO, CNSC, Spotify Podcast, Blogger, TikTok, Instagram, Facebook y Google Calendar. Las contraseñas se cifran en tu navegador con AES-GCM-256 + PBKDF2 antes de guardarse; nunca viajan ni se almacenan en texto plano.',
    banner,
    { className: 'hint' }
  );

  // Barra de Llave Maestra en memoria
  const keyForm = el('form', null, banner, { className: 'filter-bar', id: 'vault-master-form' });
  const keyField = el('div', null, keyForm, { className: 'field', style: 'margin-bottom:0' });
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

  // Formulario para guardar nuevo sitio cifrado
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
    placeholder: 'Ej. Spotify Podcasters, SIMO, TikTok, Blogger',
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
    ['infraestructura', 'Firebase / Hosting / Google'],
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

  // Tabla de sitios vinculados cifrados
  const tableCard = el('article', null, panel, { className: 'card' });
  el('h3', 'Tabla de control de sitios vinculados', tableCard);
  const tableMsg = el('p', '', tableCard, { className: 'status-msg', role: 'status', 'aria-live': 'polite' });

  if (!vaultEntries.length) {
    el('p', 'No hay registros cifrados aún. Agrega arriba tus portales vinculados (SIMO, Spotify, Blogger, Redes).', tableCard, {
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
      el('a', item.sitio, siteTd, { href: item.url, target: '_blank', rel: 'noopener noreferrer', style: 'font-weight:700' });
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
