/**
 * Programador de Alertas, Hábitos estilo Duolingo y Centro de Notificaciones (#habitos + #notif-popover).
 * Cumple modern-web-guidance:
 *  - switch: <input type="checkbox" switch> con mejora progresiva role="switch"
 *  - viewport-aware-dropdowns: popover="auto" + position-area lógico con @supports (sin role="menu"/aria-haspopup)
 *  - persistent-toast-notifications: toasts popover="manual" + ariaNotify / live region + cierre explícito
 *  - 100 % createElement / textContent (CERO innerHTML), cero PII en localStorage.
 */
import { CFG } from '../../config.js';
import { $, clear, el, setStatus } from '../core/dom.js';
import { enhanceAccessibleSwitches, showToastNotification } from '../core/formA11y.js';
import { api } from '../services/api.js';
import { getMatchedPostulations } from './postulationsEngine.js';

export const DEFAULT_HABIT_CONFIG = {
  activo: true,
  horaRecordatorio: '08:00',
  diasSemana: 'L,M,X,J,V,S',
  intensidad: 'constante',
  canalNoticias: true,
  canalMotivacion: true,
  canalPodcast: true,
  canalMensualidad: true,
  rachaDias: 3,
  xpMerito: 120,
  metaDiariaMin: 15,
  ultimoCheckin: '',
  notificacionesLeidas: '',
};

const MOTIVATIONAL_NUDGES = [
  {
    title: 'Tu racha de mérito te espera',
    body: 'Solo 7 minutos hoy en un simulacro CNSC te mantienen adelante del 72 % de los aspirantes. ¡No pierdas el ritmo!',
    ctaLabel: 'Ir a simulacros',
    ctaHref: '#entrenamiento',
  },
  {
    title: 'Pequeños pasos, grandes nombramientos',
    body: 'En listas de elegibles, entre 0,5 y 4,5 puntos definen el nombramiento directo. Practica 10 preguntas hoy y suma +25 XP.',
    ctaLabel: 'Practicar ahora',
    ctaHref: '#entrenamiento',
  },
  {
    title: 'Recordatorio amable de constancia',
    body: 'Estudiar 15 minutos diarios supera a estudiar 5 horas el día antes del examen. Tu futuro cargo público se construye hoy.',
    ctaLabel: 'Ver mi panel',
    ctaHref: '#mio',
  },
  {
    title: '¡Estás más cerca de tu meta OPEC!',
    body: 'Revisa una norma clave (Ley 909 o CPACA) y celebra tu avance con tu círculo de estudio en la comunidad.',
    ctaLabel: 'Abrir comunidad',
    ctaHref: '#red-social',
  },
];

const PODCAST_NUDGES = [
  {
    title: 'Pódcast · Hablemos de Mérito (Spotify)',
    body: 'Escucha 10 minutos mientras te desplazas: cómo evitar inadmisiones en VRM y blindar tus certificados SIMO.',
    ctaLabel: 'Escuchar en Spotify',
    ctaHref: CFG.social.spotifyPodcastUrl,
  },
  {
    title: 'Cápsula auditiva recomendada',
    body: 'Repasa Juicio Situacional (PJS) y competencias comportamentales con César Montes en Hablemos de Mérito.',
    ctaLabel: 'Abrir Spotify',
    ctaHref: CFG.social.spotifyPodcastUrl,
  },
];

const WEEKDAYS = [
  ['L', 'MO', 'Lunes'],
  ['M', 'TU', 'Martes'],
  ['X', 'WE', 'Miércoles'],
  ['J', 'TH', 'Jueves'],
  ['V', 'FR', 'Viernes'],
  ['S', 'SA', 'Sábado'],
  ['D', 'SU', 'Domingo'],
];

let habitTimerId = null;
let cachedHabit = null;
let lastNotifItems = [];

export function stopHabitScheduler() {
  if (habitTimerId) {
    clearInterval(habitTimerId);
    habitTimerId = null;
  }
}

export function getMotivationalNudge(daySeed = new Date().getDate()) {
  return MOTIVATIONAL_NUDGES[Math.abs(daySeed) % MOTIVATIONAL_NUDGES.length];
}

export function getPodcastNudge(daySeed = new Date().getDate()) {
  return PODCAST_NUDGES[Math.abs(daySeed) % PODCAST_NUDGES.length];
}

/**
 * Construye la lista unificada de notificaciones relevantes para el usuario actual.
 */
export function buildUserNotifications({
  profile = {},
  liveNews = [],
  habit = DEFAULT_HABIT_CONFIG,
  connections = [],
}) {
  const cfg = { ...DEFAULT_HABIT_CONFIG, ...(habit || {}) };
  const readSet = new Set(
    String(cfg.notificacionesLeidas || '')
      .split(',')
      .map((x) => x.trim())
      .filter(Boolean)
  );
  const items = [];

  // 1. Noticias de postulaciones donde el usuario puede aplicar
  if (cfg.canalNoticias) {
    const matched = getMatchedPostulations(profile, liveNews).filter((n) => n.match.eligible);
    for (const opp of matched.slice(0, 3)) {
      const id = `post-${opp.id}`;
      items.push({
        id,
        kind: 'postulacion',
        badge: `${opp.match.score}% Match`,
        tone: 'ok',
        title: `Postulación compatible: ${opp.entidad || opp.fuente}`,
        body: `${opp.titulo} · ${opp.match.reasons[0] || 'Aplica a tu perfil'}`,
        href: '#noticias',
        cta: 'Ver postulación',
        read: readSet.has(id),
      });
    }
  }

  // 2. Mensualidad / Control de pagos activo
  if (cfg.canalMensualidad && profile?.controlPagosActivo) {
    const st = profile.estadoMensualidad || 'al_dia';
    if (st === 'por_vencer' || st === 'pendiente') {
      const id = `bill-${st}-${profile.proximoVencimiento || 'mes'}`;
      items.push({
        id,
        kind: 'mensualidad',
        badge: 'Mensualidad',
        tone: 'warn',
        title: `Control de pagos: plan ${profile.planMensualidad || 'activo'} (${st.replace('_', ' ')})`,
        body: profile.proximoVencimiento
          ? `Fecha de corte: ${profile.proximoVencimiento}. Renueva con Mercado Pago para mantener tus accesos.`
          : 'Tienes una mensualidad pendiente de confirmar en Tienda y Mercado Pago.',
        href: '#tienda',
        cta: 'Ir a Tienda MP',
        read: readSet.has(id),
      });
    }
  }

  // 3. Solicitudes o ánimos recibidos en la Mini Red Social
  const incoming = connections.filter((c) => c.paraUid === profile?.uid);
  for (const c of incoming.slice(0, 3)) {
    const id = `soc-${c.id}`;
    items.push({
      id,
      kind: 'social',
      badge: c.tipo === 'conexion' ? 'Comunidad' : c.tipo === 'reto_7min' ? 'Reto 7 min' : 'Ánimo',
      tone: 'info',
      title:
        c.tipo === 'conexion'
          ? `${c.deAlias} quiere unirse a tu círculo de estudio`
          : c.tipo === 'reto_7min'
            ? `${c.deAlias} te retó a un simulacro de 7 minutos`
            : `${c.deAlias} te envió ánimo para tu preparación`,
      body: c.mensaje || 'Conecta con compañeros de tu misma meta CNSC y multiplica tu constancia.',
      href: '#red-social',
      cta: 'Abrir comunidad',
      read: readSet.has(id),
    });
  }

  // 4. Recordatorio de hábito motivacional estilo Duolingo
  if (cfg.activo && cfg.canalMotivacion) {
    const nudge = getMotivationalNudge();
    const id = `hab-${new Date().toISOString().slice(0, 10)}`;
    items.push({
      id,
      kind: 'habito',
      badge: `Racha ${cfg.rachaDias}d`,
      tone: 'ok',
      title: nudge.title,
      body: `${nudge.body} (Alerta diaria: ${cfg.horaRecordatorio})`,
      href: nudge.ctaHref,
      cta: nudge.ctaLabel,
      read: readSet.has(id),
    });
  }

  // 5. Recordatorio del Pódcast Spotify
  if (cfg.activo && cfg.canalPodcast) {
    const pod = getPodcastNudge();
    const id = `pod-${new Date().toISOString().slice(0, 10)}`;
    items.push({
      id,
      kind: 'podcast',
      badge: 'Pódcast',
      tone: 'info',
      title: pod.title,
      body: pod.body,
      href: pod.ctaHref,
      cta: pod.ctaLabel,
      external: true,
      read: readSet.has(id),
    });
  }

  return items;
}

/**
 * Genera un archivo .ics (RFC 5545) recurrente semanal para programar la alerta de hábito en Google Calendar / móvil.
 */
export function buildHabitIcsCalendar(habitConfig, userName = 'Aspirante') {
  const cfg = { ...DEFAULT_HABIT_CONFIG, ...(habitConfig || {}) };
  const [hh = '08', mm = '00'] = String(cfg.horaRecordatorio || '08:00').split(':');
  const now = new Date();
  now.setHours(Number(hh) || 8, Number(mm) || 0, 0, 0);
  const start = now.toISOString().replace(/[-:]/g, '').slice(0, 15) + 'Z';
  const endDate = new Date(now.getTime() + (Number(cfg.metaDiariaMin) || 15) * 60000);
  const end = endDate.toISOString().replace(/[-:]/g, '').slice(0, 15) + 'Z';

  const selected = new Set(String(cfg.diasSemana || 'L,M,X,J,V,S').split(','));
  const byDay = WEEKDAYS.filter(([short]) => selected.has(short))
    .map(([, ics]) => ics)
    .join(',') || 'MO,TU,WE,TH,FR';

  const desc = [
    `Hola ${userName}, mantén viva tu racha de mérito en TuAsesorCM (${cfg.metaDiariaMin} min).`,
    cfg.canalPodcast ? `Pódcast Hablemos de Mérito: ${CFG.social.spotifyPodcastUrl}` : '',
    cfg.canalNoticias ? 'Revisa nuevas postulaciones CNSC compatibles en #noticias.' : '',
  ]
    .filter(Boolean)
    .join('\\n');

  return [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//TuAsesorCM//Habitos Duolingo CNSC//ES',
    'BEGIN:VEVENT',
    `UID:tuasesor-habito-${Date.now()}@tuasesorcm`,
    `DTSTAMP:${start}`,
    `DTSTART:${start}`,
    `DTEND:${end}`,
    `RRULE:FREQ=WEEKLY;BYDAY=${byDay}`,
    `SUMMARY:TuAsesorCM · Hábito CNSC (${cfg.metaDiariaMin} min) + Pódcast`,
    `DESCRIPTION:${desc}`,
    'END:VEVENT',
    'END:VCALENDAR',
  ].join('\r\n');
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

const GUEST_RADAR_ITEMS = [
  {
    tag: 'Convocatoria · 0 Exp.',
    tone: 'ok',
    title: 'CVC Nivel Asistencial Cód. 4178',
    desc: '30 vacantes abiertas sin experiencia laboral previa (desde bachiller).',
  },
  {
    tag: 'Innovación · +10 pts HV',
    tone: 'warn',
    title: 'Valoración de Antecedentes CNSC',
    desc: 'Entre 0,5 y 4,5 puntos definen el nombramiento directo en lista de elegibles.',
  },
  {
    tag: 'Hábito · Estilo Duolingo',
    tone: 'info',
    title: 'Racha diaria + Proyector 3D',
    desc: 'Recibe alertas de estudio, pódcast Spotify y mapa 3D de competencias al iniciar sesión.',
  },
];

let onGuestDiscoverHandler = null;

export function setGuestDiscoverHandler(cb) {
  onGuestDiscoverHandler = typeof cb === 'function' ? cb : null;
}

/**
 * Renderiza el popover de descubrimiento para visitantes sin sesión:
 * - Mensaje previo estilo Spotify Premium ("Has descubierto una función exclusiva")
 * - Botón principal "Descubrir experiencia completa" (abre modal de login) + "Ahora no"
 * - Bloque innovador "Pulso CNSC · Noticias e Innovación" debajo del mensaje.
 */
export function renderGuestNotificationPopover() {
  const trigger = $('notif-trigger');
  const countBadge = $('notif-count');
  const panel = $('notif-popover');
  if (!trigger || !panel) return;

  trigger.hidden = false;
  trigger.classList.add('is-discovery');
  trigger.setAttribute('aria-label', 'Alertas y novedades TuAsesorCM (3 novedades disponibles)');
  if (countBadge) {
    countBadge.textContent = String(GUEST_RADAR_ITEMS.length);
    countBadge.hidden = false;
    countBadge.classList.add('is-gold');
  }

  clear(panel);
  panel.classList.add('is-guest-discovery');

  const closePopover = () => {
    try {
      if (typeof panel.hidePopover === 'function' && panel.matches(':popover-open')) {
        panel.hidePopover();
      }
    } catch {
      // Ignorar en navegadores sin Popover API nativa
    }
  };

  // 1. Tarjeta principal estilo descubrimiento Premium (adaptada a TuAsesorCM)
  const hero = el('div', null, panel, { className: 'notif-discovery-hero' });
  el('span', '✦ ALERTA INTELIGENTE · TUASESORCM', hero, { className: 'notif-discovery-kicker' });
  el('h3', 'Has descubierto una función exclusiva', hero, { className: 'notif-discovery-title' });
  el(
    'p',
    'Con tu cuenta TuAsesorCM activas alertas de convocatorias compatibles con tu perfil, recordatorios diarios estilo Duolingo y avisos antes del cierre en SIMO.',
    hero,
    { className: 'notif-discovery-desc' }
  );

  const discoverBtn = el('button', 'Descubrir experiencia completa', hero, {
    type: 'button',
    id: 'notif-discover-cta',
    className: 'notif-discovery-pill',
  });
  discoverBtn.addEventListener('click', () => {
    closePopover();
    if (onGuestDiscoverHandler) {
      onGuestDiscoverHandler('Inicia sesión para activar tus alertas CNSC, racha diaria y radar de convocatorias.');
    } else {
      location.hash = '#login';
    }
  });

  const laterBtn = el('button', 'Ahora no', hero, {
    type: 'button',
    id: 'notif-dismiss-btn',
    className: 'notif-discovery-dismiss',
  });
  laterBtn.addEventListener('click', closePopover);

  // 2. Pulso CNSC — Noticias e Innovación del contenido
  const radar = el('div', null, panel, { className: 'notif-discovery-radar' });
  const radarHead = el('div', null, radar, { className: 'notif-radar-head' });
  el('span', 'Pulso CNSC · Noticias e Innovación', radarHead, { className: 'notif-radar-label' });
  el('span', 'En vivo', radarHead, { className: 'notif-radar-live' });

  const radarList = el('div', null, radar, { className: 'notif-radar-list' });
  for (const item of GUEST_RADAR_ITEMS) {
    const row = el('article', null, radarList, { className: 'notif-radar-item' });
    el('span', item.tag, row, { className: `status-pill is-${item.tone}` });
    el('strong', item.title, row, { className: 'notif-radar-title' });
    el('p', item.desc, row, { className: 'notif-radar-desc' });
  }

  const quickSim = el('a', 'Probar los 11 simuladores gratis (7 min) →', radar, {
    href: '#simulacro-promocional',
    className: 'notif-radar-link',
  });
  quickSim.addEventListener('click', closePopover);
}

/**
 * Actualiza el botón de campana (#notif-trigger) y el panel popover (#notif-popover).
 * Sigue viewport-aware-dropdowns: popover="auto" sin role="menu" ni aria-haspopup.
 */
export async function refreshNotificationCenter({ announceNewPostulations = false } = {}) {
  const trigger = $('notif-trigger');
  const countBadge = $('notif-count');
  const panel = $('notif-popover');
  if (!trigger || !panel) return [];

  if (!api.user || !api.profile) {
    stopHabitScheduler();
    renderGuestNotificationPopover();
    return [];
  }
  trigger.hidden = false;
  trigger.classList.remove('is-discovery');
  panel.classList.remove('is-guest-discovery');
  countBadge?.classList.remove('is-gold');

  const [habitRaw, liveNews, connections] = await Promise.all([
    api.getHabitConfig().catch(() => null),
    api.listNews().catch(() => []),
    api.listSocialConnections().catch(() => []),
  ]);
  cachedHabit = { ...DEFAULT_HABIT_CONFIG, ...(habitRaw || {}) };
  if (api.profile.alertasHabitoActivas === false) {
    cachedHabit.activo = false;
  }

  lastNotifItems = buildUserNotifications({
    profile: api.profile,
    liveNews,
    habit: cachedHabit,
    connections,
  });

  const unread = lastNotifItems.filter((n) => !n.read);
  if (countBadge) {
    countBadge.textContent = unread.length > 9 ? '9+' : String(unread.length);
    countBadge.hidden = unread.length === 0;
  }
  trigger.setAttribute(
    'aria-label',
    unread.length ? `Notificaciones (${unread.length} sin leer)` : 'Notificaciones (al día)'
  );

  renderNotificationPopover(panel, lastNotifItems, cachedHabit);

  if (announceNewPostulations && unread.length) {
    const firstPost = unread.find((n) => n.kind === 'postulacion') || unread[0];
    if (firstPost) {
      showToastNotification({
        title: firstPost.title,
        body: firstPost.body,
        tone: firstPost.tone,
        actionHref: firstPost.href,
        actionLabel: firstPost.cta,
      });
    }
  }

  startHabitMinuteWatcher(cachedHabit);
  return lastNotifItems;
}

function renderNotificationPopover(panel, items, habit) {
  clear(panel);
  const head = el('div', null, panel, { className: 'notif-pop-head' });
  const titleWrap = el('div', null, head);
  el('strong', 'Centro de Alertas y Hábitos', titleWrap);
  el('div', `Racha: ${habit.rachaDias} días · Alerta: ${habit.horaRecordatorio}`, titleWrap, { className: 'hint u-mt-0' });

  const markBtn = el('button', 'Marcar leídas', head, {
    type: 'button',
    className: 'btn-secondary btn-compact',
    id: 'notif-mark-read',
  });
  markBtn.addEventListener('click', async () => {
    const allIds = items.map((i) => i.id).join(',').slice(0, 800);
    cachedHabit = { ...habit, notificacionesLeidas: allIds };
    await api.saveHabitConfig(cachedHabit).catch(() => {});
    await refreshNotificationCenter();
  });

  const list = el('div', null, panel, { className: 'notif-pop-list' });
  if (!items.length) {
    el('p', 'No tienes alertas pendientes. Configura tus recordatorios diarios en Hábitos.', list, { className: 'hint' });
  } else {
    for (const n of items) {
      const card = el('article', null, list, {
        className: `notif-item${n.read ? ' is-read' : ' is-unread'}`,
      });
      const row = el('div', null, card, { className: 'notif-item-head' });
      el('span', n.badge, row, { className: `status-pill is-${n.tone}` });
      if (!n.read) el('span', 'Nueva', row, { className: 'notif-dot-label' });
      el('strong', n.title, card, { className: 'notif-item-title' });
      el('p', n.body, card, { className: 'hint u-mt-0 u-mb-0' });
      if (n.href) {
        const link = el('a', `${n.cta || 'Abrir'} →`, card, {
          href: n.href,
          className: 'coach-inline-link',
          target: n.external ? '_blank' : undefined,
          rel: n.external ? 'noopener noreferrer' : undefined,
        });
        link.addEventListener('click', () => {
          try {
            if (typeof panel.hidePopover === 'function' && panel.matches(':popover-open')) panel.hidePopover();
          } catch {
            // Ignorar
          }
        });
      }
    }
  }

  const foot = el('div', null, panel, { className: 'notif-pop-foot' });
  const cfgLink = el('a', 'Programar hábitos y alertas →', foot, {
    href: '#habitos',
    className: 'btn btn-secondary btn-compact',
  });
  cfgLink.addEventListener('click', () => {
    try {
      if (typeof panel.hidePopover === 'function' && panel.matches(':popover-open')) panel.hidePopover();
    } catch {
      // Ignorar
    }
  });
}

function startHabitMinuteWatcher(habit) {
  stopHabitScheduler();
  if (!habit?.activo) return;
  let lastFiredMin = '';
  habitTimerId = setInterval(() => {
    const now = new Date();
    const hhmm = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
    if (hhmm === habit.horaRecordatorio && lastFiredMin !== hhmm) {
      lastFiredMin = hhmm;
      triggerDuolingoAlert(habit);
    }
  }, 30000);
}

/**
 * Dispara una alerta estilo Duolingo (Toast accesible + Web Notification si el usuario dio permiso).
 */
export function triggerDuolingoAlert(habit = cachedHabit || DEFAULT_HABIT_CONFIG) {
  const nudge = habit.canalPodcast && Math.random() > 0.55 ? getPodcastNudge() : getMotivationalNudge();
  showToastNotification({
    title: `Racha ${habit.rachaDias || 1} días · ${nudge.title}`,
    body: nudge.body,
    tone: 'ok',
    actionHref: nudge.ctaHref,
    actionLabel: nudge.ctaLabel,
  });

  if (typeof Notification !== 'undefined' && Notification.permission === 'granted') {
    try {
      new Notification(`TuAsesorCM · ${nudge.title}`, {
        body: nudge.body,
        icon: '/assets/icon-192.png',
      });
    } catch {
      // Fallo silencioso en entornos restringidos
    }
  }
}

/**
 * Vista completa #habitos — Programador de Hábitos, Alertas estilo Duolingo y Pódcast Spotify.
 */
export async function renderHabitosView() {
  const box = $('d-habitos');
  if (!box || !api.profile) return;
  clear(box);
  el('p', 'Cargando tu programador de hábitos y alertas CNSC...', box, { className: 'hint' });

  const [habitRaw, liveNews] = await Promise.all([
    api.getHabitConfig().catch(() => null),
    api.listNews().catch(() => []),
  ]);
  const habit = { ...DEFAULT_HABIT_CONFIG, ...(habitRaw || {}) };
  cachedHabit = habit;
  const matchedOpps = getMatchedPostulations(api.profile, liveNews).filter((n) => n.match.eligible);

  clear(box);

  // Aviso si el administrador pausó las alertas del usuario
  if (api.profile.alertasHabitoActivas === false) {
    el(
      'p',
      'Nota: tu asesor pausó temporalmente las alertas automáticas desde Control de Usuario. Puedes consultar tus metas o pedir reactivación por WhatsApp.',
      box,
      { className: 'coach-alert is-warn' }
    );
  }

  // 1. Hero de Racha estilo Duolingo (Efecto de pérdida positiva + recompensa inmediata)
  const hero = el('article', null, box, { className: 'card habit-hero-card' });
  const heroLeft = el('div', null, hero, { className: 'habit-hero-copy' });
  el('span', 'Hábito Diario · Estilo Duolingo CNSC', heroLeft, { className: 'card-tag' });
  el('h3', `Racha activa: ${habit.rachaDias} días seguidos`, heroLeft, { className: 'u-mt-8 u-mb-0' });
  el(
    'p',
    `Llevas ${habit.xpMerito} XP de Mérito · Meta diaria: ${habit.metaDiariaMin} minutos · Alerta programada a las ${habit.horaRecordatorio}.`,
    heroLeft,
    { className: 'hint' }
  );

  const todayIso = new Date().toISOString().slice(0, 10);
  const alreadyChecked = habit.ultimoCheckin === todayIso;
  const heroActions = el('div', null, heroLeft, { className: 'cta-row' });
  const checkinBtn = el(
    'button',
    alreadyChecked ? 'Práctica de hoy registrada ✓' : 'Registrar práctica de hoy (+25 XP)',
    heroActions,
    {
      type: 'button',
      id: 'habit-checkin-btn',
      className: alreadyChecked ? 'btn-secondary btn-compact' : 'btn-primary-glow btn-compact',
      disabled: alreadyChecked,
    }
  );
  const testAlertBtn = el('button', 'Probar notificación ahora', heroActions, {
    type: 'button',
    id: 'habit-test-alert-btn',
    className: 'btn-secondary btn-compact',
  });
  const icsBtn = el('button', 'Exportar recordatorio (.ics)', heroActions, {
    type: 'button',
    id: 'habit-ics-btn',
    className: 'btn-secondary btn-compact',
  });

  const heroStats = el('div', null, hero, { className: 'habit-hero-pills' });
  [
    [`${habit.rachaDias} días`, 'Racha actual'],
    [`${habit.xpMerito} XP`, 'Puntos de mérito'],
    [String(matchedOpps.length), 'Postulaciones compatibles'],
  ].forEach(([val, lbl]) => {
    const t = el('div', null, heroStats, { className: 'kpi-tile' });
    el('strong', val, t);
    el('span', lbl, t);
  });

  const topMsg = el('p', '', box, { className: 'status-msg', role: 'status', 'aria-live': 'polite' });

  checkinBtn.addEventListener('click', async () => {
    checkinBtn.disabled = true;
    const updated = {
      ...habit,
      rachaDias: (Number(habit.rachaDias) || 0) + 1,
      xpMerito: (Number(habit.xpMerito) || 0) + 25,
      ultimoCheckin: todayIso,
    };
    try {
      await api.saveHabitConfig(updated);
      showToastNotification({
        title: `¡Racha extendida a ${updated.rachaDias} días! (+25 XP)`,
        body: 'Excelente constancia. Cada bloque diario te acerca a lista de elegibles.',
        tone: 'ok',
        actionHref: '#red-social',
        actionLabel: 'Compartir logro',
      });
      await renderHabitosView();
      await refreshNotificationCenter();
    } catch (err) {
      setStatus(topMsg, err.message || 'No se pudo registrar tu práctica.', 'error');
      checkinBtn.disabled = false;
    }
  });

  testAlertBtn.addEventListener('click', () => {
    triggerDuolingoAlert(habit);
    setStatus(topMsg, 'Notificación de prueba disparada (visible en pantalla y en el icono de campana).', 'ok');
  });

  icsBtn.addEventListener('click', () => {
    const ics = buildHabitIcsCalendar(habit, api.profile?.nombre || 'Aspirante');
    downloadTextFile('tuasesor-habito-cnsc.ics', ics, 'text/calendar;charset=utf-8');
    setStatus(topMsg, 'Archivo .ics descargado. Ábrelo en Google Calendar o tu celular para recibir alertas recurrentes.', 'ok');
  });

  // 2. Cuadrícula principal: Programador de Alertas + Tarjetas Motivación / Pódcast Spotify
  const grid = el('div', null, box, { className: 'exec-analytics-grid' });

  const formCard = el('article', null, grid, { className: 'card' });
  el('h3', 'Programar alertas y canales de hábito', formCard);
  const form = el('form', null, formCard, { id: 'habit-scheduler-form' });

  const row1 = el('div', null, form, { className: 'filter-bar' });
  const timeF = el('div', null, row1, { className: 'field' });
  el('label', 'Hora diaria del recordatorio', timeF, { for: 'habit-time' });
  const timeIn = el('input', null, timeF, {
    id: 'habit-time',
    type: 'time',
    value: habit.horaRecordatorio || '08:00',
    required: true,
  });

  const intF = el('div', null, row1, { className: 'field' });
  el('label', 'Intensidad diaria', intF, { for: 'habit-intensity' });
  const intSel = el('select', null, intF, { id: 'habit-intensity' });
  [
    ['suave', 'Suave · 5 min/día (mantener racha)'],
    ['constante', 'Constante · 15 min/día (recomendado)'],
    ['intensivo', 'Intensivo · 30 min/día (recta final CNSC)'],
  ].forEach(([val, txt]) => el('option', txt, intSel, { value: val }));
  intSel.value = habit.intensidad || 'constante';

  // Selector de días de la semana
  const daysField = el('fieldset', null, form, { className: 'habit-days-fieldset' });
  el('legend', 'Días activos del recordatorio', daysField, { className: 'hint u-bold' });
  const daysWrap = el('div', null, daysField, { className: 'habit-days-row' });
  const selectedDays = new Set(String(habit.diasSemana || 'L,M,X,J,V,S').split(','));
  const dayCheckboxes = new Map();
  for (const [shortCode, , fullName] of WEEKDAYS) {
    const lbl = el('label', null, daysWrap, { className: 'habit-day-pill', title: fullName });
    const cb = el('input', null, lbl, { type: 'checkbox', checked: selectedDays.has(shortCode), value: shortCode });
    el('span', shortCode, lbl);
    dayCheckboxes.set(shortCode, cb);
  }

  // Interruptores accesibles <input type="checkbox" switch> (modern-web-guidance: switch)
  const switchesBox = el('div', null, form, { className: 'switch-list' });
  const switchDefs = [
    ['activo', 'Activar recordatorios diarios estilo Duolingo', habit.activo],
    ['canalNoticias', 'Notificarme cuando haya una postulación CNSC donde pueda aplicar', habit.canalNoticias],
    ['canalMotivacion', 'Recibir mensajes motivacionales y protección de racha', habit.canalMotivacion],
    ['canalPodcast', 'Recordarme escuchar el pódcast Hablemos de Mérito (Spotify)', habit.canalPodcast],
    ['canalMensualidad', 'Avisarme fechas de corte de mensualidad (si aplica)', habit.canalMensualidad],
  ];
  const switchInputs = {};
  for (const [key, labelTxt, checked] of switchDefs) {
    const row = el('label', null, switchesBox, { className: 'switch-row' });
    el('span', labelTxt, row, { className: 'switch-label-text' });
    const inp = el('input', null, row, {
      id: `habit-sw-${key}`,
      type: 'checkbox',
      checked: Boolean(checked),
    });
    inp.setAttribute('switch', '');
    switchInputs[key] = inp;
  }

  const formActions = el('div', null, form, { className: 'cta-row u-mt-12' });
  const saveBtn = el('button', 'Guardar programación de hábitos', formActions, {
    type: 'submit',
    id: 'habit-save-btn',
    className: 'btn-compact',
  });

  if (typeof Notification !== 'undefined') {
    const permBtn = el(
      'button',
      Notification.permission === 'granted' ? 'Alertas del navegador activas ✓' : 'Permitir alertas en navegador',
      formActions,
      {
        type: 'button',
        className: 'btn-secondary btn-compact',
        disabled: Notification.permission === 'granted',
      }
    );
    permBtn.addEventListener('click', async () => {
      try {
        const res = await Notification.requestPermission();
        if (res === 'granted') {
          permBtn.textContent = 'Alertas del navegador activas ✓';
          permBtn.disabled = true;
          triggerDuolingoAlert(habit);
        } else {
          setStatus(topMsg, 'Puedes seguir recibiendo alertas dentro de la app y mediante el archivo .ics.', 'info');
        }
      } catch {
        setStatus(topMsg, 'Tu navegador restringe notificaciones nativas; las alertas in-app siguen activas.', 'info');
      }
    });
  }

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    saveBtn.disabled = true;
    const activeDays = [...dayCheckboxes.entries()]
      .filter(([, cb]) => cb.checked)
      .map(([code]) => code)
      .join(',');
    const metaMap = { suave: 5, constante: 15, intensivo: 30 };
    const nextCfg = {
      ...habit,
      activo: switchInputs.activo.checked,
      horaRecordatorio: timeIn.value || '08:00',
      diasSemana: activeDays || 'L,M,X,J,V',
      intensidad: intSel.value,
      metaDiariaMin: metaMap[intSel.value] || 15,
      canalNoticias: switchInputs.canalNoticias.checked,
      canalMotivacion: switchInputs.canalMotivacion.checked,
      canalPodcast: switchInputs.canalPodcast.checked,
      canalMensualidad: switchInputs.canalMensualidad.checked,
    };
    try {
      await api.saveHabitConfig(nextCfg);
      setStatus(topMsg, `Programación guardada (${nextCfg.horaRecordatorio} · ${nextCfg.diasSemana}).`, 'ok');
      await refreshNotificationCenter();
    } catch (err) {
      setStatus(topMsg, err.message || 'No se pudo guardar tu configuración de hábitos.', 'error');
    } finally {
      saveBtn.disabled = false;
    }
  });

  // Columna derecha: Motivación del día + Recordatorio del Pódcast Spotify + Postulaciones compatibles
  const rightStack = el('div', null, grid, { className: 'exec-right-stack' });

  const motivCard = el('article', null, rightStack, { className: 'card is-prestige-soft' });
  const nudge = getMotivationalNudge();
  el('span', 'Mensaje Motivacional de Hoy', motivCard, { className: 'card-tag' });
  el('h3', nudge.title, motivCard, { className: 'u-mt-8' });
  el('p', nudge.body, motivCard, { className: 'hint' });
  el('a', `${nudge.ctaLabel} →`, motivCard, { href: nudge.ctaHref, className: 'btn btn-compact' });

  const podCard = el('article', null, rightStack, { className: 'card' });
  const pod = getPodcastNudge();
  el('span', 'Recordatorio Pódcast · Spotify', podCard, { className: 'card-tag' });
  el('h3', pod.title, podCard, { className: 'u-mt-8' });
  el('p', pod.body, podCard, { className: 'hint' });
  el('a', 'Escuchar Hablemos de Mérito en Spotify ↗', podCard, {
    href: CFG.social.spotifyPodcastUrl,
    target: '_blank',
    rel: 'noopener noreferrer',
    className: 'btn btn-spotify btn-compact',
  });

  const postCard = el('article', null, rightStack, { className: 'card' });
  const pHead = el('div', null, postCard, { className: 'widget-head' });
  el('h3', 'Postulaciones compatibles hoy', pHead, { className: 'u-mb-0' });
  el('span', `${matchedOpps.length} aplican`, pHead, { className: 'status-pill is-ok' });
  for (const opp of matchedOpps.slice(0, 3)) {
    const row = el('div', null, postCard, { className: 'mini-stat-row' });
    const info = el('div', null, row, { className: 'mini-stat-info' });
    el('strong', opp.entidad || opp.fuente, info);
    el('small', opp.titulo, info);
    el('span', `${opp.match.score}%`, row, { className: 'delta-pill is-up' });
  }
  el('a', 'Ver todas las postulaciones →', postCard, { href: '#noticias', className: 'coach-inline-link u-mt-8' });

  enhanceAccessibleSwitches(box);
}
