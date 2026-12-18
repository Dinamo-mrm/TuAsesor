/**
 * Accesibilidad moderna de formularios y diálogos (modern-web-guidance):
 *  - accessible-error-announcement: sincroniza aria-invalid + aria-describedby con :user-invalid
 *    y anuncia errores mediante una única región aria-live="polite" sin falsos positivos al cargar.
 *  - light-dismiss-a-dialog + dialog: habilita closedby="any" con fallback pointerdown+pointerup para Safari.
 *  - animate-to-from-top-layer: sonda canTransitionDisplay() + fallback data-closing para Firefox/Safari.
 */

let announcerEl = null;
let announceTimer = null;
let announcedField = null;
let boundGlobally = false;

const flagged = new WeakSet();
const announced = new WeakSet();

function ensureAnnouncer() {
  if (announcerEl || typeof document === 'undefined') return announcerEl;
  announcerEl = document.createElement('div');
  announcerEl.setAttribute('aria-live', 'polite');
  announcerEl.className = 'visually-hidden';
  document.body.append(announcerEl);
  return announcerEl;
}

function linkError(field, shown) {
  const errorId = field.dataset?.error;
  if (!errorId) return;
  const ids = (field.getAttribute('aria-describedby') || '')
    .split(/\s+/)
    .filter((id) => id && id !== errorId);
  if (shown) ids.push(errorId);
  if (ids.length) field.setAttribute('aria-describedby', ids.join(' '));
  else field.removeAttribute('aria-describedby');
}

function announceError(field) {
  const errNode = field.dataset?.error ? document.getElementById(field.dataset.error) : null;
  if (!errNode) return;
  const announcer = ensureAnnouncer();
  if (!announcer) return;
  const labelTxt = field.labels?.[0]?.textContent?.trim();
  clearTimeout(announceTimer);
  announcer.textContent = '';
  announcedField = field;
  announceTimer = setTimeout(() => {
    announcer.textContent = `${labelTxt ? `${labelTxt}: ` : ''}${errNode.textContent.trim()}`;
  }, 450);
}

function syncFieldAria(field, announce = false) {
  if (!field?.matches?.('input, select, textarea')) return;
  const supportsUserInvalid = typeof CSS !== 'undefined' && CSS.supports?.('selector(:user-invalid)');
  const invalid = supportsUserInvalid ? field.matches(':user-invalid') : !field.validity.valid && flagged.has(field);

  if (invalid) {
    if (announce && !announced.has(field)) {
      announceError(field);
      announced.add(field);
    }
    field.setAttribute('aria-invalid', 'true');
    linkError(field, true);
    flagged.add(field);
  } else if (flagged.has(field) || field.getAttribute('aria-invalid') !== 'true') {
    field.setAttribute('aria-invalid', 'false');
    linkError(field, false);
    flagged.delete(field);
    announced.delete(field);
    if (announcedField === field && announcerEl) {
      clearTimeout(announceTimer);
      announcerEl.textContent = '';
    }
  }
}

/**
 * Inicializa la sincronización global de aria-invalid con :user-invalid una sola vez.
 */
export function initAccessibleFormValidation() {
  if (boundGlobally || typeof document === 'undefined') return;
  boundGlobally = true;
  ensureAnnouncer();

  document.querySelectorAll('input, select, textarea').forEach((f) => {
    if (!f.hasAttribute('aria-invalid')) f.setAttribute('aria-invalid', 'false');
  });

  document.addEventListener('blur', (e) => syncFieldAria(e.target, true), true);
  document.addEventListener('input', (e) => {
    if (e.target?.hasAttribute?.('aria-invalid')) syncFieldAria(e.target, false);
  });
  document.addEventListener('change', (e) => syncFieldAria(e.target, true), true);
  document.addEventListener(
    'invalid',
    (e) => {
      flagged.add(e.target);
      announced.add(e.target);
      syncFieldAria(e.target, false);
    },
    true
  );
  document.addEventListener(
    'reset',
    (e) => {
      setTimeout(() => {
        if (e.target?.elements) {
          Array.from(e.target.elements).forEach((elNode) => syncFieldAria(elNode, false));
        }
      }, 0);
    },
    true
  );
}

let supportsDisplayTransition;

/**
 * Sonda real de soporte discreto para transición de `display` (evita falso positivo en Firefox 129+, bug 1882408).
 */
function canTransitionDisplay() {
  if (supportsDisplayTransition !== undefined) return supportsDisplayTransition;
  if (!window.CSS?.supports?.('transition-behavior', 'allow-discrete') || !document.body) {
    return false;
  }
  const probe = document.createElement('div');
  probe.style.cssText = 'transition: display 1s allow-discrete !important; display: block;';
  document.body.appendChild(probe);
  getComputedStyle(probe).display;
  probe.style.display = 'none';
  supportsDisplayTransition = getComputedStyle(probe).display === 'block';
  probe.remove();
  return supportsDisplayTransition;
}

export function supportsTopLayerExit() {
  return Boolean(window.CSS?.supports?.('overlay', 'auto') && canTransitionDisplay());
}

/**
 * Cierra un <dialog> en top layer con animación de salida suave incluso en navegadores sin overlay/display discreto.
 * @param {HTMLDialogElement} dialog
 * @param {string} [returnValue]
 */
export async function closeTopLayer(dialog, returnValue) {
  if (!dialog || !dialog.open) return;
  if (dialog.hasAttribute('data-closing')) return;
  if (!supportsTopLayerExit()) {
    dialog.setAttribute('data-closing', '');
    const animations = typeof dialog.getAnimations === 'function' ? dialog.getAnimations({ subtree: true }) : [];
    if (animations.length > 0) {
      await Promise.race([
        Promise.allSettled(animations.map((a) => a.finished)),
        new Promise((r) => setTimeout(r, 450)),
      ]);
    }
    if (!dialog.hasAttribute('data-closing')) return;
    dialog.removeAttribute('data-closing');
  }
  if (dialog.open) {
    if (returnValue !== undefined) dialog.close(returnValue);
    else dialog.close();
  }
}

/**
 * Habilita light-dismiss declarativo (`closedby="any"`), fallback pointerdown+pointerup (evita cierre accidental
 * al arrastrar selección de texto sobre el backdrop en Safari) y salida animada en cancel.
 * @param {HTMLDialogElement} dialog
 */
export function enableDialogLightDismiss(dialog) {
  if (!dialog) return;
  dialog.setAttribute('closedby', 'any');
  if (dialog.dataset.lightDismissBound === '1') return;
  dialog.dataset.lightDismissBound = '1';

  const isOutside = (e) => {
    const r = dialog.getBoundingClientRect();
    return e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom;
  };

  if (typeof HTMLDialogElement !== 'undefined' && !('closedBy' in HTMLDialogElement.prototype)) {
    let pressedOutside = false;
    dialog.addEventListener('pointerdown', (e) => {
      pressedOutside = isOutside(e);
    });
    dialog.addEventListener('pointerup', (e) => {
      if (pressedOutside && isOutside(e)) {
        pressedOutside = false;
        closeTopLayer(dialog);
      }
    });
  }

  dialog.addEventListener('cancel', (event) => {
    if (!supportsTopLayerExit() && event.cancelable) {
      event.preventDefault();
      closeTopLayer(dialog);
    }
  });
}

/**
 * Mejora progresiva CSP-safe para <input type="checkbox" switch> (modern-web-guidance: switch).
 * En navegadores sin soporte nativo de `HTMLInputElement.prototype.switch` (Chrome/Edge/Firefox),
 * aplica role="switch" y data-switch-fallback="1" para renderizar el interruptor accesible en CSS.
 * @param {ParentNode} [root=document]
 */
export function enhanceAccessibleSwitches(root = document) {
  if (typeof HTMLInputElement === 'undefined' || 'switch' in HTMLInputElement.prototype) return;
  root.querySelectorAll?.('input[type="checkbox"][switch]').forEach((input) => {
    input.setAttribute('role', 'switch');
    input.dataset.switchFallback = '1';
  });
}

let toastCount = 0;

/**
 * Muestra una notificación Toast accesible con popover="manual" (modern-web-guidance: persistent-toast-notifications).
 * - Se suprime automáticamente si hay un <dialog open> modal activo (regla DON'T surface while modal open).
 * - Anuncia el texto visible con document.ariaNotify() o región aria-live="polite" preexistente.
 * - Incluye botón explícito Cerrar (popovertargetaction="hide"), pausa si tiene foco y devuelve el foco al cerrar.
 * @param {{ title: string, body: string, tone?: 'info'|'ok'|'warn', actionHref?: string, actionLabel?: string, persist?: boolean }} opts
 */
export function showToastNotification({ title, body, tone = 'info', actionHref = '', actionLabel = '', persist = false }) {
  if (typeof document === 'undefined') return null;
  if (document.querySelector('dialog[open]')) return null;

  const region = document.getElementById('toast-region');
  if (!region) return null;

  const priorFocus = document.activeElement instanceof HTMLElement ? document.activeElement : null;
  const toastId = `ta-toast-${++toastCount}`;
  const toast = document.createElement('article');
  toast.id = toastId;
  toast.setAttribute('popover', 'manual');
  toast.className = `ta-toast is-${tone}`;

  const content = document.createElement('div');
  content.className = 'ta-toast-body';
  const strong = document.createElement('strong');
  strong.textContent = String(title || 'TuAsesorCM');
  const p = document.createElement('p');
  p.textContent = String(body || '');
  content.append(strong, p);

  const actions = document.createElement('div');
  actions.className = 'ta-toast-actions';
  if (actionHref && actionLabel) {
    const link = document.createElement('a');
    link.href = actionHref;
    link.className = 'btn btn-secondary btn-compact';
    link.textContent = actionLabel;
    if (/^https:\/\//.test(actionHref)) {
      link.target = '_blank';
      link.rel = 'noopener noreferrer';
    }
    actions.appendChild(link);
  }

  const closeBtn = document.createElement('button');
  closeBtn.type = 'button';
  closeBtn.className = 'btn-secondary btn-compact ta-toast-close';
  closeBtn.textContent = 'Cerrar';
  closeBtn.setAttribute('aria-label', `Cerrar notificación: ${title || 'aviso'}`);
  closeBtn.setAttribute('popovertarget', toastId);
  closeBtn.setAttribute('popovertargetaction', 'hide');
  actions.appendChild(closeBtn);

  // Mantener máximo 2 toasts simultáneos y evitar solapamiento en el Top Layer
  const existing = Array.from(region.querySelectorAll('.ta-toast'));
  if (existing.length >= 2) {
    existing[0].remove();
  }

  toast.append(content, actions);
  region.appendChild(toast);

  const syncToastOffsets = () => {
    const active = Array.from(region.querySelectorAll('.ta-toast'));
    let offset = 74;
    for (const node of active) {
      node.style.top = `${offset}px`;
      offset += (node.offsetHeight || 110) + 10;
    }
  };

  const dismiss = (manual = false) => {
    const hadFocus = toast.contains(document.activeElement);
    try {
      if (typeof toast.hidePopover === 'function' && toast.matches(':popover-open')) {
        toast.hidePopover();
      }
    } catch {
      // Fallback
    }
    toast.classList.remove('is-shown');
    setTimeout(() => {
      toast.remove();
      syncToastOffsets();
      if (manual && hadFocus) {
        const nextToastBtn = region.querySelector('.ta-toast .ta-toast-close');
        if (nextToastBtn instanceof HTMLElement) nextToastBtn.focus();
        else priorFocus?.focus?.();
      }
    }, 180);
  };

  closeBtn.addEventListener('click', () => dismiss(true));

  try {
    if (typeof toast.showPopover === 'function') {
      toast.showPopover();
    }
  } catch {
    // Fallback sin Popover API
  }
  toast.classList.add('is-shown');
  requestAnimationFrame(syncToastOffsets);

  // Anuncio accesible: solo texto visible (+ "Acciones disponibles" si existe CTA adicional)
  const spoken = `${title}. ${body}${actionHref && actionLabel ? '. Acciones disponibles.' : ''}`;
  if (typeof document.ariaNotify === 'function') {
    try {
      document.ariaNotify(spoken, { priority: 'normal' });
    } catch {
      // Fallback live region
    }
  } else {
    const live = document.getElementById('toast-live-announcer');
    if (live) {
      live.textContent = '';
      setTimeout(() => {
        live.textContent = spoken;
      }, 60);
    }
  }

  // Auto-cierre respetuoso: pausa si el foco está dentro del toast
  if (!persist) {
    const scheduleHide = () => {
      setTimeout(() => {
        if (!toast.isConnected) return;
        if (toast.matches(':focus-within')) {
          toast.addEventListener('focusout', () => scheduleHide(), { once: true });
          return;
        }
        dismiss(false);
      }, 7500);
    };
    scheduleHide();
  }

  return toast;
}
