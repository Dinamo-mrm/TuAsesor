/**
 * Orquestador principal SPA de TuAsesorCM (v4.0 — Dashboard 180°, Proyector 3D, Tienda & Mercado Pago).
 * - Enrutamiento seguro preservando destino pre-login (14 vistas data-view).
 * - Fix P0: botón Cerrar sesión ejecuta await api.logout() de forma atómica.
 * - Drawer móvil accesible (modern-web-guidance: navigation-drawer con <dialog> + scroll-snap + IntersectionObserver).
 * - Sincronización ARIA de errores de formulario (accessible-error-announcement).
 * - Proyector 3D de Embeddings en Canvas (<canvas width="402" height="515">).
 */
import { $, clear, el, runViewTransition } from './core/dom.js';
import { closeTopLayer, enableDialogLightDismiss, initAccessibleFormValidation } from './core/formA11y.js';
import { enhanceDeclarativeTabs } from './core/tabs.js';
import { initChatbot } from './features/chatbot.js';
import { initConsentBar } from './features/consent.js';
import { destroyEmbeddingProjectors } from './features/embeddingProjector.js';
import {
  refreshNotificationCenter,
  renderGuestNotificationPopover,
  renderHabitosView,
  setGuestDiscoverHandler,
  stopHabitScheduler,
} from './features/habitNotifier.js';
import { destroyPromoSimulator, initPromoSimulator } from './features/promoSimulator.js';
import { renderSocialNetworkView } from './features/socialNetwork.js';
import { renderTiendaView } from './features/storePayments.js';
import {
  destroyTrainingSubmodules,
  initLandingTrainingPreview,
  renderEntrenamientoView,
} from './features/training.js';
import {
  initLandingStatic,
  renderAdminView,
  renderAgendaView,
  renderEncajeView,
  renderInformesView,
  renderLoginView,
  renderMiPanelView,
  renderNoticiasView,
  renderPerfilView,
  renderPruebasView,
} from './features/views.js';
import { destroyWellnessTimers } from './features/wellnessCoach.js';
import { api } from './services/api.js';

const PROTECTED_VIEWS = {
  mio: 'Mi panel',
  entrenamiento: 'Entrenamiento',
  pruebas: 'Pruebas',
  tienda: 'Tienda y Pagos',
  habitos: 'Hábitos & Alertas',
  'red-social': 'Comunidad',
  noticias: 'Postulaciones',
  informes: 'Informes',
  agenda: 'Agenda',
  perfil: 'Perfil',
  encaje: 'Encaje OPEC',
  panel: 'Dashboard Ejecutivo',
};

const PUBLIC_VIEWS = new Set(['inicio', 'privacidad', 'eliminar-cuenta']);
const LANDING_ANCHORS = new Set(['servicios', 'simulacro-promocional', 'contacto']);

const VIEW_SEO = {
  inicio: {
    title: 'TuAsesorCM | Portafolio de Servicios y Simuladores 7 Minutos — Concursos de Mérito',
    description:
      'Transforma tu futuro: gana tu concurso de mérito en Colombia con estrategia, no con suerte. Diagnóstico estratégico de perfil, preparación enfocada al manual de funciones, acompañamiento personalizado y 11 simuladores de prueba de 7 minutos.',
  },
  tienda: {
    title: 'Tienda Oficial y Mercado Pago | TuAsesorCM',
    description:
      'Adquiere acceso a 64 simulacros CNSC, auditoría SIMO, formación certificable (+10 pts HV) y acompañamiento 360° con Mercado Pago y registro de pagos.',
  },
  login: {
    title: 'Iniciar sesión | TuAsesorCM',
    description: 'Accede de forma segura a tu panel de seguimiento, simulacros CNSC, bienestar, pagos y agenda personalizada.',
  },
  entrenamiento: {
    title: 'Centro de Entrenamiento CNSC (64 Simulacros) | TuAsesorCM',
    description: 'Entrena con 64 simulacros (3.260 preguntas TRI), 6 cursos interactivos y 125 documentos normativos.',
  },
  pruebas: {
    title: 'Portal de Pruebas Evaluadas en Servidor | TuAsesorCM',
    description: 'Presenta pruebas cronometradas CNSC con calificación segura en servidor y reporte inmediato.',
  },
  mio: {
    title: 'Mi Panel y Bienestar Integral | TuAsesorCM',
    description: 'Gestiona tu racha de estudio, tareas OPEC, apoyo emocional/motriz y análisis personalizado.',
  },
  perfil: {
    title: 'Mi Perfil y Seguridad | TuAsesorCM',
    description: 'Actualiza tu perfil profesional CNSC, privacidad Ley 1581 y seguridad de cuenta.',
  },
  encaje: {
    title: 'Simulador de Encaje OPEC | TuAsesorCM',
    description: 'Calcula tu afinidad orientadora frente a niveles Asistencial, Técnico y Profesional CNSC.',
  },
  agenda: {
    title: 'Agenda y Sesiones 1:1 | TuAsesorCM',
    description: 'Programa asesorías, revisiones SIMO y sincroniza tus citas en Google Calendar.',
  },
  informes: {
    title: 'Informes y Evaluaciones Analizadas | TuAsesorCM',
    description: 'Consulta estadísticas de evaluaciones analizadas, mejora continua PDCA e informes individuales por usuario.',
  },
  habitos: {
    title: 'Hábitos, Racha y Alertas CNSC | TuAsesorCM',
    description: 'Programa tus alertas diarias estilo Duolingo con noticias de postulaciones, motivación y recordatorios del pódcast Hablemos de Mérito.',
  },
  'red-social': {
    title: 'Comunidad y Círculo de Mérito | TuAsesorCM',
    description: 'Conecta con aspirantes de tu misma convocatoria CNSC, envía ánimo, celebra rachas y crece en comunidad.',
  },
  noticias: {
    title: 'Postulaciones Compatibles con tu Perfil | TuAsesorCM',
    description: 'Radar actualizado de convocatorias y noticias CNSC donde puedes aplicar según tu formación y experiencia.',
  },
  noticias: {
    title: 'Noticias y Convocatorias CNSC | TuAsesorCM',
    description: 'Actualizaciones curadas de convocatorias y cronogramas del mérito público en Colombia.',
  },
  panel: {
    title: 'Dashboard Ejecutivo y Centro de Mando | TuAsesorCM',
    description: 'Analítica de clientes, evaluaciones, registros de pago Mercado Pago, Proyector 3D y bóveda AES-256.',
  },
  privacidad: {
    title: 'Política de Privacidad (Ley 1581 de 2012) | TuAsesorCM',
    description: 'Tratamiento transparente de datos personales, derechos ARCO y seguridad Zero-Trust en TuAsesorCM.',
  },
  'eliminar-cuenta': {
    title: 'Eliminación de Cuenta y Datos Personales | TuAsesorCM',
    description: 'Solicita el borrado inmediato y atómico de tu cuenta y registros conforme a Ley 1581 y Google Play.',
  },
};

const THEME_KEY = 'ta-theme';

function updateSeoMeta(view) {
  const meta = VIEW_SEO[view] || VIEW_SEO.inicio;
  document.title = meta.title;
  const descEl = document.querySelector('meta[name="description"]');
  if (descEl) descEl.setAttribute('content', meta.description);
}

let destino = 'mio';
let loginModalEl = null;
let wasLogged = false;
let loggingOut = false;

function openLoginModal({ reason = '' } = {}) {
  if (api.user && api.profile) {
    const next = destino && PROTECTED_VIEWS[destino] ? destino : 'mio';
    destino = 'mio';
    navigateTo(next);
    return;
  }
  const modal = loginModalEl || $('login-modal');
  if (!modal) return;
  loginModalEl = modal;

  const sub = $('login-modal-subtitle');
  if (sub) {
    sub.textContent =
      reason ||
      'Ingresa con tu usuario o correo autorizado para acceder a tu panel, simulacros y acompañamiento.';
  }

  renderLoginView({
    onLoginSuccess: async () => {
      await closeTopLayer(modal, 'authenticated');
      const next = destino && PROTECTED_VIEWS[destino] ? destino : 'mio';
      destino = 'mio';
      navigateTo(next);
    },
  });

  if (!modal.open) {
    modal.showModal();
  }
  requestAnimationFrame(() => {
    const emailInput = $('login-email');
    if (emailInput && document.activeElement !== emailInput) {
      emailInput.focus();
    }
  });
}

function initLoginModal() {
  const modal = $('login-modal');
  if (!modal) return;
  loginModalEl = modal;
  enableDialogLightDismiss(modal);

  const closeBtn = $('login-modal-close');
  closeBtn?.addEventListener('click', () => {
    closeTopLayer(modal, 'dismissed');
  });

  // Regla modern-web-guidance (dialog): leer y limpiar siempre dialog.returnValue al cerrar
  modal.addEventListener('close', () => {
    const rv = modal.returnValue;
    modal.returnValue = '';
    if (rv !== 'authenticated' && !(api.user && api.profile)) {
      const currentRaw = location.hash.replace(/^#/, '');
      if (currentRaw === 'login' || PROTECTED_VIEWS[currentRaw]) {
        history.replaceState(null, '', '#inicio');
      }
    }
  });

  // Interceptar cualquier enlace a #login o [data-open-login] para abrir la ventana flotante sin perder la portada
  document.addEventListener('click', (event) => {
    const trigger = event.target?.closest?.('a[href="#login"], [data-open-login]');
    if (!trigger) return;
    event.preventDefault();
    const drawer = $('mobile-drawer');
    if (drawer?.open) {
      drawer.close();
      $('drawer-open')?.setAttribute('aria-expanded', 'false');
    }
    destino = 'mio';
    openLoginModal();
  });
}

function initThemeToggle() {
  const btn = $('theme-toggle');
  const apply = (mode) => {
    if (mode === 'light' || mode === 'dark') {
      document.documentElement.setAttribute('data-theme', mode);
    } else {
      document.documentElement.removeAttribute('data-theme');
    }
    if (btn) {
      btn.textContent = mode === 'dark' ? 'Tema: Oscuro' : mode === 'light' ? 'Tema: Claro' : 'Tema: Auto';
      btn.setAttribute('aria-label', `Cambiar tema visual (actual: ${mode})`);
    }
  };
  let saved = 'auto';
  try {
    saved = localStorage.getItem(THEME_KEY) || 'auto';
  } catch {
    saved = 'auto';
  }
  apply(saved);

  btn?.addEventListener('click', () => {
    const order = ['auto', 'dark', 'light'];
    const next = order[(order.indexOf(saved) + 1) % order.length];
    saved = next;
    try {
      localStorage.setItem(THEME_KEY, next);
    } catch {
      // Ignorar
    }
    apply(next);
  });
}

const DRAWER_INSIGHTS = [
  {
    tag: 'Hábito · Estilo Duolingo',
    text: 'Estudiar 15 minutos diarios con racha activa retiene 3× más normativa CNSC que maratones de última hora.',
  },
  {
    tag: '¿Sabías que…?',
    text: 'En la mayoría de concursos CNSC, entre 0,5 y 4,5 puntos separan el primer puesto de quedar fuera del nombramiento directo.',
  },
  {
    tag: 'Dato SIMO · VRM',
    text: 'Un certificado laboral sin funciones claras o fechas exactas puede causar inadmisión inmediata en Verificación de Requisitos Mínimos.',
  },
  {
    tag: '¿Sabías que…?',
    text: 'Existen empleos Nivel Asistencial como CVC Secretario Cód. 4178 que no exigen experiencia laboral previa.',
  },
  {
    tag: 'Impulso de Mérito',
    text: 'La carrera administrativa no premia la suerte: premia el método, la constancia diaria y elegir estratégicamente tu vacante.',
  },
  {
    tag: 'Pódcast · Spotify',
    text: 'Puedes repasar preguntas de Juicio Situacional (PJS) en trayectos cortos escuchando Hablemos de Mérito.',
  },
  {
    tag: 'Dato · Antecedentes',
    text: 'Una acción de formación certificable bien soportada puede sumar hasta +10 puntos decisivos en Valoración de Antecedentes.',
  },
  {
    tag: 'Reto 7 Minutos',
    text: 'Completar hoy uno de los 11 simuladores de 7 minutos entrena tu lectura bajo presión y revela tus temas a reforzar.',
  },
];

let lastDrawerInsightIdx = -1;

function rotateDrawerInsight() {
  const tagEl = $('drawer-insight-tag');
  const textEl = $('drawer-insight-text');
  if (!tagEl || !textEl || !DRAWER_INSIGHTS.length) return;
  let nextIdx = Math.floor(Math.random() * DRAWER_INSIGHTS.length);
  if (nextIdx === lastDrawerInsightIdx) {
    nextIdx = (nextIdx + 1) % DRAWER_INSIGHTS.length;
  }
  lastDrawerInsightIdx = nextIdx;
  const pick = DRAWER_INSIGHTS[nextIdx];
  tagEl.textContent = pick.tag;
  textEl.textContent = pick.text;
}

/**
 * Drawer móvil nativo con <dialog> + scroll-snap + IntersectionObserver (modern-web-guidance: navigation-drawer).
 */
function initMobileDrawer() {
  const drawer = $('mobile-drawer');
  const openBtn = $('drawer-open');
  const closeBtn = $('drawer-close');
  const nextInsightBtn = $('drawer-insight-next');
  const scroller = drawer?.querySelector('.Drawer-scroller');
  const sheet = drawer?.querySelector('.Drawer-sheet');
  if (!drawer || !openBtn || !scroller || !sheet) return;

  rotateDrawerInsight();
  nextInsightBtn?.addEventListener('click', rotateDrawerInsight);

  const openDrawer = async () => {
    rotateDrawerInsight();
    drawer.showModal();
    if (!CSS.supports?.('scroll-initial-target', 'nearest')) {
      scroller.scrollTo({ left: scroller.offsetWidth, behavior: 'instant' });
      await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
    }
    scroller.scrollTo({ left: 0, behavior: 'auto' });
  };

  const closeDrawer = () => {
    scroller.scrollTo({ left: scroller.offsetWidth, behavior: 'auto' });
  };

  if (!CSS.supports?.('animation-timeline: scroll()')) {
    scroller.addEventListener(
      'scroll',
      () => {
        const ratio = sheet.offsetWidth ? 1 - scroller.scrollLeft / sheet.offsetWidth : 0;
        drawer.style.setProperty('--drawer-backdrop', String(Math.max(0, Math.min(1, ratio))));
      },
      { passive: true }
    );
  }

  if ('IntersectionObserver' in window) {
    const visibleThreshold = 1 / Math.max(320, window.innerWidth);
    const observer = new IntersectionObserver(
      (entries) => {
        const entry = entries[entries.length - 1];
        if (!entry) return;
        if (entry.intersectionRatio < visibleThreshold && drawer.open) {
          drawer.close();
          openBtn.setAttribute('aria-expanded', 'false');
        } else if (entry.intersectionRatio === 1) {
          openBtn.setAttribute('aria-expanded', 'true');
        }
      },
      { root: drawer, threshold: [visibleThreshold, 1] }
    );
    observer.observe(sheet);
  }

  openBtn.addEventListener('click', openDrawer);
  closeBtn?.addEventListener('click', closeDrawer);

  drawer.addEventListener('click', (event) => {
    if (!sheet.contains(event.target)) closeDrawer();
  });

  drawer.addEventListener('cancel', (event) => {
    if (event.cancelable) {
      event.preventDefault();
      closeDrawer();
    }
  });

  drawer.querySelectorAll('a').forEach((link) => {
    link.addEventListener('click', () => {
      if (drawer.open) drawer.close();
      openBtn.setAttribute('aria-expanded', 'false');
    });
  });
}

/**
 * Buscador rápido contextual en la barra superior (estilo Quantro / ServiceFlow).
 */
function initGlobalSearch() {
  const form = $('global-search-form');
  const input = $('global-search-input');
  if (!form || !input) return;

  form.addEventListener('submit', (e) => {
    e.preventDefault();
    const q = input.value.trim().toLowerCase();
    if (!q) return;
    if (/pago|mercado|tienda|precio|pack|comprar|simo|hv/.test(q)) {
      navigateTo('tienda');
    } else if (/habito|racha|alerta|duolingo|podcast|spotify|recordatorio/.test(q) && api.user) {
      navigateTo('habitos');
    } else if (/comunidad|red|social|amigo|companero|circulo/.test(q) && api.user) {
      navigateTo('red-social');
    } else if (/noticia|postulac|convocatoria|vacante/.test(q) && api.user) {
      navigateTo('noticias');
    } else if (/informe|usuario|cliente|evaluaci|puntaje/.test(q) && api.user) {
      navigateTo('informes');
    } else if (/agenda|cita|calendar/.test(q) && api.user) {
      navigateTo('agenda');
    } else if (api.user) {
      navigateTo('entrenamiento');
      setTimeout(() => {
        const trSearch = $('training-search');
        if (trSearch) {
          trSearch.value = input.value.trim();
          trSearch.dispatchEvent(new Event('input', { bubbles: true }));
        }
      }, 220);
    } else {
      navigateTo('simulacro-promocional');
    }
  });
}

function initProgressiveScrollEffects() {
  const reducedMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  const bar = $('scroll-progress');

  if (bar && !reducedMotion && (!window.CSS?.supports || !CSS.supports('animation-timeline', 'scroll()'))) {
    const updateBar = () => {
      const scrollable = document.documentElement.scrollHeight - window.innerHeight;
      const ratio = scrollable > 0 ? Math.max(0, Math.min(1, window.scrollY / scrollable)) : 0;
      bar.style.transform = `scaleX(${ratio})`;
    };
    window.addEventListener('scroll', updateBar, { passive: true });
    updateBar();
  }

  const header = document.querySelector('.site-header[data-elevate-on-scroll]');
  if (
    header &&
    (!window.CSS?.supports || !CSS.supports('(animation-timeline: scroll()) and (animation-range: 0% 100%)'))
  ) {
    const syncHeader = () => header.classList.toggle('is-scrolled', window.scrollY > 24);
    window.addEventListener('scroll', syncHeader, { passive: true });
    syncHeader();
  }

  const counters = document.querySelectorAll('[data-counter]');
  if (counters.length && !reducedMotion && 'IntersectionObserver' in window) {
    const animateCounter = (node) => {
      const target = Number(node.dataset.counter);
      if (!Number.isFinite(target) || target <= 0) return;
      const prefix = node.dataset.prefix || '';
      const suffix = node.dataset.suffix || '';
      const duration = 650;
      const start = performance.now();
      const tick = (now) => {
        const t = Math.min(1, (now - start) / duration);
        const eased = 1 - Math.pow(1 - t, 3);
        const val = Math.round(target * eased);
        node.textContent = `${prefix}${val.toLocaleString('es-CO')}${suffix}`;
        if (t < 1) requestAnimationFrame(tick);
      };
      requestAnimationFrame(tick);
    };
    const counterObserver = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            animateCounter(entry.target);
            counterObserver.unobserve(entry.target);
          }
        }
      },
      { threshold: 0.4 }
    );
    counters.forEach((c) => counterObserver.observe(c));
  }

  const revealNodes = document.querySelectorAll('[data-reveal]');
  if (
    revealNodes.length &&
    !reducedMotion &&
    (!window.CSS?.supports || !CSS.supports('(animation-timeline: view()) and (animation-range: entry)')) &&
    'IntersectionObserver' in window
  ) {
    const io = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            entry.target.classList.add('is-revealed');
            io.unobserve(entry.target);
          }
        }
      },
      { threshold: 0.08 }
    );
    revealNodes.forEach((node) => {
      node.classList.add('reveal-fallback-ready');
      io.observe(node);
    });
  }
}

function navigateTo(view) {
  const target = `#${view}`;
  if (location.hash === target) {
    renderRoute();
  } else {
    location.hash = target;
  }
}

function updateNavAndHeader(activeView) {
  const nav = $('nav');
  const drawerLinks = $('drawer-links');
  const accesoBtn = $('acceso');
  const userBadge = $('user-badge');
  const isLogged = Boolean(api.user && api.profile);
  const isAdmin = isLogged && (api.profile.rol === 'root' || api.profile.rol === 'admin');

  clear(nav);
  if (isLogged) {
    for (const [key, label] of Object.entries(PROTECTED_VIEWS)) {
      if (key === 'panel' && !isAdmin) continue;
      el('a', label, nav, {
        href: `#${key}`,
        className: key === activeView ? 'on' : '',
        'aria-current': key === activeView ? 'page' : undefined,
      });
    }
  }

  if (drawerLinks) {
    clear(drawerLinks);
    if (isLogged) {
      el('a', 'Portada pública', drawerLinks, { href: '#inicio' });
      for (const [key, label] of Object.entries(PROTECTED_VIEWS)) {
        if (key === 'panel' && !isAdmin) continue;
        el('a', label, drawerLinks, {
          href: `#${key}`,
          className: key === activeView ? 'on' : '',
        });
      }
    } else {
      [
        ['#inicio', 'Inicio'],
        ['#servicios', 'Portafolio de Servicios'],
        ['#simulacro-promocional', 'Simuladores (7 min)'],
        ['#contacto', 'Contacto César Montes'],
      ].forEach(([href, txt]) => el('a', txt, drawerLinks, { href }));
    }
    drawerLinks.querySelectorAll('a').forEach((a) => {
      a.addEventListener('click', () => {
        const d = $('mobile-drawer');
        if (d?.open) d.close();
        $('drawer-open')?.setAttribute('aria-expanded', 'false');
      });
    });
  }

  const siteHeader = document.querySelector('.site-header');
  siteHeader?.classList.toggle('is-authenticated', isLogged);
  document.body.classList.toggle('is-authenticated', isLogged);

  if (userBadge) {
    if (isLogged) {
      const shortName = String(api.profile.nombre || api.profile.email || 'Usuario').split(' ')[0];
      const rolTag = api.profile.rol === 'root' ? 'Root' : api.profile.rol === 'admin' ? 'Admin' : 'Aspirante';
      userBadge.textContent = `${shortName} · ${rolTag}`;
      userBadge.hidden = false;
    } else {
      userBadge.hidden = true;
      userBadge.textContent = '';
    }
  }

  if (accesoBtn) {
    accesoBtn.textContent = isLogged ? 'Cerrar sesión' : 'Iniciar sesión';
    accesoBtn.dataset.mode = isLogged ? 'logout' : 'login';
    accesoBtn.classList.toggle('btn-primary-glow', !isLogged);
    accesoBtn.classList.toggle('btn-secondary', isLogged);
  }
}

async function renderRoute() {
  const isLogged = Boolean(api.user && api.profile);
  const justLoggedOut = (wasLogged && !isLogged) || loggingOut;
  wasLogged = isLogged;

  if (justLoggedOut) {
    destino = 'mio';
    if (location.hash && location.hash !== '#inicio') {
      history.replaceState(null, '', '#inicio');
    }
    if (loginModalEl?.open) {
      await closeTopLayer(loginModalEl, 'logout');
    }
  }

  const raw = location.hash.replace(/^#/, '') || 'inicio';
  const isAdmin = isLogged && (api.profile.rol === 'root' || api.profile.rol === 'admin');
  const landingAnchor = LANDING_ANCHORS.has(raw) ? raw : null;

  let view = landingAnchor ? 'inicio' : raw;
  let shouldOpenLoginModal = false;
  let loginReason = '';

  if (view === 'login') {
    if (isLogged) {
      view = destino && PROTECTED_VIEWS[destino] ? destino : 'mio';
      destino = 'mio';
    } else if (!justLoggedOut) {
      view = 'inicio';
      shouldOpenLoginModal = true;
    } else {
      view = 'inicio';
    }
  } else if (PROTECTED_VIEWS[view] && !PUBLIC_VIEWS.has(view) && !isLogged) {
    if (justLoggedOut) {
      view = 'inicio';
    } else {
      destino = view;
      loginReason = `Inicia sesión para continuar a ${PROTECTED_VIEWS[view]}.`;
      view = 'inicio';
      shouldOpenLoginModal = true;
    }
  } else if (!PROTECTED_VIEWS[view] && !PUBLIC_VIEWS.has(view)) {
    view = 'inicio';
  }

  if (view === 'panel' && !isAdmin) {
    view = 'mio';
  }

  if ((isLogged || !shouldOpenLoginModal) && loginModalEl?.open) {
    closeTopLayer(loginModalEl, isLogged ? 'authenticated' : 'route-change');
  }

  if (view !== 'entrenamiento') {
    destroyTrainingSubmodules();
  }
  if (view !== 'inicio') {
    destroyPromoSimulator();
  }
  if (view !== 'encaje') {
    destroyEmbeddingProjectors('encaje-projector');
  }
  if (view !== 'panel') {
    destroyEmbeddingProjectors('admin-projector');
  }
  if (view !== 'mio') {
    destroyWellnessTimers();
  }

  runViewTransition(() => {
    document.querySelectorAll('section[data-view]').forEach((sec) => {
      sec.classList.toggle('on', sec.id === view);
    });
    updateNavAndHeader(view);
  });
  updateSeoMeta(view);

  if (landingAnchor && view === 'inicio') {
    const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    requestAnimationFrame(() => {
      $(landingAnchor)?.scrollIntoView({ behavior: reduced ? 'instant' : 'smooth', block: 'start' });
    });
  } else if (!shouldOpenLoginModal) {
    requestAnimationFrame(() => window.scrollTo({ top: 0, behavior: 'instant' }));
  }

  if (shouldOpenLoginModal) {
    openLoginModal({ reason: loginReason });
    return;
  }

  if (isLogged) {
    if (view === 'mio') await renderMiPanelView();
    if (view === 'tienda') await renderTiendaView();
    if (view === 'habitos') await renderHabitosView();
    if (view === 'red-social') await renderSocialNetworkView();
    if (view === 'entrenamiento') await renderEntrenamientoView();
    if (view === 'perfil') renderPerfilView({ onAccountDeleted: () => navigateTo('inicio') });
    if (view === 'encaje') renderEncajeView();
    if (view === 'noticias') await renderNoticiasView();
    if (view === 'pruebas') await renderPruebasView();
    if (view === 'agenda') await renderAgendaView();
    if (view === 'informes') await renderInformesView();
    if (view === 'panel') await renderAdminView();
  }
}

function registerServiceWorker() {
  if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost' || location.hostname === '127.0.0.1')) {
    navigator.serviceWorker.register('/sw.js').catch(() => {
      // Fallo silencioso en entornos sin SW
    });
  }
}

async function bootstrap() {
  initThemeToggle();
  initMobileDrawer();
  initLoginModal();
  setGuestDiscoverHandler((reason) => {
    destino = 'mio';
    openLoginModal({ reason });
  });
  renderGuestNotificationPopover();
  initGlobalSearch();
  initAccessibleFormValidation();
  enhanceDeclarativeTabs();
  initLandingStatic();
  initPromoSimulator();
  initLandingTrainingPreview();
  initConsentBar();
  initChatbot({ onNavigate: navigateTo });
  initProgressiveScrollEffects();

  // FIX P0: Un único manejador atómico para Iniciar (modal flotante) / Cerrar sesión
  const accesoBtn = $('acceso');
  accesoBtn?.addEventListener('click', async () => {
    if (accesoBtn.dataset.mode === 'logout') {
      accesoBtn.disabled = true;
      loggingOut = true;
      try {
        destino = 'mio';
        if (location.hash !== '#inicio') {
          history.replaceState(null, '', '#inicio');
        }
        await api.logout();
      } finally {
        loggingOut = false;
        accesoBtn.disabled = false;
      }
      await renderRoute();
    } else {
      destino = 'mio';
      openLoginModal();
    }
  });

  window.addEventListener('hashchange', () => {
    renderRoute();
  });

  api.onAuthChange(({ user }) => {
    if (user) {
      refreshNotificationCenter();
    } else {
      stopHabitScheduler();
      renderGuestNotificationPopover();
    }
    renderRoute();
  });

  await api.init();
  await renderRoute();
  registerServiceWorker();
}

bootstrap();
