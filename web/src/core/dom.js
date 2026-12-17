/**
 * Utilidades seguras de DOM, formato y exportación CSV.
 * Regla de seguridad: 100 % createElement / textContent, CERO innerHTML.
 */

export const $ = (id) => document.getElementById(id);

export function clear(node) {
  if (node) node.replaceChildren();
}

export function el(tag, text = null, parent = null, attrs = {}) {
  const node = document.createElement(tag);
  if (text !== null && text !== undefined) {
    node.textContent = String(text);
  }
  for (const [key, val] of Object.entries(attrs || {})) {
    if (val === undefined || val === null) continue;
    if (key === 'dataset' && typeof val === 'object') {
      Object.assign(node.dataset, val);
    } else if (key === 'style') {
      // Aplicar declaraciones vía CSSOM setProperty para cumplir CSP estricta (style-src 'self' sin 'unsafe-inline')
      if (typeof val === 'string') {
        for (const decl of val.split(';')) {
          const colon = decl.indexOf(':');
          if (colon === -1) continue;
          const prop = decl.slice(0, colon).trim();
          const propVal = decl.slice(colon + 1).trim();
          if (prop && propVal) node.style.setProperty(prop, propVal);
        }
      } else if (typeof val === 'object') {
        for (const [prop, propVal] of Object.entries(val)) {
          if (propVal !== undefined && propVal !== null) {
            node.style.setProperty(prop, String(propVal));
          }
        }
      }
    } else if (key.startsWith('aria-') || key === 'role' || key === 'for' || key === 'scope' || key === 'autocomplete' || key === 'autocorrect' || key === 'autocapitalize' || key === 'enterkeyhint' || key === 'inputmode') {
      node.setAttribute(key, String(val));
    } else {
      node[key] = val;
    }
  }
  if (parent) parent.appendChild(node);
  return node;
}

export function setStatus(node, message, kind = '') {
  if (!node) return;
  node.textContent = message || '';
  node.classList.remove('is-error', 'is-ok');
  if (kind === 'error') node.classList.add('is-error');
  if (kind === 'ok') node.classList.add('is-ok');
}

export function formatDateCO(value) {
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) return 'Fecha por confirmar';
  return date.toLocaleString('es-CO', {
    dateStyle: 'medium',
    timeStyle: 'short',
  });
}

export function formatShortDateCO(value) {
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) return '-';
  return date.toLocaleDateString('es-CO');
}

/**
 * Escapa celdas CSV neutralizando Formula Injection (=, +, -, @, Tab, CR).
 * @param {unknown} raw
 * @returns {string}
 */
export function escapeCsvCell(raw) {
  let str = String(raw ?? '');
  if (/^[=+\-@\t\r]/.test(str)) {
    str = `'${str}`;
  }
  return `"${str.replace(/"/g, '""')}"`;
}

/**
 * Ejecuta una transición de vista progresiva respetando prefers-reduced-motion.
 * @param {() => void} updateFn
 */
export function runViewTransition(updateFn) {
  const prefersReduced =
    typeof window !== 'undefined' &&
    window.matchMedia &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (!prefersReduced && typeof document.startViewTransition === 'function') {
    try {
      const vt = document.startViewTransition(() => updateFn());
      if (vt && vt.ready) vt.ready.catch(() => {});
      if (vt && vt.finished) vt.finished.catch(() => {});
      return;
    } catch {
      // Fallback directo si hay transición concurrente
    }
  }
  updateFn();
}

export function buildGoogleCalendarUrl(titulo, inicioISO) {
  const start = new Date(inicioISO);
  const end = new Date(start.getTime() + 60 * 60 * 1000);
  const fmt = (d) => d.toISOString().replace(/[-:]|\.\d{3}/g, '');
  return `https://calendar.google.com/calendar/render?action=TEMPLATE&text=${encodeURIComponent(
    `${titulo} - Tú Asesor`
  )}&dates=${fmt(start)}/${fmt(end)}`;
}
