/**
 * Widgets Ejecutivos (Bento Grid) para Mi Panel + sincronización con Widget Nativo Android.
 */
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
    { nombre: 'Profesional TIC', reqEst: 3, reqExp: 2 },
    { nombre: 'Técnico TIC', reqEst: 2, reqExp: 1 },
    { nombre: 'Asistencial Administrativo', reqEst: 1, reqExp: 0 },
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

  // Sincronización con Widget nativo Android (sin PII)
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
  el('a', 'Completar perfil', wProg, { href: '#perfil', className: 'btn btn-secondary btn-compact' });

  // Widget 2: Próxima Actividad / Cuenta Regresiva
  const wCita = el('article', null, grid, { className: 'widget-card widget-span-4' });
  const wCitaHead = el('div', null, wCita, { className: 'widget-head' });
  el('h3', 'Próxima Cita', wCitaHead);
  el('span', nextAppt ? 'Programada' : 'Libre', wCitaHead, { className: 'widget-badge' });
  if (nextAppt) {
    el('p', nextAppt.tipo, wCita, { style: 'font-weight:700;margin:6px 0 2px' });
    el('p', formatDateCO(nextAppt.inicio), wCita, { className: 'hint' });
  } else {
    el('p', 'No tienes sesiones futuras agendadas.', wCita, { className: 'hint' });
  }
  el('a', 'Abrir agenda', wCita, { href: '#agenda', className: 'btn btn-secondary btn-compact' });

  // Widget 3: Rendimiento en Simulacros CNSC
  const wQuiz = el('article', null, grid, { className: 'widget-card widget-span-4' });
  const wQuizHead = el('div', null, wQuiz, { className: 'widget-head' });
  el('h3', 'Simulacros CNSC', wQuizHead);
  el('span', `${myResults.length} realizados`, wQuizHead, { className: 'widget-badge' });
  el('div', myResults.length ? `${avgPct} %` : '—', wQuiz, { className: 'metric-big' });
  el(
    'p',
    myResults.length
      ? `Último resultado: ${myResults[0].puntaje}/${myResults[0].total}`
      : 'Presenta tu primer simulacro evaluado en servidor.',
    wQuiz,
    { className: 'hint' }
  );
  const quizActions = el('div', null, wQuiz, { className: 'cta-row', style: 'margin-top:10px' });
  el('a', 'Entrenamiento (64)', quizActions, { href: '#entrenamiento', className: 'btn btn-compact' });
  el('a', 'Prueba rápida', quizActions, { href: '#pruebas', className: 'btn btn-secondary btn-compact' });

  // Widget 4: Tareas Rápidas Interactivas
  const wTasks = el('article', null, grid, { className: 'widget-card widget-span-8' });
  const wTasksHead = el('div', null, wTasks, { className: 'widget-head' });
  el('h3', 'Plan de Estudio y Tareas', wTasksHead);
  el('span', `${doneTasks}/${tasks.length}`, wTasksHead, { className: 'widget-badge' });

  const list = el('div', null, wTasks);
  if (!tasks.length) {
    el('p', 'Agrega tu primera meta de estudio (ej. Revisar certificados laborales en SIMO).', list, {
      className: 'hint',
    });
  } else {
    for (const task of tasks) {
      const row = el('div', null, list, {
        style: 'display:flex;align-items:center;justify-content:space-between;gap:8px;padding:6px 0;border-bottom:1px solid var(--line)',
      });
      const label = el('label', null, row, { className: 'field-inline', style: 'flex:1' });
      const cb = el('input', null, label, { type: 'checkbox', checked: Boolean(task.completada) });
      cb.addEventListener('change', () => onToggleTask(task.id, cb.checked));
      el('span', task.titulo, label, {
        style: task.completada ? 'text-decoration:line-through;color:var(--mu)' : '',
      });
      const delBtn = el('button', 'Quitar', row, {
        type: 'button',
        className: 'btn-secondary btn-compact',
        'aria-label': `Eliminar tarea ${task.titulo}`,
      });
      delBtn.addEventListener('click', () => onDeleteTask(task.id));
    }
  }

  const taskForm = el('form', null, wTasks, {
    style: 'display:grid;grid-template-columns:1fr auto;gap:8px;margin-top:12px',
  });
  const taskLabel = el('label', 'Nueva tarea de estudio', taskForm, { for: 'new-task-input', className: 'visually-hidden' });
  void taskLabel;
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

  // Widget 5: Radar de Encaje OPEC + Seguridad de Cuenta
  const wSide = el('article', null, grid, { className: 'widget-card widget-span-4' });
  const wSideHead = el('div', null, wSide, { className: 'widget-head' });
  el('h3', 'Mejor Encaje OPEC', wSideHead);
  el('span', `${topMatch.pct} %`, wSideHead, { className: 'widget-badge' });
  el('p', topMatch.nombre, wSide, { style: 'font-weight:700;margin:4px 0' });
  el('progress', `${topMatch.pct}%`, wSide, { max: 100, value: topMatch.pct, 'aria-label': 'Porcentaje de encaje OPEC' });
  el('p', `Rol activo: ${profile.rol.toUpperCase()} · Pruebas: ${profile.puedePruebas || profile.rol !== 'usuario' ? 'Habilitadas' : 'Pendiente'}`, wSide, {
    className: 'hint',
  });
  el('a', 'Simular encaje', wSide, { href: '#encaje', className: 'btn btn-secondary btn-compact' });
}
