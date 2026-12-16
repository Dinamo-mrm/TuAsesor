/**
 * Gestor no bloqueante de consentimiento analítico (Ley 1581 + privacidad por diseño).
 * Nunca usa window.confirm(); utiliza una barra inferior compacta (<15 % viewport).
 */
import { CFG } from '../../config.js';
import { $ } from '../core/dom.js';

const CONSENT_KEY = 'ta-analytics-consent';
let analyticsLoaded = false;

export function getAnalyticsConsent() {
  try {
    return localStorage.getItem(CONSENT_KEY);
  } catch {
    return null;
  }
}

export function setAnalyticsConsent(value) {
  try {
    localStorage.setItem(CONSENT_KEY, value);
  } catch {
    // Ignorar si almacenamiento bloqueado
  }
  if (value === 'granted') {
    loadAnalyticsScript();
  }
}

function loadAnalyticsScript() {
  const id = CFG.analyticsId || CFG.firebase?.measurementId || '';
  if (!id || analyticsLoaded) return;
  analyticsLoaded = true;
  const script = document.createElement('script');
  script.async = true;
  script.src = `https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(id)}`;
  document.head.appendChild(script);
  window.dataLayer = window.dataLayer || [];
  window.gtag = function gtag() {
    window.dataLayer.push(arguments);
  };
  window.gtag('js', new Date());
  window.gtag('config', id, { anonymize_ip: true });
}

export function initConsentBar() {
  const bar = $('consent-bar');
  const acceptBtn = $('consent-accept');
  const rejectBtn = $('consent-reject');
  const reopenBtn = $('footer-consent-btn');
  if (!bar) return;

  const hasAnalyticsConfigured = Boolean(CFG.analyticsId || CFG.firebase?.measurementId);
  const saved = getAnalyticsConsent();

  if (saved === 'granted') {
    loadAnalyticsScript();
    bar.hidden = true;
  } else if (saved === 'denied' || !hasAnalyticsConfigured) {
    bar.hidden = true;
  } else {
    bar.hidden = false;
  }

  acceptBtn?.addEventListener('click', () => {
    setAnalyticsConsent('granted');
    bar.hidden = true;
  });

  rejectBtn?.addEventListener('click', () => {
    setAnalyticsConsent('denied');
    bar.hidden = true;
  });

  reopenBtn?.addEventListener('click', () => {
    bar.hidden = false;
    acceptBtn?.focus();
  });
}
