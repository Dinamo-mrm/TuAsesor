/**
 * Orquestador principal SPA de TuAsesorCM (v4.2 — Dashboard-First, Pestañas Optimizadas, Navegación Agrupada).
 * - Dashboard como página principal en todos los estados (Público, Aspirante #mio y Ejecutivo #panel).
 * - Enrutamiento seguro preservando destino pre-login (14 vistas data-view).
 * - Fix P0: botón Cerrar sesión ejecuta await api.logout() de forma atómica.
 * - Drawer móvil accesible + Barra Inferior Móvil (<= 1023px) + Sidebar Oscuro Persistente (>= 1024px).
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
import { getMatchedPostulations } from './features/postulationsEngine.js';
import { initPromo2027Modal, openPromo2027Modal } from './features/promoCourses2027.js';
import { destroyPromoSimulator, initPromoSimulator } from './features/promoSimulator.js';
import {
  destroyPublicDashboardWidgets,
  initPublicDashboard,
  selectPublicDashboardTab,
} from './features/publicDashboard.js';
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
  panel: 'Dashboard Ejecutivo',
  mio: 'Mi Dashboard',
  entrenamiento: 'Entrenamiento y Pruebas',
  pruebas: 'Entrenamiento y Pruebas',
  informes: 'Informes y PDCA',
  noticias: 'Postulaciones',
  habitos: 'Hábitos & Alertas',
  'red-social': 'Comunidad',
  encaje: 'Encaje OPEC 3D',
  tienda: 'Tienda y Pagos',
  agenda: 'Agenda 1:1',
  perfil: 'Mi Perfil',
};

const PUBLIC_VIEWS = new Set(['inicio', 'privacidad', 'eliminar-cuenta']);
const LANDING_ANCHORS = new Set(['servicios', 'simulacro-promocional', 'contacto', 'public-dash-tabs']);

const SVG_NS = 'http://www.w3.org/2000/svg';
const NAV_ICON_PATHS = {
  dashboard: ['M3 3h7v9H3z', 'M14 3h7v5h-7z', 'M14 12h7v9h-7z', 'M3 16h7v5H3z'],
  home: ['M3 10.5L12 3l9 7.5', 'M5 9.5V20h14V9.5'],
  book: ['M4 19.5A2.5 2.5 0 0 1 6.5 17H20', 'M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z'],
  check: ['M9 11l3 3L22 4', 'M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11'],
  chart: ['M3 3v18h18', 'M7 15l4-4 3 3 5-6'],
  bell: ['M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9', 'M13.73 21a2 2 0 0 1-3.46 0'],
  flame: ['M12 2c.5 4.2-3 6.2-3 10a5 5 0 0 0 10 0c0-3.5-2.5-6.2-4-8.5-.2 1.8-1.4 3-3 3.5'],
  users: ['M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2', 'M9 7a4 4 0 1 0 0-8 4 4 0 0 0 0 8', 'M23 21v-2a4 4 0 0 0-3-3.87', 'M16 3.13a4 4 0 0 1 0 7.75'],
  cube: ['M12 2l9 5-9 5-9-5 9-5z', 'M3 7v10l9 5 9-5V7', 'M12 12v10'],
  bag: ['M6 2L3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-4z', 'M3 6h18', 'M16 10a4 4 0 0 1-8 0'],
  calendar: ['M3 5h18v16H3z', 'M16 3v4', 'M8 3v4', 'M3 10h18'],
  user: ['M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2', 'M12 7a4 4 0 1 0 0-8 4 4 0 0 0 0 8'],
  shield: ['M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z'],
  menu: ['M3 6h18', 'M3 12h18', 'M3 18h18'],
  login: ['M15 3h4a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-4', 'M10 17l5-5-5-5', 'M15 12H3'],
};

function createNavIcon(name) {
  const svg = document.createElementNS(SVG_NS, 'svg');
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('width', '17');
  svg.setAttribute('height', '17');
  svg.setAttribute('fill', 'none');
  svg.setAttribute('stroke', 'currentColor');
  svg.setAttribute('stroke-width', '2');
  svg.setAttribute('stroke-linecap', 'round');
  svg.setAttribute('stroke-linejoin', 'round');
  svg.setAttribute('aria-hidden', 'true');
  svg.setAttribute('class', 'nav-item-icon');
  const paths = NAV_ICON_PATHS[name] || NAV_ICON_PATHS.dashboard;
  for (const d of paths) {
    const p = document.createElementNS(SVG_NS, 'path');
    p.setAttribute('d', d);
    svg.appendChild(p);
  }
  return svg;
}

function getDefaultDashboardView() {
  if (!api.user || !api.profile) return 'inicio';
  return api.profile.rol === 'root' || api.profile.rol === 'admin' ? 'panel' : 'mio';
}

const VIEW_SEO = {
  inicio: {
    title: 'TuAsesorCM | Dashboard Principal, Portafolio y Simuladores 7 Minutos — Concursos de Mérito',
    description:
      'Transforma tu futuro: gana tu concurso de mérito en Colombia con estrategia, no con suerte. Dashboard interactivo, diagnóstico estratégico de perfil, preparación enfocada al manual de funciones, Proyector 3D CNSC y 11 simuladores de prueba de 7 minutos.',
  },
  tienda: {
    title: 'Tienda Oficial y Mercado Pago | TuAsesorCM',
    description:
      'Adquiere acceso a 64 simulacros CNSC, auditoría SIMO, formación certificable (+10 pts HV) y acompañamiento 360° con Mercado Pago y registro de pagos.',
  },
  login: {
    title: 'Iniciar sesión | TuAsesorCM',
    description: 'Accede de forma segura a tu Dashboard, simulacros CNSC, bienestar, pagos y agenda personalizada.',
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
    title: 'Mi Dashboard y Bienestar Integral | TuAsesorCM',
    description: 'Dashboard personalizado con racha de estudio, KPIs, tareas OPEC, apoyo emocional/motriz y análisis continuo.',
  },
  perfil: {
    title: 'Mi Perfil y Seguridad | TuAsesorCM',
    description: 'Actualiza tu perfil profesional CNSC, privacidad Ley 1581 y seguridad de cuenta.',
  },
  encaje: {
    title: 'Simulador de Encaje OPEC 3D | TuAsesorCM',
    description: 'Calcula tu afinidad orientadora frente a niveles Asistencial, Técnico y Profesional CNSC con Proyector 3D.',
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
    description: 'Programa tus alertas diarias de hábito con noticias de postulaciones, motivación y recordatorios del pódcast Hablemos de Mérito.',
  },
  'red-social': {
    title: 'Comunidad y Círculo de Mérito | TuAsesorCM',
    description: 'Conecta con aspirantes de tu misma convocatoria CNSC, envía ánimo, celebra rachas y crece en comunidad.',
  },
  noticias: {
    title: 'Postulaciones Compatibles con tu Perfil | TuAsesorCM',
    description: 'Radar actualizado de convocatorias y noticias CNSC donde puedes aplicar según tu formación y experiencia.',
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

let destino = '';
let loginModalEl = null;
let wasLogged = false;
let loggingOut = false;

function resolvePostLoginView() {
  const defaultView = getDefaultDashboardView();
  const isAdmin = api.profile?.rol === 'root' || api.profile?.rol === 'admin';
  if (destino && PROTECTED_VIEWS[destino]) {
    if (destino === 'panel' && !isAdmin) return defaultView;
    const chosen = destino;
    destino = '';
    return chosen;
  }
  destino = '';
  return defaultView;
}

function openLoginModal({ reason = '' } = {}) {
  if (api.user && api.profile) {
    navigateTo(resolvePostLoginView());
    return;
  }
  const modal = loginModalEl || $('login-modal');
  if (!modal) return;
  loginModalEl = modal;

  const sub = $('login-modal-subtitle');
  if (sub) {
    sub.textContent =
      reason ||
      'Ingresa con tu usuario o correo autorizado para acceder a tu Dashboard, simulacros y acompañamiento.';
  }

  renderLoginView({
    onLoginSuccess: async () => {
      await closeTopLayer(modal, 'authenticated');
      navigateTo(resolvePostLoginView());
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
    destino = '';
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
    tag: 'Hábito · Racha Diaria',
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
    if (/2027|proyecci|ofim[aá]tica|excel|archivo|redacci[oó]n|atenci[oó]n al cliente|estad[ií]stica/.test(q)) {
      openPromo2027Modal({ force: true });
      return;
    }
    if (/pago|mercado|tienda|precio|pack|comprar|simo|hv/.test(q)) {
      if (api.user) {
        navigateTo('tienda');
      } else {
        selectPublicDashboardTab('pub-panel-tienda');
      }
    } else if (/3d|proyector|embedding|umap|tsne/.test(q)) {
      if (api.user) {
        navigateTo(api.profile?.rol === 'root' || api.profile?.rol === 'admin' ? 'panel' : 'encaje');
      } else {
        selectPublicDashboardTab('pub-panel-proyector');
      }
    } else if (/habito|racha|alerta|duolingo|podcast|spotify|recordatorio/.test(q) && api.user) {
      navigateTo('habitos');
    } else if (/comunidad|red|social|amigo|companero|circulo/.test(q) && api.user) {
      navigateTo('red-social');
    } else if (/noticia|postulac|convocatoria|vacante/.test(q)) {
      if (api.user) {
        navigateTo('noticias');
      } else {
        selectPublicDashboardTab('pub-panel-postulaciones');
      }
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
      selectPublicDashboardTab('pub-panel-resumen');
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

function buildNavGroups(isLogged, isAdmin) {
  if (!isLogged) {
    return [
      {
        title: 'Dashboard',
        items: [
          { key: 'inicio', href: '#inicio', label: 'Inicio y Simuladores', icon: 'dashboard', badge: '11', pubTab: 'pub-panel-resumen' },
          { key: 'pub-3d', href: '#public-dash-tabs', label: 'Proyector 3D CNSC', icon: 'cube', badge: '3D', pubTab: 'pub-panel-proyector' },
          { key: 'pub-tienda', href: '#public-dash-tabs', label: 'Tienda Mercado Pago', icon: 'bag', badge: '2', pubTab: 'pub-panel-tienda' },
          { key: 'pub-post', href: '#public-dash-tabs', label: 'Postulaciones CNSC', icon: 'bell', pubTab: 'pub-panel-postulaciones' },
        ],
      },
      {
        title: 'TuAsesorCM',
        items: [
          { key: 'servicios', href: '#servicios', label: 'Portafolio 3 Fases', icon: 'book' },
          { key: 'contacto', href: '#contacto', label: 'Contacto César Montes', icon: 'user' },
          { key: 'privacidad', href: '#privacidad', label: 'Privacidad Ley 1581', icon: 'shield' },
        ],
      },
    ];
  }

  let eligibleCount = 0;
  try {
    eligibleCount = getMatchedPostulations(api.profile, []).filter((n) => n.match?.eligible).length;
  } catch {
    eligibleCount = 0;
  }

  const principal = [];
  if (isAdmin) {
    principal.push({ key: 'panel', href: '#panel', label: 'Dashboard Ejecutivo', icon: 'dashboard' });
    principal.push({ key: 'mio', href: '#mio', label: 'Mi Dashboard', icon: 'home' });
  } else {
    principal.push({ key: 'mio', href: '#mio', label: 'Mi Dashboard', icon: 'dashboard' });
  }
  principal.push(
    { key: 'entrenamiento', href: '#entrenamiento', label: 'Entrenamiento CNSC', icon: 'book', badge: '64' },
    { key: 'informes', href: '#informes', label: 'Informes y PDCA', icon: 'chart' }
  );

  const crecimiento = [
    { key: 'noticias', href: '#noticias', label: 'Postulaciones', icon: 'bell', badge: eligibleCount ? String(eligibleCount) : '' },
    { key: 'habitos', href: '#habitos', label: 'Hábitos y Racha', icon: 'flame' },
    { key: 'red-social', href: '#red-social', label: 'Comunidad', icon: 'users' },
    { key: 'encaje', href: '#encaje', label: 'Encaje OPEC 3D', icon: 'cube' },
  ];

  const gestion = [
    { key: 'tienda', href: '#tienda', label: 'Tienda y Pagos', icon: 'bag' },
    { key: 'agenda', href: '#agenda', label: 'Agenda 1:1', icon: 'calendar' },
    { key: 'perfil', href: '#perfil', label: 'Mi Perfil', icon: 'user' },
  ];

  return [
    { title: 'Principal', items: principal },
    { title: 'Crecimiento', items: crecimiento },
    { title: 'Gestión', items: gestion },
  ];
}

function renderMobileBottomNav(activeView, isLogged, isAdmin) {
  const bar = $('mobile-bottom-nav');
  if (!bar) return;
  clear(bar);

  const dashView = isAdmin ? 'panel' : 'mio';
  const items = isLogged
    ? [
        { type: 'link', key: dashView, href: `#${dashView}`, label: 'Dashboard', icon: 'dashboard' },
        { type: 'link', key: 'entrenamiento', href: '#entrenamiento', label: 'Entrenar', icon: 'book' },
        { type: 'link', key: 'habitos', href: '#habitos', label: 'Hábitos', icon: 'flame' },
        { type: 'link', key: 'red-social', href: '#red-social', label: 'Comunidad', icon: 'users' },
        { type: 'drawer', key: 'menu', label: 'Menú', icon: 'menu' },
      ]
    : [
        { type: 'pubtab', key: 'inicio', href: '#inicio', pubTab: 'pub-panel-resumen', label: 'Dashboard', icon: 'dashboard' },
        { type: 'pubtab', key: 'pub-3d', href: '#public-dash-tabs', pubTab: 'pub-panel-proyector', label: '3D CNSC', icon: 'cube' },
        { type: 'pubtab', key: 'pub-tienda', href: '#public-dash-tabs', pubTab: 'pub-panel-tienda', label: 'Tienda MP', icon: 'bag' },
        { type: 'login', key: 'login', label: 'Ingresar', icon: 'login' },
        { type: 'drawer', key: 'menu', label: 'Menú', icon: 'menu' },
      ];

  for (const item of items) {
    if (item.type === 'drawer') {
      const btn = el('button', null, bar, {
        type: 'button',
        className: 'mob-nav-item',
        'aria-label': 'Abrir menú completo',
      });
      btn.appendChild(createNavIcon(item.icon));
      el('span', item.label, btn);
      btn.addEventListener('click', () => $('drawer-open')?.click());
    } else if (item.type === 'login') {
      const btn = el('button', null, bar, {
        type: 'button',
        className: 'mob-nav-item is-accent',
      });
      btn.appendChild(createNavIcon(item.icon));
      el('span', item.label, btn);
      btn.addEventListener('click', () => {
        destino = '';
        openLoginModal();
      });
    } else {
      const isCurrent = item.key === activeView;
      const a = el('a', null, bar, {
        href: item.href,
        className: `mob-nav-item${isCurrent ? ' on' : ''}`,
        'aria-current': isCurrent ? 'page' : undefined,
      });
      a.appendChild(createNavIcon(item.icon));
      el('span', item.label, a);
      if (item.pubTab) {
        a.addEventListener('click', (e) => {
          e.preventDefault();
          if (location.hash !== '#inicio') history.replaceState(null, '', '#inicio');
          selectPublicDashboardTab(item.pubTab);
          if (item.pubTab === 'pub-panel-resumen') {
            window.scrollTo({ top: 0, behavior: 'smooth' });
          } else {
            $('public-dash-tabs')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
          }
        });
      }
    }
  }
}

function updateNavAndHeader(activeView) {
  const nav = $('nav');
  const drawerLinks = $('drawer-links');
  const accesoBtn = $('acceso');
  const userBadge = $('user-badge');
  const brandLink = $('brand-home-link');
  const isLogged = Boolean(api.user && api.profile);
  const isAdmin = isLogged && (api.profile.rol === 'root' || api.profile.rol === 'admin');
  const groups = buildNavGroups(isLogged, isAdmin);

  if (brandLink) {
    brandLink.setAttribute('href', `#${getDefaultDashboardView()}`);
  }

  clear(nav);
  for (const grp of groups) {
    const grpEl = el('div', null, nav, { className: 'nav-group' });
    el('div', grp.title, grpEl, { className: 'sidebar-section-label' });
    for (const item of grp.items) {
      const isCurrent = item.key === activeView || (item.key === 'entrenamiento' && activeView === 'pruebas');
      const a = el('a', null, grpEl, {
        href: item.href,
        className: isCurrent ? 'on' : '',
        'aria-current': isCurrent ? 'page' : undefined,
      });
      a.appendChild(createNavIcon(item.icon));
      el('span', item.label, a, { className: 'nav-item-text' });
      if (item.badge) {
        el('span', item.badge, a, { className: 'nav-pill-badge' });
      }
      if (item.pubTab) {
        a.addEventListener('click', (e) => {
          if (!isLogged && $('inicio')?.classList.contains('on')) {
            e.preventDefault();
            nav.querySelectorAll('a').forEach((n) => {
              n.classList.remove('on');
              n.removeAttribute('aria-current');
            });
            a.classList.add('on');
            a.setAttribute('aria-current', 'page');
            selectPublicDashboardTab(item.pubTab);
            if (item.pubTab === 'pub-panel-resumen') {
              window.scrollTo({ top: 0, behavior: 'smooth' });
            } else {
              $('public-dash-tabs')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
            }
          }
        });
      }
    }
  }

  // Actualizar tarjeta CTA del sidebar según contexto
  const ctaTitle = $('sidebar-cta-title');
  const ctaDesc = $('sidebar-cta-desc');
  const ctaBtn = $('sidebar-cta-btn');
  if (ctaTitle && ctaDesc && ctaBtn) {
    if (isLogged) {
      ctaTitle.textContent = isAdmin ? 'Centro de Pagos MP' : 'Potencia tu carrera pública';
      ctaDesc.textContent = isAdmin
        ? 'Supervisa mensualidades, registros de pago y tienda oficial.'
        : 'Accede a 64 simulacros, auditoría SIMO y asesoría 1:1.';
      ctaBtn.textContent = 'Ir a la Tienda →';
      ctaBtn.setAttribute('href', '#tienda');
      ctaBtn.removeAttribute('data-open-login');
    } else {
      ctaTitle.textContent = 'Tu Dashboard de Mérito';
      ctaDesc.textContent = 'Activa tu racha diaria, postulaciones compatibles y 64 simulacros.';
      ctaBtn.textContent = 'Ingresar a mi panel →';
      ctaBtn.setAttribute('href', '#login');
      ctaBtn.setAttribute('data-open-login', '');
    }
  }

  if (drawerLinks) {
    clear(drawerLinks);
    for (const grp of groups) {
      el('div', grp.title, drawerLinks, { className: 'drawer-group-label' });
      for (const item of grp.items) {
        const isCurrent = item.key === activeView || (item.key === 'entrenamiento' && activeView === 'pruebas');
        const a = el('a', null, drawerLinks, {
          href: item.href,
          className: isCurrent ? 'on' : '',
          'aria-current': isCurrent ? 'page' : undefined,
        });
        a.appendChild(createNavIcon(item.icon));
        el('span', item.label, a, { className: 'nav-item-text' });
        if (item.badge) {
          el('span', item.badge, a, { className: 'nav-pill-badge' });
        }
        if (item.pubTab) {
          a.addEventListener('click', (e) => {
            if (!isLogged && $('inicio')?.classList.contains('on')) {
              e.preventDefault();
              selectPublicDashboardTab(item.pubTab);
            }
          });
        }
      }
    }
    if (isLogged) {
      el('div', 'Público', drawerLinks, { className: 'drawer-group-label' });
      const pubLink = el('a', null, drawerLinks, { href: '#portada' });
      pubLink.appendChild(createNavIcon('home'));
      el('span', 'Ver portada y 7 min', pubLink, { className: 'nav-item-text' });
    }
    drawerLinks.querySelectorAll('a').forEach((a) => {
      a.addEventListener('click', () => {
        const d = $('mobile-drawer');
        if (d?.open) d.close();
        $('drawer-open')?.setAttribute('aria-expanded', 'false');
      });
    });
  }

  renderMobileBottomNav(activeView, isLogged, isAdmin);

  const siteHeader = document.querySelector('.site-header');
  siteHeader?.classList.toggle('is-authenticated', isLogged);
  document.body.classList.toggle('is-authenticated', isLogged);

  if (userBadge) {
    if (isLogged) {
      const rawName = String(api.profile.nombre || api.profile.email || 'Usuario').trim();
      const parts = rawName.split(/\s+/).filter(Boolean);
      const shortName =
        parts.length >= 2 && parts[0].toLowerCase() === 'aspirante'
          ? `${parts[0]} ${parts[1]}`
          : parts[0] || 'Usuario';
      const rolTag = api.profile.rol === 'root' ? 'Root' : api.profile.rol === 'admin' ? 'Admin' : 'Perfil';
      userBadge.textContent =
        shortName.toLowerCase() === rolTag.toLowerCase() ? shortName : `${shortName} · ${rolTag}`;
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
    destino = '';
    if (location.hash && location.hash !== '#inicio') {
      history.replaceState(null, '', '#inicio');
    }
    if (loginModalEl?.open) {
      await closeTopLayer(loginModalEl, 'logout');
    }
  }

  const rawHash = location.hash.replace(/^#/, '');
  const raw = rawHash || 'inicio';
  const isAdmin = isLogged && (api.profile.rol === 'root' || api.profile.rol === 'admin');
  const landingAnchor = LANDING_ANCHORS.has(raw) ? raw : null;

  let view = landingAnchor ? 'inicio' : raw;
  let shouldOpenLoginModal = false;
  let loginReason = '';

  // Dashboard-First: al iniciar sesión, la raíz o #inicio redirige automáticamente al Dashboard correspondiente
  if (raw === 'portada') {
    view = 'inicio';
  } else if (isLogged && (!rawHash || raw === 'inicio') && !landingAnchor) {
    view = getDefaultDashboardView();
    if (location.hash !== `#${view}`) {
      history.replaceState(null, '', `#${view}`);
    }
  } else if (view === 'login') {
    if (isLogged) {
      view = resolvePostLoginView();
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
    view = isLogged ? getDefaultDashboardView() : 'inicio';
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
    destroyPublicDashboardWidgets();
  }
  if (view !== 'encaje') {
    destroyEmbeddingProjectors('encaje-projector');
  }
  if (view !== 'panel') {
    destroyEmbeddingProjectors('admin-projector');
  }
  if (view !== 'mio') {
    destroyWellnessTimers();
    destroyEmbeddingProjectors('mio-projector');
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
    if (view === 'mio' || view === 'panel') {
      setTimeout(() => {
        if (api.user && (location.hash === '#mio' || location.hash === '#panel')) {
          openPromo2027Modal({ isAccount: true });
        }
      }, 260);
    }
  } else if (view === 'inicio' && !shouldOpenLoginModal && !justLoggedOut) {
    setTimeout(() => {
      if (!api.user && (!location.hash || location.hash === '#inicio')) {
        openPromo2027Modal({ isAccount: false });
      }
    }, 260);
  }
}

function registerServiceWorker() {
  if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost' || location.hostname === '127.0.0.1')) {
    const hadController = Boolean(navigator.serviceWorker.controller);
    let refreshing = false;
    navigator.serviceWorker.addEventListener('controllerchange', () => {
      if (!hadController || refreshing) return;
      refreshing = true;
      window.location.reload();
    });
    navigator.serviceWorker
      .register('/sw.js')
      .then((reg) => reg.update().catch(() => {}))
      .catch(() => {
        // Fallo silencioso en entornos sin SW
      });
  }
}

async function bootstrap() {
  initThemeToggle();
  initMobileDrawer();
  initLoginModal();
  initPromo2027Modal();
  setGuestDiscoverHandler((reason) => {
    destino = '';
    openLoginModal({ reason });
  });
  renderGuestNotificationPopover();
  initGlobalSearch();
  initAccessibleFormValidation();
  enhanceDeclarativeTabs();
  initLandingStatic();
  initPromoSimulator();
  initPublicDashboard({
    onOpenLogin: () => {
      destino = '';
      openLoginModal();
    },
  });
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
        destino = '';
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
      destino = '';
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
