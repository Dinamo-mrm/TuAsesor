/**
 * Publicidad Promocional Flotante + Catálogo Interactivo "Proyección de Cursos 2027" (+10 pts HV SIMO).
 * - Sigue modern-web-guidance:
 *    * dialog / light-dismiss-a-dialog / prevent-page-scroll-under-modal-dialog (<dialog closedby="any"> + showModal())
 *    * responsive-table (tabla semántica con <caption>, <thead> sticky, <th scope="row"> y apilado @container)
 * - Cero innerHTML, cero estilos inline (CSP style-src 'self' estricto), cero PII en storage.
 */
import { CFG } from '../../config.js';
import { $, clear, el } from '../core/dom.js';
import { closeTopLayer, enableDialogLightDismiss } from '../core/formA11y.js';

export const PROYECCION_CURSOS_2027 = [
  {
    id: 'c2027-01',
    programa: 'REDACCIÓN DE DOCUMENTOS ORGANIZACIONALES',
    horas: 48,
    eje: 'Redacción y Gestión Documental',
    impactoSimo: 'Educación Informal · Competencia comunicativa y documental',
  },
  {
    id: 'c2027-02',
    programa: 'APLICACIÓN DE NORMAS Y REGLAS ORTOGRÁFICAS EN LA REDACCIÓN DE DOCUMENTOS EMPRESARIALES',
    horas: 40,
    eje: 'Redacción y Gestión Documental',
    impactoSimo: 'Educación Informal · Precisión normativa y ortográfica',
  },
  {
    id: 'c2027-03',
    programa: 'ELABORACIÓN DE DOCUMENTOS ORGANIZACIONALES',
    horas: 48,
    eje: 'Redacción y Gestión Documental',
    impactoSimo: 'Educación Informal · Producción documental institucional',
  },
  {
    id: 'c2027-04',
    programa: 'ORGANIZACIÓN DE ARCHIVOS DE GESTIÓN',
    horas: 48,
    eje: 'Archivo y Ley 594',
    impactoSimo: 'Educación Informal · Tablas de retención y archivo activo',
  },
  {
    id: 'c2027-05',
    programa: 'ORGANIZACIÓN DE ARCHIVOS EN LAS UNIDADES ADMINISTRATIVAS',
    horas: 120,
    eje: 'Archivo y Ley 594',
    impactoSimo: 'Intensidad Alta (120 h) · Alto peso en Valoración de Antecedentes',
  },
  {
    id: 'c2027-06',
    programa: 'ATENCIÓN AL CLIENTE EN LOS PROCESOS ADMINISTRATIVOS',
    horas: 48,
    eje: 'Servicio al Ciudadano',
    impactoSimo: 'Educación Informal · Protocolos de atención y PQRSDF',
  },
  {
    id: 'c2027-07',
    programa: 'ATENCIÓN AL CLIENTE POR MEDIOS TECNOLÓGICOS',
    horas: 48,
    eje: 'Servicio al Ciudadano',
    impactoSimo: 'Educación Informal · Canales digitales y gobierno en línea',
  },
  {
    id: 'c2027-08',
    programa: 'SERVICIO AL CLIENTE',
    horas: 48,
    eje: 'Servicio al Ciudadano',
    impactoSimo: 'Educación Informal · Orientación al ciudadano y MIPG',
  },
  {
    id: 'c2027-09',
    programa: 'FORMULACIÓN Y EVALUACIÓN DE PROYECTOS',
    horas: 48,
    eje: 'Proyectos, Calidad y Derechos',
    impactoSimo: 'Educación Informal · Planeación pública y MGA',
  },
  {
    id: 'c2027-10',
    programa: 'PROMOVIENDO LOS DERECHOS CIVILES Y POLÍTICOS',
    horas: 48,
    eje: 'Proyectos, Calidad y Derechos',
    impactoSimo: 'Educación Informal · Constitución y participación ciudadana',
  },
  {
    id: 'c2027-11',
    programa: 'MANEJO BÁSICO DE HERRAMIENTAS OFIMÁTICAS I',
    horas: 50,
    eje: 'Ofimática y TIC',
    impactoSimo: 'Educación Informal · Productividad digital en cargos públicos',
  },
  {
    id: 'c2027-12',
    programa: 'OFIMÁTICA Y MANEJO DEL INTERNET',
    horas: 220,
    eje: 'Ofimática y TIC',
    impactoSimo: 'Intensidad Superior (220 h) · Impulso clave hacia el tope +10 pts HV',
  },
  {
    id: 'c2027-13',
    programa: 'INFORMÁTICA: MICROSOFT WORD, EXCEL E INTERNET',
    horas: 40,
    eje: 'Ofimática y TIC',
    impactoSimo: 'Educación Informal · Competencias TIC transversales OPEC',
  },
  {
    id: 'c2027-14',
    programa: 'MANEJO BÁSICO DE LA HERRAMIENTA DE HOJAS DE CÁLCULO EXCEL',
    horas: 40,
    eje: 'Ofimática y TIC',
    impactoSimo: 'Educación Informal · Tablas, fórmulas y gestión administrativa',
  },
  {
    id: 'c2027-15',
    programa: 'CALIDAD: GESTIÓN DEL MEJORAMIENTO CONTINUO',
    horas: 48,
    eje: 'Proyectos, Calidad y Derechos',
    impactoSimo: 'Educación Informal · Ciclo PHVA / PDCA y Control Interno',
  },
  {
    id: 'c2027-16',
    programa: 'PROCESAMIENTO DE INFORMACIÓN ESTADÍSTICA',
    horas: 60,
    eje: 'Estadística y Datos',
    impactoSimo: 'Educación Informal · Análisis cuantitativo e indicadores',
  },
  {
    id: 'c2027-17',
    programa: 'TRATAMIENTO DE LA INFORMACIÓN PARA LA TOMA DE DECISIONES',
    horas: 48,
    eje: 'Estadística y Datos',
    impactoSimo: 'Educación Informal · Gestión de datos y evidencia pública',
  },
];

export function getTotalProjectedHours2027() {
  return PROYECCION_CURSOS_2027.reduce((sum, item) => sum + item.horas, 0);
}

const SEEN_GUEST_KEY = 'ta_promo_2027_guest_seen';
const SEEN_AUTH_KEY = 'ta_promo_2027_auth_seen';

function safeGetSessionFlag(key) {
  try {
    return sessionStorage.getItem(key) === '1';
  } catch {
    return false;
  }
}

function safeSetSessionFlag(key) {
  try {
    sessionStorage.setItem(key, '1');
  } catch {
    // Ignorar en modos restringidos
  }
}

/**
 * Renderiza el bloque reutilizable de la Proyección de Cursos 2027 (dentro del modal flotante o en #entrenamiento).
 */
export function renderCourses2027Catalog(container, { compact = false, onCloseModal = null } = {}) {
  if (!container) return;
  clear(container);

  const totalHoras = getTotalProjectedHours2027();
  const ejes = ['Todos los ejes', ...new Set(PROYECCION_CURSOS_2027.map((c) => c.eje))];
  const selectedIds = new Set();

  // Diagrama visual estilo motion-card ejecutivo (3 nodos hacia +10 pts Valoración HV)
  const flowCard = el('div', null, container, { className: 'promo-2027-flow' });
  const flowGrid = el('div', null, flowCard, { className: 'promo-2027-flow-grid' });
  [
    ['17 Programas', 'Formación proyectada 2027 alineada a manuales OPEC'],
    [`${totalHoras.toLocaleString('es-CO')} Horas`, 'Certificables en bloques de 40 h a 220 h para SIMO'],
    ['Hasta +10 pts HV', 'Impacto directo en Valoración de Antecedentes CNSC'],
  ].forEach(([val, desc], idx) => {
    const step = el('div', null, flowGrid, {
      className: `promo-2027-node${idx === 2 ? ' is-gold' : ''}`,
    });
    el('strong', val, step);
    el('span', desc, step);
  });

  // Controles de búsqueda y filtro por eje temático
  const filterRow = el('div', null, container, { className: 'promo-2027-filters' });
  const searchId = compact ? 'c2027-search-tab' : 'c2027-search-modal';
  const ejeId = compact ? 'c2027-eje-tab' : 'c2027-eje-modal';

  const sField = el('div', null, filterRow, { className: 'field u-mb-0' });
  el('label', 'Buscar programa 2027', sField, { for: searchId, className: 'visually-hidden' });
  const searchIn = el('input', null, sField, {
    id: searchId,
    type: 'search',
    placeholder: 'Filtrar por Archivo, Excel, Ofimática, Redacción, Servicio...',
    autocomplete: 'off',
  });

  const eField = el('div', null, filterRow, { className: 'field u-mb-0' });
  el('label', 'Eje temático', eField, { for: ejeId, className: 'visually-hidden' });
  const ejeSel = el('select', null, eField, { id: ejeId });
  for (const ej of ejes) {
    el('option', ej, ejeSel, { value: ej });
  }

  const selectionBadge = el('span', `${PROYECCION_CURSOS_2027.length} programas · ${totalHoras.toLocaleString('es-CO')} h`, filterRow, {
    className: 'widget-badge promo-2027-count-badge',
  });

  // Tabla responsiva accesible (modern-web-guidance: responsive-table)
  const captionId = compact ? 'c2027-table-cap-tab' : 'c2027-table-cap-modal';
  const tableRegion = el('div', null, container, {
    className: 'table-wrapper promo-2027-table-wrap',
    tabIndex: 0,
    role: 'region',
    'aria-labelledby': captionId,
  });
  const table = el('table', null, tableRegion, { className: 'promo-2027-table' });
  el('caption', 'Proyección Oficial de Cursos Certificables 2027 — TuAsesorCM', table, {
    id: captionId,
    className: 'visually-hidden',
  });
  const thead = el('thead', null, table);
  const hRow = el('tr', null, thead);
  el('th', 'Interés', hRow, { scope: 'col' });
  el('th', 'Programa de Formación (Proyección 2027)', hRow, { scope: 'col' });
  el('th', 'Eje CNSC / SIMO', hRow, { scope: 'col' });
  el('th', 'Horas', hRow, { scope: 'col' });
  const tbody = el('tbody', null, table);

  // Acciones de conversión
  const ctaBar = el('div', null, container, { className: 'promo-2027-cta-bar' });
  const formLink = el('a', 'Preinscribirme (+10 pts HV) ↗', ctaBar, {
    href: CFG.learning?.formCertificableUrl || 'https://forms.gle/BqNCcMcSwnZzPkLMA',
    target: '_blank',
    rel: 'noopener noreferrer',
    className: 'btn btn-primary-glow btn-compact',
    id: compact ? 'c2027-form-cta-tab' : 'c2027-form-cta-modal',
  });
  void formLink;

  const waLink = el('a', 'Reservar cupos 2027 por WhatsApp →', ctaBar, {
    href: `https://wa.me/${CFG.contact.whatsappNumber}`,
    target: '_blank',
    rel: 'noopener noreferrer',
    className: 'btn btn-secondary btn-compact',
    id: compact ? 'c2027-wa-cta-tab' : 'c2027-wa-cta-modal',
  });

  if (typeof onCloseModal === 'function') {
    const exploreBtn = el('button', 'Explorar plataforma', ctaBar, {
      type: 'button',
      className: 'btn-secondary btn-compact',
      id: 'promo-2027-explore-btn',
    });
    exploreBtn.addEventListener('click', onCloseModal);
  }

  const updateWhatsAppHref = () => {
    const picked = PROYECCION_CURSOS_2027.filter((c) => selectedIds.has(c.id));
    const hrsPicked = picked.reduce((s, c) => s + c.horas, 0);
    const detail = picked.length
      ? `Me interesan estos ${picked.length} programa(s) (${hrsPicked} h): ${picked.map((c) => `${c.programa} (${c.horas}h)`).join('; ').slice(0, 320)}.`
      : `Quiero información y preinscripción en la Proyección de Cursos 2027 (${PROYECCION_CURSOS_2027.length} programas · ${totalHoras} horas certificables para sumar puntos en SIMO).`;
    waLink.href = `https://wa.me/${CFG.contact.whatsappNumber}?text=${encodeURIComponent(`Hola César (TuAsesorCM), vi la Proyección de Cursos 2027 en la plataforma. ${detail}`)}`;
    if (picked.length) {
      selectionBadge.textContent = `${picked.length} seleccionado(s) · ${hrsPicked} h certificables`;
    }
  };

  const stripAccents = (s) =>
    String(s || '')
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '');

  const paintRows = () => {
    clear(tbody);
    const q = stripAccents(searchIn.value.trim());
    const eje = ejeSel.value;
    const filtered = PROYECCION_CURSOS_2027.filter((item) => {
      if (eje !== 'Todos los ejes' && item.eje !== eje) return false;
      if (!q) return true;
      return stripAccents(`${item.programa} ${item.eje} ${item.impactoSimo} ${item.horas}`).includes(q);
    });

    if (!selectedIds.size) {
      const subHoras = filtered.reduce((s, c) => s + c.horas, 0);
      selectionBadge.textContent = `${filtered.length} programa(s) · ${subHoras.toLocaleString('es-CO')} h`;
    }

    if (!filtered.length) {
      const tr = el('tr', null, tbody);
      el('td', 'Sin coincidencias para ese filtro. Limpia la búsqueda para ver los 17 programas.', tr, {
        colSpan: 4,
        className: 'hint',
      });
      return;
    }

    for (const item of filtered) {
      const tr = el('tr', null, tbody, {
        className: item.horas >= 120 ? 'is-high-hours' : '',
      });
      const chkTd = el('td', null, tr, { dataset: { label: 'Interés' } });
      const chk = el('input', null, chkTd, {
        type: 'checkbox',
        checked: selectedIds.has(item.id),
        'aria-label': `Seleccionar ${item.programa} (${item.horas} horas)`,
      });
      chk.addEventListener('change', () => {
        if (chk.checked) selectedIds.add(item.id);
        else selectedIds.delete(item.id);
        updateWhatsAppHref();
      });

      const progTh = el('th', null, tr, { scope: 'row' });
      el('span', item.programa, progTh, { className: 'promo-2027-prog-name' });
      el('small', item.impactoSimo, progTh, { className: 'promo-2027-prog-sub u-block' });

      const ejeTd = el('td', null, tr, { dataset: { label: 'Eje CNSC' } });
      el('span', item.eje, ejeTd, { className: 'widget-badge' });

      const hrsTd = el('td', null, tr, { dataset: { label: 'Horas' }, className: 'num-cell' });
      el('strong', `${item.horas} h`, hrsTd, {
        className: item.horas >= 120 ? 'status-pill is-ok' : 'status-pill is-info',
      });
    }
  };

  searchIn.addEventListener('input', paintRows);
  ejeSel.addEventListener('change', paintRows);
  updateWhatsAppHref();
  paintRows();
}

/**
 * Renderiza un banner promocional compacto dentro de la cuenta (#mio / #panel) para reabrir la pantalla flotante 2027.
 */
export function renderAccountPromo2027Banner(container) {
  if (!container) return null;
  const card = el('article', null, container, { className: 'card account-promo-2027-banner' });
  const left = el('div', null, card, { className: 'account-promo-2027-copy' });
  const topRow = el('div', null, left, { className: 'badge-row' });
  el('span', 'Campaña Oficial · Proyección 2027', topRow, { className: 'card-tag u-mb-0' });
  el('span', '17 Cursos · 1.050 Horas · +10 pts HV', topRow, { className: 'status-pill is-ok' });
  el('h3', 'Fortalece tu Hoja de Vida SIMO con la Proyección de Cursos 2027', left, { className: 'u-mt-8 u-mb-0' });
  el(
    'p',
    'Programas certificables desde 40 h hasta 220 h en Gestión Documental, Archivo, Atención al Ciudadano, Ofimática/Excel, Proyectos, Calidad y Estadística.',
    left,
    { className: 'hint u-mt-4 u-mb-0' }
  );

  const actions = el('div', null, card, { className: 'cta-row u-mt-0' });
  const openBtn = el('button', 'Ver Proyección 2027 →', actions, {
    type: 'button',
    className: 'btn-primary-glow btn-compact',
    dataset: { openPromo2027: 'account-banner' },
  });
  openBtn.addEventListener('click', () => openPromo2027Modal({ force: true }));
  return card;
}

export function openPromo2027Modal({ force = false, isAccount = false } = {}) {
  const modal = $('promo-2027-modal');
  if (!modal) return;
  if (!force) {
    const params = new URLSearchParams(window.location.search);
    if (params.get('nopromo') === '1') return;
    // No interrumpir si otro diálogo modal ya está abierto (ej. #login-modal)
    const anyOpenDialog = document.querySelector('dialog[open]');
    if (anyOpenDialog && anyOpenDialog !== modal) return;
    const flagKey = isAccount ? SEEN_AUTH_KEY : SEEN_GUEST_KEY;
    if (safeGetSessionFlag(flagKey)) return;
    safeSetSessionFlag(flagKey);
  }

  const host = $('promo-2027-body');
  if (host && !host.dataset.rendered) {
    host.dataset.rendered = '1';
    renderCourses2027Catalog(host, {
      compact: false,
      onCloseModal: () => closeTopLayer(modal, 'explore'),
    });
  }

  const kicker = $('promo-2027-kicker');
  if (kicker) {
    kicker.textContent = isAccount
      ? 'Beneficio Exclusivo en tu Cuenta · Valoración de Antecedentes SIMO'
      : 'Anuncio Oficial TuAsesorCM · Temporada de Concursos 2027';
  }

  if (!modal.open) {
    modal.showModal();
  }
}

export function initPromo2027Modal() {
  const modal = $('promo-2027-modal');
  if (!modal) return;
  enableDialogLightDismiss(modal);

  const closeBtn = $('promo-2027-close');
  closeBtn?.addEventListener('click', () => {
    closeTopLayer(modal, 'dismissed');
  });

  // Regla modern-web-guidance (dialog): leer y resetear returnValue al cerrar
  modal.addEventListener('close', () => {
    modal.returnValue = '';
  });

  // Delegación global para cualquier botón con [data-open-promo-2027]
  document.addEventListener('click', (event) => {
    const trigger = event.target?.closest?.('[data-open-promo-2027]');
    if (!trigger) return;
    event.preventDefault();
    const drawer = $('mobile-drawer');
    if (drawer?.open) {
      drawer.close();
      $('drawer-open')?.setAttribute('aria-expanded', 'false');
    }
    openPromo2027Modal({ force: true });
  });
}
