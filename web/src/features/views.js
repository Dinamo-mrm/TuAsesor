/**
 * Renderizado seguro (100 % createElement / textContent) de todas las vistas de Tú Asesor.
 */
import { CFG } from '../../config.js';
import { createAreaMultiChart, createBarChart, createSparklineSvg } from '../core/charts.js';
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
import { enableDialogLightDismiss, enhanceAccessibleSwitches, showToastNotification } from '../core/formA11y.js';
import { validateAppointmentInput } from '../core/guardrails.js';
import { createAccessibleTabs } from '../core/tabs.js';
import { api } from '../services/api.js';
import { computeProfileCompleteness, renderDashboardWidgets } from '../widgets/dashboardWidgets.js';
import { openUserReportDialog, renderExecutiveAdminCenter } from './adminCenter.js';
import { renderLatestAdvisorEvalCard } from './advisorEvaluator.js';
import { getAnalyticsConsent, setAnalyticsConsent } from './consent.js';
import { destroyEmbeddingProjectors, mountEmbeddingProjector } from './embeddingProjector.js';
import { DEFAULT_HABIT_CONFIG, refreshNotificationCenter } from './habitNotifier.js';
import { renderHvAnalyzerSection, renderLockedAttributeCard } from './hvAnalyzer.js';
import { buildContinuousImprovementAnalysis, getMatchedPostulations, NIVELES_LABEL } from './postulationsEngine.js';
import { openPromo2027Modal, renderAccountPromo2027Banner } from './promoCourses2027.js';
import { formatCOP } from './storePayments.js';
import { createProgressRing, renderWellnessCoachSection } from './wellnessCoach.js';

const SERVICIOS = [
  [
    'Verificación de perfiles por convocatoria',
    'Validamos que tu formación académica y experiencia cumplan exactamente los requisitos mínimos de la OPEC.',
  ],
  [
    'Selección estratégica de vacante',
    'Analizamos afinidad, competencia y objetivos para elegir la vacante con mayor probabilidad de éxito.',
  ],
  [
    'Verificación y optimización SIMO',
    'Auditamos certificados y hoja de vida en SIMO para blindarte en la etapa de verificación de requisitos mínimos.',
  ],
  [
    'Material y simulacros alineados al manual',
    'Entrena con bancos de preguntas evaluados en servidor y seguimiento real de tu progreso.',
  ],
];

const NOTICIAS_CURADAS = [
  {
    titulo: 'Concurso docente: inscripciones reprogramadas hacia 2027 (RCN Radio)',
    url: 'https://newsroom.rcnradio.com/colombia/concurso-docente-2026-cnsc-cambia-fechas-de-inscripcion-y-asi-queda-el-cronograma',
    fuente: 'RCN Radio',
  },
  {
    titulo: 'Cifras de vacantes reportadas por la CNSC en 2026 (Pulzo)',
    url: 'https://www.pulzo.com/nacion/cnsc-reporto-65000-vacantes-2026-PP5371893',
    fuente: 'Pulzo',
  },
];

const ACTITUDES = ['Disciplina de estudio', 'Trabajo en equipo', 'Orientación al servicio'];
const NIVELES_ESTUDIO = ['Sin indicar', 'Bachiller', 'Técnico o tecnólogo', 'Profesional'];
const encajePesos = [40, 40, 20];

export function initLandingStatic() {
  const ruta = $('serv-list');
  if (ruta && !ruta.children.length) {
    for (const [titulo, desc] of SERVICIOS) {
      const li = el('li', null, ruta);
      el('b', titulo, li);
      el('span', desc, li, { className: 'hint' });
    }
  }

  // Vista previa interactiva del Simulador de Encaje OPEC directo en Portada (sin login)
  const opecPreview = $('landing-opec-preview');
  if (opecPreview && !opecPreview.dataset.bound) {
    opecPreview.dataset.bound = '1';
    clear(opecPreview);
    const grid = el('div', null, opecPreview, { className: 'opec-preview-grid' });
    const controls = el('div', null, grid);
    const results = el('div', null, grid);

    const estF = el('div', null, controls, { className: 'field' });
    el('label', 'Tu nivel educativo actual', estF, { for: 'preview-opec-est' });
    const estSel = el('select', null, estF, { id: 'preview-opec-est' });
    [
      ['1', 'Secundaria / Bachiller (o recién egresado)'],
      ['2', 'Técnico laboral / Tecnólogo'],
      ['3', 'Profesional / Universitario graduado'],
    ].forEach(([v, l]) => el('option', l, estSel, { value: v }));
    estSel.value = '1';

    const expF = el('div', null, controls, { className: 'field' });
    const expHead = el('div', null, expF, { className: 'range-head' });
    el('label', 'Años de experiencia certificable', expHead, { for: 'preview-opec-exp' });
    const expOut = el('output', '0 años', expHead, { for: 'preview-opec-exp' });
    const expRange = el('input', null, expF, {
      id: 'preview-opec-exp',
      type: 'range',
      min: 0,
      max: 10,
      value: 0,
    });

    const waBtn = el('a', 'Validar mi OPEC real por WhatsApp →', controls, {
      href: CFG.contact.whatsappCatalogUrl,
      target: '_blank',
      rel: 'noopener noreferrer',
      className: 'btn btn-compact btn-primary-glow',
    });

    const paintPreview = () => {
      const est = Number(estSel.value);
      const exp = Number(expRange.value);
      expOut.textContent = exp === 1 ? '1 año' : `${exp} años`;
      clear(results);

      const tracks = [
        { nombre: 'Nivel Asistencial (ej. CVC Secretario Cód. 4178 · 0 exp.)', reqEst: 1, reqExp: 0 },
        { nombre: 'Nivel Técnico / Tecnólogo', reqEst: 2, reqExp: 1 },
        { nombre: 'Nivel Profesional', reqEst: 3, reqExp: 2 },
      ];
      let best = tracks[0];
      let bestPct = 0;

      for (const t of tracks) {
        const sEst = est >= t.reqEst ? 1 : 0;
        const sExp = t.reqExp > 0 ? Math.max(0, Math.min(1, exp / t.reqExp)) : 1;
        const pct = Math.round((sEst * 0.65 + sExp * 0.35) * 100);
        if (pct > bestPct) {
          bestPct = pct;
          best = t;
        }
        const row = el('div', null, results, { className: 'opec-preview-row' });
        const head = el('div', null, row, { className: 'widget-head opec-row-head' });
        el('strong', t.nombre, head, { className: 'opec-row-title' });
        el('span', `${pct} %`, head, { className: 'widget-badge' });
        el('progress', `${pct}%`, row, { max: 100, value: pct, 'aria-label': `Afinidad ${t.nombre}` });
      }

      const estTxt = estSel.options[estSel.selectedIndex]?.textContent || '';
      waBtn.href = `https://wa.me/${CFG.contact.whatsappNumber}?text=${encodeURIComponent(
        `Hola Tú Asesor, probé el simulador rápido en portada (${estTxt}, ${exp} años de exp.). Mi mayor afinidad salió en ${best.nombre} (${bestPct}%). Quiero evaluar vacantes OPEC.`
      )}`;
    };

    estSel.addEventListener('change', paintPreview);
    expRange.addEventListener('input', paintPreview);
    paintPreview();
  }

  // Conexiones sociales: enlaces sin rastreo + Web Share API nativa (Android/iOS/Web)
  const shareUrl = CFG.contact.whatsappPortfolioUrl;
  const encUrl = encodeURIComponent(shareUrl);
  const encText = encodeURIComponent(CFG.contact.shareText);

  const fb = $('share-fb');
  const x = $('share-x');
  const li = $('share-li');
  const wa = $('share-wa');
  const nativeBtn = $('share-native');

  if (fb) fb.href = `https://www.facebook.com/sharer/sharer.php?u=${encUrl}`;
  if (x) x.href = `https://x.com/intent/tweet?text=${encText}&url=${encUrl}`;
  if (li) li.href = `https://www.linkedin.com/sharing/share-offsite/?url=${encUrl}`;
  if (wa) wa.href = `https://wa.me/?text=${encText}%20${encUrl}`;

  if (nativeBtn) {
    nativeBtn.addEventListener('click', async () => {
      const msg = $('share-msg');
      try {
        const capShare = window?.Capacitor?.Plugins?.Share;
        if (capShare && typeof capShare.share === 'function') {
          await capShare.share({ title: CFG.appName, text: CFG.contact.shareText, url: shareUrl });
          setStatus(msg, 'Enlace compartido.', 'ok');
          return;
        }
        if (navigator.share) {
          await navigator.share({ title: CFG.appName, text: CFG.contact.shareText, url: shareUrl });
          setStatus(msg, 'Enlace compartido.', 'ok');
          return;
        }
        await navigator.clipboard.writeText(shareUrl);
        setStatus(msg, 'Enlace copiado al portapapeles.', 'ok');
      } catch {
        setStatus(msg, 'Usa los botones de redes para compartir.', '');
      }
    });
  }

  const noticiasBox = $('d-noticias');
  if (noticiasBox && !noticiasBox.children.length) {
    for (const n of NOTICIAS_CURADAS) {
      const card = el('article', null, noticiasBox, { className: 'card' });
      el('a', n.titulo, card, {
        href: n.url,
        target: '_blank',
        rel: 'noopener noreferrer',
        className: 'news-title-link',
      });
      el('div', `Fuente: ${n.fuente}`, card, { className: 'hint' });
    }
    el(
      'p',
      'Selección editorial de referencia. Verifica siempre cronogramas y acuerdos vigentes directamente en cnsc.gov.co.',
      noticiasBox,
      { className: 'hint' }
    );
  }
}

export function renderLoginView({ onLoginSuccess }) {
  const box = $('login-box');
  if (!box) return;
  clear(box);

  if (api.runtime && api.runtime.mode !== 'firebase' && api.runtime.mode !== 'injected') {
    el('h3', 'Acceso seguro en preparación', box);
    el('p', api.runtime.error || 'El proveedor de autenticación seguro no respondió.', box, {
      className: 'status-msg is-error',
      role: 'alert',
    });
    el(
      'p',
      'Por política Zero-Trust de Tú Asesor, el acceso de demostración sin contraseña está deshabilitado permanentemente.',
      box,
      { className: 'hint' }
    );
    return;
  }

  const form = el('form', null, box, { id: 'login-form', noValidate: false });

  const emailField = el('div', null, form, { className: 'field' });
  el('label', 'Correo electrónico o usuario', emailField, { for: 'login-email' });
  const emailInput = el('input', null, emailField, {
    id: 'login-email',
    name: 'email',
    type: 'text',
    inputmode: 'email',
    required: true,
    autofocus: true,
    autocomplete: 'username',
    autocorrect: 'off',
    autocapitalize: 'none',
    spellcheck: false,
    enterkeyhint: 'next',
    placeholder: 'usuario o correo@ejemplo.com',
  });

  const passField = el('div', null, form, { className: 'field' });
  el('label', 'Contraseña', passField, { for: 'login-password' });
  const passWrap = el('div', null, passField, { className: 'password-wrap' });
  const passInput = el('input', null, passWrap, {
    id: 'login-password',
    name: 'password',
    type: 'password',
    required: true,
    minLength: 6,
    autocomplete: 'current-password',
    enterkeyhint: 'done',
    placeholder: '••••••••',
  });
  const toggleBtn = el('button', 'Mostrar', passWrap, {
    type: 'button',
    className: 'btn-secondary btn-compact',
    'aria-pressed': 'false',
    'aria-label': 'Mostrar contraseña',
  });
  toggleBtn.addEventListener('click', () => {
    const showing = passInput.type === 'text';
    passInput.type = showing ? 'password' : 'text';
    toggleBtn.textContent = showing ? 'Mostrar' : 'Ocultar';
    toggleBtn.setAttribute('aria-pressed', String(!showing));
    toggleBtn.setAttribute('aria-label', showing ? 'Mostrar contraseña' : 'Ocultar contraseña');
  });

  const actions = el('div', null, form, { className: 'cta-row' });
  const submitBtn = el('button', 'Entrar a mi cuenta', actions, {
    type: 'submit',
    id: 'login-submit',
    className: 'btn-primary-glow',
  });
  const resetBtn = el('button', 'Recuperar contraseña', actions, {
    type: 'button',
    className: 'btn-secondary',
  });

  const msg = el('p', '', form, {
    id: 'login-msg',
    className: 'status-msg',
    role: 'status',
    'aria-live': 'polite',
  });

  el(
    'p',
    'El acceso es exclusivo para aspirantes habilitados por Tú Asesor (registro público cerrado por seguridad).',
    box,
    { className: 'hint' }
  );

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (!form.reportValidity()) return;
    submitBtn.disabled = true;
    setStatus(msg, 'Verificando credenciales seguras...');
    try {
      await api.login(emailInput.value.trim(), passInput.value);
      passInput.value = '';
      setStatus(msg, 'Sesión iniciada.', 'ok');
      onLoginSuccess();
    } catch {
      setStatus(msg, 'Correo o contraseña incorrectos, o cuenta deshabilitada.', 'error');
      passInput.focus();
    } finally {
      submitBtn.disabled = false;
    }
  });

  resetBtn.addEventListener('click', async () => {
    const mail = emailInput.value.trim();
    if (!mail) {
      setStatus(msg, 'Escribe tu correo electrónico arriba para enviarte el enlace de recuperación.', 'error');
      emailInput.focus();
      return;
    }
    resetBtn.disabled = true;
    try {
      await api.sendPasswordReset(mail);
      setStatus(msg, 'Si tu correo está registrado, recibirás un enlace para restablecer tu contraseña.', 'ok');
    } catch {
      setStatus(msg, 'No se pudo enviar el correo de recuperación en este momento.', 'error');
    } finally {
      resetBtn.disabled = false;
    }
  });
}

let activeMioTab = 'resumen';

export async function renderMiPanelView() {
  const root = $('d-mio');
  if (!root || !api.profile) return;
  clear(root);
  el('p', 'Cargando tu Dashboard personal y acompañamiento integral...', root, { className: 'hint' });

  const [tasks, results, appointments, wellnessHistory, habitRaw, liveNews] = await Promise.all([
    api.listTasks(),
    api.listResults(),
    api.listAppointments(),
    api.listWellness(),
    api.getHabitConfig().catch(() => null),
    api.listNews().catch(() => []),
  ]);

  clear(root);
  destroyEmbeddingProjectors('mio-projector');
  const habit = { ...DEFAULT_HABIT_CONFIG, ...(habitRaw || {}) };
  const matchedOpps = getMatchedPostulations(api.profile, liveNews).filter((n) => n.match.eligible);
  const redraw = async () => renderMiPanelView();

  const myResults = results.filter((r) => !r.usuarioId || r.usuarioId === api.profile.uid);
  const pcts = myResults.map((r) => (r.total ? Math.round((r.puntaje / r.total) * 100) : 0));
  const avgPct = pcts.length ? Math.round(pcts.reduce((a, b) => a + b, 0) / pcts.length) : 0;
  const completeness = computeProfileCompleteness(api.profile);
  const pendingTasks = tasks.filter((t) => !t.hecha && !t.done).length;

  // Barra de saludo personalizada + CTA rápida
  const greet = el('div', null, root, { className: 'dash-greeting-bar' });
  const greetMeta = el('div', null, greet, { className: 'dash-greeting-meta' });
  const hour = new Date().getHours();
  const saludo = hour < 12 ? 'Buenos días' : hour < 19 ? 'Buenas tardes' : 'Buenas noches';
  const firstName = String(api.profile.nombre || 'Aspirante').split(/\s+/)[0];
  el('h3', `${saludo}, ${firstName}`, greetMeta);
  el(
    'p',
    `Racha de ${habit.rachaDias} días · ${pendingTasks} tarea(s) pendiente(s) · ${matchedOpps.length} postulación(es) compatibles hoy.`,
    greetMeta,
    { className: 'hint u-mb-0' }
  );
  const greetActions = el('div', null, greet, { className: 'dash-greeting-actions' });
  el('a', 'Entrenamiento y Pruebas (64) →', greetActions, { href: '#entrenamiento', className: 'btn btn-primary-glow btn-compact' });
  const c2027Btn = el('button', 'Cursos 2027 (+10 pts)', greetActions, {
    type: 'button',
    className: 'btn-secondary btn-compact',
  });
  c2027Btn.addEventListener('click', () => openPromo2027Modal({ force: true, isAccount: true }));
  el('a', 'Mis informes', greetActions, { href: '#informes', className: 'btn btn-secondary btn-compact' });

  // Banner promocional en cuenta: Proyección de Cursos 2027
  renderAccountPromo2027Banner(root);

  // 4 KPIs con sparklines
  const kpiGrid = el('div', null, root, { className: 'exec-kpi-grid', 'aria-label': 'Indicadores de tu preparación' });
  const trendFrom = (vals, fallback) => (vals.length >= 2 ? vals.slice(-7) : fallback);
  const kpis = [
    {
      prestige: true,
      label: 'Promedio CNSC',
      value: `${avgPct} %`,
      delta: `${myResults.length} evaluaciones analizadas`,
      trend: trendFrom(pcts, [40, 48, 52, 58, 61, 66, Math.max(avgPct, 50)]),
      stroke: '#f0b94a',
    },
    {
      label: 'Racha diaria',
      value: `${habit.rachaDias} días`,
      delta: `${habit.xpMerito} XP · ${habit.metaDiariaMin} min/día`,
      trend: [1, 2, 3, 3, 4, 5, Math.max(1, habit.rachaDias)],
      stroke: '#3ee08f',
    },
    {
      label: 'Postulaciones Compatibles',
      value: String(matchedOpps.length),
      delta: matchedOpps[0] ? `Top match ${matchedOpps[0].match.score}%` : 'Completa tu perfil',
      trend: [1, 1, 2, 2, 3, 3, Math.max(1, matchedOpps.length)],
      stroke: '#38bdf8',
    },
    {
      label: 'Avance del Perfil',
      value: `${completeness} %`,
      delta: completeness < 100 ? 'Completa tu perfil en Mi Perfil' : 'Perfil completo',
      trend: [20, 35, 45, 60, 70, 80, Math.max(10, completeness)],
      stroke: '#a78bfa',
    },
  ];
  for (const k of kpis) {
    const card = el('article', null, kpiGrid, { className: `exec-kpi-card${k.prestige ? ' is-prestige' : ''}` });
    el('span', k.label, card, { className: 'exec-kpi-label' });
    const row = el('div', null, card, { className: 'exec-kpi-main' });
    const left = el('div', null, row);
    el('strong', k.value, left, { className: 'exec-kpi-val' });
    el('span', k.delta, left, { className: 'exec-kpi-delta is-up' });
    row.appendChild(createSparklineSvg(k.trend, { stroke: k.stroke, width: 82, height: 30, ariaLabel: k.label }));
  }

  let mioProjectorHost = null;
  let mioProjectorMounted = false;
  const tabsHost = el('div', null, root);
  createAccessibleTabs(tabsHost, {
    idPrefix: 'mio',
    ariaLabel: 'Módulos de mi Dashboard',
    initialId: activeMioTab,
    onSelect: (id) => {
      activeMioTab = id;
      if (id === 'encaje') mountMioProjector();
    },
    tabs: [
      { id: 'resumen', label: 'Mi Resumen y Tareas', badge: pendingTasks || '', render: (inner) => renderMioResumen(inner) },
      { id: 'bienestar', label: 'Bienestar y Coach IA', render: (inner) => renderMioBienestar(inner) },
      { id: 'encaje', label: 'Encaje OPEC y 3D', badge: '3D', render: (inner) => renderMioEncaje(inner) },
    ],
  });

  function mountMioProjector() {
    if (mioProjectorMounted || !mioProjectorHost) return;
    mioProjectorMounted = true;
    mountEmbeddingProjector(mioProjectorHost, {
      id: 'mio-projector',
      canvasId: 'mio-embedding-canvas',
      title: 'Proyector 3D de tu Perfil y Convocatorias CNSC',
      subtitle: 'Explora en 3D tu cercanía con leyes clave, niveles OPEC y convocatorias compatibles.',
      liveUsers: [api.profile],
      compact: true,
      onNavigate: (view) => {
        if (view) location.hash = `#${view}`;
      },
    });
  }

  function renderMioEncaje(box) {
    const card = el('article', null, box, { className: 'card' });
    const head = el('div', null, card, { className: 'widget-head' });
    el('h3', 'Tu encaje orientador por nivel OPEC', head, { className: 'u-mb-0' });
    el('a', 'Ajustar pesos →', head, { href: '#encaje', className: 'coach-inline-link' });
    const est = Number(api.profile.nivelEstudios || 0);
    const exp = Number(api.profile.expAnios || 0);
    card.appendChild(
      createBarChart({
        orientation: 'horizontal',
        unit: '%',
        ariaLabel: 'Encaje orientador por nivel',
        items: [
          { label: 'Profesional', value: Math.min(100, (est >= 3 ? 50 : 10) + Math.min(50, exp * 20)) },
          { label: 'Técnico', value: Math.min(100, (est >= 2 ? 55 : 15) + Math.min(45, exp * 30)) },
          { label: 'Asistencial', value: Math.min(100, (est >= 1 ? 70 : 40) + 25) },
        ],
      })
    );
    const projWrap = el('article', null, box, { className: 'card exec-projector-card u-mt-16' });
    mioProjectorHost = el('div', null, projWrap, { id: 'mio-embedding-host' });
    if (activeMioTab === 'encaje') requestAnimationFrame(() => mountMioProjector());
  }

  function renderMioBienestar(box) {
    renderWellnessCoachSection(box, {
      profile: api.profile,
      results,
      tasks,
      appointments,
      wellnessHistory,
      onSaveCheckin: async (entry) => {
        await api.saveWellnessCheckin(entry);
      },
      onQuickTask: async (titulo) => {
        await api.createTask(titulo, 'media');
        await redraw();
      },
    });
  }

  function renderMioResumen(box) {
  renderDashboardWidgets(box, {
    profile: api.profile,
    tasks,
    results,
    appointments,
    onCreateTask: async (titulo) => {
      await api.createTask(titulo);
      await redraw();
    },
    onToggleTask: async (id, done) => {
      await api.toggleTask(id, done);
      await redraw();
    },
    onDeleteTask: async (id) => {
      await api.deleteTask(id);
      await redraw();
    },
    onSyncWidget: (summary) => api.syncAndroidWidget(summary),
  });

  // Franja de Crecimiento: Hábito diario + Postulaciones compatibles + Comunidad
  const pulseStrip = el('section', null, box, {
    className: 'growth-pulse-strip',
    'aria-label': 'Resumen de hábito diario, postulaciones y comunidad',
  });
  const habitCard = el('article', null, pulseStrip, { className: 'card growth-pulse-card' });
  el('span', `Racha ${habit.rachaDias} días · ${habit.xpMerito} XP`, habitCard, { className: 'status-pill is-ok' });
  el('h3', 'Hábito diario y Pódcast Spotify', habitCard, { className: 'u-mt-8 u-mb-0' });
  el('p', `Alerta programada a las ${habit.horaRecordatorio} (${habit.metaDiariaMin} min/día).`, habitCard, { className: 'hint' });
  el('a', 'Programar hábitos →', habitCard, { href: '#habitos', className: 'btn btn-secondary btn-compact widget-foot-cta' });

  const postCard = el('article', null, pulseStrip, { className: 'card growth-pulse-card' });
  el('span', `${matchedOpps.length} aplican a tu perfil`, postCard, { className: 'status-pill is-info' });
  el('h3', 'Postulaciones CNSC compatibles', postCard, { className: 'u-mt-8 u-mb-0' });
  el(
    'p',
    matchedOpps[0]
      ? `Destacada (${matchedOpps[0].match.score}% match): ${matchedOpps[0].entidad || matchedOpps[0].fuente}`
      : 'Actualiza tu perfil para recibir alertas de postulaciones compatibles.',
    postCard,
    { className: 'hint' }
  );
  el('a', 'Ver postulaciones →', postCard, { href: '#noticias', className: 'btn btn-secondary btn-compact widget-foot-cta' });

  const socCard = el('article', null, pulseStrip, { className: 'card growth-pulse-card' });
  el('span', 'Círculo de Mérito', socCard, { className: 'status-pill is-warn' });
  el('h3', 'Mini Red Social CNSC', socCard, { className: 'u-mt-8 u-mb-0' });
  el('p', 'Conecta con aspirantes de tu misma convocatoria y multiplica tu constancia.', socCard, { className: 'hint' });
  el('a', 'Abrir comunidad →', socCard, { href: '#red-social', className: 'btn btn-secondary btn-compact widget-foot-cta' });

  // Ecosistema exclusivo del usuario autenticado (Formación +10 pts HV, Drive @gmail, Spotify y Tienda)
  const ecoCard = el('section', null, box, {
    className: 'card user-resources-band',
    'aria-label': 'Recursos exclusivos para aspirantes',
  });
  const ecoHead = el('div', null, ecoCard, { className: 'widget-head' });
  const ecoTitle = el('div', null, ecoHead);
  el('span', 'Experiencia del Aspirante · Recursos Oficiales', ecoTitle, { className: 'card-tag u-mb-0' });
  el('h3', 'Ecosistema de estudio y fortalecimiento de Hoja de Vida', ecoTitle, { className: 'u-mt-8 u-mb-0' });
  el('a', 'Ir a Tienda & Mercado Pago →', ecoHead, { href: '#tienda', className: 'btn btn-mp btn-compact' });

  const ecoGrid = el('div', null, ecoCard, { className: 'services-showcase u-mt-12' });

  const cForm = el('article', null, ecoGrid, { className: 'card service-card card-prestige u-mb-0' });
  const cFormBody = el('div', null, cForm);
  el('div', 'Suma hasta +10 puntos en HV', cFormBody, { className: 'card-tag' });
  el('h4', 'Acción de Formación Certificable', cFormBody);
  el('p', 'Fortalece tu Hoja de Vida para Valoración de Antecedentes (15 %–20 % del concurso).', cFormBody, {
    className: 'hint',
  });
  el('a', 'Inscribirme al formulario ↗', cForm, {
    href: 'https://forms.gle/BqNCcMcSwnZzPkLMA',
    target: '_blank',
    rel: 'noopener noreferrer',
    className: 'btn btn-primary-glow btn-compact',
  });

  const cDrive = el('article', null, ecoGrid, { className: 'card service-card u-mb-0' });
  const cDriveBody = el('div', null, cDrive);
  el('div', 'Repositorio Técnico · Solo Gmail', cDriveBody, { className: 'card-tag' });
  el('h4', 'Carpeta de Material de Estudio', cDriveBody);
  el(
    'p',
    'Guías normativas y ejes temáticos por convocatoria. Requisito: solicitar acceso únicamente desde una cuenta @gmail.com.',
    cDriveBody,
    { className: 'hint' }
  );
  el('a', 'Solicitar acceso con Gmail ↗', cDrive, {
    href: 'https://drive.google.com/drive/folders/1zP4cDIKB9_a-hGzCkVzOCC0pR_m7Scss?usp=sharing',
    target: '_blank',
    rel: 'noopener noreferrer',
    className: 'btn btn-navy btn-compact',
  });

  const cSpot = el('article', null, ecoGrid, { className: 'card service-card u-mb-0' });
  const cSpotBody = el('div', null, cSpot);
  el('div', 'Aprendizaje Auditivo · Spotify', cSpotBody, { className: 'card-tag is-spotify' });
  el('h4', 'Podcast: Hablemos de Mérito', cSpotBody);
  el('p', 'Cápsulas en audio sobre juicio situacional, SIMO, selección OPEC y estrategias CNSC.', cSpotBody, {
    className: 'hint',
  });
  el('a', 'Escuchar en Spotify ↗', cSpot, {
    href: 'https://open.spotify.com/show/1GzCSkzDix1jmQth5ZzvKK',
    target: '_blank',
    rel: 'noopener noreferrer',
    className: 'btn btn-spotify btn-compact',
  });
  }
}

export async function renderPerfilView({ onAccountDeleted }) {
  const box = $('d-perfil');
  if (!box || !api.profile) return;
  clear(box);

  const p = api.profile;
  const prefs = api.getProfilePreferences();
  const redrawPerfil = () => renderPerfilView({ onAccountDeleted });

  // 1. Panel de Atributos y Permisos del Perfil (Opt-In Ley 1581 de 2012 · Firestore Zero-Trust)
  const optinCard = el('article', null, box, {
    className: 'card optin-panel-card',
    id: 'perfil-optin-panel',
  });
  const optHead = el('div', null, optinCard, { className: 'widget-head' });
  const optHeadLeft = el('div', null, optHead);
  el('span', 'Consentimiento Explícito · Ley 1581 de 2012', optHeadLeft, { className: 'card-tag u-mb-0' });
  el('h3', 'Atributos y Permisos del Perfil', optHeadLeft, { className: 'u-mt-8 u-mb-0' });
  el('span', 'Persistido en Firestore', optHead, { className: 'status-pill is-info' });
  el(
    'p',
    'Activa o desactiva de forma granular los módulos avanzados de tu cuenta. Tus preferencias se guardan únicamente bajo tu UID en Firestore y nunca en almacenamiento local inseguro.',
    optinCard,
    { className: 'hint u-mt-8' }
  );

  const optinStatus = el('p', '', optinCard, {
    id: 'perfil-optin-msg',
    className: 'status-msg',
    role: 'status',
    'aria-live': 'polite',
  });

  const optinDefs = [
    {
      key: 'allowFullSimulators',
      id: 'optin-allowFullSimulators',
      title: 'Simuladores completos sin bloqueo',
      desc: 'Habilita el acceso a los simuladores completos (64 bancos / 3.260 ítems) saliendo del modo promocional de 7 minutos de la portada.',
    },
    {
      key: 'allowProfileCharts',
      id: 'optin-allowProfileCharts',
      title: 'Gráficos de progreso y métricas históricas',
      desc: 'Muestra el anillo de desempeño (progress-ring), evolución por simulacro y brechas de aprendizaje en tu perfil e informes.',
    },
    {
      key: 'allowHvAnalysis',
      id: 'optin-allowHvAnalysis',
      title: 'Carga y análisis de Hoja de Vida (HV)',
      desc: 'Autoriza la lectura local y análisis de tu HV y soportes para diagnóstico VRM, Valoración de Antecedentes y Plan de 12 semanas.',
    },
  ];

  const optinList = el('div', null, optinCard, { className: 'optin-toggle-list' });
  for (const def of optinDefs) {
    const row = el('label', null, optinList, { className: 'switch-row optin-toggle-row' });
    const textWrap = el('span', null, row, { className: 'switch-label-text' });
    el('strong', def.title, textWrap, { className: 'u-block' });
    el('span', def.desc, textWrap, { className: 'hint u-block u-mt-0 u-mb-0' });
    const sw = el('input', null, row, {
      id: def.id,
      type: 'checkbox',
      checked: Boolean(prefs[def.key]),
      dataset: { optinKey: def.key },
    });
    sw.setAttribute('switch', '');
    sw.addEventListener('change', async () => {
      sw.disabled = true;
      setStatus(optinStatus, `Actualizando "${def.title}" en Firestore...`);
      try {
        await api.updateProfilePreferences({ [def.key]: sw.checked });
        setStatus(
          optinStatus,
          `"${def.title}" ${sw.checked ? 'habilitado' : 'desactivado'} correctamente en Firestore.`,
          'ok'
        );
        await redrawPerfil();
      } catch (err) {
        sw.checked = !sw.checked;
        setStatus(optinStatus, err.message || 'No se pudo guardar la preferencia.', 'error');
        sw.disabled = false;
      }
    });
  }

  // 2. Gráficos de Progreso del Perfil (condicional a allowProfileCharts)
  const chartsSection = el('section', null, box, {
    id: 'perfil-charts-section',
    'aria-label': 'Gráficos de progreso del aspirante',
  });
  if (!prefs.allowProfileCharts) {
    renderLockedAttributeCard(chartsSection, {
      id: 'perfil-charts-locked',
      title: 'Gráficos de progreso y métricas del perfil',
      description:
        'Los gráficos de rendimiento, el anillo de desempeño y las métricas históricas permanecen ocultos hasta que habilites este atributo.',
      benefit:
        'Visualiza tu porcentaje promedio, evolución por tema y avance del perfil en tiempo real.',
      attrKey: 'allowProfileCharts',
      onEnabled: redrawPerfil,
    });
  } else {
    const chartsCard = el('article', null, chartsSection, { className: 'card' });
    const cHead = el('div', null, chartsCard, { className: 'widget-head' });
    el('h3', 'Gráficos de progreso y métricas históricas', cHead, { className: 'u-mb-0' });
    el('span', 'Opt-In Activo', cHead, { className: 'status-pill is-ok' });

    const results = await api.listResults().catch(() => []);
    const myResults = results.filter((r) => !r.usuarioId || r.usuarioId === p.uid);
    const avgPct = myResults.length
      ? Math.round(myResults.reduce((acc, r) => acc + (r.total ? (r.puntaje / r.total) * 100 : 0), 0) / myResults.length)
      : 0;
    const completeness = computeProfileCompleteness(p);

    const ringsGrid = el('div', null, chartsCard, { className: 'perfil-rings-grid u-mt-12' });
    ringsGrid.appendChild(
      createProgressRing(avgPct, `Promedio de desempeño en simulacros: ${avgPct}%`, {
        size: '116px',
        thickness: '12px',
        sublabel: `${myResults.length} eval.`,
      })
    );
    ringsGrid.appendChild(
      createProgressRing(completeness, `Completitud de perfil CNSC: ${completeness}%`, {
        size: '116px',
        thickness: '12px',
        sublabel: 'Perfil CNSC',
      })
    );
    if (prefs.hvScorePct > 0) {
      ringsGrid.appendChild(
        createProgressRing(prefs.hvScorePct, `Cumplimiento evaluativo HV: ${prefs.hvScorePct}%`, {
          size: '116px',
          thickness: '12px',
          sublabel: 'HV / VRM',
        })
      );
    }

    if (myResults.length) {
      const recent = myResults.slice(0, 5).reverse();
      chartsCard.appendChild(
        createBarChart({
          orientation: 'horizontal',
          ariaLabel: 'Rendimiento histórico por simulacro en tu perfil',
          items: recent.map((r) => ({
            label: String(r.simulacroTitulo || 'Simulacro CNSC').slice(0, 32),
            value: r.total ? Math.round((r.puntaje / r.total) * 100) : 0,
            display: `${r.puntaje}/${r.total} (${r.total ? Math.round((r.puntaje / r.total) * 100) : 0}%)`,
          })),
        })
      );
    } else {
      el(
        'p',
        'Aún no tienes simulacros evaluados. Presenta un simulacro completo para ver tu curva de evolución y brechas por tema.',
        chartsCard,
        { className: 'hint u-mt-12' }
      );
    }
  }

  // 3. Carga y Análisis de Hoja de Vida (HV) + Plan de 12 semanas (condicional a allowHvAnalysis)
  renderHvAnalyzerSection(box, {
    profile: p,
    prefs,
    onPreferencesChanged: redrawPerfil,
  });

  // 4. Formulario de Datos del Perfil
  const card = el('div', null, box, { className: 'card' });
  el('h3', 'Datos generales del aspirante', card);
  const form = el('form', null, card, { id: 'perfil-form' });

  const fields = [
    ['nombre', 'Nombre completo', 'text', p.nombre, 120],
    ['ciudad', 'Ciudad', 'text', p.ciudad, 80],
    ['cargo', 'Cargo actual o aspirado', 'text', p.cargo, 120],
    ['expAnios', 'Años de experiencia laboral', 'number', p.expAnios ?? 0, null],
    ['intereses', 'Convocatorias o áreas de interés', 'text', p.intereses, 300],
    ['metaConvocatoria', 'Convocatoria objetivo (para alertas y afinidad social)', 'text', p.metaConvocatoria || '', 100],
    ['bioSocial', 'Propósito público en la comunidad (sin datos privados)', 'text', p.bioSocial || '', 200],
  ];

  const refs = {};
  for (const [key, labelTxt, type, val, maxLength] of fields) {
    const f = el('div', null, form, { className: 'field' });
    const id = `perfil-${key}`;
    el('label', labelTxt, f, { for: id });
    refs[key] = el('input', null, f, {
      id,
      name: key,
      type,
      value: val ?? '',
      maxLength: maxLength || undefined,
      min: type === 'number' ? 0 : undefined,
      max: type === 'number' ? 70 : undefined,
    });
  }

  const estField = el('div', null, form, { className: 'field' });
  el('label', 'Nivel de estudios terminado', estField, { for: 'perfil-estudios' });
  const estSelect = el('select', null, estField, { id: 'perfil-estudios', name: 'nivelEstudios' });
  NIVELES_ESTUDIO.forEach((txt, idx) => el('option', txt, estSelect, { value: idx }));
  estSelect.value = String(p.nivelEstudios ?? 0);

  const actValues = Array.isArray(p.autoevaluacion) && p.autoevaluacion.length === 3 ? [...p.autoevaluacion] : [3, 3, 3];
  const actInputs = ACTITUDES.map((titulo, idx) => {
    const f = el('div', null, form, { className: 'field' });
    const id = `perfil-act-${idx}`;
    const head = el('div', null, f, { className: 'range-head' });
    el('label', `${titulo} (1 a 5)`, head, { for: id });
    const out = el('output', `${actValues[idx]}/5`, head, { for: id });
    const range = el('input', null, f, {
      id,
      type: 'range',
      min: 1,
      max: 5,
      value: actValues[idx],
    });
    range.addEventListener('input', () => {
      out.textContent = `${range.value}/5`;
    });
    return range;
  });

  const visRow = el('label', null, form, { className: 'switch-row u-mb-12' });
  el('span', 'Permitir que otros aspirantes vean mi ficha pública (sin correo ni teléfono) en Comunidad', visRow, {
    className: 'switch-label-text',
  });
  const visSw = el('input', null, visRow, {
    id: 'perfil-visible-red',
    type: 'checkbox',
    checked: p.visibleEnRed !== false,
  });
  visSw.setAttribute('switch', '');

  const saveBtn = el('button', 'Guardar perfil', form, { type: 'submit', id: 'perfil-save' });
  const msg = el('p', '', form, { className: 'status-msg', role: 'status', 'aria-live': 'polite' });

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    saveBtn.disabled = true;
    setStatus(msg, 'Guardando cambios y actualizando alertas de postulaciones...');
    try {
      const updated = await api.updateMyProfile({
        nombre: refs.nombre.value,
        ciudad: refs.ciudad.value,
        cargo: refs.cargo.value,
        expAnios: refs.expAnios.value,
        intereses: refs.intereses.value,
        metaConvocatoria: refs.metaConvocatoria.value,
        bioSocial: refs.bioSocial.value,
        visibleEnRed: visSw.checked,
        nivelEstudios: estSelect.value,
        autoevaluacion: actInputs.map((i) => Number(i.value)),
      });
      const liveNews = await api.listNews().catch(() => []);
      const compat = getMatchedPostulations(updated, liveNews).filter((n) => n.match.eligible).length;
      setStatus(
        msg,
        `Perfil actualizado correctamente. Detectamos ${compat} postulación(es) CNSC compatibles con tu perfil.`,
        'ok'
      );
      await refreshNotificationCenter({ announceNewPostulations: true });
    } catch (err) {
      setStatus(msg, err.message || 'No se pudo actualizar el perfil.', 'error');
    } finally {
      saveBtn.disabled = false;
    }
  });

  // Tarjeta de Estado de Cuenta, Mensualidad y Módulos Habilitados (Control de Usuario)
  const ctrlCard = el('article', null, box, { className: 'card' });
  el('h3', 'Estado de accesos y control de mensualidad', ctrlCard);
  const ctrlBadges = el('div', null, ctrlCard, { className: 'badge-row' });
  el('span', p.puedePruebas || p.rol !== 'usuario' ? 'Evaluaciones: Activas' : 'Evaluaciones: Pendiente', ctrlBadges, {
    className: `status-pill ${p.puedePruebas || p.rol !== 'usuario' ? 'is-ok' : 'is-warn'}`,
  });
  el(
    'span',
    p.controlPagosActivo
      ? `Mensualidad: ${p.planMensualidad || 'basico'} (${formatCOP(p.montoMensualidad || 0)} · ${(p.estadoMensualidad || 'al_dia').replace('_', ' ')})`
      : 'Mensualidad: Sin cobro recurrente',
    ctrlBadges,
    { className: `status-pill ${p.controlPagosActivo && p.estadoMensualidad !== 'al_dia' ? 'is-warn' : 'is-info'}` }
  );
  el('span', p.accesoComunidad !== false ? 'Comunidad: Activa' : 'Comunidad: Pausada', ctrlBadges, {
    className: 'widget-badge',
  });
  if (p.notaSeguimiento) {
    el('p', `Nota de mejora continua de tu asesor: ${p.notaSeguimiento}`, ctrlCard, { className: 'coach-alert is-info u-mt-12' });
  }
  enhanceAccessibleSwitches(box);

  // Tarjeta de Seguridad de Cuenta, Privacidad y Eliminación (Google Play Store + Ley 1581)
  const secCard = el('article', null, box, { className: 'card' });
  el('h3', 'Seguridad de la cuenta y privacidad (Ley 1581 / Google Play)', secCard);
  el('p', `Cuenta activa: ${p.email || p.uid} · Rol: ${p.rol}`, secCard, { className: 'hint' });

  const consentState = getAnalyticsConsent() === 'granted' ? 'Activada (con tu permiso)' : 'Desactivada';
  const consentP = el('p', `Medición analítica opcional: ${consentState}`, secCard, { className: 'hint' });
  const secActions = el('div', null, secCard, { className: 'cta-row' });

  const toggleConsentBtn = el(
    'button',
    getAnalyticsConsent() === 'granted' ? 'Desactivar analítica' : 'Permitir analítica',
    secActions,
    { type: 'button', className: 'btn-secondary btn-compact' }
  );
  toggleConsentBtn.addEventListener('click', () => {
    const next = getAnalyticsConsent() === 'granted' ? 'denied' : 'granted';
    setAnalyticsConsent(next);
    consentP.textContent = `Medición analítica opcional: ${next === 'granted' ? 'Activada (con tu permiso)' : 'Desactivada'}`;
    toggleConsentBtn.textContent = next === 'granted' ? 'Desactivar analítica' : 'Permitir analítica';
  });

  if (p.rol !== 'root') {
    const delOpenBtn = el('button', 'Eliminar mi cuenta y datos', secActions, {
      type: 'button',
      id: 'open-delete-account',
      className: 'btn-danger btn-compact',
    });

    const dialog = el('dialog', null, secCard, {
      className: 'app-dialog',
      id: 'delete-account-dialog',
      'aria-labelledby': 'delete-dialog-title',
    });
    enableDialogLightDismiss(dialog);
    el('h3', 'Confirmar eliminación definitiva de cuenta', dialog, { id: 'delete-dialog-title' });
    el(
      'p',
      'Esta acción elimina permanentemente tu perfil, tareas, citas y resultados en Firebase Auth y Firestore. Escribe ELIMINAR para confirmar.',
      dialog,
      { className: 'hint' }
    );
    const delForm = el('form', null, dialog);
    const delField = el('div', null, delForm, { className: 'field' });
    el('label', 'Palabra de confirmación', delField, { for: 'confirm-delete-input' });
    const confirmInput = el('input', null, delField, {
      id: 'confirm-delete-input',
      type: 'text',
      required: true,
      placeholder: 'ELIMINAR',
    });
    const delMsg = el('p', '', delForm, { className: 'status-msg', role: 'status', 'aria-live': 'polite' });
    const dlgBtns = el('div', null, delForm, { className: 'cta-row' });
    const confirmBtn = el('button', 'Eliminar definitivamente', dlgBtns, {
      type: 'submit',
      className: 'btn-danger btn-compact',
    });
    const cancelBtn = el('button', 'Cancelar', dlgBtns, {
      type: 'button',
      className: 'btn-secondary btn-compact',
    });

    delOpenBtn.addEventListener('click', () => {
      confirmInput.value = '';
      setStatus(delMsg, '');
      dialog.showModal();
    });
    cancelBtn.addEventListener('click', () => dialog.close());
    dialog.addEventListener('close', () => {
      confirmInput.value = '';
      setStatus(delMsg, '');
    });
    delForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      if (confirmInput.value.trim().toUpperCase() !== 'ELIMINAR') {
        setStatus(delMsg, 'Debes escribir exactamente ELIMINAR.', 'error');
        return;
      }
      confirmBtn.disabled = true;
      setStatus(delMsg, 'Eliminando cuenta y datos...');
      try {
        await api.deleteAccount('ELIMINAR');
        dialog.close();
        if (typeof onAccountDeleted === 'function') onAccountDeleted();
      } catch (err) {
        setStatus(delMsg, err.message || 'No se pudo eliminar la cuenta.', 'error');
      } finally {
        confirmBtn.disabled = false;
      }
    });
  }
}

export function renderEncajeView() {
  const box = $('d-encaje');
  if (!box || !api.profile) return;
  clear(box);

  const p = api.profile;
  const controlsCard = el('div', null, box, { className: 'card' });
  const resultsBox = el('div', null, box);

  const renderBars = () => {
    clear(resultsBox);
    const sum = encajePesos.reduce((a, b) => a + b, 0);
    const est = Number(p.nivelEstudios || 0);
    const exp = Number(p.expAnios || 0);
    const act = Array.isArray(p.autoevaluacion) ? p.autoevaluacion : [3, 3, 3];
    const actNorm = act.reduce((a, v) => a + (Number(v) || 3), 0) / 15;

    const perfiles = [
      ['Profesional Universitario (DIAN / ESE / Territorial)', 3, 2],
      ['Técnico Administrativo / Operativo / TIC', 2, 1],
      ['Nivel Asistencial sin Experiencia (ej. CVC Cód. 4178)', 1, 0],
    ];
    for (const [nombre, reqEst, reqExp] of perfiles) {
      const vec = [
        est >= reqEst ? 1 : 0,
        reqExp ? Math.max(0, Math.min(1, exp / reqExp)) : 1,
        actNorm,
      ];
      const pct = sum ? Math.round((vec.reduce((a, v, i) => a + v * encajePesos[i], 0) / sum) * 100) : 0;
      const card = el('article', null, resultsBox, { className: 'card' });
      const head = el('div', null, card, { className: 'widget-head' });
      el('b', nombre, head);
      el('span', `${pct} %`, head, { className: 'widget-badge' });
      el('progress', `${pct}%`, card, { max: 100, value: pct, 'aria-label': `Encaje ${nombre}` });
      if (!vec[0]) {
        el('small', 'Revisa el requisito mínimo de estudios en tu perfil.', card);
      }
    }
  };

  ['Peso de estudios', 'Peso de experiencia', 'Peso actitudinal'].forEach((labelTxt, idx) => {
    const f = el('div', null, controlsCard, { className: 'field' });
    const id = `encaje-peso-${idx}`;
    const head = el('div', null, f, { className: 'range-head' });
    el('label', labelTxt, head, { for: id });
    const out = el('output', `${encajePesos[idx]} %`, head, { for: id });
    const range = el('input', null, f, { id, type: 'range', min: 0, max: 100, value: encajePesos[idx] });
    range.addEventListener('input', () => {
      encajePesos[idx] = Number(range.value);
      out.textContent = `${encajePesos[idx]} %`;
      renderBars();
    });
  });

  el('small', 'Simulador orientador basado en tu perfil real. No reemplaza la verificación oficial OPEC de la CNSC.', box);
  renderBars();

  // Mapa Vectorial 3D interactivo CNSC dentro de la experiencia del aspirante
  destroyEmbeddingProjectors('encaje-projector');
  const projWrap = el('article', null, box, { className: 'card exec-projector-card u-mt-16' });
  const projHost = el('div', null, projWrap, { id: 'encaje-embedding-host' });
  mountEmbeddingProjector(projHost, {
    id: 'encaje-projector',
    canvasId: 'encaje-embedding-canvas',
    title: 'Proyector 3D de Competencias y Normativa CNSC',
    subtitle: 'Explora en 3D (PCA / t-SNE / UMAP) la cercanía entre tu perfil, las leyes clave y las convocatorias CNSC.',
    liveUsers: [api.profile],
    onNavigate: (view) => {
      if (view) location.hash = `#${view}`;
    },
  });
}

export async function renderPruebasView() {
  const box = $('quiz-box');
  if (!box || !api.profile) return;
  clear(box);

  const prefs = api.getProfilePreferences();
  if (!prefs.allowFullSimulators) {
    renderLockedAttributeCard(box, {
      id: 'pruebas-optin-locked',
      title: 'Simuladores completos sin bloqueo',
      description:
        'Tu cuenta se encuentra en modo protegido (prueba promocional de 7 minutos en portada). Habilita este atributo de tu perfil para acceder al portal de pruebas y a los 64 bancos completos (3.260 ítems) evaluados en servidor.',
      benefit:
        'Entrenamiento completo sin límite promocional de 7 minutos, calificación Zero-Trust y registro histórico en Informes.',
      attrKey: 'allowFullSimulators',
      onEnabled: () => renderPruebasView(),
    });
    return;
  }

  const canTake = api.profile.rol === 'root' || api.profile.rol === 'admin' || Boolean(api.profile.puedePruebas);
  if (!canTake) {
    const card = el('div', null, box, { className: 'card' });
    el('p', 'Aún no tienes habilitado el permiso para presentar pruebas.', card);
    el('p', 'Solicita la activación al administrador de Tú Asesor por WhatsApp.', card, { className: 'hint' });
    return;
  }

  el('p', 'Cargando preguntas desde el servidor...', box, { className: 'hint' });
  const preguntas = await api.listQuestions();
  clear(box);

  const banner = el('article', null, box, { className: 'card' });
  const bHead = el('div', null, banner, { className: 'widget-head' });
  el('b', 'Banco ampliado: 64 simulacros (3.260 preguntas TRI) y 6 cursos', bHead);
  el('span', 'Material Concursos', bHead, { className: 'widget-badge' });
  el(
    'p',
    'Además del examen rápido de diagnóstico abajo, puedes presentar simulacros completos por Ley, Nivel (Asistencial/Técnico/Profesional), Comportamental/PJS y Convocatoria (DIAN, SENA, Fiscalía, PGN, Docente, ESE) con retroalimentación normativa.',
    banner,
    { className: 'hint' }
  );
  el('a', 'Abrir Centro de Entrenamiento →', banner, { href: '#entrenamiento', className: 'btn btn-compact' });

  if (!preguntas.length) {
    const card = el('div', null, box, { className: 'card' });
    el('p', 'Todavía no hay preguntas activas publicadas en el examen rápido base.', card);
    return;
  }

  const form = el('form', null, box, { id: 'quiz-form' });
  preguntas.forEach((q, idx) => {
    const fs = el('fieldset', null, form, { className: 'card' });
    el('legend', `${idx + 1}. ${q.enunciado}`, fs, { className: 'quiz-legend' });
    (q.opciones || []).forEach((opt, optIdx) => {
      const label = el('label', null, fs, { className: 'field-inline' });
      el('input', null, label, {
        type: 'radio',
        name: `q_${q.id}`,
        value: String(optIdx),
        required: true,
      });
      el('span', opt, label);
    });
  });

  const submitBtn = el('button', 'Enviar respuestas para calificación segura', form, {
    type: 'submit',
    id: 'quiz-submit',
  });
  const msg = el('p', '', form, {
    id: 'quiz-msg',
    className: 'status-msg',
    role: 'status',
    'aria-live': 'polite',
  });

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const respuestas = [];
    for (const q of preguntas) {
      const checked = form.querySelector(`input[name="q_${q.id}"]:checked`);
      if (!checked) {
        setStatus(msg, 'Responde todas las preguntas antes de enviar.', 'error');
        return;
      }
      respuestas.push({ preguntaId: q.id, seleccion: Number(checked.value) });
    }
    submitBtn.disabled = true;
    setStatus(msg, 'Calificando en servidor (claves protegidas)...');
    try {
      const res = await api.submitQuiz(respuestas);
      setStatus(
        msg,
        `Resultado verificado: ${res.puntaje} de ${res.total} (${res.porcentaje} %). Guardado en Informes.`,
        'ok'
      );
    } catch (err) {
      setStatus(msg, err.message || 'No se pudo calificar la prueba.', 'error');
    } finally {
      submitBtn.disabled = false;
    }
  });
}

export async function renderAgendaView() {
  const listBox = $('citas-list');
  const form = $('agenda-form');
  const msg = $('agenda-msg');
  if (!listBox || !form || !api.profile) return;

  const paintList = async () => {
    clear(listBox);
    const citas = await api.listAppointments();
    if (!citas.length) {
      el('p', 'No hay actividades programadas aún.', listBox, { className: 'hint' });
      return;
    }
    for (const c of citas) {
      const row = el('article', null, listBox, { className: 'card' });
      const head = el('div', null, row, { className: 'widget-head' });
      el('b', `${c.tipo} · ${c.usuarioNombre || ''}`, head);
      el('span', c.estado === 'cancelada' ? 'Cancelada' : 'Programada', head, { className: 'widget-badge' });
      el('p', formatDateCO(c.inicio), row, { className: 'hint' });
      if (c.notas) el('p', c.notas, row);
      const actions = el('div', null, row, { className: 'cta-row' });
      if (c.estado !== 'cancelada') {
        el('a', 'Añadir a Google Calendar', actions, {
          className: 'btn btn-secondary btn-compact',
          target: '_blank',
          rel: 'noopener noreferrer',
          href: buildGoogleCalendarUrl(c.tipo, c.inicio),
        });
        const cancelBtn = el('button', 'Cancelar cita', actions, {
          type: 'button',
          className: 'btn-secondary btn-compact',
        });
        cancelBtn.addEventListener('click', async () => {
          cancelBtn.disabled = true;
          await api.cancelAppointment(c.id);
          await paintList();
        });
      }
    }
  };

  if (!form.dataset.bound) {
    form.dataset.bound = '1';
    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      const tipo = $('agenda-tipo').value;
      const cuando = $('agenda-cuando').value;
      const notas = $('agenda-notas').value;
      const valid = validateAppointmentInput(tipo, cuando);
      if (!valid.ok) {
        // FIX P2: Muestra error en #agenda-msg SIN borrar nunca #citas-list
        setStatus(msg, valid.error, 'error');
        return;
      }
      const btn = $('agenda-submit');
      btn.disabled = true;
      setStatus(msg, 'Guardando cita...');
      try {
        await api.createAppointment(tipo, valid.date, notas);
        $('agenda-cuando').value = '';
        $('agenda-notas').value = '';
        setStatus(msg, 'Actividad programada correctamente.', 'ok');
        await paintList();
      } catch (err) {
        setStatus(msg, err.message || 'No se pudo programar la actividad.', 'error');
      } finally {
        btn.disabled = false;
      }
    });
  }

  await paintList();
}

export async function renderInformesView() {
  const box = $('rep-box');
  if (!box || !api.profile) return;
  clear(box);
  el('p', 'Cargando evaluaciones analizadas e informes por usuario...', box, { className: 'hint' });

  const isAdmin = api.profile.rol === 'root' || api.profile.rol === 'admin';
  const [results, tasks, appointments, payments, users, advisorEvals] = await Promise.all([
    api.listResults(),
    api.listTasks(),
    api.listAppointments(),
    api.listPayments(),
    isAdmin ? api.listAdminUsers() : Promise.resolve([api.profile]),
    api.listAdvisorEvaluations(api.profile.uid).catch(() => []),
  ]);

  clear(box);

  if (!isAdmin && advisorEvals.length) {
    renderLatestAdvisorEvalCard(box, advisorEvals);
  }

  const avgNum = results.length
    ? Math.round(results.reduce((acc, r) => acc + (r.total ? (r.puntaje / r.total) * 100 : 0), 0) / results.length)
    : 0;
  const bestPct = results.length
    ? Math.max(...results.map((r) => (r.total ? Math.round((r.puntaje / r.total) * 100) : 0)))
    : 0;
  const competitiveCount = results.filter((r) => r.total && (r.puntaje / r.total) * 100 >= 70).length;

  // 1. KPIs estadísticos superiores con Sparklines
  const kpiGrid = el('div', null, box, { className: 'exec-kpi-grid' });
  const cardsData = [
    {
      prestige: true,
      label: 'Evaluaciones Analizadas',
      value: String(results.length),
      delta: `${competitiveCount} en nivel competitivo (≥70%)`,
      trend: results.length >= 2 ? results.slice(0, 6).reverse().map((r, i) => i + 1) : [1, 2, 2, 3, Math.max(1, results.length)],
      stroke: '#f0b94a',
    },
    {
      prestige: false,
      label: 'Promedio General',
      value: `${avgNum} %`,
      delta: `Mejor puntaje: ${bestPct} %`,
      trend: results.length >= 2
        ? results.slice(0, 6).reverse().map((r) => (r.total ? Math.round((r.puntaje / r.total) * 100) : 0))
        : [52, 58, 63, avgNum || 67],
      stroke: '#3ee08f',
    },
    {
      prestige: false,
      label: isAdmin ? 'Cantidad de Clientes' : 'Avance del Perfil',
      value: isAdmin ? String(users.length) : `${computeProfileCompleteness(api.profile)} %`,
      delta: isAdmin ? `${appointments.length} sesiones registradas` : `${tasks.filter((t) => t.completada).length}/${tasks.length} tareas completadas`,
      trend: [2, 3, 4, 5, Math.max(2, isAdmin ? users.length : Math.round(computeProfileCompleteness(api.profile) / 15))],
      stroke: '#38bdf8',
    },
    {
      prestige: false,
      label: 'Órdenes / Pagos Registrados',
      value: String(payments.length),
      delta: `${payments.filter((p) => p.estado === 'aprobado').length} aprobados Mercado Pago`,
      trend: [1, 2, 2, 3, Math.max(1, payments.length)],
      stroke: '#a78bfa',
    },
  ];

  for (const k of cardsData) {
    const card = el('article', null, kpiGrid, {
      className: `exec-kpi-card${k.prestige ? ' is-prestige' : ''}`,
    });
    el('span', k.label, card, { className: 'exec-kpi-label' });
    const row = el('div', null, card, { className: 'exec-kpi-main' });
    const left = el('div', null, row);
    el('strong', k.value, left, { className: 'exec-kpi-val' });
    el('span', k.delta, left, { className: 'exec-kpi-delta is-up' });
    row.appendChild(createSparklineSvg(k.trend, { stroke: k.stroke, width: 82, height: 32, ariaLabel: k.label }));
  }

  // 2. Gráficos de evolución y rendimiento por simulacro (condicional a allowProfileCharts)
  const prefs = api.getProfilePreferences();
  if (!prefs.allowProfileCharts) {
    renderLockedAttributeCard(box, {
      id: 'informes-charts-locked',
      title: 'Gráficos de evolución y rendimiento por simulacro',
      description:
        'Has mantenido ocultos los gráficos avanzados del perfil e informes. Habilita este atributo para visualizar curvas de evolución, desempeño por tema y brechas N3–N6.',
      benefit: 'Diagnóstico visual inmediato de tu progreso entre simulacros.',
      attrKey: 'allowProfileCharts',
      onEnabled: () => renderInformesView(),
    });
  } else if (results.length) {
    const chartsRow = el('div', null, box, { className: 'exec-analytics-grid' });
    const evoCard = el('article', null, chartsRow, { className: 'card' });
    el('h3', 'Evolución de Evaluaciones Analizadas', evoCard);
    const ordered = [...results].slice(0, 8).reverse();
    const chartLabels = ordered.map((r, i) => formatShortDateCO(r.creadoEn) || `Eval ${i + 1}`);
    const chartVals = ordered.map((r) => (r.total ? Math.round((r.puntaje / r.total) * 100) : 0));
    evoCard.appendChild(
      createAreaMultiChart({
        labels: chartLabels.length >= 2 ? chartLabels : ['Inicio', ...chartLabels],
        series: [
          {
            name: 'Puntaje (%)',
            values: chartVals.length >= 2 ? chartVals : [0, ...chartVals],
            color: '#f0b94a',
            format: (v) => `${v}%`,
          },
        ],
        height: 205,
        ariaLabel: 'Curva de evolución de evaluaciones',
      })
    );

    const bySimCard = el('article', null, chartsRow, { className: 'card' });
    el('h3', 'Desempeño por Simulacro', bySimCard);
    const barItems = ordered.slice(-5).map((r) => ({
      label: String(r.simulacroTitulo || 'Simulacro CNSC Base').slice(0, 32),
      value: r.total ? Math.round((r.puntaje / r.total) * 100) : 0,
      display: `${r.puntaje}/${r.total} (${r.total ? Math.round((r.puntaje / r.total) * 100) : 0}%)`,
    }));
    bySimCard.appendChild(
      createBarChart({
        orientation: 'horizontal',
        items: barItems,
        ariaLabel: 'Rendimiento por simulacro',
      })
    );
  }

  // 2.5 Análisis Previo de Mejora Continua (PDCA) por usuario
  const myHabit = await api.getHabitConfig().catch(() => null);
  const pdca = buildContinuousImprovementAnalysis({
    profile: api.profile,
    results,
    tasks,
    appointments,
    payments,
    habit: myHabit,
  });
  const pdcaCard = el('article', null, box, { className: 'card', id: 'informes-mejora-continua' });
  const pdcaHead = el('div', null, pdcaCard, { className: 'widget-head' });
  el('h3', 'Análisis Previo y Mejora Continua (Ciclo PDCA)', pdcaHead, { className: 'u-mb-0' });
  el('span', `Índice de madurez: ${pdca.maturityIndex}/100`, pdcaHead, { className: `status-pill is-${pdca.trendTone}` });
  el('p', `${pdca.trendLabel} · Línea base: ${pdca.baselinePct} % → Actual: ${pdca.latestPct} %`, pdcaCard, {
    className: 'hint u-mt-8',
  });
  const pdcaGrid = el('div', null, pdcaCard, { className: 'pdca-grid' });
  for (const s of pdca.pdca) {
    const tile = el('div', null, pdcaGrid, { className: `pdca-step is-${s.status}` });
    el('strong', s.step, tile);
    el('p', s.detail, tile, { className: 'hint u-mt-0 u-mb-0' });
  }

  // 3. Módulo de Informe Individual por Usuario
  const perUserCard = el('article', null, box, { className: 'card', id: 'informes-por-usuario' });
  const puHead = el('div', null, perUserCard, { className: 'widget-head' });
  el('h3', isAdmin ? 'Informe Individual por Usuario / Cliente' : 'Tu Informe Personalizado Integral', puHead, {
    className: 'u-mb-0',
  });
  const printMine = el('button', 'Imprimir informe', puHead, {
    type: 'button',
    className: 'btn-secondary btn-compact',
  });
  printMine.addEventListener('click', () => window.print());

  if (isAdmin) {
    const uWrap = el('div', null, perUserCard, { className: 'table-wrapper u-mt-12', tabIndex: 0 });
    const uTable = el('table', null, uWrap);
    el('caption', 'Resumen estadístico e informe individual por cliente', uTable);
    const uThead = el('thead', null, uTable);
    const uHr = el('tr', null, uThead);
    ['Cliente', 'Rol', 'Evaluaciones', 'Promedio', 'Pagos', 'Informe'].forEach((c) => el('th', c, uHr, { scope: 'col' }));
    const uBody = el('tbody', null, uTable);

    for (const u of users) {
      const uRes = results.filter((r) => r.usuarioId === u.uid);
      const uPay = payments.filter((p) => p.usuarioId === u.uid);
      const uAvg = uRes.length
        ? Math.round(uRes.reduce((a, r) => a + (r.total ? (r.puntaje / r.total) * 100 : 0), 0) / uRes.length)
        : 0;
      const tr = el('tr', null, uBody);
      el('td', u.nombre || u.email || u.uid, tr, { dataset: { label: 'Cliente' } });
      el('td', (u.rol || 'usuario').toUpperCase(), tr, { dataset: { label: 'Rol' } });
      el('td', String(uRes.length), tr, { dataset: { label: 'Evaluaciones' }, className: 'num-cell' });
      el('td', uRes.length ? `${uAvg} %` : 'Sin pruebas', tr, { dataset: { label: 'Promedio' }, className: 'num-cell' });
      el('td', String(uPay.length), tr, { dataset: { label: 'Pagos' }, className: 'num-cell' });
      const actTd = el('td', null, tr, { dataset: { label: 'Informe' } });
      const btn = el('button', 'Ver informe', actTd, {
        type: 'button',
        className: 'btn-compact',
        dataset: { openUserReport: u.uid },
      });
      btn.addEventListener('click', () => {
        openUserReportDialog({ user: u, results, appointments, payments });
      });
    }
  } else {
    const personalWrap = el('div', null, perUserCard, { className: 'user-report-hero u-mt-12' });
    personalWrap.appendChild(
      createProgressRing(avgNum, 'Tu promedio en evaluaciones CNSC', {
        size: '112px',
        thickness: '12px',
        sublabel: `${results.length} eval.`,
      })
    );
    const infoCol = el('div', null, personalWrap);
    el('strong', `${api.profile.nombre || api.profile.email} · ${api.profile.cargo || 'Aspirante CNSC'}`, infoCol);
    el(
      'p',
      `Perfil completado: ${computeProfileCompleteness(api.profile)} % · Tareas completadas: ${
        tasks.filter((t) => t.completada).length
      }/${tasks.length} · Evaluaciones analizadas: ${results.length}.`,
      infoCol,
      { className: 'hint u-mt-8' }
    );
    const openFullBtn = el('button', 'Abrir ficha completa del informe', infoCol, {
      type: 'button',
      className: 'btn-compact u-mt-8',
    });
    openFullBtn.addEventListener('click', () => {
      openUserReportDialog({ user: api.profile, results, appointments, payments });
    });
  }

  // 4. Tabla Semántica Completa de Evaluaciones Analizadas (preservando selectores E2E)
  if (!results.length) {
    const empty = el('div', null, box, { className: 'card' });
    el('p', 'Aún no hay resultados registrados. Presenta una prueba en el portal o Centro de Entrenamiento para ver tu historial analizado.', empty);
  } else {
    const card = el('article', null, box, { className: 'card' });
    const wrap = el('div', null, card, {
      className: 'table-wrapper',
      tabIndex: 0,
      role: 'region',
      'aria-labelledby': 'rep-table-caption',
    });
    const table = el('table', null, wrap);
    el('caption', 'Historial de simulacros evaluados en servidor', table, { id: 'rep-table-caption' });

    const thead = el('thead', null, table);
    const headRow = el('tr', null, thead);
    for (const col of ['Aspirante', 'Simulacro', 'Puntaje', 'Porcentaje', 'Fecha']) {
      el('th', col, headRow, { scope: 'col' });
    }

    const tbody = el('tbody', null, table);
    for (const r of results) {
      const tr = el('tr', null, tbody);
      const pct = r.total ? `${Math.round((r.puntaje / r.total) * 100)} %` : '0 %';
      const cells = [
        ['Aspirante', r.usuarioNombre || r.usuarioId],
        ['Simulacro', r.simulacroTitulo || 'Simulacro CNSC Base'],
        ['Puntaje', `${r.puntaje}/${r.total}`],
        ['Porcentaje', pct],
        ['Fecha', formatShortDateCO(r.creadoEn)],
      ];
      for (const [label, val] of cells) {
        el('td', val, tr, { dataset: { label } });
      }
    }

    const avg = (
      results.reduce((acc, r) => acc + (r.total ? (r.puntaje / r.total) * 100 : 0), 0) / results.length
    ).toFixed(1);
    el('p', `Promedio general: ${avg} % (${results.length} pruebas analizadas)`, card, { className: 'u-mt-12 u-bold' });

    const csvBtn = el('button', 'Copiar CSV seguro', card, { type: 'button', id: 'csv-export-btn', className: 'btn-compact' });
    csvBtn.addEventListener('click', async () => {
      const lines = [
        'usuario_id,aspirante,simulacro,puntaje,total,fecha',
        ...results.map((r) =>
          [
            escapeCsvCell(r.usuarioId),
            escapeCsvCell(r.usuarioNombre || ''),
            escapeCsvCell(r.simulacroTitulo || 'Simulacro CNSC Base'),
            r.puntaje,
            r.total,
            escapeCsvCell(formatShortDateCO(r.creadoEn)),
          ].join(',')
        ),
      ].join('\n');
      try {
        await navigator.clipboard.writeText(lines);
        csvBtn.textContent = 'CSV copiado';
      } catch {
        csvBtn.textContent = 'No se pudo copiar';
      }
    });
  }
}

export async function renderNoticiasView() {
  const box = $('d-noticias');
  if (!box) return;
  clear(box);

  const isAdmin = api.profile?.rol === 'root' || api.profile?.rol === 'admin';
  const liveNews = await api.listNews().catch(() => []);
  const matchedAll = getMatchedPostulations(api.profile || {}, [...liveNews, ...NOTICIAS_CURADAS]);
  const eligibleCount = matchedAll.filter((n) => n.match.eligible).length;

  // Cabecera de Emparejamiento Personalizado por Perfil
  const summaryCard = el('article', null, box, { className: 'card news-match-banner' });
  const sHead = el('div', null, summaryCard, { className: 'widget-head' });
  const sLeft = el('div', null, sHead);
  el('span', 'Radar de Postulaciones Personalizado por Perfil', sLeft, { className: 'card-tag' });
  el('h3', `${eligibleCount} postulación(es) compatibles con tu perfil hoy`, sLeft, { className: 'u-mt-8 u-mb-0' });
  el(
    'p',
    `Calculado según tu perfil actual: ${NIVELES_LABEL[Number(api.profile?.nivelEstudios) || 0]} · ${
      api.profile?.expAnios ?? 0
    } año(s) de experiencia · ${api.profile?.ciudad || 'Colombia'}. Al actualizar tu perfil o publicarse nuevas convocatorias, recibirás alerta automática.`,
    summaryCard,
    { className: 'hint' }
  );
  const sActions = el('div', null, summaryCard, { className: 'cta-row' });
  el('a', 'Afinar mi perfil CNSC', sActions, { href: '#perfil', className: 'btn btn-secondary btn-compact' });
  el('a', 'Programar alertas diarias', sActions, { href: '#habitos', className: 'btn btn-compact' });

  const statusMsg = el('p', '', box, { className: 'status-msg', role: 'status', 'aria-live': 'polite' });

  if (isAdmin) {
    const pubCard = el('article', null, box, { className: 'card' });
    el('h3', 'Publicar nueva postulación o noticia CNSC (notifica perfiles compatibles)', pubCard);
    const form = el('form', null, pubCard, { id: 'news-publish-form' });
    const grid = el('div', null, form, { className: 'filter-bar' });

    const tF = el('div', null, grid, { className: 'field' });
    el('label', 'Título oficial de la postulación', tF, { for: 'news-titulo' });
    const tIn = el('input', null, tF, {
      id: 'news-titulo',
      type: 'text',
      required: true,
      maxLength: 200,
      placeholder: 'Ej. Apertura inscripciones DIAN / Territorial',
    });

    const eF = el('div', null, grid, { className: 'field' });
    el('label', 'Entidad', eF, { for: 'news-entidad' });
    const eIn = el('input', null, eF, {
      id: 'news-entidad',
      type: 'text',
      maxLength: 120,
      value: 'CNSC · Territorial',
    });

    const fF = el('div', null, grid, { className: 'field' });
    el('label', 'Fuente', fF, { for: 'news-fuente' });
    const fIn = el('input', null, fF, { id: 'news-fuente', type: 'text', required: true, maxLength: 80, value: 'CNSC Oficial' });

    const uF = el('div', null, grid, { className: 'field' });
    el('label', 'URL oficial (https://)', uF, { for: 'news-url' });
    const uIn = el('input', null, uF, {
      id: 'news-url',
      type: 'url',
      required: true,
      maxLength: 1000,
      placeholder: 'https://www.cnsc.gov.co/...',
    });

    const nF = el('div', null, grid, { className: 'field' });
    el('label', 'Nivel mínimo requerido', nF, { for: 'news-nivel' });
    const nSel = el('select', null, nF, { id: 'news-nivel' });
    NIVELES_LABEL.forEach((lbl, idx) => el('option', lbl, nSel, { value: String(idx) }));

    const expF = el('div', null, grid, { className: 'field' });
    el('label', 'Experiencia mínima (años)', expF, { for: 'news-exp' });
    const expIn = el('input', null, expF, { id: 'news-exp', type: 'number', min: 0, max: 20, value: 0 });

    const vacF = el('div', null, grid, { className: 'field' });
    el('label', 'Vacantes aprox.', vacF, { for: 'news-vacantes' });
    const vacIn = el('input', null, vacF, { id: 'news-vacantes', type: 'number', min: 0, max: 100000, value: 250 });

    const tagF = el('div', null, grid, { className: 'field' });
    el('label', 'Etiquetas de afinidad (ciudad, sector)', tagF, { for: 'news-etiquetas' });
    const tagIn = el('input', null, tagF, {
      id: 'news-etiquetas',
      type: 'text',
      maxLength: 200,
      placeholder: 'asistencial, cali, bogota, sin experiencia',
    });

    const msg = el('p', '', form, { className: 'status-msg', role: 'status', 'aria-live': 'polite' });
    const btn = el('button', 'Publicar postulación y notificar', form, { type: 'submit', className: 'btn-compact' });
    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      btn.disabled = true;
      try {
        await api.createNews({
          titulo: tIn.value,
          entidad: eIn.value,
          fuente: fIn.value,
          url: uIn.value,
          nivelMinimo: Number(nSel.value) || 0,
          expMinima: Number(expIn.value) || 0,
          vacantes: Number(vacIn.value) || 0,
          etiquetas: tagIn.value,
        });
        await refreshNotificationCenter({ announceNewPostulations: true });
        await renderNoticiasView();
      } catch (err) {
        setStatus(msg, err.message || 'No se pudo publicar la postulación.', 'error');
        btn.disabled = false;
      }
    });
  }

  // Filtros rápidos de postulaciones
  const filterWrap = el('div', null, box, { className: 'conv-pill-strip', role: 'group', 'aria-label': 'Filtrar postulaciones' });
  let currentFilter = 'compatibles';
  const listHost = el('div', null, box);

  const filterBtns = [];
  const paintNewsList = () => {
    clear(listHost);
    const items = matchedAll.filter((n) => {
      if (currentFilter === 'compatibles') return n.match.eligible;
      if (currentFilter === 'sin_exp') return Number(n.expMinima || 0) === 0;
      return true;
    });

    if (!items.length) {
      el('p', 'No hay postulaciones bajo este filtro. Prueba "Todas" o completa tu perfil.', listHost, { className: 'hint' });
      return;
    }

    for (const n of items) {
      const card = el('article', null, listHost, {
        className: `card news-postulation-card${n.match.eligible ? ' is-eligible' : ''}`,
      });
      const head = el('div', null, card, { className: 'widget-head' });
      const badges = el('div', null, head, { className: 'badge-row' });
      el(
        'span',
        n.match.eligible ? `✓ Aplica a tu perfil (${n.match.score}% match)` : `Requisitos superiores (${n.match.score}%)`,
        badges,
        { className: `status-pill ${n.match.eligible ? 'is-ok' : 'is-warn'}` }
      );
      if (n.entidad) el('span', n.entidad, badges, { className: 'widget-badge' });
      if (n.vacantes) el('span', `${Number(n.vacantes).toLocaleString('es-CO')} vacantes`, badges, { className: 'widget-badge' });
      if (n.cierreInscripcion) el('span', `Cierre: ${n.cierreInscripcion}`, badges, { className: 'widget-badge' });

      el('a', n.titulo, card, {
        href: n.url,
        target: '_blank',
        rel: 'noopener noreferrer',
        className: 'news-title-link u-mt-8',
      });
      if (n.resumen) el('p', n.resumen, card, { className: 'hint u-mt-8 u-mb-8' });

      const reasonsText = n.match.eligible
        ? n.match.reasons.join(' · ')
        : [...n.match.missing, ...n.match.reasons].join(' · ');
      el('div', `Fuente: ${n.fuente} · ${reasonsText}`, card, { className: 'hint u-mt-0' });

      const actions = el('div', null, card, { className: 'cta-row u-mt-8' });
      el('a', 'Abrir convocatoria oficial ↗', actions, {
        href: n.url,
        target: '_blank',
        rel: 'noopener noreferrer',
        className: 'btn btn-secondary btn-compact',
      });
      const addPlanBtn = el('button', '+ Agregar a mi Plan de Estudio', actions, {
        type: 'button',
        className: 'btn-compact',
        dataset: { trackPostulation: n.id },
      });
      addPlanBtn.addEventListener('click', async () => {
        addPlanBtn.disabled = true;
        try {
          await api.createTask(`Postulación CNSC: ${String(n.titulo).slice(0, 140)}`, 'alta');
          addPlanBtn.textContent = 'En tu Plan de Estudio ✓';
          showToastNotification({
            title: 'Postulación agregada a tu Plan',
            body: `Guardamos "${String(n.entidad || n.titulo).slice(0, 80)}" en tus tareas prioritarias.`,
            tone: 'ok',
            actionHref: '#mio',
            actionLabel: 'Ir a Mi Panel',
          });
          setStatus(statusMsg, 'Convocatoria añadida a tu Plan de Estudio en Mi Panel.', 'ok');
        } catch (err) {
          setStatus(statusMsg, err.message || 'No se pudo agregar a tareas.', 'error');
          addPlanBtn.disabled = false;
        }
      });
    }
  };

  [
    ['compatibles', `Donde puedo aplicar (${eligibleCount})`],
    ['todas', `Todas las noticias (${matchedAll.length})`],
    ['sin_exp', 'Sin experiencia (0 años)'],
  ].forEach(([key, lbl]) => {
    const b = el('button', lbl, filterWrap, {
      type: 'button',
      className: `proj-pill${key === currentFilter ? ' is-active' : ''}`,
    });
    b.addEventListener('click', () => {
      currentFilter = key;
      filterBtns.forEach((n) => n.classList.toggle('is-active', n === b));
      paintNewsList();
    });
    filterBtns.push(b);
  });
  paintNewsList();

  el(
    'p',
    'Radar inteligente de postulaciones CNSC/SIMO. Confirma siempre acuerdos, vacantes OPEC y cronogramas oficiales en cnsc.gov.co.',
    box,
    { className: 'hint' }
  );
}

export async function renderAdminView() {
  const box = $('admin-box');
  if (!box || !api.profile) return;
  clear(box);

  const isAdmin = api.profile.rol === 'root' || api.profile.rol === 'admin';
  if (!isAdmin) {
    el('p', 'Acceso restringido al equipo administrador.', box, { className: 'status-msg is-error' });
    return;
  }

  await renderExecutiveAdminCenter(box);
}
