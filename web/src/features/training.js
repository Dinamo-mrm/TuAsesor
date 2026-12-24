/**
 * Centro de Entrenamiento CNSC — Integración completa de "Material Concursos" en Tú Asesor (v2.1).
 * - Landing Preview: KPIs reales (64 simulacros, 3.260 preguntas TRI, 6 cursos, 125 docs, 9 convocatorias).
 * - Vista #entrenamiento: Buscador global, filtros por nivel/convocatoria, pestañas accesibles,
 *   lanzamiento directo del Motor de Simulacros Zero-Trust y los 6 Cursos Interactivos.
 * - 100 % createElement / textContent (CERO innerHTML).
 */
import { $, clear, el, setStatus } from '../core/dom.js';
import { createAccessibleTabs } from '../core/tabs.js';
import { api } from '../services/api.js';
import { destroyActiveCourse, mountInteractiveCourse } from './courses.js';
import { PROYECCION_CURSOS_2027, renderCourses2027Catalog } from './promoCourses2027.js';
import { destroyActiveSimulator, mountTrainingSimulator } from './simulator.js';

function formatFileSize(kb) {
  if (kb >= 1024) return `${(kb / 1024).toFixed(1)} MB`;
  return `${kb} KB`;
}

export function destroyTrainingSubmodules() {
  destroyActiveSimulator();
  destroyActiveCourse();
}

/**
 * Renderiza el escaparate público del Centro de Entrenamiento en la Landing (#inicio).
 */
export async function initLandingTrainingPreview() {
  const box = $('landing-training-preview');
  if (!box) return;
  try {
    const catalog = await api.loadTrainingCatalog();
    const meta = catalog.meta || {};
    clear(box);

    const kpis = el('div', null, box, { className: 'kpi-strip' });
    [
      [meta.totalSimulacros || 64, 'Simulacros TRI y PJS'],
      [Number(meta.totalPreguntas || 3260).toLocaleString('es-CO'), 'Preguntas casuísticas'],
      [meta.totalCursos || 6, 'Cursos interactivos'],
      [meta.totalDocumentos || 125, 'PDFs, guías y normas'],
    ].forEach(([val, lbl]) => {
      const tile = el('div', null, kpis, { className: 'kpi-tile' });
      el('strong', String(val), tile);
      el('span', lbl, tile);
    });

    const chips = el('div', null, box, { className: 'conv-pill-strip', 'aria-label': 'Convocatorias cubiertas' });
    for (const conv of catalog.convocatorias || []) {
      const parts = [];
      if (conv.simulacrosCount > 0) parts.push(`${conv.simulacrosCount} sim`);
      if (conv.documentosCount > 0) parts.push(`${conv.documentosCount} docs`);
      const summary = parts.length ? parts.join(' · ') : 'En actualización';
      const a = el('a', `${conv.sigla} · ${summary}`, chips, {
        href: '#entrenamiento',
        className: 'conv-pill',
      });
      a.addEventListener('click', () => {
        window.__taPendingConvFilter = conv.id;
      });
    }

    const actions = el('div', null, box, { className: 'cta-row' });
    el('a', 'Explorar Centro de Entrenamiento', actions, {
      href: '#entrenamiento',
      className: 'btn',
      id: 'landing-open-training',
    });
  } catch {
    // Si fallara la carga del JSON estático, mantiene mensaje silencioso sin console.error
  }
}

/**
 * Renderiza la vista protegida #entrenamiento con catálogo, simulador y visor de cursos.
 */
export async function renderEntrenamientoView() {
  const root = $('d-entrenamiento');
  if (!root || !api.profile) return;
  destroyTrainingSubmodules();
  clear(root);

  el('p', 'Cargando Centro de Entrenamiento...', root, { className: 'hint' });

  let catalog;
  try {
    catalog = await api.loadTrainingCatalog();
  } catch (err) {
    clear(root);
    el('p', err.message || 'No se pudo cargar el catálogo de entrenamiento.', root, {
      className: 'status-msg is-error',
      role: 'alert',
    });
    return;
  }

  const state = {
    query: '',
    nivel: 'ALL',
    convocatoria: window.__taPendingConvFilter || 'ALL',
    activeTab: 'simulacros',
    activeSimId: null,
    activeCourseId: null,
  };
  window.__taPendingConvFilter = null;

  const docStatus = { node: null };

  const openDocument = async (doc) => {
    if (docStatus.node) setStatus(docStatus.node, `Preparando "${doc.titulo}"...`);
    const resolved = await api.resolveDocumentUrl(doc);
    if (resolved.available && resolved.url) {
      window.open(resolved.url, '_blank', 'noopener,noreferrer');
      if (docStatus.node) setStatus(docStatus.node, `Abriendo "${doc.titulo}" (${resolved.source}).`, 'ok');
    } else if (docStatus.node) {
      setStatus(docStatus.node, resolved.message || 'Documento disponible al sincronizar Firebase Storage.', 'error');
    }
  };

  const renderCatalogView = () => {
    destroyTrainingSubmodules();
    clear(root);

    const meta = catalog.meta || {};
    const canTake = api.profile.rol === 'root' || api.profile.rol === 'admin' || Boolean(api.profile.puedePruebas);

    // KPIs ejecutivos arriba del pliegue (sin content-visibility: auto)
    const kpis = el('div', null, root, { className: 'kpi-strip' });
    [
      [meta.totalSimulacros, 'Simulacros oficiales'],
      [Number(meta.totalPreguntas || 0).toLocaleString('es-CO'), 'Ítems verificables'],
      [meta.totalCursos, 'Cursos interactivos'],
      [meta.totalDocumentos, 'Documentos y PDFs'],
    ].forEach(([v, l]) => {
      const tile = el('div', null, kpis, { className: 'kpi-tile' });
      el('strong', String(v), tile);
      el('span', l, tile);
    });

    // Buscador y filtros globales
    const filters = el('div', null, root, { className: 'card filter-bar' });

    const qField = el('div', null, filters, { className: 'field u-mb-0' });
    el('label', 'Buscar tema, ley o convocatoria', qField, { for: 'training-search' });
    const searchInput = el('input', null, qField, {
      id: 'training-search',
      type: 'search',
      value: state.query,
      placeholder: 'Ej. Ley 909, DIAN, SENA, Bloom...',
    });

    const lvField = el('div', null, filters, { className: 'field u-mb-0' });
    el('label', 'Nivel jerárquico', lvField, { for: 'training-level' });
    const levelSel = el('select', null, lvField, { id: 'training-level' });
    [
      ['ALL', 'Todos los niveles'],
      ['Asistencial', 'Asistencial'],
      ['Técnico', 'Técnico'],
      ['Profesional', 'Profesional'],
      ['Multinivel', 'Multinivel / Transversal'],
    ].forEach(([val, lbl]) => el('option', lbl, levelSel, { value: val }));
    levelSel.value = state.nivel;

    const convField = el('div', null, filters, { className: 'field u-mb-0' });
    el('label', 'Convocatoria', convField, { for: 'training-conv' });
    const convSel = el('select', null, convField, { id: 'training-conv' });
    el('option', 'Todas las convocatorias y transversales', convSel, { value: 'ALL' });
    el('option', 'Solo transversales (todas las entidades)', convSel, { value: 'TRANSVERSAL' });
    for (const c of catalog.convocatorias || []) {
      el('option', `${c.sigla} — ${c.nombre}`, convSel, { value: c.id });
    }
    convSel.value = state.convocatoria;

    const statusLine = el('p', '', root, {
      id: 'training-status',
      className: 'status-msg',
      role: 'status',
      'aria-live': 'polite',
    });
    docStatus.node = statusLine;

    const tabsMount = el('div', null, root, { id: 'training-tabs-mount' });

    const matchesFilters = (item, { includeLevel = true } = {}) => {
      if (state.convocatoria === 'TRANSVERSAL' && item.convocatoriaId) return false;
      if (state.convocatoria !== 'ALL' && state.convocatoria !== 'TRANSVERSAL' && item.convocatoriaId !== state.convocatoria) {
        return false;
      }
      if (includeLevel && state.nivel !== 'ALL' && item.nivel && item.nivel !== state.nivel) {
        return false;
      }
      if (!state.query) return true;
      const normText = (v) =>
        String(v || '')
          .toLowerCase()
          .normalize('NFD')
          .replace(/[\u0300-\u036f]/g, '');
      const hay = normText(
        [
          item.titulo,
          item.categoria,
          item.subtitulo,
          item.tipo,
          item.convocatoriaSigla,
          ...(item.subtemas || []),
          ...(item.marcoNormativo || []),
        ]
          .filter(Boolean)
          .join(' ')
      );
      return hay.includes(normText(state.query));
    };

    const paintTabs = () => {
      clear(tabsMount);
      const simList = (catalog.simulacros || []).filter((s) => matchesFilters(s, { includeLevel: true }));
      const courseList = (catalog.cursos || []).filter((c) => matchesFilters(c, { includeLevel: false }));
      const docList = (catalog.documentos || []).filter((d) => matchesFilters(d, { includeLevel: false }));

      const { selectTab } = createAccessibleTabs(tabsMount, {
        idPrefix: 'training',
        ariaLabel: 'Secciones del Centro de Entrenamiento',
        initialId: state.activeTab,
        onSelect: (id) => {
          state.activeTab = id;
        },
        tabs: [
          {
            id: 'simulacros',
            label: `Simulacros (${simList.length})`,
            render: (inner) => {
              if (!simList.length) {
                el('p', 'No hay simulacros que coincidan con el filtro actual. Prueba limpiar los filtros.', inner, {
                  className: 'hint',
                });
                return;
              }
              const byCat = new Map();
              for (const s of simList) {
                if (!byCat.has(s.categoria)) byCat.set(s.categoria, []);
                byCat.get(s.categoria).push(s);
              }

              let groupIdx = 0;
              for (const [catName, items] of byCat.entries()) {
                const det = el('details', null, inner, {
                  className: 'card ta-accordion',
                  open: groupIdx < 2 || Boolean(state.query) || state.convocatoria !== 'ALL',
                });
                // Guía accordion: NUNCA colocar <h3> dentro de <summary>
                el('summary', `${catName} · ${items.length} simulacro(s)`, det);
                const body = el('div', null, det, { className: 'accordion-body' });
                const grid = el('div', null, body, { className: 'training-grid' });

                items.forEach((sim, idx) => {
                  const cardClass = groupIdx > 0 || idx > 5 ? 'card sim-card deferred-card' : 'card sim-card';
                  const card = el('article', null, grid, { className: cardClass });
                  const head = el('div', null, card, { className: 'badge-row' });
                  if (sim.convocatoriaSigla) el('span', sim.convocatoriaSigla, head, { className: 'widget-badge' });
                  el('span', `${sim.totalPreguntas} ítems · ${sim.tiempoMinutos} min`, head, { className: 'widget-badge' });
                  el('span', sim.nivel, head, { className: 'widget-badge' });

                  el('h3', sim.titulo, card, { className: 'u-mt-8' });
                  el('p', sim.tipo, card, { className: 'hint u-mt-4 u-mb-10' });

                  const btn = el('button', canTake ? 'Iniciar simulacro' : 'Requiere activación', card, {
                    type: 'button',
                    className: canTake ? 'btn-compact' : 'btn-secondary btn-compact',
                    dataset: { simLaunch: sim.id },
                  });
                  btn.addEventListener('click', () => {
                    state.activeSimId = sim.id;
                    mountTrainingSimulator(root, {
                      simulacroId: sim.id,
                      onBack: () => {
                        state.activeSimId = null;
                        renderCatalogView();
                      },
                    });
                  });
                });
                groupIdx += 1;
              }
            },
          },
          {
            id: 'cursos',
            label: `Cursos Interactivos (${courseList.length})`,
            render: (inner) => {
              if (!courseList.length) {
                el('p', 'No hay cursos interactivos para ese filtro.', inner, { className: 'hint' });
                return;
              }
              const grid = el('div', null, inner, { className: 'training-grid' });
              for (const c of courseList) {
                const card = el('article', null, grid, { className: 'card' });
                el('span', c.categoria, card, { className: 'widget-badge' });
                el('h3', c.titulo, card, { className: 'u-mt-8' });
                el('p', c.subtitulo, card, { className: 'hint' });
                if (Array.isArray(c.modulos) && c.modulos.length) {
                  const modWrap = el('div', null, card, { className: 'badge-row u-mt-8 u-mb-12' });
                  for (const m of c.modulos) el('span', m, modWrap, { className: 'widget-badge' });
                }
                const btn = el('button', 'Abrir curso interactivo', card, {
                  type: 'button',
                  className: 'btn-compact',
                  dataset: { courseLaunch: c.id },
                });
                btn.addEventListener('click', () => {
                  state.activeCourseId = c.id;
                  mountInteractiveCourse(root, {
                    courseId: c.id,
                    onBack: () => {
                      state.activeCourseId = null;
                      renderCatalogView();
                    },
                    onOpenDoc: openDocument,
                  });
                });
              }
            },
          },
          {
            id: 'convocatorias',
            label: `Convocatorias (${(catalog.convocatorias || []).length})`,
            render: (inner) => {
              const grid = el('div', null, inner, { className: 'training-grid' });
              for (const conv of catalog.convocatorias || []) {
                const card = el('article', null, grid, { className: 'card' });
                const h = el('div', null, card, { className: 'widget-head' });
                el('span', conv.sigla, h, { className: 'widget-badge' });
                const hasOwn = conv.simulacrosCount + conv.documentosCount + conv.cursosCount > 0;
                el('span', hasOwn ? 'Activa' : 'Base Transversal', h, { className: 'widget-badge' });
                el('h3', conv.nombre, card);
                el('p', conv.resumen, card, { className: 'hint' });
                el(
                  'p',
                  `${conv.simulacrosCount} simulacros (${conv.preguntasCount} ítems) · ${conv.cursosCount} cursos · ${conv.documentosCount} documentos`,
                  card,
                  { className: 'u-bold' }
                );
                const actions = el('div', null, card, { className: 'cta-row' });
                const expBtn = el('button', hasOwn ? 'Ver material de esta convocatoria' : 'Entrenar con Competencias Básicas', actions, {
                  type: 'button',
                  className: 'btn-secondary btn-compact',
                });
                expBtn.addEventListener('click', () => {
                  state.convocatoria = hasOwn ? conv.id : 'TRANSVERSAL';
                  state.activeTab = conv.simulacrosCount > 0 ? 'simulacros' : 'biblioteca';
                  convSel.value = state.convocatoria;
                  paintTabs();
                });
              }
            },
          },
          {
            id: 'biblioteca',
            label: `Biblioteca Normativa (${docList.length})`,
            render: (inner) => {
              if (!docList.length) {
                el('p', 'No hay documentos para el filtro actual.', inner, { className: 'hint' });
                return;
              }
              const byGroup = new Map();
              for (const d of docList) {
                const grp = d.convocatoriaSigla ? `Convocatoria ${d.convocatoriaSigla}` : d.categoria;
                if (!byGroup.has(grp)) byGroup.set(grp, []);
                byGroup.get(grp).push(d);
              }
              let gIdx = 0;
              for (const [grpName, docs] of byGroup.entries()) {
                const det = el('details', null, inner, {
                  className: 'card ta-accordion',
                  open: gIdx === 0 || Boolean(state.query) || state.convocatoria !== 'ALL',
                });
                el('summary', `${grpName} · ${docs.length} archivo(s)`, det);
                const body = el('div', null, det, { className: 'accordion-body' });
                const list = el('div', null, body, { className: 'doc-list' });
                docs.forEach((doc, idx) => {
                  const row = el('div', null, list, {
                    className: gIdx > 0 || idx > 8 ? 'doc-row deferred-card' : 'doc-row',
                  });
                  const info = el('div', null, row, { className: 'doc-info' });
                  el('strong', doc.titulo, info);
                  const sub = [doc.extension, doc.tipo, formatFileSize(doc.tamanoKB), doc.subcarpeta]
                    .filter(Boolean)
                    .join(' · ');
                  el('div', sub, info, { className: 'hint' });
                  const openBtn = el('button', doc.extension === 'ZIP' ? 'Descargar ZIP' : 'Abrir documento', row, {
                    type: 'button',
                    className: 'btn-secondary btn-compact',
                    dataset: { docId: doc.id },
                  });
                  openBtn.addEventListener('click', () => openDocument(doc));
                });
                gIdx += 1;
              }
            },
          },
          {
            id: 'cursos2027',
            label: `Proyección 2027 (${PROYECCION_CURSOS_2027.length})`,
            render: (inner) => {
              const wrap = el('article', null, inner, { className: 'card' });
              el('span', 'Fortalecimiento Hoja de Vida SIMO · +10 pts Antecedentes', wrap, { className: 'card-tag' });
              el('h3', 'Proyección Oficial de Cursos Certificables 2027 (1.050 Horas)', wrap, { className: 'u-mt-8' });
              el(
                'p',
                'Selecciona los programas de formación que deseas cursar en 2027 para potenciar tu puntaje en Valoración de Antecedentes CNSC.',
                wrap,
                { className: 'hint u-mb-12' }
              );
              const tableHost = el('div', null, wrap);
              renderCourses2027Catalog(tableHost, { compact: true });
            },
          },
        ],
      });

      // Si el filtro activo deja la pestaña actual vacía pero otra tiene resultados, enfocarla automáticamente
      const tabCounts = {
        simulacros: simList.length,
        cursos: courseList.length,
        convocatorias: (catalog.convocatorias || []).length,
        biblioteca: docList.length,
        cursos2027: PROYECCION_CURSOS_2027.length,
      };
      if (state.activeTab !== 'convocatorias' && state.activeTab !== 'cursos2027' && tabCounts[state.activeTab] === 0) {
        const bestTab = simList.length > 0 ? 'simulacros' : docList.length > 0 ? 'biblioteca' : courseList.length > 0 ? 'cursos' : null;
        if (bestTab) {
          state.activeTab = bestTab;
          selectTab(bestTab, { notify: false });
        }
      }
    };

    searchInput.addEventListener('input', () => {
      state.query = searchInput.value.trim().toLowerCase();
      paintTabs();
    });
    levelSel.addEventListener('change', () => {
      state.nivel = levelSel.value;
      paintTabs();
    });
    convSel.addEventListener('change', () => {
      state.convocatoria = convSel.value;
      paintTabs();
    });

    paintTabs();
  };

  renderCatalogView();
}
