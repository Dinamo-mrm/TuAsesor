/**
 * Orquestador principal SPA de Tú Asesor (v2.0).
 * - Enrutamiento seguro preservando destino pre-login.
 * - Fix P0: botón Cerrar sesión ejecuta await api.logout() de forma atómica.
 * - Tema claro / oscuro / sistema con persistencia sin PII.
 * - Registro seguro de Service Worker PWA.
 */
import { $, clear, el, runViewTransition } from './core/dom.js';
import { initChatbot } from './features/chatbot.js';
import { initConsentBar } from './features/consent.js';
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
  panel: 'Usuarios',
};

const PUBLIC_VIEWS = new Set(['inicio', 'login', 'privacidad', 'eliminar-cuenta']);
const THEME_KEY = 'ta-theme';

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

  if (accesoBtn) {
    accesoBtn.textContent = isLogged ? 'Cerrar sesión' : 'Iniciar sesión';
    accesoBtn.dataset.mode = isLogged ? 'logout' : 'login';
  }
}

async function renderRoute() {
  const raw = location.hash.replace(/^#/, '') || 'inicio';
  const isLogged = Boolean(api.user && api.profile);
  const isAdmin = isLogged && (api.profile.rol === 'root' || api.profile.rol === 'admin');

  let view = raw;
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

  runViewTransition(() => {
    document.querySelectorAll('section[data-view]').forEach((sec) => {
      sec.classList.toggle('on', sec.id === view);
    });
    updateNavAndHeader(view);
  });
  requestAnimationFrame(() => window.scrollTo({ top: 0, behavior: 'instant' }));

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
  initLandingStatic();
  initLandingTrainingPreview();
  initConsentBar();
  initChatbot({ onNavigate: navigateTo });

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
