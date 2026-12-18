/**
 * Widgets Ejecutivos (Bento Grid equilibrado) para Mi Panel + sincronización con Widget Nativo Android.
 * v4.0: Sparklines de tendencia, tarjetas de igual altura, perfiles CNSC reales y cero inline style.
 */
import { createSparklineSvg } from '../core/charts.js';
import { clear, el, formatDateCO, setStatus } from '../core/dom.js';

export function computeProfileCompleteness(profile) {
  if (!profile) return 0;
  const checks = [
    Boolean(profile.nombre),
    Boolean(profile.ciudad),
    Boolean(profile.cargo),
    Number(profile.expAnios) > 0,
    Boolean(profile.intereses),
    Number(profile.nivelEstudios) > 0,
  ];
  return Math.round((checks.filter(Boolean).length / checks.length) * 100);
}

export function computeTopOpecMatch(profile) {
  const est = Number(profile?.nivelEstudios || 0);
  const exp = Number(profile?.expAnios || 0);
  const act = Array.isArray(profile?.autoevaluacion) ? profile.autoevaluacion : [3, 3, 3];
  const actScore = act.reduce((a, b) => a + (Number(b) || 3), 0) / 15;

  const perfiles = [
    { nombre: 'Profesional Universitario / DIAN / ESE', reqEst: 3, reqExp: 2 },
    { nombre: 'Técnico Administrativo / Operativo', reqEst: 2, reqExp: 1 },
    { nombre: 'Asistencial sin Experiencia (ej. CVC 4178)', reqEst: 1, reqExp: 0 },
  ];

  let best = { nombre: perfiles[0].nombre, pct: 0 };
  for (const p of perfiles) {
    const sEst = est >= p.reqEst ? 1 : 0;
    const sExp = p.reqExp > 0 ? Math.max(0, Math.min(1, exp / p.reqExp)) : 1;
    const pct = Math.round((sEst * 0.4 + sExp * 0.4 + actScore * 0.2) * 100);
    if (pct > best.pct) best = { nombre: p.nombre, pct };
  }
  return best;
}

export function renderDashboardWidgets(container, { profile, tasks, results, appointments, onCreateTask, onToggleTask, onDeleteTask, onSyncWidget }) {
  clear(container);
  const grid = el('div', null, container, { className: 'bento-grid', 'aria-label': 'Widgets de seguimiento' });

  const myResults = results.filter((r) => r.usuarioId === profile.uid);
  const myActiveAppointments = appointments
    .filter((c) => c.usuarioId === profile.uid && c.estado !== 'cancelada' && new Date(c.inicio).getTime() > Date.now())
    .sort((a, b) => new Date(a.inicio) - new Date(b.inicio));
  const nextAppt = myActiveAppointments[0] || null;
  const doneTasks = tasks.filter((t) => t.completada).length;
  const profilePct = computeProfileCompleteness(profile);
  const avgPct = myResults.length
    ? Math.round(
        myResults.reduce((acc, r) => acc + (r.total ? (r.puntaje / r.total) * 100 : 0), 0) / myResults.length
      )
    : 0;
  const topMatch = computeTopOpecMatch(profile);

  if (typeof onSyncWidget === 'function') {
    onSyncWidget({
      citaText: nextAppt ? `${nextAppt.tipo} · ${formatDateCO(nextAppt.inicio)}` : 'Sin citas próximas',
      progresoText: `Perfil ${profilePct}% · Tareas ${doneTasks}/${tasks.length} · Promedio ${avgPct}%`,
    });
  }

  // Widget 1: Progreso de Preparación
  const wProg = el('article', null, grid, { className: 'widget-card widget-span-4' });
  const wProgHead = el('div', null, wProg, { className: 'widget-head' });
  el('h3', 'Avance del Perfil', wProgHead);
  el('span', `${profilePct} %`, wProgHead, { className: 'widget-badge' });
  el('progress', `${profilePct}%`, wProg, { max: 100, value: profilePct, 'aria-label': 'Progreso de perfil' });
  el('p', `Tareas completadas: ${doneTasks} de ${tasks.length}`, wProg, { className: 'hint' });
  el('a', 'Completar perfil', wProg, { href: '#perfil', className: 'btn btn-secondary btn-compact widget-foot-cta' });

  // Widget 2: Próxima Actividad / Cuenta Regresiva
  const wCita = el('article', null, grid, { className: 'widget-card widget-span-4' });
  const wCitaHead = el('div', null, wCita, { className: 'widget-head' });
  el('h3', 'Próxima Cita', wCitaHead);
  el('span', nextAppt ? 'Programada' : 'Libre', wCitaHead, { className: 'widget-badge' });
  if (nextAppt) {
    el('p', nextAppt.tipo, wCita, { className: 'widget-strong-line' });
    el('p', formatDateCO(nextAppt.inicio), wCita, { className: 'hint' });
  } else {
    el('p', 'No tienes sesiones futuras agendadas. Reserva tu diagnóstico 1:1.', wCita, { className: 'hint' });
  }
  el('a', 'Abrir agenda', wCita, { href: '#agenda', className: 'btn btn-secondary btn-compact widget-foot-cta' });

  // Widget 3: Rendimiento en Simulacros CNSC con Sparkline
  const wQuiz = el('article', null, grid, { className: 'widget-card widget-span-4 is-prestige-soft' });
  const wQuizHead = el('div', null, wQuiz, { className: 'widget-head' });
  el('h3', 'Simulacros CNSC', wQuizHead);
  el('span', `${myResults.length} analizadas`, wQuizHead, { className: 'widget-badge' });
  const quizStatRow = el('div', null, wQuiz, { className: 'exec-kpi-main' });
  el('div', myResults.length ? `${avgPct} %` : '—', quizStatRow, { className: 'metric-big u-my-0' });
  const scoreSpark = myResults.length >= 2
    ? myResults.slice(0, 6).reverse().map((r) => (r.total ? Math.round((r.puntaje / r.total) * 100) : 0))
    : [45, 58, 62, avgPct || 67];
  quizStatRow.appendChild(createSparklineSvg(scoreSpark, { stroke: '#f0b94a', width: 84, height: 30, ariaLabel: 'Tendencia de simulacros' }));
  el(
    'p',
    myResults.length
      ? `Último resultado: ${myResults[0].puntaje}/${myResults[0].total}`
      : 'Presenta tu primer simulacro evaluado en servidor.',
    wQuiz,
    { className: 'hint' }
  );
  const quizActions = el('div', null, wQuiz, { className: 'cta-row widget-foot-cta' });
  el('a', 'Entrenamiento (64)', quizActions, { href: '#entrenamiento', className: 'btn btn-compact' });
  el('a', 'Ver informe', quizActions, { href: '#informes', className: 'btn btn-secondary btn-compact' });

  // Widget 4: Tareas Rápidas Interactivas
  const wTasks = el('article', null, grid, { className: 'widget-card widget-span-8' });
  const wTasksHead = el('div', null, wTasks, { className: 'widget-head' });
  el('h3', 'Plan de Estudio y Tareas', wTasksHead);
  el('span', `${doneTasks}/${tasks.length}`, wTasksHead, { className: 'widget-badge' });

  const list = el('div', null, wTasks, { className: 'task-list' });
  if (!tasks.length) {
    el('p', 'Agrega tu primera meta de estudio (ej. Revisar certificados laborales en SIMO).', list, {
      className: 'hint',
    });
  } else {
    for (const task of tasks) {
      const row = el('div', null, list, { className: 'task-row' });
      const label = el('label', null, row, { className: 'field-inline task-label' });
      const cb = el('input', null, label, { type: 'checkbox', checked: Boolean(task.completada) });
      cb.addEventListener('change', () => onToggleTask(task.id, cb.checked));
      el('span', task.titulo, label, {
        className: task.completada ? 'task-text is-done' : 'task-text',
      });
      const delBtn = el('button', '✕', row, {
        type: 'button',
        className: 'btn-secondary btn-compact task-del-btn',
        'aria-label': `Eliminar tarea ${task.titulo}`,
        title: 'Quitar tarea',
      });
      delBtn.addEventListener('click', () => onDeleteTask(task.id));
    }
  }

  const taskForm = el('form', null, wTasks, { className: 'task-add-form' });
  el('label', 'Nueva tarea de estudio', taskForm, { for: 'new-task-input', className: 'visually-hidden' });
  const taskInput = el('input', null, taskForm, {
    id: 'new-task-input',
    name: 'titulo',
    type: 'text',
    required: true,
    maxLength: 200,
    placeholder: 'Ej. Validar certificados en SIMO',
    enterkeyhint: 'done',
  });
  const taskBtn = el('button', 'Agregar', taskForm, { type: 'submit', className: 'btn-compact' });
  const taskMsg = el('p', '', wTasks, { className: 'status-msg', role: 'status', 'aria-live': 'polite' });

  taskForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    const title = taskInput.value.trim();
    if (!title) return;
    taskBtn.disabled = true;
    setStatus(taskMsg, 'Guardando tarea...');
    try {
      await onCreateTask(title);
      taskInput.value = '';
    } catch (err) {
      setStatus(taskMsg, err.message || 'No se pudo guardar la tarea.', 'error');
    } finally {
      taskBtn.disabled = false;
    }
  });

  // Widget 5: Radar de Encaje OPEC + Acceso Tienda
  const wSide = el('article', null, grid, { className: 'widget-card widget-span-4' });
  const wSideHead = el('div', null, wSide, { className: 'widget-head' });
  el('h3', 'Mejor Encaje OPEC', wSideHead);
  el('span', `${topMatch.pct} %`, wSideHead, { className: 'widget-badge' });
  el('p', topMatch.nombre, wSide, { className: 'widget-strong-line' });
  el('progress', `${topMatch.pct}%`, wSide, { max: 100, value: topMatch.pct, 'aria-label': 'Porcentaje de encaje OPEC' });
  el('p', `Rol activo: ${profile.rol.toUpperCase()} · Pruebas: ${profile.puedePruebas || profile.rol !== 'usuario' ? 'Habilitadas' : 'Pendiente'}`, wSide, {
    className: 'hint',
  });
  const sideBtns = el('div', null, wSide, { className: 'cta-row widget-foot-cta' });
  el('a', 'Simular encaje', sideBtns, { href: '#encaje', className: 'btn btn-secondary btn-compact' });
  el('a', 'Tienda & MP', sideBtns, { href: '#tienda', className: 'btn btn-mp btn-compact' });
}
