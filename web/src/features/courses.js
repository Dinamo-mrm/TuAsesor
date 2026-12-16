/**
 * Visor Nativo Interactivo de los 6 Cursos y Guías de Entrenamiento (Material Concursos).
 * - 100 % CSP-safe, 100 % createElement / textContent (CERO innerHTML).
 * - Soporta modo claro/oscuro, teclado, prefers-reduced-motion y envío directo de metas a Mi Panel.
 */
import { clear, el, setStatus } from '../core/dom.js';
import { createAccessibleTabs } from '../core/tabs.js';
import { api } from '../services/api.js';

let activeBreathTimer = null;

export function destroyActiveCourse() {
  if (activeBreathTimer !== null) {
    clearInterval(activeBreathTimer);
    activeBreathTimer = null;
  }
}

export async function mountInteractiveCourse(container, { courseId, onBack, onOpenDoc }) {
  if (!container) return;
  destroyActiveCourse();
  clear(container);
  el('p', 'Cargando curso interactivo...', container, { className: 'hint' });

  let course;
  try {
    course = await api.loadCourse(courseId);
  } catch (err) {
    clear(container);
    const errCard = el('article', null, container, { className: 'card' });
    el('p', err.message || 'No se pudo cargar el curso.', errCard, { className: 'status-msg is-error', role: 'alert' });
    if (typeof onBack === 'function') {
      const b = el('button', '← Volver al catálogo', errCard, { type: 'button', className: 'btn-secondary btn-compact' });
      b.addEventListener('click', onBack);
    }
    return;
  }

  clear(container);
  const bar = el('div', null, container, { className: 'training-toolbar' });
  if (typeof onBack === 'function') {
    const backBtn = el('button', '← Volver al Centro de Entrenamiento', bar, {
      type: 'button',
      className: 'btn-secondary btn-compact',
      id: 'course-back-btn',
    });
    backBtn.addEventListener('click', () => {
      destroyActiveCourse();
      onBack();
    });
  }

  const headCard = el('article', null, container, { className: 'card' });
  el('span', course.categoria, headCard, { className: 'widget-badge' });
  el('h3', course.titulo, headCard, { style: 'margin-top:8px;font-size:1.45rem' });
  el('p', course.subtitulo, headCard, { className: 'hint' });

  const bodyMount = el('div', null, container, { id: 'course-body-mount' });
  if (course.id === 'taxonomia-bloom') renderBloomCourse(bodyMount, course.data);
  else if (course.id === 'comprension-lectora') renderLecturaCourse(bodyMount, course.data);
  else if (course.id === 'metodologias-items') renderMetodologiasCourse(bodyMount, course.data);
  else if (course.id === 'preparacion-emocional') renderEmocionalCourse(bodyMount, course.data);
  else if (course.id === 'guia-ese-hrcv') renderEseGuide(bodyMount, course.data);
  else if (course.id === 'plan-dian-21-dias') renderDianPlan(bodyMount, course.data, { onOpenDoc });
}

function renderBloomCourse(mount, data) {
  const levels = data.nivelesBloom || [];
  const perfiles = data.perfilesNivel || {};
  const verbos = data.verbos || [];
  const escaleras = data.escaleras || [];

  createAccessibleTabs(mount, {
    idPrefix: 'bloom',
    ariaLabel: 'Módulos de Taxonomía de Bloom',
    tabs: [
      {
        id: 'niveles',
        label: '6 Niveles y Perfiles',
        render: (inner) => {
          const grid = el('div', null, inner, { className: 'training-grid' });
          for (const lv of levels) {
            const card = el('article', null, grid, { className: 'card' });
            const h = el('div', null, card, { className: 'widget-head' });
            el('b', `N${lv.n} · ${lv.k}`, h);
            el('span', 'Bloom', h, { className: 'widget-badge' });
            el('p', lv.def, card);
            if (lv.preg) el('p', `Cómo se pregunta: ${lv.preg}`, card, { className: 'hint' });
            if (lv.est) el('p', `Estrategia: ${lv.est}`, card, { className: 'hint' });
          }

          const pHead = el('h3', 'Qué exige cada nivel jerárquico CNSC', inner, { style: 'margin-top:18px' });
          void pHead;
          const pGrid = el('div', null, inner, { className: 'training-grid' });
          for (const key of ['A', 'T', 'P']) {
            const nv = perfiles[key];
            if (!nv) continue;
            const card = el('article', null, pGrid, { className: 'card' });
            const h = el('div', null, card, { className: 'widget-head' });
            el('b', `${nv.k} (${nv.lema})`, h);
            el('span', nv.zona, h, { className: 'widget-badge' });
            el('p', nv.nat, card, { className: 'hint' });
          }
        },
      },
      {
        id: 'verbos',
        label: `Explorador (${verbos.length} verbos)`,
        render: (inner) => {
          const filterBar = el('div', null, inner, { className: 'card filter-bar' });
          const searchField = el('div', null, filterBar, { className: 'field', style: 'margin:0' });
          el('label', 'Buscar verbo rector o función', searchField, { for: 'bloom-verb-search' });
          const searchInput = el('input', null, searchField, {
            id: 'bloom-verb-search',
            type: 'search',
            placeholder: 'Ej. radicar, verificar, formular, auditar...',
          });

          const levelField = el('div', null, filterBar, { className: 'field', style: 'margin:0' });
          el('label', 'Nivel jerárquico', levelField, { for: 'bloom-level-filter' });
          const levelSel = el('select', null, levelField, { id: 'bloom-level-filter' });
          [
            ['ALL', 'Todos los niveles'],
            ['A', 'Asistencial (A)'],
            ['T', 'Técnico (T)'],
            ['P', 'Profesional (P)'],
          ].forEach(([val, lbl]) => el('option', lbl, levelSel, { value: val }));

          const countEl = el('p', '', inner, { className: 'hint', id: 'bloom-verb-count', role: 'status', 'aria-live': 'polite' });
          const listGrid = el('div', null, inner, { className: 'training-grid deferred-list' });

          const paint = () => {
            const q = searchInput.value.trim().toLowerCase();
            const lv = levelSel.value;
            const filtered = verbos.filter((v) => {
              if (lv !== 'ALL' && !String(v.niveles || '').includes(lv)) return false;
              if (!q) return true;
              return `${v.verbo} ${v.definicion} ${v.ejemploFuncion}`.toLowerCase().includes(q);
            });
            countEl.textContent = `Mostrando ${filtered.length} de ${verbos.length} verbos rectores.`;
            clear(listGrid);
            for (const v of filtered) {
              const card = el('article', null, listGrid, { className: 'card deferred-card' });
              const h = el('div', null, card, { className: 'widget-head' });
              el('b', v.verbo, h);
              el('span', `N${v.bloom} · ${v.niveles}`, h, { className: 'widget-badge' });
              el('p', v.definicion, card);
              if (v.ejemploFuncion) el('p', `Función típica: ${v.ejemploFuncion}`, card, { className: 'hint' });
              if (v.notaAmbiguedad) el('p', `Ojo con el complemento: ${v.notaAmbiguedad}`, card, { className: 'status-msg is-error' });
            }
          };

          searchInput.addEventListener('input', paint);
          levelSel.addEventListener('change', paint);
          paint();
        },
      },
      {
        id: 'escaleras',
        label: `Escaleras (${escaleras.length})`,
        render: (inner) => {
          for (const esc of escaleras) {
            const card = el('article', null, inner, { className: 'card' });
            el('h3', esc.t, card);
            const g = el('div', null, card, { className: 'training-grid' });
            [
              ['Asistencial', esc.A],
              ['Técnico', esc.T],
              ['Profesional', esc.P],
            ].forEach(([lbl, pair]) => {
              if (!pair) return;
              const tile = el('div', null, g, { className: 'kpi-tile', style: 'text-align:left' });
              el('span', `${lbl} · Bloom N${pair[1]}`, tile, { className: 'widget-badge' });
              el('p', String(pair[0] || '').replace(/\*\*/g, ''), tile, { style: 'margin:8px 0 0' });
            });
          }
        },
      },
      {
        id: 'flashcards',
        label: 'Tarjetas de Repaso',
        render: (inner) => {
          let idx = 0;
          let revealed = false;
          let mastered = 0;
          const card = el('article', null, inner, { className: 'card', id: 'bloom-flashcard-box' });
          const renderCard = () => {
            clear(card);
            const v = verbos[idx % verbos.length];
            const h = el('div', null, card, { className: 'widget-head' });
            el('span', `Tarjeta ${(idx % verbos.length) + 1} de ${verbos.length}`, h, { className: 'widget-badge' });
            el('span', `Dominadas: ${mastered}`, h, { className: 'widget-badge' });
            el('div', v.verbo, card, { className: 'metric-big', style: 'font-size:2.2rem;margin:14px 0' });
            if (revealed) {
              el('p', `Nivel Bloom: N${v.bloom} · Perfiles: ${v.niveles}`, card, { style: 'font-weight:700' });
              el('p', v.definicion, card);
              el('p', `Ejemplo: ${v.ejemploFuncion}`, card, { className: 'hint' });
            } else {
              el('p', 'Piensa a qué nivel de Bloom y qué perfil (Asistencial, Técnico, Profesional) corresponde este verbo.', card, { className: 'hint' });
            }
            const btns = el('div', null, card, { className: 'cta-row' });
            const flipBtn = el('button', revealed ? 'Ocultar respuesta' : 'Revelar respuesta', btns, {
              type: 'button',
              className: 'btn-compact',
              id: 'bloom-fc-reveal',
            });
            flipBtn.addEventListener('click', () => {
              revealed = !revealed;
              renderCard();
            });
            const okBtn = el('button', 'Ya lo domino → Siguiente', btns, {
              type: 'button',
              className: 'btn-secondary btn-compact',
            });
            okBtn.addEventListener('click', () => {
              mastered += 1;
              idx = (idx + 1) % verbos.length;
              revealed = false;
              renderCard();
            });
            const nextBtn = el('button', 'Siguiente verbo', btns, {
              type: 'button',
              className: 'btn-secondary btn-compact',
            });
            nextBtn.addEventListener('click', () => {
              idx = (idx + 1) % verbos.length;
              revealed = false;
              renderCard();
            });
          };
          if (verbos.length) renderCard();
        },
      },
    ],
  });
}

function renderLecturaCourse(mount, data) {
  createAccessibleTabs(mount, {
    idPrefix: 'lectura',
    ariaLabel: 'Módulos de Comprensión Lectora',
    tabs: [
      {
        id: 'trampas',
        label: `12 Trampas de Lectura`,
        render: (inner) => {
          const grid = el('div', null, inner, { className: 'training-grid' });
          for (const tr of data.trampas || []) {
            const card = el('article', null, grid, { className: 'card' });
            const h = el('div', null, card, { className: 'widget-head' });
            el('b', tr.nombre, h);
            el('span', tr.codigo, h, { className: 'widget-badge' });
            el('p', tr.descripcion, card, { className: 'hint' });
          }
        },
      },
      {
        id: 'conectores',
        label: `Conectores (${(data.conectoresCategorias || []).length})`,
        render: (inner) => {
          const grid = el('div', null, inner, { className: 'training-grid' });
          for (const cat of data.conectoresCategorias || []) {
            const card = el('article', null, grid, { className: 'card' });
            el('h3', cat.categoria, card);
            el('p', cat.funcion, card, { className: 'hint' });
            el('p', `Ejemplos: ${(cat.ejemplos || []).join(' · ')}`, card, { style: 'font-weight:600' });
          }

          if ((data.conectoresPractica || []).length) {
            const pCard = el('article', null, inner, { className: 'card', style: 'margin-top:14px' });
            el('h3', 'Práctica rápida de conectores', pCard);
            for (const item of data.conectoresPractica.slice(0, 8)) {
              const det = el('details', null, pCard, { className: 'ta-accordion' });
              el('summary', `${item.oracion} (${item.categoria})`, det);
              const body = el('div', null, det, { className: 'accordion-body' });
              el('p', `Opciones: ${item.opciones.join(' | ')}`, body, { className: 'hint' });
              el('p', `Conector adecuado: ${item.respuesta}`, body, { style: 'font-weight:700;color:var(--ok)' });
            }
          }
        },
      },
      {
        id: 'vocabulario',
        label: `Vocabulario (${(data.vocabulario || []).length})`,
        render: (inner) => {
          for (const v of data.vocabulario || []) {
            const det = el('details', null, inner, { className: 'card ta-accordion' });
            el('summary', v.oracion, det);
            const body = el('div', null, det, { className: 'accordion-body' });
            el('p', `Opciones: ${v.opciones.join(' · ')}`, body, { className: 'hint' });
            el('p', `Significado normativo: ${v.respuesta}`, body, { style: 'font-weight:700;color:var(--ok)' });
            if (v.explicacion) el('p', v.explicacion, body);
          }
        },
      },
      {
        id: 'textos',
        label: `Textos de Práctica (${(data.textos || []).length})`,
        render: (inner) => {
          for (const t of data.textos || []) {
            const det = el('details', null, inner, { className: 'card ta-accordion' });
            el('summary', `${t.titulo} (${t.tipo || 'Lectura crítica'})`, det);
            const body = el('div', null, det, { className: 'accordion-body' });
            (t.parrafos || []).forEach((p, idx) => {
              el('p', `[P${idx + 1}] ${p}`, body);
            });
            for (const q of t.preguntas || []) {
              const qBox = el('div', null, body, { className: 'sim-caso' });
              el('strong', `Pregunta (${data.niveles?.[q.nivel] || q.nivel || 'Análisis'}): ${q.enunciado}`, qBox);
              const ul = el('ul', null, qBox, { className: 'clean-list' });
              for (const o of q.opciones || []) {
                el('li', `${o.texto}${o.trampa ? ` [Trampa: ${o.trampa}]` : ' [Clave]'}`, ul);
              }
              if (q.explicacion) el('p', q.explicacion, qBox, { className: 'hint' });
            }
          }
        },
      },
    ],
  });
}

function renderMetodologiasCourse(mount, data) {
  createAccessibleTabs(mount, {
    idPrefix: 'metod',
    ariaLabel: 'Módulos de Metodologías de Resolución de Ítems',
    tabs: [
      {
        id: 'tipos',
        label: `12 Tipos de Ítem`,
        render: (inner) => {
          const grid = el('div', null, inner, { className: 'training-grid' });
          for (const ti of data.tiposItem || []) {
            const card = el('article', null, grid, { className: 'card' });
            const h = el('div', null, card, { className: 'widget-head' });
            el('b', `${ti.id} · ${ti.n}`, h);
            el('span', (ti.m || []).join(', '), h, { className: 'widget-badge' });
            if (ti.ej) el('p', `Ejemplo: ${ti.ej}`, card);
            if ((ti.sen || []).length) el('p', `Señales: ${ti.sen.join(' · ')}`, card, { className: 'hint' });
          }
        },
      },
      {
        id: 'metodos',
        label: `14 Métodos`,
        render: (inner) => {
          for (const m of data.metodos || []) {
            const det = el('details', null, inner, { className: 'card ta-accordion' });
            el('summary', `${m.id} · ${m.n} — ${m.lema || ''}`, det);
            const body = el('div', null, det, { className: 'accordion-body' });
            if (m.cuando) el('p', `Cuándo usarlo: ${m.cuando}`, body, { style: 'font-weight:600' });
            if (Array.isArray(m.pasos)) {
              const ol = el('ol', null, body);
              for (const paso of m.pasos) el('li', paso, ol);
            }
          }
        },
      },
      {
        id: 'distractores',
        label: `12 Distractores`,
        render: (inner) => {
          const grid = el('div', null, inner, { className: 'training-grid' });
          for (const tr of data.trampas || []) {
            const card = el('article', null, grid, { className: 'card' });
            const h = el('div', null, card, { className: 'widget-head' });
            el('b', `${tr.id} · ${tr.n}`, h);
            el('span', 'Distractor', h, { className: 'widget-badge' });
            if (tr.luce) el('p', `Cómo se ve: ${tr.luce}`, card);
            if (tr.des) el('p', `Cómo desactivarlo: ${tr.des}`, card, { className: 'hint' });
          }
        },
      },
      {
        id: 'practica',
        label: `Práctica (${(data.practica || []).length})`,
        render: (inner) => {
          for (const it of data.practica || []) {
            const det = el('details', null, inner, { className: 'card ta-accordion' });
            el('summary', `#${it.n} [${it.tipoId} / ${it.metodoId}] ${it.enunciado.slice(0, 90)}`, det);
            const body = el('div', null, det, { className: 'accordion-body' });
            el('p', it.enunciado, body, { style: 'font-weight:600' });
            const ul = el('ul', null, body, { className: 'clean-list' });
            for (const o of it.opciones || []) {
              el('li', `${o.texto} — ${o.trampaId ? `Distractor ${o.trampaId}` : 'Opción correcta'}`, ul);
            }
            if (it.explicacion) el('p', it.explicacion, body, { className: 'hint' });
          }
        },
      },
    ],
  });
}

function renderEmocionalCourse(mount, data) {
  createAccessibleTabs(mount, {
    idPrefix: 'emocional',
    ariaLabel: 'Módulos de Preparación Emocional',
    tabs: [
      {
        id: 'respiracion',
        label: 'Respiración y Anclaje',
        render: (inner) => {
          const respCard = el('article', null, inner, { className: 'card' });
          el('h3', 'Protocolos de respiración guiada', respCard);
          const status = el('p', 'Selecciona una técnica para iniciar el temporizador de respiración.', respCard, {
            className: 'status-msg',
            role: 'status',
            'aria-live': 'polite',
          });
          const btnRow = el('div', null, respCard, { className: 'cta-row' });

          const startProtocol = (proto) => {
            destroyActiveCourse();
            const fases = proto.f || [];
            if (!fases.length) return;
            let fIdx = 0;
            let secLeft = Number(fases[0][1]) || 4;
            const paintTick = () => {
              setStatus(status, `${proto.n} → ${fases[fIdx][0]} (${secLeft}s)`, 'ok');
            };
            paintTick();
            activeBreathTimer = setInterval(() => {
              secLeft -= 1;
              if (secLeft <= 0) {
                fIdx = (fIdx + 1) % fases.length;
                secLeft = Number(fases[fIdx][1]) || 4;
              }
              paintTick();
            }, 1000);
          };

          for (const r of data.respiraciones || []) {
            const b = el('button', r.n, btnRow, { type: 'button', className: 'btn-secondary btn-compact' });
            b.addEventListener('click', () => startProtocol(r));
          }
          const stopBtn = el('button', 'Detener', btnRow, { type: 'button', className: 'btn-secondary btn-compact' });
          stopBtn.addEventListener('click', () => {
            destroyActiveCourse();
            setStatus(status, 'Temporizador detenido.');
          });

          const list = el('div', null, respCard, { className: 'training-grid', style: 'margin-top:14px' });
          for (const r of data.respiraciones || []) {
            const tile = el('div', null, list, { className: 'kpi-tile', style: 'text-align:left' });
            el('strong', r.n, tile, { style: 'font-size:1rem' });
            el('span', r.d, tile);
          }

          const anclaCard = el('article', null, inner, { className: 'card' });
          el('h3', 'Técnica de anclaje sensorial 5-4-3-2-1', anclaCard);
          const ol = el('ol', null, anclaCard);
          for (const step of data.anclaje || []) {
            el('li', `${step[0]} ${step[1]}: ${step[2]}`, ol);
          }
        },
      },
      {
        id: 'distorsiones',
        label: `8 Distorsiones`,
        render: (inner) => {
          const grid = el('div', null, inner, { className: 'training-grid' });
          for (const d of data.distorsiones || []) {
            const card = el('article', null, grid, { className: 'card' });
            el('h3', d.n, card);
            el('p', `Pensamiento trampa: "${d.ej}"`, card, { className: 'hint' });
            el('p', `Reencuadre útil: "${d.re}"`, card, { style: 'font-weight:600;color:var(--ok)' });
          }
        },
      },
      {
        id: 'protocolos',
        label: 'Si-Entonces y Rutinas',
        render: (inner) => {
          const siCard = el('article', null, inner, { className: 'card' });
          el('h3', 'Protocolos de respuesta inmediata (Si → Entonces)', siCard);
          const ul = el('ul', null, siCard, { className: 'clean-list' });
          for (const p of data.siEntonces || []) {
            el('li', `Si ${p.disparador} → entonces ${p.accion}`, ul);
          }

          for (const rut of data.rutinas || []) {
            const card = el('article', null, inner, { className: 'card' });
            el('h3', rut.t, card);
            const rUl = el('ul', null, card, { className: 'clean-list' });
            for (const item of rut.it || []) el('li', item, rUl);
          }
        },
      },
    ],
  });
}

function renderEseGuide(mount, data) {
  createAccessibleTabs(mount, {
    idPrefix: 'ese',
    ariaLabel: 'Módulos de Guía Maestra ESE',
    tabs: [
      {
        id: 'estrategia',
        label: '7 Componentes',
        render: (inner) => {
          for (const est of data.estrategia || []) {
            const det = el('details', null, inner, { className: 'card ta-accordion', open: est.letra === 'I' });
            el('summary', `${est.letra}. ${est.titulo} — ${est.subtitulo || ''}`, det);
            const body = el('div', null, det, { className: 'accordion-body' });
            const ul = el('ul', null, body, { className: 'clean-list' });
            for (const tip of est.tips || []) el('li', tip, ul);
          }
        },
      },
      {
        id: 'cargos',
        label: 'Cargos por Nivel',
        render: (inner) => {
          for (const [key, grp] of Object.entries(data.cargos || {})) {
            const det = el('details', null, inner, { className: 'card ta-accordion', open: key === 'profesional' });
            el('summary', `${grp.label} (${(grp.cargos || []).length} cargos)`, det);
            const body = el('div', null, det, { className: 'accordion-body' });
            const grid = el('div', null, body, { className: 'training-grid' });
            for (const c of grp.cargos || []) {
              const card = el('article', null, grid, { className: 'card' });
              el('b', `${c.nombre} (${c.codigo || ''})`, card);
              el('p', `${c.naturaleza || ''} · ${c.dependencia || ''}`, card, { className: 'hint' });
              if (c.proposito) el('p', c.proposito, card, { className: 'hint' });
            }
          }
        },
      },
      {
        id: 'glosario',
        label: `Glosario (${(data.glosario || []).length})`,
        render: (inner) => {
          const grid = el('div', null, inner, { className: 'training-grid' });
          for (const g of data.glosario || []) {
            const card = el('article', null, grid, { className: 'card' });
            el('span', g.sigla, card, { className: 'widget-badge' });
            el('h3', g.nombre, card, { style: 'margin-top:6px' });
            el('p', g.def, card, { className: 'hint' });
          }
        },
      },
      {
        id: 'cronograma',
        label: 'Cronograma 8 Semanas',
        render: (inner) => {
          const status = el('p', '', inner, { className: 'status-msg', role: 'status', 'aria-live': 'polite' });
          for (const sem of data.cronograma || []) {
            const card = el('article', null, inner, { className: 'card' });
            const h = el('div', null, card, { className: 'widget-head' });
            el('b', `${sem.semana}: ${sem.titulo}`, h);
            const addBtn = el('button', '+ Agregar a mis tareas', h, {
              type: 'button',
              className: 'btn-secondary btn-compact',
            });
            addBtn.addEventListener('click', async () => {
              addBtn.disabled = true;
              try {
                await api.createTask(`ESE ${sem.semana}: ${sem.titulo}`, 'media');
                setStatus(status, `Meta "${sem.semana}" agregada a tu Plan de Estudio.`, 'ok');
              } catch (err) {
                setStatus(status, err.message || 'No se pudo agregar la tarea.', 'error');
                addBtn.disabled = false;
              }
            });
            el('p', sem.desc, card, { className: 'hint' });
          }
        },
      },
    ],
  });
}

function renderDianPlan(mount, data, { onOpenDoc }) {
  createAccessibleTabs(mount, {
    idPrefix: 'dian21',
    ariaLabel: 'Plan Entrenador DIAN 21 Días',
    tabs: [
      {
        id: 'metodologia',
        label: 'Metodología Diaria (9 Pasos)',
        render: (inner) => {
          const card = el('article', null, inner, { className: 'card' });
          el('h3', 'Ciclo diario de alto rendimiento (3 semanas · 21 días)', card);
          const ol = el('ol', null, card);
          for (const paso of data.pasosDiarios || []) {
            el('li', paso, ol);
          }
        },
      },
      {
        id: 'prompt',
        label: 'Prompt Entrenador DIAN',
        render: (inner) => {
          const card = el('article', null, inner, { className: 'card' });
          el('h3', 'Prompt Base — Entrenador DIAN 21 Días', card);
          el('p', 'Copia esta plantilla estructurada y adjunta los ejes temáticos de tu cargo OPEC DIAN.', card, { className: 'hint' });
          const pre = el('pre', data.promptBase || '', card, { className: 'prompt-box' });
          void pre;
          const copyBtn = el('button', 'Copiar prompt completo', card, { type: 'button', className: 'btn-compact' });
          const msg = el('p', '', card, { className: 'status-msg', role: 'status', 'aria-live': 'polite' });
          copyBtn.addEventListener('click', async () => {
            try {
              await navigator.clipboard.writeText(data.promptBase || '');
              setStatus(msg, 'Prompt copiado al portapapeles.', 'ok');
            } catch {
              setStatus(msg, 'Selecciona y copia el texto manualmente.', 'error');
            }
          });
        },
      },
      {
        id: 'semanas',
        label: `Guías Semanas 1–8 (${(data.semanasPdf || []).length})`,
        render: (inner) => {
          const grid = el('div', null, inner, { className: 'training-grid' });
          for (const doc of data.semanasPdf || []) {
            const card = el('article', null, grid, { className: 'card' });
            const h = el('div', null, card, { className: 'widget-head' });
            el('b', doc.titulo, h);
            el('span', `${(doc.tamanoKB / 1024).toFixed(1)} MB`, h, { className: 'widget-badge' });
            const openBtn = el('button', 'Abrir guía PDF', card, {
              type: 'button',
              className: 'btn-secondary btn-compact',
            });
            openBtn.addEventListener('click', () => {
              if (typeof onOpenDoc === 'function') onOpenDoc(doc);
            });
          }
        },
      },
    ],
  });
}
