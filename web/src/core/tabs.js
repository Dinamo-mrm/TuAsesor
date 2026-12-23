/**
 * Componente reutilizable de pestañas accesibles (guía modern-web-guidance: tabs + search-hidden-content).
 * - WAI-ARIA role="tablist" / role="tab" / role="tabpanel" sin aria-controls redundante.
 * - Indicador de selección vía [aria-selected="true"]::after (nunca solo color).
 * - Scroll horizontal en una sola fila con scrollIntoView({ block: 'nearest', inline: 'nearest' }).
 * - Paneles inactivos con hidden="until-found" + evento beforematch para sincronizar Find-in-Page.
 * - Wrapper interno .ta-tabpanel-inner para evitar restos visuales en paneles hidden="until-found".
 */
import { el } from './dom.js';

/**
 * Construye una interfaz de pestañas accesible con paneles lazy o precargados.
 * @param {HTMLElement} parent
 * @param {{
 *   idPrefix: string,
 *   ariaLabel: string,
 *   tabs: Array<{ id: string, label: string, render: (inner: HTMLElement) => void }>,
 *   initialId?: string,
 *   onSelect?: (tabId: string) => void
 * }} config
 */
export function createAccessibleTabs(parent, { idPrefix, ariaLabel, tabs, initialId, onSelect }) {
  const wrap = el('div', null, parent, { className: 'ta-tabs' });
  const tablist = el('div', null, wrap, {
    className: 'ta-tablist',
    role: 'tablist',
    'aria-label': ariaLabel,
  });

  const activeInit = tabs.some((t) => t.id === initialId) ? initialId : tabs[0]?.id;
  const tabButtons = [];
  const panelMap = new Map();

  const selectTab = (targetId, { focusTab = false, notify = true } = {}) => {
    for (const btn of tabButtons) {
      const isSelected = btn.dataset.tabId === targetId;
      btn.setAttribute('aria-selected', String(isSelected));
      btn.tabIndex = isSelected ? 0 : -1;
      if (isSelected) {
        if (focusTab) btn.focus();
        if (typeof btn.scrollIntoView === 'function') {
          try {
            btn.scrollIntoView({ block: 'nearest', inline: 'nearest', container: 'nearest' });
          } catch {
            btn.scrollIntoView({ block: 'nearest', inline: 'nearest' });
          }
        }
      }
    }
    for (const [id, panel] of panelMap.entries()) {
      const isSelected = id === targetId;
      if (isSelected) {
        panel.hidden = false;
      } else {
        panel.hidden = 'until-found';
      }
    }
    if (notify && typeof onSelect === 'function') {
      onSelect(targetId);
    }
  };

  tabs.forEach((tab) => {
    const isSelected = tab.id === activeInit;
    const btnId = `${idPrefix}-tab-${tab.id}`;
    const btn = el('button', null, tablist, {
      type: 'button',
      id: btnId,
      role: 'tab',
      className: 'ta-tab-btn',
      'aria-selected': String(isSelected),
      tabIndex: isSelected ? 0 : -1,
      dataset: { tabId: tab.id },
    });
    el('span', tab.label, btn, { className: 'ta-tab-label' });
    if (tab.badge !== undefined && tab.badge !== null && tab.badge !== '') {
      el('span', String(tab.badge), btn, { className: 'ta-tab-count' });
    }

    btn.addEventListener('click', () => selectTab(tab.id, { focusTab: false }));
    btn.addEventListener('keydown', (e) => {
      const idx = tabButtons.indexOf(btn);
      let nextIdx = null;
      if (e.key === 'ArrowRight') nextIdx = (idx + 1) % tabButtons.length;
      else if (e.key === 'ArrowLeft') nextIdx = (idx - 1 + tabButtons.length) % tabButtons.length;
      else if (e.key === 'Home') nextIdx = 0;
      else if (e.key === 'End') nextIdx = tabButtons.length - 1;
      if (nextIdx !== null) {
        e.preventDefault();
        selectTab(tabButtons[nextIdx].dataset.tabId, { focusTab: true });
      }
    });

    tabButtons.push(btn);

    const panel = el('div', null, wrap, {
      role: 'tabpanel',
      className: 'ta-tabpanel',
      'aria-labelledby': btnId,
      dataset: { tabId: tab.id },
    });
    if (!isSelected) {
      panel.hidden = 'until-found';
    }
    panel.addEventListener('beforematch', () => {
      selectTab(tab.id, { focusTab: false });
    });

    const inner = el('div', null, panel, { className: 'ta-tabpanel-inner' });
    tab.render(inner);
    panelMap.set(tab.id, panel);
  });

  // Fallback de bordes difuminados para navegadores sin scroll-driven animations
  if (typeof window !== 'undefined' && typeof CSS !== 'undefined' && !CSS.supports('animation-timeline', 'scroll()') && 'IntersectionObserver' in window) {
    const first = tablist.firstElementChild;
    const last = tablist.lastElementChild;
    if (first && last) {
      const observer = new IntersectionObserver(
        (entries) => {
          for (const { target, intersectionRatio } of entries) {
            tablist.classList.toggle(target === first ? 'more-start' : 'more-end', intersectionRatio < 1);
          }
        },
        { root: tablist, threshold: 1, rootMargin: '1px' }
      );
      observer.observe(first);
      observer.observe(last);
    }
  }

  return { wrap, selectTab };
}

/**
 * Mejora progresivamente pestañas declarativas ya presentes en el HTML (SEO + cero CLS).
 * Cumple modern-web-guidance (tabs): estado inicial en HTML, hidden="until-found" + beforematch,
 * indicador visual vía [aria-selected="true"]::after y navegación por teclado completa.
 * @param {ParentNode} root
 */
export function enhanceDeclarativeTabs(root = document) {
  const groups = root.querySelectorAll('[data-declarative-tabs]');
  for (const container of groups) {
    if (container.dataset.tabsBound === '1') continue;
    const tablist = container.querySelector('[role="tablist"]');
    if (!tablist) continue;
    const tabButtons = Array.from(tablist.querySelectorAll('[role="tab"]'));
    if (!tabButtons.length) continue;

    const panelMap = new Map();
    for (const btn of tabButtons) {
      const targetId = btn.dataset.tabTarget;
      const panel = targetId ? document.getElementById(targetId) : null;
      if (targetId && panel) {
        panelMap.set(targetId, panel);
      }
    }

    const selectTab = (targetId, { focusTab = false } = {}) => {
      if (!panelMap.has(targetId)) return;
      for (const btn of tabButtons) {
        const isSelected = btn.dataset.tabTarget === targetId;
        btn.setAttribute('aria-selected', String(isSelected));
        btn.tabIndex = isSelected ? 0 : -1;
        if (isSelected) {
          if (focusTab) btn.focus();
          if (typeof btn.scrollIntoView === 'function') {
            try {
              btn.scrollIntoView({ block: 'nearest', inline: 'nearest', container: 'nearest' });
            } catch {
              btn.scrollIntoView({ block: 'nearest', inline: 'nearest' });
            }
          }
        }
      }
      for (const [id, panel] of panelMap.entries()) {
        panel.hidden = id === targetId ? false : 'until-found';
      }
    };

    tabButtons.forEach((btn) => {
      const targetId = btn.dataset.tabTarget;
      btn.addEventListener('click', () => selectTab(targetId, { focusTab: false }));
      btn.addEventListener('keydown', (e) => {
        const idx = tabButtons.indexOf(btn);
        let nextIdx = null;
        if (e.key === 'ArrowRight') nextIdx = (idx + 1) % tabButtons.length;
        else if (e.key === 'ArrowLeft') nextIdx = (idx - 1 + tabButtons.length) % tabButtons.length;
        else if (e.key === 'Home') nextIdx = 0;
        else if (e.key === 'End') nextIdx = tabButtons.length - 1;
        if (nextIdx !== null) {
          e.preventDefault();
          selectTab(tabButtons[nextIdx].dataset.tabTarget, { focusTab: true });
        }
      });

      const panel = panelMap.get(targetId);
      panel?.addEventListener('beforematch', () => selectTab(targetId, { focusTab: false }));
    });

    if (
      typeof window !== 'undefined' &&
      typeof CSS !== 'undefined' &&
      !CSS.supports('animation-timeline', 'scroll()') &&
      'IntersectionObserver' in window
    ) {
      const first = tablist.firstElementChild;
      const last = tablist.lastElementChild;
      if (first && last) {
        const observer = new IntersectionObserver(
          (entries) => {
            for (const { target, intersectionRatio } of entries) {
              tablist.classList.toggle(target === first ? 'more-start' : 'more-end', intersectionRatio < 1);
            }
          },
          { root: tablist, threshold: 1, rootMargin: '1px' }
        );
        observer.observe(first);
        observer.observe(last);
      }
    }

    container.dataset.tabsBound = '1';
  }
}
