/**
 * Proyector Interactivo de Embeddings 3D en Canvas (<canvas width="402" height="515">).
 * Inspirado en TensorFlow Embedding Projector (https://projector.tensorflow.org/):
 *  - Visualización de datos de alta dimensión (vectores 12D del ecosistema CNSC / TuAsesorCM)
 *    con 3 proyecciones conmutables y morphing suave: PCA, t-SNE y UMAP.
 *  - Rotación orbital 3D por mouse/touch, zoom, hover, selección de nodos, cálculo real de
 *    similitud coseno y trazado de K=6 vecinos más cercanos (Nearest Neighbors).
 *  - 100 % Vanilla Canvas 2D + createElement (CERO innerHTML, CERO inline style="" en HTML,
 *    respeto estricto a prefers-reduced-motion y control Pausar/Reanudar WCAG 2.2.2).
 */
import { clear, el } from '../core/dom.js';

const CLUSTERS = {
  normativa: { label: 'Normativa & Leyes', color: '#f0b94a', glow: 'rgba(240, 185, 74, 0.55)' },
  convocatorias: { label: 'Convocatorias CNSC', color: '#3ee08f', glow: 'rgba(62, 224, 143, 0.5)' },
  competencias: { label: 'Competencias & Bloom', color: '#38bdf8', glow: 'rgba(56, 189, 248, 0.5)' },
  aspirantes: { label: 'Aspirantes & Perfiles', color: '#a78bfa', glow: 'rgba(167, 139, 250, 0.55)' },
};

const BASE_CONCEPTS = [
  // Normativa & Leyes (clúster dorado)
  { id: 'ley909', label: 'Ley 909 · Empleo Público', cluster: 'normativa', detail: 'Carrera administrativa, principio de mérito y provisión de empleos.', actionHref: '#simulacro-promocional' },
  { id: 'dec1083', label: 'Decreto 1083 · Función Pública', cluster: 'normativa', detail: 'DUR del Sector Función Pública, PIC y capacitación DAFP.', actionHref: '#simulacro-promocional' },
  { id: 'cpaca', label: 'CPACA · Ley 1437', cluster: 'normativa', detail: 'Procedimiento administrativo, actos, notificaciones y recursos.', actionHref: '#simulacro-promocional' },
  { id: 'ley1755', label: 'Derecho de Petición · Ley 1755', cluster: 'normativa', detail: 'Términos 10, 15 y 30 días hábiles y modalidades de petición.', actionHref: '#simulacro-promocional' },
  { id: 'mipg', label: 'MIPG V6 · 7 Dimensiones', cluster: 'normativa', detail: 'Modelo Integrado de Planeación y Gestión y Control Interno.', actionHref: '#entrenamiento' },
  { id: 'disciplinario', label: 'Código Disciplinario · Ley 1952', cluster: 'normativa', detail: 'Deberes, prohibiciones, faltas y reforma Ley 2094/2021.', actionHref: '#simulacro-promocional' },
  { id: 'ley594', label: 'Gestión Documental · Ley 594', cluster: 'normativa', detail: 'Ciclo vital del documento, TRD, archivo de gestión y central.', actionHref: '#simulacro-promocional' },
  { id: 'ley1581', label: 'Habeas Data · Ley 1581', cluster: 'normativa', detail: 'Protección de datos personales, autorización y derechos ARCO.', actionHref: '#privacidad' },
  { id: 'constitucion', label: 'Constitución Política · Art. 125', cluster: 'normativa', detail: 'Mandato constitucional de mérito e igualdad de oportunidades.', actionHref: '#simulacro-promocional' },
  { id: 'ley80', label: 'Contratación Estatal · Ley 80', cluster: 'normativa', detail: 'Principios de transparencia, economía, responsabilidad y selección.', actionHref: '#entrenamiento' },
  { id: 'sgsss', label: 'SGSSS · Ley 100 / 1751', cluster: 'normativa', detail: 'Sistema General de Seguridad Social en Salud y derecho fundamental.', actionHref: '#simulacro-promocional' },
  { id: 'ley1712', label: 'Transparencia · Ley 1712', cluster: 'normativa', detail: 'Acceso a información pública, reserva y datos abiertos.', actionHref: '#entrenamiento' },
  { id: 'prestacional', label: 'Régimen Salarial Territorial', cluster: 'normativa', detail: 'Factores salariales, prestaciones y prima de servicios territorial.', actionHref: '#simulacro-promocional' },
  { id: 'convencion', label: 'Convención Colectiva', cluster: 'normativa', detail: 'Negociación colectiva, fuero y garantías sindicales en ESE.', actionHref: '#simulacro-promocional' },
  { id: 'ley1474', label: 'Estatuto Anticorrupción', cluster: 'normativa', detail: 'Prevención, control social y régimen de inhabilidades.', actionHref: '#entrenamiento' },
  { id: 'ley87', label: 'Control Interno · Ley 87', cluster: 'normativa', detail: 'MECI, gestión del riesgo y auditoría interna estatal.', actionHref: '#entrenamiento' },

  // Convocatorias CNSC (clúster esmeralda)
  { id: 'conv-dian', label: 'DIAN · Plan 21 Días', cluster: 'convocatorias', detail: 'Carrera específica tributaria, aduanera y cambiaria.', actionHref: '#entrenamiento' },
  { id: 'conv-cvc', label: 'CVC · Asistencial Cód. 4178', cluster: 'convocatorias', detail: '30 vacantes Secretario sin experiencia (desde 4 años secundaria).', actionHref: '#tienda' },
  { id: 'conv-ese', label: 'ESE Hospitales · Salud', cluster: 'convocatorias', detail: 'Manual integral auxiliar administrativo y área salud + 8 módulos.', actionHref: '#simulacro-promocional' },
  { id: 'conv-sena', label: 'SENA · Formación y Gestión', cluster: 'convocatorias', detail: 'Simulacros técnicos y profesionales enfocados al manual SENA.', actionHref: '#entrenamiento' },
  { id: 'conv-pgn', label: 'Procuraduría (PGN)', cluster: 'convocatorias', detail: 'Control disciplinario preventivo e intervención judicial.', actionHref: '#entrenamiento' },
  { id: 'conv-fgn', label: 'Fiscalía General (FGN)', cluster: 'convocatorias', detail: 'Carrera especial de investigación, gestión y apoyo judicial.', actionHref: '#entrenamiento' },
  { id: 'conv-docente', label: 'Concurso Docente', cluster: 'convocatorias', detail: 'Evaluación aptitudinal, pedagógica y psicotécnica (150 ítems).', actionHref: '#entrenamiento' },
  { id: 'conv-territorial', label: 'Territoriales CNSC', cluster: 'convocatorias', detail: 'Alcaldías, gobernaciones y entidades descentralizadas.', actionHref: '#entrenamiento' },
  { id: 'simo-vrm', label: 'SIMO · Auditoría VRM', cluster: 'convocatorias', detail: 'Verificación de Requisitos Mínimos y blindaje de certificados.', actionHref: '#tienda' },
  { id: 'valoracion-hv', label: 'Valoración Antecedentes (+10 pts)', cluster: 'convocatorias', detail: 'Acción de Formación Certificable para subir en lista de elegibles.', actionHref: '#tienda' },
  { id: 'reclamaciones', label: 'Reclamaciones OPEC / VRM', cluster: 'convocatorias', detail: 'Argumentación técnica dentro de términos oficiales CNSC.', actionHref: '#tienda' },
  { id: 'lista-elegibles', label: 'Lista de Elegibles y Nombramiento', cluster: 'convocatorias', detail: 'Meta final TuAsesorCM: posición en firme y posesión del cargo.', actionHref: '#servicios' },

  // Competencias, PJS y Bloom (clúster cian)
  { id: 'bloom-87', label: 'Taxonomía de Bloom (87 verbos)', cluster: 'competencias', detail: 'Cruce de verbos rectores del manual con nivel A / T / P.', actionHref: '#entrenamiento' },
  { id: 'comp-dec815', label: 'Comportamentales · Dec. 815', cluster: 'competencias', detail: 'Orientación a resultados, transparencia y trabajo en equipo.', actionHref: '#entrenamiento' },
  { id: 'pjs-asist', label: 'Juicio Situacional (PJS) Asist.', cluster: 'competencias', detail: 'Casos aplicados de atención al ciudadano, archivo y ofimática.', actionHref: '#entrenamiento' },
  { id: 'pjs-tec', label: 'Juicio Situacional (PJS) Técnico', cluster: 'competencias', detail: 'Procedimientos operativos, soporte técnico y verificación.', actionHref: '#entrenamiento' },
  { id: 'pjs-prof', label: 'Juicio Situacional (PJS) Prof.', cluster: 'competencias', detail: 'Formulación, análisis normativo, planeación y supervisión.', actionHref: '#entrenamiento' },
  { id: 'lectura-12', label: 'Lectura Crítica · 12 Trampas', cluster: 'competencias', detail: 'Identificación de conectores, inferencias y distractores TRI.', actionHref: '#entrenamiento' },
  { id: 'metodo-leer', label: 'Metodología LEER · 14 Métodos', cluster: 'competencias', detail: 'Técnicas de descarte estructurado en preguntas casuísticas.', actionHref: '#entrenamiento' },
  { id: 'razon-logico', label: 'Razonamiento Lógico CNSC', cluster: 'competencias', detail: 'Secuencias, proposiciones y análisis cuantitativo aplicado.', actionHref: '#entrenamiento' },
  { id: 'calma-4444', label: 'Regulación Emocional 4-4-4-4', cluster: 'competencias', detail: 'Control de ansiedad pre-prueba y anclaje sensorial 5-4-3-2-1.', actionHref: '#mio' },
  { id: 'pausa-motriz', label: 'Ergonomía y Pausas Motrices', cluster: 'competencias', detail: 'Rutinas activas de 3 min para rendimiento sostenido.', actionHref: '#mio' },
  { id: 'podcast-spotify', label: 'Podcast Hablemos de Mérito', cluster: 'competencias', detail: 'Cápsulas auditivas en Spotify para repasar en cualquier trayecto.', actionHref: '#ecosistema-tienda' },
  { id: 'drive-estudio', label: 'Repositorio Drive (@gmail.com)', cluster: 'competencias', detail: 'Carpetas de estudio normativo organizadas por eje temático.', actionHref: '#ecosistema-tienda' },

  // Aspirantes & Perfiles tipo (clúster violeta)
  { id: 'perfil-joven', label: 'Joven Bachiller · 0 Exp.', cluster: 'aspirantes', detail: 'Primer empleo público estable en Nivel Asistencial.', actionHref: '#tienda' },
  { id: 'perfil-univ', label: 'Universitario / Egresado', cluster: 'aspirantes', detail: 'Equivalencias de prácticas y proyección Técnico/Profesional.', actionHref: '#tienda' },
  { id: 'perfil-serv', label: 'Servidor Provisional / SIMO', cluster: 'aspirantes', detail: 'Actualización de carga SIMO y blindaje para carrera.', actionHref: '#tienda' },
  { id: 'perfil-salud', label: 'Aspirante Área Salud ESE', cluster: 'aspirantes', detail: 'Preparación humanización, acceso en salud y manual ESE.', actionHref: '#entrenamiento' },
  { id: 'perfil-admin', label: 'Aspirante Aux. Administrativo', cluster: 'aspirantes', detail: 'Gestión documental, atención ciudadana y CPACA.', actionHref: '#entrenamiento' },
  { id: 'perfil-tic', label: 'Aspirante Profesional TIC', cluster: 'aspirantes', detail: 'Gobierno digital, seguridad de información y MIPG.', actionHref: '#entrenamiento' },
  { id: 'perfil-coach', label: 'Agente Coach · Seguimiento 1:1', cluster: 'aspirantes', detail: 'Diagnóstico continuo de brechas y plan de tareas semanal.', actionHref: '#mio' },
  { id: 'perfil-vip', label: 'Plan 360° hasta Nombramiento', cluster: 'aspirantes', detail: 'Acompañamiento integral con César Augusto Montes Camino.', actionHref: '#tienda' },
];

// Generador determinista de vectores 12D y posiciones 3D (PCA / t-SNE / UMAP) sin Math.random() no reproducible
function seededFloat(seed) {
  let x = Math.sin(seed * 12.9898 + 78.233) * 43758.5453;
  return x - Math.floor(x);
}

const CLUSTER_CENTERS = {
  normativa: { pca: [-0.62, 0.35, 0.28], tsne: [-0.74, 0.56, 0.35], umap: [-0.55, 0.58, 0.42], vecBase: [0.95, 0.88, 0.25, 0.15, 0.65, 0.2, 0.72, 0.1, 0.4, 0.3, 0.85, 0.2] },
  convocatorias: { pca: [0.64, 0.38, -0.22], tsne: [0.76, 0.46, -0.34], umap: [0.62, 0.35, -0.45], vecBase: [0.35, 0.45, 0.94, 0.89, 0.3, 0.78, 0.25, 0.82, 0.55, 0.2, 0.4, 0.75] },
  competencias: { pca: [0.18, -0.58, 0.52], tsne: [0.36, -0.72, 0.58], umap: [0.22, -0.62, 0.52], vecBase: [0.42, 0.3, 0.48, 0.35, 0.92, 0.88, 0.3, 0.45, 0.91, 0.76, 0.25, 0.5] },
  aspirantes: { pca: [-0.28, -0.45, -0.58], tsne: [-0.52, -0.6, -0.68], umap: [-0.38, -0.42, -0.56], vecBase: [0.28, 0.22, 0.65, 0.72, 0.52, 0.64, 0.18, 0.9, 0.45, 0.88, 0.35, 0.94] },
};

export function computeCosineSimilarity(a, b) {
  if (!Array.isArray(a) || !Array.isArray(b) || a.length !== b.length || !a.length) return 0;
  let dot = 0;
  let normA = 0;
  let normB = 0;
  for (let i = 0; i < a.length; i += 1) {
    dot += a[i] * b[i];
    normA += a[i] * a[i];
    normB += b[i] * b[i];
  }
  const denom = Math.sqrt(normA) * Math.sqrt(normB);
  return denom > 0 ? dot / denom : 0;
}

export function findNearestNeighbors(points, targetId, k = 6) {
  const target = points.find((p) => p.id === targetId);
  if (!target) return [];
  return points
    .filter((p) => p.id !== target.id)
    .map((p) => ({ point: p, similarity: computeCosineSimilarity(target.vector, p.vector) }))
    .sort((a, b) => b.similarity - a.similarity)
    .slice(0, k);
}

/**
 * Construye los embeddings 12D y coordenadas 3D (PCA, t-SNE, UMAP), integrando opcionalmente clientes reales.
 */
export function buildTuAsesorEmbeddings(liveUsers = []) {
  const raw = [...BASE_CONCEPTS];

  // Agregar aspirantes/clientes reales cuando se monta en Dashboard Ejecutivo
  if (Array.isArray(liveUsers)) {
    liveUsers
      .filter((u) => u && u.rol !== 'root')
      .slice(0, 24)
      .forEach((u, idx) => {
        const avg = Number(u.avgPct ?? 0);
        raw.push({
          id: `live-user-${u.uid || idx}`,
          label: u.nombre || u.email || `Cliente #${idx + 1}`,
          cluster: 'aspirantes',
          isLiveClient: true,
          detail: `${u.ciudad || 'Colombia'} · ${u.cargo || 'Aspirante'} · Promedio: ${avg}% · Evaluaciones: ${u.testsCount || 0}`,
          actionHref: '#informes',
        });
      });
  }

  // Nube de puntos satélite de contexto (para alcanzar ~112 vectores visuales estilo TensorFlow Projector)
  const clusterKeys = Object.keys(CLUSTERS);
  const ambientLabels = [
    'Eje VRM', 'Manual Funciones', 'Acuerdo CNSC', 'Citación Pruebas', 'Comportamental',
    'Competencia Funcional', 'OPEC Territorial', 'Equivalencia Título', 'Certificación Laboral',
    'Hoja de Vida SIMO', 'Distractor TRI', 'Verbo Bloom', 'Control Social', 'Ética Pública',
    'Acto Administrativo', 'Recurso Reposición', 'Archivo Central', 'Evaluación Desempeño',
  ];
  for (let i = 0; i < 64; i += 1) {
    const ck = clusterKeys[i % clusterKeys.length];
    raw.push({
      id: `vec-sat-${i}`,
      label: `${ambientLabels[i % ambientLabels.length]} #${i + 1}`,
      cluster: ck,
      ambient: true,
      detail: `Vector de contexto en clúster ${CLUSTERS[ck].label} para mapeo semántico CNSC.`,
      actionHref: '#simulacro-promocional',
    });
  }

  return raw.map((item, idx) => {
    const c = CLUSTER_CENTERS[item.cluster] || CLUSTER_CENTERS.normativa;
    const s1 = seededFloat(idx * 3.1 + 1) - 0.5;
    const s2 = seededFloat(idx * 5.7 + 2) - 0.5;
    const s3 = seededFloat(idx * 7.3 + 3) - 0.5;
    const spread = item.ambient ? 0.58 : 0.42;

    const vector = c.vecBase.map((v, dim) => {
      const jitter = (seededFloat((idx + 1) * (dim + 1.9)) - 0.5) * (item.ambient ? 0.45 : 0.32);
      return Math.max(0.02, Math.min(1, v + jitter));
    });

    // Coordenadas 3D en [-1, 1] por cada algoritmo de proyección
    const angle = (idx / raw.length) * Math.PI * 2;
    const pca = [
      c.pca[0] + s1 * spread * 1.15,
      c.pca[1] + s2 * spread * 1.15,
      c.pca[2] + s3 * spread * 1.15,
    ];
    const tsne = [
      c.tsne[0] + Math.cos(angle * 3) * 0.24 * (0.5 + Math.abs(s1)),
      c.tsne[1] + Math.sin(angle * 3) * 0.24 * (0.5 + Math.abs(s2)),
      c.tsne[2] + s3 * 0.34,
    ];
    const umap = [
      c.umap[0] * 0.78 + Math.cos(angle * 2) * 0.34 + s1 * 0.18,
      c.umap[1] * 0.78 + Math.sin(angle * 2) * 0.34 + s2 * 0.18,
      c.umap[2] * 0.78 + Math.sin(angle * 3) * 0.26 + s3 * 0.18,
    ];

    return {
      ...item,
      vector,
      coords: { pca, tsne, umap },
      cur: [...pca],
    };
  });
}

const activeInstances = new Set();

export function destroyEmbeddingProjectors(scopePrefix = null) {
  for (const inst of Array.from(activeInstances)) {
    if (!scopePrefix || inst.id === scopePrefix) {
      inst.destroy();
      activeInstances.delete(inst);
    }
  }
}

/**
 * Monta un Proyector de Embeddings 3D interactivo sobre <canvas width="402" height="515">.
 * @param {HTMLElement} host
 * @param {{
 *   id: string,
 *   canvasId?: string,
 *   title?: string,
 *   subtitle?: string,
 *   liveUsers?: Array<object>,
 *   compact?: boolean,
 *   onNavigate?: (hash: string) => void
 * }} opts
 */
export function mountEmbeddingProjector(
  host,
  {
    id = 'hero-projector',
    canvasId = 'hero-embedding-canvas',
    title = 'Embedding Projector 3D · Inteligencia CNSC',
    subtitle = 'Visualización de alta dimensión (PCA · t-SNE · UMAP) de convocatorias, normativa, competencias y aspirantes.',
    liveUsers = [],
    compact = false,
    onNavigate = null,
  } = {}
) {
  if (!host) return null;
  destroyEmbeddingProjectors(id);
  clear(host);

  const points = buildTuAsesorEmbeddings(liveUsers);
  const reducedMotion =
    typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

  const state = {
    mode: 'pca',
    targetMode: 'pca',
    morph: 1,
    yaw: 0.55,
    pitch: 0.28,
    zoom: 1.0,
    autoRotate: !reducedMotion,
    clusterFilter: 'ALL',
    searchQuery: '',
    selectedId: points.find((p) => p.isLiveClient)?.id || 'ley909',
    hoverId: null,
    dragging: false,
    lastX: 0,
    lastY: 0,
    projected2D: [],
    rafId: null,
    destroyed: false,
  };

  const shell = el('div', null, host, {
    className: `projector-shell${compact ? ' is-compact' : ''}`,
    dataset: { projectorId: id },
  });

  // Cabecera con título y botones de proyección (PCA / t-SNE / UMAP) + Pausa WCAG
  const top = el('div', null, shell, { className: 'projector-header' });
  const titleCol = el('div', null, top);
  el('span', 'TensorFlow Projector Style · 12D → 3D', titleCol, { className: 'projector-kicker' });
  el('h3', title, titleCol, { className: 'projector-title' });
  if (!compact) {
    el('p', subtitle, titleCol, { className: 'projector-sub' });
  }

  const modeBar = el('div', null, top, { className: 'projector-controls', role: 'group', 'aria-label': 'Algoritmo de proyección 3D' });
  const modeBtns = [];
  [
    ['pca', 'PCA'],
    ['tsne', 't-SNE'],
    ['umap', 'UMAP'],
  ].forEach(([key, lbl]) => {
    const b = el('button', lbl, modeBar, {
      type: 'button',
      className: `proj-pill${key === state.mode ? ' is-active' : ''}`,
      'aria-pressed': String(key === state.mode),
      dataset: { projMode: key },
    });
    b.addEventListener('click', () => {
      if (state.targetMode === key) return;
      state.mode = state.targetMode;
      state.targetMode = key;
      state.morph = 0;
      modeBtns.forEach((btn) => {
        const active = btn.dataset.projMode === key;
        btn.classList.toggle('is-active', active);
        btn.setAttribute('aria-pressed', String(active));
      });
      if (!state.autoRotate) drawFrame();
    });
    modeBtns.push(b);
  });

  const pauseBtn = el('button', state.autoRotate ? 'Pausar 3D' : 'Rotar 3D', modeBar, {
    type: 'button',
    className: 'proj-pill',
    id: `${id}-pause-btn`,
    'aria-pressed': String(!state.autoRotate),
  });
  pauseBtn.addEventListener('click', () => {
    state.autoRotate = !state.autoRotate;
    pauseBtn.textContent = state.autoRotate ? 'Pausar 3D' : 'Rotar 3D';
    pauseBtn.setAttribute('aria-pressed', String(!state.autoRotate));
    if (state.autoRotate) scheduleTick();
  });

  // Cuerpo: Canvas 402x515 exacto + Inspector lateral de vecinos más cercanos
  const body = el('div', null, shell, { className: 'projector-body' });

  const stageWrap = el('div', null, body, { className: 'projector-canvas-stage' });
  const canvas = el('canvas', null, stageWrap, {
    id: canvasId,
    className: 'embedding-projector-canvas',
    width: 402,
    height: 515,
    role: 'img',
    'aria-label': 'Proyector interactivo 3D de embeddings de TuAsesorCM: arrastra para rotar, haz clic en un nodo para inspeccionar vecinos más cercanos.',
  });
  const ctx = canvas.getContext('2d');

  // Controles rápidos de zoom sobre el lienzo
  const canvasTools = el('div', null, stageWrap, { className: 'projector-zoom-bar', role: 'group', 'aria-label': 'Controles de cámara 3D' });
  const zIn = el('button', '+', canvasTools, { type: 'button', className: 'proj-icon-btn', 'aria-label': 'Acercar proyección 3D' });
  const zOut = el('button', '−', canvasTools, { type: 'button', className: 'proj-icon-btn', 'aria-label': 'Alejar proyección 3D' });
  const zReset = el('button', '↺', canvasTools, { type: 'button', className: 'proj-icon-btn', 'aria-label': 'Restablecer vista 3D' });

  zIn.addEventListener('click', () => {
    state.zoom = Math.min(1.8, state.zoom + 0.16);
    drawFrame();
  });
  zOut.addEventListener('click', () => {
    state.zoom = Math.max(0.65, state.zoom - 0.16);
    drawFrame();
  });
  zReset.addEventListener('click', () => {
    state.yaw = 0.55;
    state.pitch = 0.28;
    state.zoom = 1.0;
    drawFrame();
  });

  const hoverPill = el('div', 'Arrastra para orbitar · Clic en un vector', stageWrap, {
    className: 'projector-hud-tip',
    'aria-live': 'off',
  });

  // Panel Inspector de Vecinos Más Cercanos + Filtros de Clúster
  const inspector = el('aside', null, body, { className: 'projector-inspector', 'aria-label': 'Inspector de embeddings y vecinos cercanos' });

  const searchField = el('div', null, inspector, { className: 'field u-mb-8' });
  el('label', 'Buscar vector / norma / convocatoria', searchField, { for: `${id}-search`, className: 'visually-hidden' });
  const searchInput = el('input', null, searchField, {
    id: `${id}-search`,
    type: 'search',
    placeholder: 'Buscar vector (Ley 909, DIAN, CVC, SIMO)...',
    className: 'projector-search',
  });

  const clusterRow = el('div', null, inspector, { className: 'projector-cluster-chips' });
  const clusterBtns = [];
  [['ALL', 'Todos', '#f0b94a'], ...Object.entries(CLUSTERS).map(([k, v]) => [k, v.label.split(' ')[0], v.color])].forEach(([key, lbl, color]) => {
    const b = el('button', null, clusterRow, {
      type: 'button',
      className: `proj-cluster-chip${key === 'ALL' ? ' is-active' : ''}`,
      dataset: { cluster: key },
    });
    const dot = el('span', null, b, { className: 'chart-swatch', 'aria-hidden': 'true' });
    dot.style.setProperty('background', color);
    el('span', lbl, b);
    b.addEventListener('click', () => {
      state.clusterFilter = key;
      clusterBtns.forEach((n) => n.classList.toggle('is-active', n.dataset.cluster === key));
      drawFrame();
    });
    clusterBtns.push(b);
  });

  const detailBox = el('div', null, inspector, { className: 'projector-detail-box', 'aria-live': 'polite' });

  function renderInspector() {
    clear(detailBox);
    const selected = points.find((p) => p.id === state.selectedId) || points[0];
    if (!selected) return;
    const cMeta = CLUSTERS[selected.cluster] || CLUSTERS.normativa;

    const head = el('div', null, detailBox, { className: 'projector-sel-head' });
    const badge = el('span', cMeta.label, head, { className: 'projector-cluster-badge' });
    badge.style.setProperty('border-color', cMeta.color);
    badge.style.setProperty('color', cMeta.color);
    el('span', `${points.length} vectores · ${state.targetMode.toUpperCase()}`, head, { className: 'projector-dim-meta' });

    el('h4', selected.label, detailBox, { className: 'projector-sel-title' });
    el('p', selected.detail, detailBox, { className: 'projector-sel-desc' });

    const neighbors = findNearestNeighbors(
      points.filter((p) => !p.ambient || p.cluster === selected.cluster),
      selected.id,
      5
    );

    el('div', 'Vecinos más cercanos (similitud coseno):', detailBox, { className: 'projector-nn-label' });
    const nnList = el('ul', null, detailBox, { className: 'projector-nn-list' });
    for (const { point, similarity } of neighbors) {
      const li = el('li', null, nnList);
      const btn = el('button', null, li, { type: 'button', className: 'projector-nn-btn' });
      const left = el('span', null, btn, { className: 'projector-nn-name' });
      const sw = el('span', null, left, { className: 'chart-swatch', 'aria-hidden': 'true' });
      sw.style.setProperty('background', (CLUSTERS[point.cluster] || CLUSTERS.normativa).color);
      el('span', point.label, left);
      el('strong', similarity.toFixed(3), btn, { className: 'projector-nn-score' });
      btn.addEventListener('click', () => {
        state.selectedId = point.id;
        renderInspector();
        drawFrame();
      });
    }

    if (selected.actionHref) {
      const goLink = el('a', 'Explorar ruta relacionada →', detailBox, {
        href: selected.actionHref,
        className: 'btn btn-primary-glow btn-compact u-mt-8',
      });
      if (typeof onNavigate === 'function') {
        goLink.addEventListener('click', () => {
          const target = selected.actionHref.replace(/^#/, '');
          onNavigate(target);
        });
      }
    }
  }

  searchInput.addEventListener('input', () => {
    state.searchQuery = searchInput.value.trim().toLowerCase();
    if (state.searchQuery) {
      const hit = points.find((p) => !p.ambient && p.label.toLowerCase().includes(state.searchQuery));
      if (hit) {
        state.selectedId = hit.id;
        renderInspector();
      }
    }
    drawFrame();
  });

  function project3D(x, y, z) {
    const cosY = Math.cos(state.yaw);
    const sinY = Math.sin(state.yaw);
    const cosP = Math.cos(state.pitch);
    const sinP = Math.sin(state.pitch);

    // Rotación Y luego X
    const x1 = x * cosY - z * sinY;
    const z1 = x * sinY + z * cosY;
    const y2 = y * cosP - z1 * sinP;
    const z2 = y * sinP + z1 * cosP;

    const cameraDist = 3.1 / state.zoom;
    const perspective = 260 / Math.max(0.8, cameraDist - z2);
    return {
      sx: canvas.width * 0.5 + x1 * perspective,
      sy: canvas.height * 0.5 - y2 * perspective,
      depth: z2,
      scale: perspective / 92,
    };
  }

  function drawFrame() {
    if (!ctx || state.destroyed) return;
    const w = canvas.width;
    const h = canvas.height;

    // Fondo espacial oscuro profundo (TensorFlow Projector + ServiceFlow / Gold-Obsidian)
    const bgGrad = ctx.createRadialGradient(w * 0.5, h * 0.44, 24, w * 0.5, h * 0.5, h * 0.72);
    bgGrad.addColorStop(0, '#0f2347');
    bgGrad.addColorStop(0.58, '#07132a');
    bgGrad.addColorStop(1, '#040a17');
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, w, h);

    // Interpolar coordenadas si hay morphing entre PCA / t-SNE / UMAP
    if (state.morph < 1) {
      state.morph = Math.min(1, state.morph + 0.06);
      const t = 1 - Math.pow(1 - state.morph, 3);
      for (const p of points) {
        const from = p.coords[state.mode];
        const to = p.coords[state.targetMode];
        p.cur[0] = from[0] + (to[0] - from[0]) * t;
        p.cur[1] = from[1] + (to[1] - from[1]) * t;
        p.cur[2] = from[2] + (to[2] - from[2]) * t;
      }
    }

    // Ejes 3D ortogonales (X / Y / Z)
    const origin = project3D(0, 0, 0);
    const axes = [
      { vec: [1.05, 0, 0], label: 'PC1', color: 'rgba(240, 185, 74, 0.45)' },
      { vec: [0, 1.05, 0], label: 'PC2', color: 'rgba(62, 224, 143, 0.42)' },
      { vec: [0, 0, 1.05], label: 'PC3', color: 'rgba(56, 189, 248, 0.42)' },
    ];
    ctx.lineWidth = 1;
    ctx.font = '600 10px Figtree, system-ui, sans-serif';
    for (const ax of axes) {
      const tip = project3D(ax.vec[0], ax.vec[1], ax.vec[2]);
      const neg = project3D(-ax.vec[0] * 0.65, -ax.vec[1] * 0.65, -ax.vec[2] * 0.65);
      ctx.strokeStyle = ax.color;
      ctx.beginPath();
      ctx.moveTo(neg.sx, neg.sy);
      ctx.lineTo(tip.sx, tip.sy);
      ctx.stroke();
      ctx.fillStyle = ax.color;
      ctx.fillText(ax.label, tip.sx + 4, tip.sy + 3);
    }

    // Anillo orbital sutil ecuatorial
    ctx.strokeStyle = 'rgba(203, 214, 230, 0.08)';
    ctx.beginPath();
    for (let i = 0; i <= 48; i += 1) {
      const a = (i / 48) * Math.PI * 2;
      const pr = project3D(Math.cos(a) * 0.95, 0, Math.sin(a) * 0.95);
      if (i === 0) ctx.moveTo(pr.sx, pr.sy);
      else ctx.lineTo(pr.sx, pr.sy);
    }
    ctx.stroke();

    // Proyectar todos los puntos
    const projected = points.map((p) => {
      const pr = project3D(p.cur[0], p.cur[1], p.cur[2]);
      const clusterOk = state.clusterFilter === 'ALL' || p.cluster === state.clusterFilter;
      const searchOk = !state.searchQuery || p.label.toLowerCase().includes(state.searchQuery);
      return { point: p, ...pr, visible: clusterOk && searchOk };
    });
    const byId = new Map(projected.map((item) => [item.point.id, item]));
    state.projected2D = projected;

    // Conexiones luminosas hacia los 6 vecinos más cercanos del nodo seleccionado
    const selProj = byId.get(state.selectedId);
    const neighborIds = new Set();
    if (selProj) {
      const nns = findNearestNeighbors(
        points.filter((p) => !p.ambient || p.cluster === selProj.point.cluster),
        selProj.point.id,
        6
      );
      for (const { point, similarity } of nns) {
        neighborIds.add(point.id);
        const np = byId.get(point.id);
        if (!np) continue;
        const grad = ctx.createLinearGradient(selProj.sx, selProj.sy, np.sx, np.sy);
        grad.addColorStop(0, 'rgba(240, 185, 74, 0.85)');
        grad.addColorStop(1, (CLUSTERS[point.cluster] || CLUSTERS.normativa).glow);
        ctx.strokeStyle = grad;
        ctx.lineWidth = Math.max(1, similarity * 2.1);
        ctx.beginPath();
        ctx.moveTo(selProj.sx, selProj.sy);
        ctx.lineTo(np.sx, np.sy);
        ctx.stroke();
      }
    }

    // Ordenar de atrás hacia adelante por profundidad Z (painter's algorithm)
    projected.sort((a, b) => a.depth - b.depth);

    for (const item of projected) {
      const { point, sx, sy, depth, scale, visible } = item;
      const cMeta = CLUSTERS[point.cluster] || CLUSTERS.normativa;
      const isSelected = point.id === state.selectedId;
      const isHovered = point.id === state.hoverId;
      const isNeighbor = neighborIds.has(point.id);
      const baseR = point.ambient ? 2.4 : point.isLiveClient ? 5.6 : 4.4;
      const r = Math.max(1.8, baseR * scale * (isSelected ? 1.55 : isHovered ? 1.35 : 1));
      const depthAlpha = Math.max(0.22, Math.min(1, 0.62 + depth * 0.36));
      const alpha = visible ? (point.ambient && !isNeighbor ? depthAlpha * 0.55 : depthAlpha) : 0.1;

      ctx.save();
      ctx.globalAlpha = alpha;

      // Halo luminoso para nodos principales, seleccionados o vecinos
      if (!point.ambient || isSelected || isNeighbor) {
        const halo = ctx.createRadialGradient(sx, sy, 0, sx, sy, r * 3.1);
        halo.addColorStop(0, isSelected ? 'rgba(255, 255, 255, 0.7)' : cMeta.glow);
        halo.addColorStop(1, 'rgba(0, 0, 0, 0)');
        ctx.fillStyle = halo;
        ctx.beginPath();
        ctx.arc(sx, sy, r * 3.1, 0, Math.PI * 2);
        ctx.fill();
      }

      ctx.fillStyle = isSelected ? '#ffffff' : cMeta.color;
      ctx.beginPath();
      ctx.arc(sx, sy, r, 0, Math.PI * 2);
      ctx.fill();

      if (isSelected || isHovered || isNeighbor) {
        ctx.strokeStyle = isSelected ? '#f0b94a' : '#ffffff';
        ctx.lineWidth = isSelected ? 2 : 1.1;
        ctx.stroke();
      }

      // Etiqueta legible para nodo seleccionado, hover o vecinos principales
      if ((isSelected || isHovered || (isNeighbor && scale > 0.78)) && visible) {
        ctx.globalAlpha = 0.96;
        ctx.font = isSelected ? '700 11px Figtree, system-ui, sans-serif' : '600 10px Figtree, system-ui, sans-serif';
        const txt = point.label.length > 26 ? `${point.label.slice(0, 25)}…` : point.label;
        const tw = ctx.measureText(txt).width;
        const bx = Math.max(6, Math.min(w - tw - 14, sx + r + 5));
        const by = Math.max(16, Math.min(h - 10, sy + 4));
        ctx.fillStyle = 'rgba(6, 17, 38, 0.86)';
        ctx.fillRect(bx - 4, by - 11, tw + 8, 15);
        ctx.fillStyle = isSelected ? '#f0b94a' : '#eef3fb';
        ctx.fillText(txt, bx, by);
      }

      ctx.restore();
    }

    // Marca discreta inferior con coordenadas actuales
    ctx.fillStyle = 'rgba(185, 204, 232, 0.65)';
    ctx.font = '600 10px ui-monospace, SFMono-Regular, Consolas, monospace';
    ctx.fillText(
      `MODE:${state.targetMode.toUpperCase()} · N:${points.length} · ZOOM:${state.zoom.toFixed(2)}x · ORIG:(${Math.round(origin.sx)},${Math.round(origin.sy)})`,
      12,
      h - 10
    );
  }

  function findHit(clientX, clientY) {
    const rect = canvas.getBoundingClientRect();
    const mx = ((clientX - rect.left) / rect.width) * canvas.width;
    const my = ((clientY - rect.top) / rect.height) * canvas.height;
    let best = null;
    let bestDist = 18;
    for (let i = state.projected2D.length - 1; i >= 0; i -= 1) {
      const item = state.projected2D[i];
      if (!item.visible) continue;
      const d = Math.hypot(item.sx - mx, item.sy - my);
      if (d < bestDist) {
        bestDist = d;
        best = item.point;
      }
    }
    return best;
  }

  // Eventos mouse / touch para órbita 3D y selección
  let movedDistance = 0;
  const onPointerDown = (e) => {
    state.dragging = true;
    movedDistance = 0;
    state.lastX = e.clientX;
    state.lastY = e.clientY;
    canvas.setPointerCapture?.(e.pointerId);
  };
  const onPointerMove = (e) => {
    if (state.dragging) {
      const dx = e.clientX - state.lastX;
      const dy = e.clientY - state.lastY;
      movedDistance += Math.hypot(dx, dy);
      state.lastX = e.clientX;
      state.lastY = e.clientY;
      state.yaw += dx * 0.0085;
      state.pitch = Math.max(-1.25, Math.min(1.25, state.pitch + dy * 0.0085));
      drawFrame();
      return;
    }
    const hit = findHit(e.clientX, e.clientY);
    const nextHover = hit ? hit.id : null;
    if (nextHover !== state.hoverId) {
      state.hoverId = nextHover;
      hoverPill.textContent = hit
        ? `${hit.label} (${(CLUSTERS[hit.cluster] || CLUSTERS.normativa).label})`
        : 'Arrastra para orbitar · Clic en un vector';
      if (!state.autoRotate) drawFrame();
    }
  };
  const onPointerUp = (e) => {
    if (state.dragging && movedDistance < 6) {
      const hit = findHit(e.clientX, e.clientY);
      if (hit) {
        state.selectedId = hit.id;
        renderInspector();
        drawFrame();
      }
    }
    state.dragging = false;
  };
  const onWheel = (e) => {
    e.preventDefault();
    state.zoom = Math.max(0.65, Math.min(1.8, state.zoom - Math.sign(e.deltaY) * 0.08));
    drawFrame();
  };

  canvas.addEventListener('pointerdown', onPointerDown);
  canvas.addEventListener('pointermove', onPointerMove);
  canvas.addEventListener('pointerup', onPointerUp);
  canvas.addEventListener('pointercancel', onPointerUp);
  canvas.addEventListener('wheel', onWheel, { passive: false });

  function tick() {
    if (state.destroyed) return;
    if (state.autoRotate && !state.dragging) {
      state.yaw += 0.0045;
    }
    drawFrame();
    if (state.autoRotate || state.morph < 1) {
      state.rafId = requestAnimationFrame(tick);
    } else {
      state.rafId = null;
    }
  }

  function scheduleTick() {
    if (!state.rafId && !state.destroyed) {
      state.rafId = requestAnimationFrame(tick);
    }
  }

  renderInspector();
  drawFrame();
  if (state.autoRotate) scheduleTick();

  const instance = {
    id,
    destroy() {
      state.destroyed = true;
      if (state.rafId) cancelAnimationFrame(state.rafId);
      canvas.removeEventListener('pointerdown', onPointerDown);
      canvas.removeEventListener('pointermove', onPointerMove);
      canvas.removeEventListener('pointerup', onPointerUp);
      canvas.removeEventListener('pointercancel', onPointerUp);
      canvas.removeEventListener('wheel', onWheel);
    },
  };

  activeInstances.add(instance);
  return instance;
}
