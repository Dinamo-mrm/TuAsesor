/**
 * Tienda Oficial TuAsesorCM + Integración Mercado Pago + Tabla Estadística de Registros de Pago.
 * - Cero credenciales privadas de Mercado Pago en cliente (Access Token solo en Cloud Functions).
 * - Checkout nativo en <dialog closedby="any"> con fallback Safari (light-dismiss-a-dialog).
 * - 100 % createElement / textContent (CERO innerHTML) y CSP style-src 'self'.
 */
import { CFG } from '../../config.js';
import { createSparklineSvg } from '../core/charts.js';
import { $, clear, el, escapeCsvCell, setStatus } from '../core/dom.js';
import { enableDialogLightDismiss } from '../core/formA11y.js';
import { api } from '../services/api.js';

export function formatCOP(amount) {
  return new Intl.NumberFormat('es-CO', {
    style: 'currency',
    currency: 'COP',
    maximumFractionDigits: 0,
  }).format(Number(amount) || 0);
}

const PAYMENT_STATUS_META = {
  aprobado: { label: 'Aprobado', cls: 'is-ok' },
  en_proceso: { label: 'En proceso', cls: 'is-info' },
  pendiente: { label: 'Pendiente', cls: 'is-warn' },
  rechazado: { label: 'Rechazado', cls: 'is-err' },
  reembolsado: { label: 'Reembolsado', cls: 'is-muted' },
};

const METHOD_LABELS = {
  mercadopago_checkout: 'Mercado Pago',
  pse: 'Mercado Pago · PSE',
  tarjeta: 'Mercado Pago · Tarjeta',
  nequi: 'Mercado Pago · Nequi',
  efecty: 'Mercado Pago · Efecty',
  transferencia: 'Transferencia directa',
};

function getInitials(name) {
  const parts = String(name || 'CL').trim().split(/\s+/).filter(Boolean);
  if (!parts.length) return 'CL';
  return parts.length === 1 ? parts[0].slice(0, 2).toUpperCase() : `${parts[0][0]}${parts[1][0]}`.toUpperCase();
}

function downloadCsv(filename, csv) {
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

// Estado en memoria del carrito (cero PII en localStorage)
const cart = new Map();

export function getStoreProducts() {
  return Array.isArray(CFG.store?.products) ? CFG.store.products : [];
}

/**
 * Abre el diálogo modal nativo de Checkout Mercado Pago para un producto o el carrito actual.
 */
export function openMercadoPagoCheckout(productOrCart, { onOrderCreated } = {}) {
  let dialog = $('mp-checkout-dialog');
  if (!dialog) {
    dialog = el('dialog', null, document.body, {
      id: 'mp-checkout-dialog',
      className: 'app-dialog mp-dialog',
      'aria-labelledby': 'mp-dialog-title',
    });
    enableDialogLightDismiss(dialog);
  }
  clear(dialog);

  const items = Array.isArray(productOrCart)
    ? productOrCart
    : [{ product: productOrCart, qty: 1 }];
  const totalCOP = items.reduce((acc, it) => acc + (Number(it.product.precioCOP) || 0) * (it.qty || 1), 0);
  const totalQty = items.reduce((acc, it) => acc + (it.qty || 1), 0);
  const primary = items[0]?.product || getStoreProducts()[0];
  const combinedName =
    items.length === 1 ? primary.nombre : `${primary.nombre} + ${items.length - 1} servicio(s)`;

  const head = el('div', null, dialog, { className: 'mp-dialog-head' });
  const titleWrap = el('div', null, head);
  el('span', 'Pasarela Segura · Mercado Pago Colombia', titleWrap, { className: 'mp-brand-pill' });
  el('h3', 'Finalizar orden de servicio', titleWrap, { id: 'mp-dialog-title', className: 'u-mt-8 u-mb-0' });
  const closeTop = el('button', '✕', head, {
    type: 'button',
    className: 'btn-secondary btn-compact icon-close-btn',
    'aria-label': 'Cerrar ventana de pago',
  });
  closeTop.addEventListener('click', () => dialog.close());

  // Resumen de productos
  const summary = el('div', null, dialog, { className: 'mp-order-summary' });
  for (const it of items) {
    const row = el('div', null, summary, { className: 'mp-order-line' });
    el('span', `${it.qty}× ${it.product.nombre}`, row);
    el('strong', formatCOP((Number(it.product.precioCOP) || 0) * it.qty), row);
  }
  const totalRow = el('div', null, summary, { className: 'mp-order-total' });
  el('span', 'Total a pagar (COP)', totalRow);
  el('strong', formatCOP(totalCOP), totalRow);

  const form = el('form', null, dialog, { id: 'mp-checkout-form' });

  const nameF = el('div', null, form, { className: 'field' });
  el('label', 'Nombre completo del aspirante', nameF, { for: 'mp-buyer-name' });
  const nameIn = el('input', null, nameF, {
    id: 'mp-buyer-name',
    type: 'text',
    required: true,
    maxLength: 120,
    value: api.profile?.nombre || '',
    placeholder: 'Ej. Laura Gómez',
    autocomplete: 'name',
  });

  const emailF = el('div', null, form, { className: 'field' });
  el('label', 'Correo electrónico para comprobante', emailF, { for: 'mp-buyer-email' });
  const emailIn = el('input', null, emailF, {
    id: 'mp-buyer-email',
    type: 'email',
    required: true,
    maxLength: 160,
    value: api.profile?.email || '',
    placeholder: 'tu.correo@gmail.com',
    autocomplete: 'email',
  });

  const methodF = el('div', null, form, { className: 'field' });
  el('label', 'Medio de pago preferido (Mercado Pago)', methodF, { for: 'mp-method' });
  const methodSel = el('select', null, methodF, { id: 'mp-method', required: true });
  [
    ['mercadopago_checkout', 'Mercado Pago Checkout Pro (Tarjetas / PSE / Nequi / Efecty)'],
    ['pse', 'PSE — Débito bancario Colombia vía Mercado Pago'],
    ['tarjeta', 'Tarjeta de Crédito o Débito vía Mercado Pago'],
    ['nequi', 'Nequi / Billetera digital'],
    ['efecty', 'Efecty / Pago en efectivo'],
    ['transferencia', 'Transferencia asistida con César Montes'],
  ].forEach(([v, l]) => el('option', l, methodSel, { value: v }));

  const noteF = el('div', null, form, { className: 'field' });
  el('label', 'Convocatoria o código OPEC (opcional)', noteF, { for: 'mp-notes' });
  const noteIn = el('input', null, noteF, {
    id: 'mp-notes',
    type: 'text',
    maxLength: 400,
    placeholder: 'Ej. DIAN · CVC Cód. 4178 · Territorial 2026',
  });

  const msg = el('p', '', form, { className: 'status-msg', role: 'status', 'aria-live': 'polite' });
  const receiptBox = el('div', null, form, { className: 'mp-receipt-box', hidden: true });

  const actions = el('div', null, form, { className: 'cta-row u-mt-12' });
  const payBtn = el('button', `Generar orden Mercado Pago · ${formatCOP(totalCOP)}`, actions, {
    type: 'submit',
    id: 'mp-submit-order',
    className: 'btn-mp btn-compact',
  });
  const cancelBtn = el('button', 'Cancelar', actions, { type: 'button', className: 'btn-secondary btn-compact' });
  cancelBtn.addEventListener('click', () => dialog.close());

  el('p', CFG.mercadoPago?.methodsLabel || 'Pagos protegidos con Mercado Pago.', dialog, {
    className: 'hint u-mt-12 u-mb-0',
  });

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (!form.reportValidity()) return;
    payBtn.disabled = true;
    setStatus(msg, 'Generando referencia y orden segura...');

    try {
      const metodo = methodSel.value;
      const pasarela = metodo === 'transferencia' ? 'transferencia' : 'mercadopago';
      const result = await api.createMercadoPagoCheckout({
        productoId: primary.id,
        productoNombre: combinedName,
        categoria: primary.categoria || 'Servicios',
        cantidad: Math.min(20, totalQty),
        monto: totalCOP,
        pasarela,
        metodo,
        mpLink: items.length === 1 ? primary.mpLink || '' : '',
        usuarioNombre: nameIn.value.trim(),
        usuarioEmail: emailIn.value.trim(),
        notas: `${noteIn.value.trim()}${!api.user ? ` · Contacto: ${nameIn.value.trim()} (${emailIn.value.trim()})` : ''}`.trim(),
      });

      cart.clear();
      setStatus(
        msg,
        `Orden ${result.referencia} generada y registrada correctamente (${result.estado}).`,
        'ok'
      );

      clear(receiptBox);
      receiptBox.hidden = false;
      el('strong', `Referencia oficial: ${result.referencia}`, receiptBox);
      el(
        'p',
        result.initPoint
          ? 'Tu enlace oficial de Mercado Pago está listo. Ábrelo para completar el pago de forma segura.'
          : 'Orden registrada en el libro de Registros de Pago de TuAsesorCM. Completa o verifica tu pago directamente con César Augusto Montes Camino por WhatsApp (o cuando se vincule tu enlace Mercado Pago Checkout Pro).',
        receiptBox,
        { className: 'hint u-mt-8' }
      );

      const recActions = el('div', null, receiptBox, { className: 'cta-row u-mt-8' });
      if (result.initPoint && /^https:\/\//i.test(result.initPoint)) {
        el('a', 'Ir a pagar en Mercado Pago ↗', recActions, {
          href: result.initPoint,
          target: '_blank',
          rel: 'noopener noreferrer',
          className: 'btn btn-mp btn-compact',
        });
      }
      const waMsg = encodeURIComponent(
        `Hola César (TuAsesorCM), generé la orden ${result.referencia} en la Tienda por "${combinedName}" (${formatCOP(totalCOP)}) vía ${METHOD_LABELS[metodo] || metodo}. Correo: ${emailIn.value.trim()}. ${noteIn.value.trim() ? `OPEC/Nota: ${noteIn.value.trim()}` : ''}`
      );
      el('a', 'Confirmar pago por WhatsApp →', recActions, {
        href: `https://wa.me/${CFG.contact.whatsappNumber}?text=${waMsg}`,
        target: '_blank',
        rel: 'noopener noreferrer',
        className: 'btn btn-primary-glow btn-compact',
      });

      if (typeof onOrderCreated === 'function') {
        await onOrderCreated(result);
      }
    } catch (err) {
      setStatus(msg, err.message || 'No se pudo generar la orden de pago.', 'error');
      payBtn.disabled = false;
    }
  });

  dialog.showModal();
}

/**
 * Escaparate compacto de Tienda + Mercado Pago en la portada (#landing-store-preview).
 */
export function initLandingStorePreview() {
  const host = $('landing-store-preview');
  if (!host) return;
  clear(host);

  const featured = getStoreProducts().slice(0, 3);
  const grid = el('div', null, host, { className: 'store-preview-grid' });

  for (const prod of featured) {
    const card = el('article', null, grid, {
      className: `card store-card${prod.destacado ? ' is-featured' : ''}`,
    });
    const top = el('div', null, card, { className: 'widget-head' });
    el('span', prod.badge || prod.categoria, top, { className: 'card-tag u-mb-0' });
    el('span', `+${prod.crecimientoPct || 15}% demanda`, top, { className: 'delta-pill is-up' });

    el('h3', prod.nombre, card, { className: 'u-mt-8' });
    el('p', prod.resumen, card, { className: 'hint' });

    const priceRow = el('div', null, card, { className: 'store-price-row' });
    const pWrap = el('div', null, priceRow);
    el('strong', formatCOP(prod.precioCOP), pWrap, { className: 'store-price' });
    if (prod.precioAnteriorCOP) {
      el('span', formatCOP(prod.precioAnteriorCOP), pWrap, { className: 'store-price-old' });
    }
    priceRow.appendChild(createSparklineSvg(prod.demandaTrend, { stroke: prod.destacado ? '#f0b94a' : '#3ee08f', width: 78, height: 28, ariaLabel: `Demanda ${prod.nombre}` }));

    const actions = el('div', null, card, { className: 'cta-row u-mt-12' });
    const mpBtn = el('button', 'Mercado Pago', actions, {
      type: 'button',
      className: 'btn-mp btn-compact',
      dataset: { mpBuy: prod.id },
    });
    mpBtn.addEventListener('click', () => openMercadoPagoCheckout(prod));
    el('a', 'Ver detalles', actions, { href: '#tienda', className: 'btn btn-secondary btn-compact' });
  }
}

/**
 * Renderiza la tabla estadística reutilizable de Registros de Pago (usada en #tienda y #panel).
 */
export function renderPaymentsRegistryTable(container, { payments = [], isAdmin = false, onRefresh = null } = {}) {
  clear(container);

  const approvedTotal = payments
    .filter((p) => p.estado === 'aprobado')
    .reduce((acc, p) => acc + (Number(p.monto) || 0), 0);
  const pendingTotal = payments
    .filter((p) => p.estado === 'pendiente' || p.estado === 'en_proceso')
    .reduce((acc, p) => acc + (Number(p.monto) || 0), 0);
  const mpCount = payments.filter((p) => p.pasarela === 'mercadopago').length;
  const avgTicket = payments.length ? Math.round(payments.reduce((a, p) => a + (Number(p.monto) || 0), 0) / payments.length) : 0;

  // KPIs de pagos
  const kpiRow = el('div', null, container, { className: 'kpi-strip' });
  [
    [formatCOP(approvedTotal), 'Pagos aprobados'],
    [formatCOP(pendingTotal), 'Por confirmar'],
    [String(mpCount), 'Órdenes Mercado Pago'],
    [formatCOP(avgTicket), 'Ticket promedio'],
  ].forEach(([val, lbl]) => {
    const t = el('div', null, kpiRow, { className: 'kpi-tile' });
    el('strong', val, t);
    el('span', lbl, t);
  });

  // Barra de filtros y exportación CSV
  const toolbar = el('div', null, container, { className: 'card filter-bar' });
  const searchF = el('div', null, toolbar, { className: 'field u-mb-0' });
  el('label', 'Buscar pago o referencia', searchF, { for: 'pay-reg-search' });
  const searchIn = el('input', null, searchF, {
    id: 'pay-reg-search',
    type: 'search',
    placeholder: 'Ej. MP-TA, Simulacros, PSE, nombre...',
  });

  const statusF = el('div', null, toolbar, { className: 'field u-mb-0' });
  el('label', 'Estado del pago', statusF, { for: 'pay-reg-status' });
  const statusSel = el('select', null, statusF, { id: 'pay-reg-status' });
  [
    ['ALL', 'Todos los estados'],
    ['aprobado', 'Aprobado'],
    ['en_proceso', 'En proceso'],
    ['pendiente', 'Pendiente'],
    ['rechazado', 'Rechazado'],
  ].forEach(([v, l]) => el('option', l, statusSel, { value: v }));

  const exportWrap = el('div', null, toolbar, { className: 'badge-row' });
  const csvBtn = el('button', 'Exportar CSV pagos', exportWrap, {
    type: 'button',
    className: 'btn-secondary btn-compact',
  });
  csvBtn.addEventListener('click', () => {
    const csv = [
      'referencia,fecha,cliente,producto,pasarela,metodo,monto_cop,estado,mp_payment_id',
      ...payments.map((p) =>
        [
          escapeCsvCell(p.referencia),
          escapeCsvCell(p.fecha),
          escapeCsvCell(p.usuarioNombre),
          escapeCsvCell(p.productoNombre),
          escapeCsvCell(p.pasarela),
          escapeCsvCell(p.metodo),
          Number(p.monto) || 0,
          escapeCsvCell(p.estado),
          escapeCsvCell(p.mpPaymentId || ''),
        ].join(',')
      ),
    ].join('\n');
    downloadCsv(`tuasesorcm-pagos-${new Date().toISOString().slice(0, 10)}.csv`, csv);
  });

  const msg = el('p', '', container, { className: 'status-msg', role: 'status', 'aria-live': 'polite' });
  const tableHost = el('div', null, container);

  const paintTable = () => {
    clear(tableHost);
    const q = searchIn.value.trim().toLowerCase();
    const stFilter = statusSel.value;
    const filtered = payments.filter((p) => {
      if (stFilter !== 'ALL' && p.estado !== stFilter) return false;
      if (!q) return true;
      const hay = `${p.referencia || ''} ${p.usuarioNombre || ''} ${p.productoNombre || ''} ${p.metodo || ''} ${p.estado || ''}`.toLowerCase();
      return hay.includes(q);
    });

    if (!filtered.length) {
      el('p', 'No hay registros de pago para el filtro seleccionado.', tableHost, { className: 'hint' });
      return;
    }

    const card = el('article', null, tableHost, { className: 'card' });
    const wrap = el('div', null, card, { className: 'table-wrapper', tabIndex: 0 });
    const table = el('table', null, wrap);
    el('caption', 'Registros de pago y órdenes Mercado Pago — TuAsesorCM', table);
    const thead = el('thead', null, table);
    const hr = el('tr', null, thead);
    const cols = ['Referencia', 'Cliente', 'Servicio / Producto', 'Método', 'Monto COP', 'Estado'];
    if (isAdmin) cols.push('Gestión');
    cols.forEach((c) => el('th', c, hr, { scope: 'col' }));

    const tbody = el('tbody', null, table);
    for (const p of filtered) {
      const tr = el('tr', null, tbody);
      el('td', p.referencia || p.id, tr, { dataset: { label: 'Referencia' }, className: 'mono-cell' });

      const cliTd = el('td', null, tr, { dataset: { label: 'Cliente' } });
      const cliWrap = el('div', null, cliTd, { className: 'table-user-cell' });
      el('span', getInitials(p.usuarioNombre), cliWrap, { className: 'table-avatar', 'aria-hidden': 'true' });
      const cliMeta = el('div', null, cliWrap);
      el('strong', p.usuarioNombre || 'Aspirante', cliMeta);
      el('small', p.fecha || '', cliMeta, { className: 'u-block' });

      el('td', p.productoNombre || 'Servicio CNSC', tr, { dataset: { label: 'Servicio' } });
      el('td', METHOD_LABELS[p.metodo] || p.pasarela || 'Mercado Pago', tr, { dataset: { label: 'Método' } });
      el('td', formatCOP(p.monto), tr, { dataset: { label: 'Monto COP' }, className: 'num-cell' });

      const stTd = el('td', null, tr, { dataset: { label: 'Estado' } });
      const meta = PAYMENT_STATUS_META[p.estado] || PAYMENT_STATUS_META.pendiente;
      el('span', meta.label, stTd, { className: `status-pill ${meta.cls}` });

      if (isAdmin) {
        const actTd = el('td', null, tr, { dataset: { label: 'Gestión' } });
        const btnGroup = el('div', null, actTd, { className: 'badge-row' });
        if (p.estado !== 'aprobado') {
          const okBtn = el('button', 'Aprobar', btnGroup, {
            type: 'button',
            className: 'btn-compact btn-ok-soft',
          });
          okBtn.addEventListener('click', async () => {
            okBtn.disabled = true;
            try {
              await api.updatePaymentStatus(p.id, 'aprobado', p.mpPaymentId || `VERIF-${Date.now().toString().slice(-6)}`);
              setStatus(msg, `Pago ${p.referencia} aprobado y reflejado en estadísticas.`, 'ok');
              if (typeof onRefresh === 'function') await onRefresh();
            } catch (err) {
              setStatus(msg, err.message || 'No se pudo aprobar el pago.', 'error');
              okBtn.disabled = false;
            }
          });
        }
        if (p.estado === 'pendiente') {
          const procBtn = el('button', 'En proceso', btnGroup, {
            type: 'button',
            className: 'btn-secondary btn-compact',
          });
          procBtn.addEventListener('click', async () => {
            procBtn.disabled = true;
            try {
              await api.updatePaymentStatus(p.id, 'en_proceso');
              setStatus(msg, `Orden ${p.referencia} marcada en proceso.`, 'ok');
              if (typeof onRefresh === 'function') await onRefresh();
            } catch (err) {
              setStatus(msg, err.message || 'No se pudo actualizar.', 'error');
              procBtn.disabled = false;
            }
          });
        }
      }
    }
  };

  searchIn.addEventListener('input', paintTable);
  statusSel.addEventListener('change', paintTable);
  paintTable();
}

/**
 * Vista completa de Tienda Oficial (#tienda) con carrito, filtros, Mercado Pago y Mis Pagos.
 */
export async function renderTiendaView() {
  const host = $('d-tienda');
  if (!host) return;
  clear(host);

  if (api.profile && api.profile.rol === 'usuario' && api.profile.accesoTienda === false) {
    const locked = el('article', null, host, { className: 'card' });
    el('h3', 'Acceso a Tienda pausado en tu cuenta', locked);
    el(
      'p',
      'Tu asesor pausó temporalmente las compras en línea desde Control de Usuario. Si deseas adquirir o renovar tu plan, escríbenos por WhatsApp (+57 317 687 1395).',
      locked,
      { className: 'hint' }
    );
    return;
  }

  // Detectar retorno de Mercado Pago (?mp_status=approved|pending|failure&ref=...)
  const params = new URLSearchParams(window.location.search);
  const mpStatus = params.get('mp_status');
  const mpRef = params.get('ref');
  if (mpStatus) {
    const banner = el('div', null, host, {
      className: `coach-alert ${mpStatus === 'approved' ? 'is-ok' : mpStatus === 'failure' ? 'is-err' : 'is-warn'} u-mb-14`,
      role: 'status',
    });
    const txt =
      mpStatus === 'approved'
        ? `¡Pago aprobado en Mercado Pago! Referencia ${mpRef || ''}. Tu acceso y comprobante se sincronizan en Registros de Pago.`
        : mpStatus === 'pending'
          ? `Tu pago en Mercado Pago (${mpRef || ''}) está en verificación. Te notificaremos al confirmarse.`
          : `El pago (${mpRef || ''}) no se completó. Puedes reintentar con Mercado Pago o elegir otro medio.`;
    el('strong', txt, banner);
  }

  const products = getStoreProducts();
  const categories = ['Todas', ...new Set(products.map((p) => p.categoria))];
  let activeCategory = 'Todas';

  // Barra superior de Tienda + Carrito
  const topBar = el('div', null, host, { className: 'store-topbar card' });
  const topLeft = el('div', null, topBar);
  el('span', 'Tienda Oficial · 2 Paquetes Oficiales Mercado Pago', topLeft, { className: 'mp-brand-pill' });
  el(
    'p',
    'Elige entre nuestros 2 paquetes oficiales (Entrenamiento Total 64 Simulacros o Acompañamiento Integral 360° hasta Nombramiento) con registro inmediato de pagos.',
    topLeft,
    {
      className: 'hint u-mt-8 u-mb-0',
    }
  );

  const cartSummary = el('div', null, topBar, { className: 'store-cart-box' });

  const renderCartBar = () => {
    clear(cartSummary);
    const entries = [...cart.values()];
    const count = entries.reduce((a, b) => a + b.qty, 0);
    const total = entries.reduce((a, b) => a + b.product.precioCOP * b.qty, 0);
    el('span', count ? `${count} servicio(s) · ${formatCOP(total)}` : 'Carrito vacío', cartSummary, {
      className: 'widget-badge',
    });
    const checkoutBtn = el('button', count ? 'Pagar carrito (Mercado Pago)' : 'Catálogo WhatsApp', cartSummary, {
      type: 'button',
      className: count ? 'btn-mp btn-compact' : 'btn-secondary btn-compact',
      id: 'store-checkout-btn',
    });
    checkoutBtn.addEventListener('click', () => {
      if (count) {
        openMercadoPagoCheckout(entries, {
          onOrderCreated: async () => {
            renderCartBar();
            await paintUserPayments();
          },
        });
      } else {
        window.open(CFG.contact.whatsappCatalogUrl, '_blank', 'noopener,noreferrer');
      }
    });
  };

  // Filtros por categoría (solo cuando existen más de 2 paquetes)
  const filterStrip =
    products.length > 2
      ? el('div', null, host, { className: 'conv-pill-strip', role: 'group', 'aria-label': 'Categorías de tienda' })
      : null;
  const catBtns = [];
  const gridHost = el('div', null, host, {
    className: products.length <= 2 ? 'store-grid is-two-pack' : 'store-grid',
  });

  const paintCatalog = () => {
    clear(gridHost);
    const list = activeCategory === 'Todas' ? products : products.filter((p) => p.categoria === activeCategory);
    for (const prod of list) {
      const card = el('article', null, gridHost, {
        className: `card store-card${prod.destacado ? ' is-featured' : ''}`,
      });
      const head = el('div', null, card, { className: 'widget-head' });
      el('span', prod.badge || prod.categoria, head, { className: 'card-tag u-mb-0' });
      el('span', `+${prod.crecimientoPct || 15}%`, head, { className: 'delta-pill is-up' });

      el('h3', prod.nombre, card, { className: 'u-mt-8' });
      el('p', prod.resumen, card, { className: 'hint' });

      if (Array.isArray(prod.incluye) && prod.incluye.length) {
        const ul = el('ul', null, card, { className: 'store-features' });
        for (const inc of prod.incluye) el('li', inc, ul);
      }

      const priceRow = el('div', null, card, { className: 'store-price-row' });
      const pLeft = el('div', null, priceRow);
      el('strong', formatCOP(prod.precioCOP), pLeft, { className: 'store-price' });
      if (prod.precioAnteriorCOP) {
        el('span', formatCOP(prod.precioAnteriorCOP), pLeft, { className: 'store-price-old' });
      }
      priceRow.appendChild(createSparklineSvg(prod.demandaTrend, { stroke: prod.destacado ? '#f0b94a' : '#3ee08f', width: 84, height: 30, ariaLabel: `Tendencia ${prod.nombre}` }));

      const btns = el('div', null, card, { className: 'cta-row u-mt-12' });
      const buyBtn = el('button', 'Pagar con Mercado Pago', btns, {
        type: 'button',
        className: 'btn-mp btn-compact',
        dataset: { mpBuy: prod.id },
      });
      buyBtn.addEventListener('click', () => {
        openMercadoPagoCheckout(prod, {
          onOrderCreated: async () => {
            renderCartBar();
            await paintUserPayments();
          },
        });
      });

      const addBtn = el('button', '+ Carrito', btns, {
        type: 'button',
        className: 'btn-secondary btn-compact',
        dataset: { addCart: prod.id },
      });
      addBtn.addEventListener('click', () => {
        const cur = cart.get(prod.id);
        cart.set(prod.id, { product: prod, qty: (cur?.qty || 0) + 1 });
        renderCartBar();
      });

      if (prod.externalFormUrl) {
        el('a', 'Formulario HV ↗', btns, {
          href: prod.externalFormUrl,
          target: '_blank',
          rel: 'noopener noreferrer',
          className: 'btn btn-secondary btn-compact',
        });
      }
    }
  };

  if (filterStrip) {
    categories.forEach((cat) => {
      const b = el('button', cat, filterStrip, {
        type: 'button',
        className: `chip-btn${cat === activeCategory ? ' is-active' : ''}`,
      });
      b.addEventListener('click', () => {
        activeCategory = cat;
        catBtns.forEach((n) => n.classList.toggle('is-active', n.textContent === cat));
        paintCatalog();
      });
      catBtns.push(b);
    });
  }

  renderCartBar();
  paintCatalog();

  // Sección de Registros de Pago del Usuario (o invitación a iniciar sesión para ver historial)
  const paymentsSection = el('div', null, host, { className: 'section-block' });
  const pHead = el('div', null, paymentsSection, { className: 'section-header' });
  el('span', 'Trazabilidad Financiera · Mercado Pago', pHead, { className: 'kicker' });
  el('h3', api.user ? 'Mis Registros de Pago y Órdenes' : 'Historial de Pagos y Comprobantes', pHead);
  const payHost = el('div', null, paymentsSection, { id: 'store-payments-host' });

  const paintUserPayments = async () => {
    if (!api.user) {
      clear(payHost);
      const guestCard = el('article', null, payHost, { className: 'card' });
      el('p', 'Inicia sesión para consultar en tiempo real el estado de tus órdenes de Mercado Pago, comprobantes y activación de simulacros.', guestCard, {
        className: 'hint u-mt-0',
      });
      el('a', 'Iniciar sesión para ver mis pagos', guestCard, { href: '#login', className: 'btn btn-navy btn-compact' });
      return;
    }
    const payments = await api.listPayments();
    const isAdmin = api.profile?.rol === 'root' || api.profile?.rol === 'admin';
    renderPaymentsRegistryTable(payHost, {
      payments,
      isAdmin,
      onRefresh: paintUserPayments,
    });
  };

  await paintUserPayments();
}
