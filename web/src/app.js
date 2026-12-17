/**
 * Orquestador principal SPA de Tú Asesor (v2.2).
 * - Enrutamiento seguro preservando destino pre-login.
 * - Fix P0: botón Cerrar sesión ejecuta await api.logout() de forma atómica.
 * - Tema claro / oscuro / sistema con persistencia sin PII.
 * - Simulacro promocional de 7 minutos en portada + fallback de scroll progress y reveals
 *   cumpliendo modern-web-guidance (scroll-progress-indicator, scroll-entry-exit-effects, motion).
 * - Registro seguro de Service Worker PWA.
 */
import { $, clear, el, runViewTransition } from './core/dom.js';
import { enhanceDeclarativeTabs } from './core/tabs.js';
import { initChatbot } from './features/chatbot.js';
import { initConsentBar } from './features/consent.js';
import { destroyPromoSimulator, initPromoSimulator } from './features/promoSimulator.js';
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
  renderPerfilView,
  renderPruebasView,
} from './features/views.js';
import { destroyWellnessTimers } from './features/wellnessCoach.js';
import { api } from './services/api.js';

const PROTECTED_VIEWS = {
  mio: 'Mi panel',
  entrenamiento: 'Entrenamiento',
  pruebas: 'Pruebas',
  perfil: 'Perfil',
  encaje: 'Encaje',
  agenda: 'Agenda',
  informes: 'Informes',
  noticias: 'Noticias',
  panel: 'Centro de mando',
};

const PUBLIC_VIEWS = new Set(['inicio', 'login', 'privacidad', 'eliminar-cuenta']);
const LANDING_ANCHORS = new Set([
  'servicios',
  'simulacro-promocional',
  'contacto',
]);
const VIEW_SEO = {
  inicio: {
    title: 'TuAsesorCM | Portafolio de Servicios y Simuladores 7 Minutos — Concursos de Mérito',
    description:
      'Transforma tu futuro: gana tu concurso de mérito en Colombia con estrategia, no con suerte. Diagnóstico estratégico de perfil, preparación enfocada al manual de funciones, acompañamiento personalizado y 11 simuladores de prueba de 7 minutos.',
  },
  login: {
    title: 'Iniciar sesión | Tú Asesor CNSC',
    description: 'Accede de forma segura a tu panel de seguimiento, simulacros CNSC, bienestar y agenda personalizada.',
  },
  entrenamiento: {
    title: 'Centro de Entrenamiento CNSC (64 Simulacros) | Tú Asesor',
    description: 'Entrena con 64 simulacros (3.260 preguntas TRI), 6 cursos interactivos y 125 documentos normativos.',
  },
  pruebas: {
    title: 'Portal de Pruebas Evaluadas en Servidor | Tú Asesor',
    description: 'Presenta pruebas cronometradas CNSC con calificación segura en servidor y reporte inmediato.',
  },
  mio: {
    title: 'Mi Panel y Bienestar Integral | Tú Asesor',
    description: 'Gestiona tu racha de estudio, tareas OPEC, apoyo emocional/motriz y análisis personalizado.',
  },
  privacidad: {
    title: 'Política de Privacidad (Ley 1581 de 2012) | Tú Asesor',
    description: 'Tratamiento transparente de datos personales, derechos ARCO y seguridad Zero-Trust en Tú Asesor.',
  },
  'eliminar-cuenta': {
    title: 'Eliminación de Cuenta y Datos Personales | Tú Asesor',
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

/**
 * Fallback ligero para scroll-progress-indicator y scroll-entry-exit-effects
 * cuando el navegador aún no soporta CSS Scroll-Driven Animations.
 * En navegadores modernos el efecto corre 100 % en CSS compositor sin listeners JS.
 */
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

  // Fallback elevación de header al hacer scroll cuando scroll-driven animations no están soportadas
  const header = document.querySelector('.site-header[data-elevate-on-scroll]');
  if (
    header &&
    (!window.CSS?.supports || !CSS.supports('(animation-timeline: scroll()) and (animation-range: 0% 100%)'))
  ) {
    const syncHeader = () => header.classList.toggle('is-scrolled', window.scrollY > 24);
    window.addEventListener('scroll', syncHeader, { passive: true });
    syncHeader();
  }

  // Contadores animados progresivos ([data-counter]) respetando prefers-reduced-motion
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

  // Fallback IntersectionObserver para [data-reveal] solo cuando CSS view() no está soportado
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
  const accesoBtn = $('acceso');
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

  const siteHeader = document.querySelector('.site-header');
  siteHeader?.classList.toggle('is-authenticated', isLogged);

  if (accesoBtn) {
    accesoBtn.textContent = isLogged ? 'Cerrar sesión' : 'Iniciar sesión';
    accesoBtn.dataset.mode = isLogged ? 'logout' : 'login';
  }
}

async function renderRoute() {
  const raw = location.hash.replace(/^#/, '') || 'inicio';
  const isLogged = Boolean(api.user && api.profile);
  const isAdmin = isLogged && (api.profile.rol === 'root' || api.profile.rol === 'admin');
  const landingAnchor = LANDING_ANCHORS.has(raw) ? raw : null;

  let view = landingAnchor ? 'inicio' : raw;
  if (PROTECTED_VIEWS[view] && !isLogged) {
    destino = view;
    view = 'login';
  } else if (!PROTECTED_VIEWS[view] && !PUBLIC_VIEWS.has(view)) {
    view = 'inicio';
  }

  if (view === 'login' && isLogged) {
    view = destino && PROTECTED_VIEWS[destino] ? destino : 'mio';
    destino = 'mio';
  }
  if (view === 'panel' && !isAdmin) {
    view = 'mio';
  }

  if (view !== 'entrenamiento') {
    destroyTrainingSubmodules();
  }
  if (view !== 'inicio') {
    destroyPromoSimulator();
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
    if (landingAnchor === 'encaje-rapido') $('lab-tab-opec')?.click();
    if (landingAnchor === 'simulacro-promocional') $('lab-tab-promo')?.click();
    const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    requestAnimationFrame(() => {
      $(landingAnchor)?.scrollIntoView({ behavior: reduced ? 'instant' : 'smooth', block: 'start' });
    });
  } else {
    requestAnimationFrame(() => window.scrollTo({ top: 0, behavior: 'instant' }));
  }

  if (view === 'login') {
    renderLoginView({
      onLoginSuccess: () => {
        const next = destino && PROTECTED_VIEWS[destino] ? destino : 'mio';
        destino = 'mio';
        navigateTo(next);
      },
    });
  } else if (isLogged) {
    if (view === 'mio') await renderMiPanelView();
    if (view === 'entrenamiento') await renderEntrenamientoView();
    if (view === 'perfil') renderPerfilView({ onAccountDeleted: () => navigateTo('inicio') });
    if (view === 'encaje') renderEncajeView();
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
  enhanceDeclarativeTabs();
  initLandingStatic();
  initPromoSimulator();
  initLandingTrainingPreview();
  initConsentBar();
  initChatbot({ onNavigate: navigateTo });
  initProgressiveScrollEffects();

  // FIX P0: Un único manejador atómico para Iniciar / Cerrar sesión (sin race condition con onclick)
  const accesoBtn = $('acceso');
  accesoBtn?.addEventListener('click', async () => {
    if (accesoBtn.dataset.mode === 'logout') {
      accesoBtn.disabled = true;
      try {
        await api.logout();
        destino = 'mio';
        navigateTo('inicio');
      } finally {
        accesoBtn.disabled = false;
      }
    } else {
      navigateTo('login');
    }
  });

  window.addEventListener('hashchange', () => {
    renderRoute();
  });

  api.onAuthChange(() => {
    renderRoute();
  });

  await api.init();
  await renderRoute();
  registerServiceWorker();
}

bootstrap();
