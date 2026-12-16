/**
 * Pipeline determinista de ingesta y estructuración de "Material Concursos" -> Tú Asesor v2.1.
 *
 * REGLA ZERO-TRUST:
 *  - web/data/simulacros/<id>.json   -> SOLO enunciados, casos, opciones y metadatos (CERO claves/respuestas).
 *  - functions/data/simulacros-claves/<id>.json -> Claves, normas y retroalimentación exclusivamente en servidor.
 *  - web/data/cursos/<id>.json       -> Datos limpios (texto plano sin HTML inline) para los 6 cursos interactivos.
 *  - web/data/training-catalog.json  -> Índice maestro de áreas, convocatorias, simulacros, cursos y 125 documentos.
 *
 * Uso:
 *   node scripts/build_training_catalog.mjs [--source="C:\ruta\Material Concursos"]
 */

import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const REPO_ROOT = path.resolve(__dirname, '..');

const argSource = process.argv.find((a) => a.startsWith('--source='))?.slice('--source='.length);
const SOURCE_ROOT = path.resolve(argSource || path.join(REPO_ROOT, 'Material Concursos'));

const WEB_DATA_DIR = path.join(REPO_ROOT, 'web', 'data');
const WEB_SIM_DIR = path.join(WEB_DATA_DIR, 'simulacros');
const WEB_CURSOS_DIR = path.join(WEB_DATA_DIR, 'cursos');
const FN_DATA_DIR = path.join(REPO_ROOT, 'functions', 'data');
const FN_CLAVES_DIR = path.join(FN_DATA_DIR, 'simulacros-claves');

if (!fs.existsSync(SOURCE_ROOT)) {
  console.error(`No se encontró la carpeta de material: ${SOURCE_ROOT}`);
  process.exit(1);
}

for (const dir of [WEB_DATA_DIR, WEB_SIM_DIR, WEB_CURSOS_DIR, FN_DATA_DIR, FN_CLAVES_DIR]) {
  fs.mkdirSync(dir, { recursive: true });
}

function decodeHtmlEntities(str) {
  if (typeof str !== 'string') return '';
  return str
    .replace(/&middot;/g, '·')
    .replace(/&mdash;/g, '—')
    .replace(/&ndash;/g, '–')
    .replace(/&nbsp;/g, ' ')
    .replace(/&aacute;/g, 'á')
    .replace(/&eacute;/g, 'é')
    .replace(/&iacute;/g, 'í')
    .replace(/&oacute;/g, 'ó')
    .replace(/&uacute;/g, 'ú')
    .replace(/&Aacute;/g, 'Á')
    .replace(/&Eacute;/g, 'É')
    .replace(/&Iacute;/g, 'Í')
    .replace(/&Oacute;/g, 'Ó')
    .replace(/&Uacute;/g, 'Ú')
    .replace(/&ntilde;/g, 'ñ')
    .replace(/&Ntilde;/g, 'Ñ')
    .replace(/&iquest;/g, '¿')
    .replace(/&iexcl;/g, '¡')
    .replace(/&laquo;/g, '«')
    .replace(/&raquo;/g, '»')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&amp;/g, '&')
    .replace(/&#(\d+);/g, (_, num) => String.fromCharCode(Number(num)));
}

function stripHtml(str) {
  if (typeof str !== 'string') return '';
  return decodeHtmlEntities(
    str
      .replace(/<br\s*\/?>/gi, '\n')
      .replace(/<\/p>/gi, '\n')
      .replace(/<[^>]+>/g, '')
  )
    .replace(/\r/g, '')
    .replace(/[ \t]+/g, ' ')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

function stripDeep(val) {
  if (typeof val === 'string') return stripHtml(val);
  if (Array.isArray(val)) return val.map(stripDeep);
  if (val && typeof val === 'object') {
    const out = {};
    for (const [k, v] of Object.entries(val)) {
      out[k] = stripDeep(v);
    }
    return out;
  }
  return val;
}

function slugify(str) {
  return String(str || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 64);
}

function extractBalancedArray(src, varName) {
  const rx = new RegExp(`(?:var|const|let)\\s+${varName}\\s*=\\s*\\[`);
  const m = rx.exec(src);
  if (!m) return null;
  let i = m.index + m[0].length - 1;
  let depth = 0;
  let inStr = null;
  let esc = false;
  let inLineComment = false;
  let inBlockComment = false;
  const start = i;
  for (; i < src.length; i++) {
    const ch = src[i];
    const next = src[i + 1];
    if (inLineComment) {
      if (ch === '\n') inLineComment = false;
      continue;
    }
    if (inBlockComment) {
      if (ch === '*' && next === '/') {
        inBlockComment = false;
        i++;
      }
      continue;
    }
    if (inStr) {
      if (esc) {
        esc = false;
      } else if (ch === '\\') {
        esc = true;
      } else if (ch === inStr) {
        inStr = null;
      }
      continue;
    }
    if (ch === '/' && next === '/') {
      inLineComment = true;
      i++;
      continue;
    }
    if (ch === '/' && next === '*') {
      inBlockComment = true;
      i++;
      continue;
    }
    if (ch === '"' || ch === "'" || ch === '`') {
      inStr = ch;
      continue;
    }
    if (ch === '[') depth++;
    else if (ch === ']') {
      depth--;
      if (depth === 0) return src.slice(start, i + 1);
    }
  }
  return null;
}

function walkFiles(dir) {
  const out = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      out.push(...walkFiles(full));
    } else {
      out.push(full);
    }
  }
  return out;
}

const CONVOCATORIA_META = {
  CONTRALORIA: {
    id: 'contraloria',
    nombre: 'Contraloría General de la República (CGR)',
    sigla: 'CGR',
    resumen: 'Control fiscal, responsabilidad fiscal (Ley 610), contratación estatal, Ley 42 y banco de 1.000 preguntas CGR.',
  },
  'Convocatoria Docente 2026': {
    id: 'docente_2026',
    nombre: 'Convocatoria Docente 2026',
    sigla: 'DOCENTE',
    resumen: 'Aptitud verbal, aptitud numérica, prueba psicotécnica, guía del concurso y simulacro integral de 150 ítems.',
  },
  DIAN: {
    id: 'dian',
    nombre: 'DIAN — Dirección de Impuestos y Aduanas Nacionales',
    sigla: 'DIAN',
    resumen: 'Plan estructurado de 8 semanas, normatividad tributaria/aduanera, facturación electrónica, ética, entrenador 21 días y simulacro TRI de 120 ítems.',
  },
  'ESE - Empresas Sociales del Estado': {
    id: 'ese',
    nombre: 'ESE — Empresas Sociales del Estado',
    sigla: 'ESE',
    resumen: 'Guía Maestra Hospital Rubén Cruz Vélez, 6 módulos normativos, 2 evaluaciones SENA en salud y 2 manuales integrales (Auxiliar Salud y Administrativo).',
  },
  FISCALIA: {
    id: 'fiscalia',
    nombre: 'Fiscalía General de la Nación (FGN)',
    sigla: 'FGN',
    resumen: 'Acuerdo 001/2025, Guía FGN, Ley 270/1996, Código de Procedimiento Penal Ley 906/2004 y simulacro integral de 120 ítems.',
  },
  PGN: {
    id: 'pgn',
    nombre: 'Procuraduría General de la Nación (PGN)',
    sigla: 'PGN',
    resumen: 'Decreto Ley 262/2000, Resolución 076/2026, Convocatorias Res. 108/2026 y 2 simulacros (120 ítems TRI + 120 ítems Multinivel).',
  },
  'Registraduría Nacional del Estado Civil (RNSC)': {
    id: 'rnsc',
    nombre: 'Registraduría Nacional del Estado Civil (RNSC)',
    sigla: 'RNSC',
    resumen: 'Guía RNSC, Código Electoral (Decreto 2241/1986), Ley 1475/2011, Ley 190/1995 y Código General Disciplinario Ley 1952/2019.',
  },
  SENA: {
    id: 'sena',
    nombre: 'SENA — Servicio Nacional de Aprendizaje',
    sigla: 'SENA',
    resumen: 'Guías GFPI, Reglamento del Aprendiz, políticas institucionales, Razonamiento Lógico (3 unidades), 4 paquetes RAP, gestión del tiempo y simulacro de 120 ítems.',
  },
  'Territorial 12 (Caldas, Atlántico ...)': {
    id: 'territorial_12',
    nombre: 'Territorial 12 (Caldas, Atlántico y Entidades Territoriales)',
    sigla: 'T-12',
    resumen: 'Entrena con la biblioteca transversal de Competencias Básicas (38 leyes), simulacros por nivel y comportamentales mientras se publican los anexos específicos.',
  },
};

const AREA_META = [
  { id: 'curso_lectura', folder: '0. Curso de lectura', nombre: 'Curso de Comprensión Lectora', orden: 0 },
  { id: 'normatividad', folder: '1. Competencias Básicas (Normatividad)', nombre: 'Competencias Básicas (Normatividad)', orden: 1 },
  { id: 'sim_basicas', folder: '2. Simulacros Competencias Básicas', nombre: 'Simulacros Competencias Básicas', orden: 2 },
  { id: 'sim_nivel', folder: '3. Simulacros Por NIVEL', nombre: 'Simulacros Integrales por Nivel', orden: 3 },
  { id: 'sim_comportamental', folder: '4. Simulacro Comportamental', nombre: 'Simulacros Comportamentales', orden: 4 },
  { id: 'comp_nivel', folder: '5. Comportamental por NIVEL', nombre: 'Comportamental y PJS por Nivel', orden: 5 },
  { id: 'alto_rendimiento', folder: '6. Alto Rendimiento', nombre: 'Alto Rendimiento y Resolución de Ítems', orden: 6 },
  { id: 'inteligencia_emocional', folder: '7. Inteligencia Emocional', nombre: 'Preparación Emocional para el Examen', orden: 7 },
  { id: 'taxonomia_bloom', folder: '8. Taxonomia de Bloom', nombre: 'Taxonomía de Bloom y Verbos Rectores', orden: 8 },
  { id: 'convocatorias', folder: 'Convocatorias', nombre: 'Convocatorias Específicas (9 Entidades)', orden: 9 },
];

const FOLDER_TO_AREA = Object.fromEntries(AREA_META.map((a) => [a.folder, a]));

function inferNivel(text) {
  const s = String(text || '').toLowerCase();
  if (/asistencial/.test(s)) return 'Asistencial';
  if (/t[eé]cnico|tecnico/.test(s)) return 'Técnico';
  if (/profesional/.test(s)) return 'Profesional';
  if (/directivo/.test(s)) return 'Directivo';
  return 'Multinivel';
}

function inferSimTipo(rel, hasPjs, hasSimQ) {
  if (hasPjs) return 'Juicio Situacional (PJS)';
  if (hasSimQ) return 'Manual Integral (120 ítems)';
  if (/Evaluacion_SENA/i.test(rel)) return 'Evaluación por Resultados (SENA)';
  if (/Comportamental|Situacional|Decreto815/i.test(rel)) return 'Comportamental / Situacional';
  return 'TRI Casuístico';
}

function cleanDocTitle(filename) {
  return filename
    .replace(/\.(pdf|png|jpg|jpeg|zip|txt|html)$/i, '')
    .replace(/_/g, ' ')
    .replace(/\s{2,}/g, ' ')
    .trim();
}

function extractSimulacroMetadata(html, fallbackTitle) {
  const mTitle = html.match(/<title>(.*?)<\/title>/i);
  let titulo = mTitle ? stripHtml(mTitle[1]) : fallbackTitle;
  titulo = titulo
    .replace(/^TuAsesorCM\s*[·\-–—]\s*/i, '')
    .replace(/\s*\|\s*(TuAsesorCM|Concursos de M[eé]rito CNSC)\s*$/i, '')
    .trim();

  const mTseg = html.match(/(?:var|const|let)\s+TSEG\s*=\s*(\d+)/);
  const tiempoMinutos = mTseg ? Math.max(10, Math.round(Number(mTseg[1]) / 60)) : null;

  const normas = [];
  const mNormas = html.match(/<div class="normas-list">([\s\S]*?)<\/div>/i);
  if (mNormas) {
    const lines = stripHtml(mNormas[1])
      .split('\n')
      .map((l) => l.replace(/^[·•\-\s]+/, '').trim())
      .filter(Boolean);
    normas.push(...lines.slice(0, 12));
  }

  return { titulo: titulo || fallbackTitle, tiempoMinutos, marcoNormativo: normas };
}

function buildQuestionFeedback(item) {
  const parts = [];
  if (item.fb) parts.push(stripHtml(item.fb));
  else if (item.feedback) parts.push(stripHtml(item.feedback));
  if (item.analisis) parts.push(stripHtml(item.analisis));
  if (Array.isArray(item.tabla_just) && item.tabla_just.length) {
    const extra = item.tabla_just
      .map((row) => {
        if (typeof row === 'string') return stripHtml(row);
        if (row && typeof row === 'object') {
          return Object.values(row).map(stripHtml).filter(Boolean).join(' — ');
        }
        return '';
      })
      .filter(Boolean)
      .join(' | ');
    if (extra) parts.push(extra);
  }
  return parts.filter(Boolean).join('\n\n').slice(0, 1800);
}

function processAll() {
  const allFiles = walkFiles(SOURCE_ROOT).sort();
  const simulacrosCatalog = [];
  const documentosCatalog = [];
  const serverIndex = {};
  const usedSimIds = new Set();

  let totalPreguntas = 0;

  // Asegurar que convocatorias vacías (como Territorial 12) también aparezcan en el catálogo
  const convMap = {};
  const convRoot = path.join(SOURCE_ROOT, 'Convocatorias');
  if (fs.existsSync(convRoot)) {
    for (const entry of fs.readdirSync(convRoot, { withFileTypes: true })) {
      if (!entry.isDirectory()) continue;
      const meta = CONVOCATORIA_META[entry.name] || {
        id: slugify(entry.name),
        nombre: entry.name,
        sigla: slugify(entry.name).slice(0, 6).toUpperCase(),
        resumen: `Material de preparación para ${entry.name}.`,
      };
      convMap[entry.name] = {
        ...meta,
        folder: entry.name,
        simulacrosCount: 0,
        preguntasCount: 0,
        documentosCount: 0,
        cursosCount: 0,
      };
    }
  }

  const areaCounts = Object.fromEntries(AREA_META.map((a) => [a.id, { simulacros: 0, cursos: 0, documentos: 0, preguntas: 0 }]));

  for (const absPath of allFiles) {
    const rel = path.relative(SOURCE_ROOT, absPath).replace(/\\/g, '/');
    const parts = rel.split('/');
    const topFolder = parts[0];
    const area = FOLDER_TO_AREA[topFolder] || { id: 'otros', nombre: topFolder, orden: 99 };
    const ext = path.extname(absPath).toLowerCase();
    const stat = fs.statSync(absPath);

    let convocatoriaKey = null;
    let convocatoriaId = null;
    if (topFolder === 'Convocatorias' && parts.length >= 2) {
      convocatoriaKey = parts[1];
      convocatoriaId = convMap[convocatoriaKey]?.id || slugify(convocatoriaKey);
    }

    if (ext === '.html') {
      const html = fs.readFileSync(absPath, 'utf8');
      let rawArr = extractBalancedArray(html, 'Qs');
      let isSimQ = false;
      if (!rawArr) {
        rawArr = extractBalancedArray(html, 'SimQ');
        isSimQ = Boolean(rawArr);
      }

      if (rawArr) {
        // Es un simulacro evaluable
        const parsedArr = vm.runInContext(`(${rawArr})`, vm.createContext({}), { timeout: 2000 });
        const baseName = path.basename(absPath, '.html');
        let simId = slugify(convocatoriaId ? `${convocatoriaId}_${baseName}` : baseName);
        if (usedSimIds.has(simId)) {
          simId = `${simId}_${usedSimIds.size + 1}`;
        }
        usedSimIds.add(simId);

        const meta = extractSimulacroMetadata(html, cleanDocTitle(path.basename(absPath)));
        const hasPjs = /Simulacro_PJS/i.test(baseName) || parsedArr.some((q) => Boolean(q.afirm));
        const tiempoMinutos = meta.tiempoMinutos || Math.max(15, Math.round(parsedArr.length * 1.25));
        const nivel = inferNivel(`${baseName} ${meta.titulo}`);
        const tipo = inferSimTipo(rel, hasPjs, isSimQ);

        const clientQuestions = [];
        const serverClaves = {};
        const subtemasSet = new Set();

        parsedArr.forEach((item, idx) => {
          const n = Number.isInteger(item.n) ? item.n : idx + 1;
          const qId = `${simId}_q${String(n).padStart(3, '0')}`;
          const caso = stripHtml(item.caso || item.sit || '');
          const enunciado = stripHtml(item.q || item.afirm || '');
          const opciones = Array.isArray(item.opts) ? item.opts.map((o) => stripHtml(String(o))) : [];
          const subtema = stripHtml(item.sub || item.tema || item.comp || item.bloque || item.ra || 'General');
          const cargo = stripHtml(item.cargo || item.nivel || item.tipo || nivel);
          const dif = stripHtml(item.dif || (item.b !== undefined ? `TRI b=${item.b}` : '') || (item.bloom ? `Bloom N${item.bloom}` : ''));
          const norma = stripHtml(item.norma || '');
          const explicacion = buildQuestionFeedback(item);

          if (subtema) subtemasSet.add(subtema);

          // ZERO-TRUST: El cliente NUNCA recibe `correcta` ni `explicacion`
          clientQuestions.push({
            id: qId,
            n,
            caso: caso || undefined,
            enunciado,
            opciones,
            cargo: cargo || undefined,
            subtema: subtema || undefined,
            dificultad: dif || undefined,
            bloom: item.bloom ?? undefined,
            compSec: item.compSec ? stripHtml(item.compSec) : undefined,
          });

          serverClaves[qId] = {
            correcta: Number(item.correct),
            norma,
            explicacion,
            subtema,
            cargo,
            dificultad: dif,
          };
        });

        const clientPayload = {
          id: simId,
          titulo: meta.titulo,
          categoriaId: area.id,
          categoria: area.nombre,
          convocatoriaId,
          nivel,
          tipo,
          totalPreguntas: clientQuestions.length,
          tiempoMinutos,
          marcoNormativo: meta.marcoNormativo,
          preguntas: clientQuestions,
        };

        const serverPayload = {
          id: simId,
          titulo: meta.titulo,
          categoriaId: area.id,
          categoria: area.nombre,
          convocatoriaId,
          nivel,
          tipo,
          totalPreguntas: clientQuestions.length,
          claves: serverClaves,
        };

        // Verificación Zero-Trust estricta antes de escribir en web/data/simulacros/
        const forbiddenCheck = clientPayload.preguntas.some(
          (q) => 'correcta' in q || 'correct' in q || 'explicacion' in q || 'fb' in q || 'feedback' in q
        );
        if (forbiddenCheck) {
          throw new Error(`Violación Zero-Trust detectada al serializar ${simId}`);
        }

        fs.writeFileSync(path.join(WEB_SIM_DIR, `${simId}.json`), JSON.stringify(clientPayload), 'utf8');
        fs.writeFileSync(path.join(FN_CLAVES_DIR, `${simId}.json`), JSON.stringify(serverPayload), 'utf8');

        const catalogItem = {
          id: simId,
          titulo: meta.titulo,
          categoriaId: area.id,
          categoria: area.nombre,
          convocatoriaId,
          convocatoriaSigla: convocatoriaKey ? convMap[convocatoriaKey]?.sigla || null : null,
          nivel,
          tipo,
          totalPreguntas: clientQuestions.length,
          tiempoMinutos,
          marcoNormativo: meta.marcoNormativo.slice(0, 6),
          subtemas: [...subtemasSet].slice(0, 8),
          dataUrl: `data/simulacros/${simId}.json`,
        };

        simulacrosCatalog.push(catalogItem);
        serverIndex[simId] = {
          id: simId,
          titulo: meta.titulo,
          categoria: area.nombre,
          convocatoriaId,
          totalPreguntas: clientQuestions.length,
        };

        totalPreguntas += clientQuestions.length;
        if (areaCounts[area.id]) {
          areaCounts[area.id].simulacros += 1;
          areaCounts[area.id].preguntas += clientQuestions.length;
        }
        if (convocatoriaKey && convMap[convocatoriaKey]) {
          convMap[convocatoriaKey].simulacrosCount += 1;
          convMap[convocatoriaKey].preguntasCount += clientQuestions.length;
        }
      }
      // Los 5 cursos HTML sin Qs/SimQ se procesan en bloque dedicado abajo
      continue;
    }

    if (ext === '.txt' && rel.includes('DIAN/Promt')) {
      // Se integra como curso/plan interactivo DIAN 21 días
      continue;
    }

    // Documentos descargables/consultables (PDF, PNG, JPG, ZIP)
    const tipoDoc =
      ext === '.pdf'
        ? topFolder.startsWith('1.')
          ? 'Normatividad'
          : 'Guía / Anexo PDF'
        : ext === '.zip'
          ? 'Paquete RAP (ZIP)'
          : 'Infografía / Política';

    const docItem = {
      id: slugify(rel),
      titulo: cleanDocTitle(path.basename(absPath)),
      extension: ext.slice(1).toUpperCase(),
      tipo: tipoDoc,
      categoriaId: area.id,
      categoria: area.nombre,
      convocatoriaId,
      convocatoriaSigla: convocatoriaKey ? convMap[convocatoriaKey]?.sigla || null : null,
      subcarpeta: parts.length > 3 ? parts.slice(2, -1).join(' / ') : parts.length === 3 && topFolder !== 'Convocatorias' ? parts[1] : null,
      tamanoKB: Math.max(1, Math.round(stat.size / 1024)),
      relPath: rel,
      storagePath: `material-concursos/${rel}`,
    };

    documentosCatalog.push(docItem);
    if (areaCounts[area.id]) areaCounts[area.id].documentos += 1;
    if (convocatoriaKey && convMap[convocatoriaKey]) convMap[convocatoriaKey].documentosCount += 1;
  }

  // =========================================================================
  // EXTRACCIÓN DE LOS 5 CURSOS INTERACTIVOS + PLAN ENTRENADOR DIAN 21 DÍAS
  // =========================================================================
  function runFirstScriptVars(relPath, varNames) {
    const html = fs.readFileSync(path.join(SOURCE_ROOT, relPath), 'utf8');
    const sc = html.match(/<script[^>]*>([\s\S]*?)<\/script>/i)?.[1] || '';
    const code = sc.replace(/\b(const|let)\s+/g, 'var ');
    const ctx = vm.createContext({});
    vm.runInContext(code, ctx, { timeout: 2500 });
    const out = {};
    for (const v of varNames) {
      if (ctx[v] !== undefined) out[v] = stripDeep(ctx[v]);
    }
    return out;
  }

  // 1. Comprensión Lectora
  const clVars = runFirstScriptVars('0. Curso de lectura/Comprension Lectora para Concursos.html', [
    'RT',
    'LV',
    'TX',
    'CONN',
    'CONNCAT',
    'VOC',
    'STRUCT',
  ]);
  const cursoLectura = {
    id: 'comprension-lectora',
    titulo: 'Comprensión Lectora para Concursos',
    areaId: 'curso_lectura',
    categoria: 'Curso de Comprensión Lectora',
    convocatoriaId: null,
    subtitulo: 'Niveles literal, inferencial y crítico, 12 trampas de distractores, conectores lógicos, vocabulario normativo y lectura crítica aplicada.',
    modulos: ['Niveles y Trampas (12)', 'Conectores Lógicos (10 cat.)', 'Vocabulario en Contexto (12)', 'Textos de Entrenamiento'],
    data: {
      niveles: clVars.LV || {},
      trampas: Object.entries(clVars.RT || {}).map(([code, pair]) => ({
        codigo: code,
        nombre: Array.isArray(pair) ? pair[0] : String(pair),
        descripcion: Array.isArray(pair) ? pair[1] : '',
      })),
      conectoresCategorias: (clVars.CONNCAT || []).map((c) => ({
        categoria: c[0],
        funcion: c[1],
        ejemplos: c[2] || [],
      })),
      conectoresPractica: (clVars.CONN || []).map((c) => ({
        oracion: c[0],
        opciones: c[1] || [],
        respuesta: (c[1] || [])[0] || '',
        categoria: c[2] || '',
      })),
      vocabulario: (clVars.VOC || []).map((v) => ({
        oracion: v[0],
        opciones: v[1] || [],
        respuesta: (v[1] || [])[0] || '',
        explicacion: v[2] || '',
      })),
      estructuras: (clVars.STRUCT || []).map((s) => ({ ejemplo: s[0], rol: s[1] })),
      textos: (clVars.TX || []).map((t) => ({
        id: t.id,
        titulo: t.t,
        tipo: t.tt,
        parrafos: t.p || [],
        preguntas: (t.q || []).map((q) => ({
          nivel: q.lv,
          enunciado: q.s,
          opciones: (q.o || []).map((opt) => ({ texto: opt[0], trampa: opt[1] || null })),
          explicacion: q.e || '',
        })),
      })),
    },
  };
  fs.writeFileSync(path.join(WEB_CURSOS_DIR, 'comprension-lectora.json'), JSON.stringify(cursoLectura), 'utf8');
  areaCounts.curso_lectura.cursos += 1;

  // 2. Metodologías de Resolución de Ítems
  const mtVars = runFirstScriptVars('6. Alto Rendimiento/Metodologias de Resolucion de Items.html', ['MT', 'TI', 'TR', 'IT']);
  const cursoMetodologias = {
    id: 'metodologias-items',
    titulo: 'Metodologías de Resolución de Ítems',
    areaId: 'alto_rendimiento',
    categoria: 'Alto Rendimiento y Resolución de Ítems',
    convocatoriaId: null,
    subtitulo: '12 tipos de ítem CNSC, 14 métodos sistemáticos de resolución (LEER, descarte, anclaje normativo), 12 distractores y 24 ejercicios guiados.',
    modulos: ['12 Tipos de Ítem', '14 Métodos de Resolución', '12 Distractores / Trampas', 'Práctica Guiada (24)'],
    data: {
      metodos: Object.entries(mtVars.MT || {}).map(([id, m]) => ({ id, ...m })),
      tiposItem: mtVars.TI || [],
      trampas: Object.entries(mtVars.TR || {}).map(([id, t]) => ({ id, ...t })),
      practica: (mtVars.IT || []).map((it, idx) => ({
        n: idx + 1,
        tipoId: it.t,
        metodoId: it.m,
        enunciado: it.s,
        opciones: (it.o || []).map((opt) => ({ texto: opt[0], trampaId: opt[1] || null })),
        explicacion: it.e || '',
      })),
    },
  };
  fs.writeFileSync(path.join(WEB_CURSOS_DIR, 'metodologias-items.json'), JSON.stringify(cursoMetodologias), 'utf8');
  areaCounts.alto_rendimiento.cursos += 1;

  // 3. Preparación Emocional para el Éxito
  const emVars = runFirstScriptVars('7. Inteligencia Emocional/Preparacion Emocional para el Exito.html', [
    'DIM',
    'DIST',
    'RESP',
    'ANCLA',
    'VISU',
    'SIENT',
    'RUT',
    'SIT',
  ]);
  const cursoEmocional = {
    id: 'preparacion-emocional',
    titulo: 'Preparación Emocional para el Éxito',
    areaId: 'inteligencia_emocional',
    categoria: 'Preparación Emocional para el Examen',
    convocatoriaId: null,
    subtitulo: 'Gestión de ansiedad en pruebas CNSC: 3 protocolos de respiración guiada, anclaje 5-4-3-2-1, reencuadre de 8 distorsiones y rutinas de examen.',
    modulos: ['Respiración Guiada y Anclaje', '8 Distorsiones Cognitivas', 'Protocolos Si-Entonces', 'Rutinas Pre-Examen y Situaciones'],
    data: {
      dimensiones: emVars.DIM || [],
      distorsiones: emVars.DIST || [],
      respiraciones: Object.entries(emVars.RESP || {}).map(([id, r]) => ({ id, ...r })),
      anclaje: emVars.ANCLA || [],
      visualizacion: emVars.VISU || [],
      siEntonces: (emVars.SIENT || []).map((pair) => ({ disparador: pair[0], accion: pair[1] })),
      rutinas: emVars.RUT || [],
      situaciones: (emVars.SIT || []).map((s, idx) => ({
        n: idx + 1,
        caso: s[0],
        opciones: s[1] || [],
        correcta: Number.isInteger(s[2]) ? s[2] : 1,
        explicacion: s[3] || '',
      })),
    },
  };
  fs.writeFileSync(path.join(WEB_CURSOS_DIR, 'preparacion-emocional.json'), JSON.stringify(cursoEmocional), 'utf8');
  areaCounts.inteligencia_emocional.cursos += 1;

  // 4. Taxonomía de Bloom y Verbos Rectores por Nivel
  const blVars = runFirstScriptVars('8. Taxonomia de Bloom/Verbos Rectores Bloom por Nivel.html', [
    'BL',
    'NV',
    'MATRIZ',
    'VB',
    'FN',
    'EN',
    'ESC',
  ]);
  const cursoBloom = {
    id: 'taxonomia-bloom',
    titulo: 'Verbos Rectores · Taxonomía de Bloom por Nivel',
    areaId: 'taxonomia_bloom',
    categoria: 'Taxonomía de Bloom y Verbos Rectores',
    convocatoriaId: null,
    subtitulo: 'Los 6 niveles cognitivos de Bloom cruzados con cargos Asistencial, Técnico y Profesional, explorador de 87 verbos rectores, escaleras funcionales y tarjetas.',
    modulos: ['6 Niveles de Bloom', 'Explorador de 87 Verbos', 'Escaleras por Nivel (7)', 'Tarjetas de Repaso'],
    data: {
      nivelesBloom: (blVars.BL || []).filter(Boolean),
      perfilesNivel: blVars.NV || {},
      matrizCalor: (blVars.MATRIZ || []).filter(Boolean),
      verbos: (blVars.VB || []).map((v) => ({
        verbo: v[0],
        bloom: v[1],
        niveles: v[2],
        definicion: v[3],
        ejemploFuncion: v[4],
        notaAmbiguedad: v[5] || '',
      })),
      escaleras: blVars.ESC || [],
      funcionesEjemplo: (blVars.FN || []).map((f) => ({
        funcion: f[0],
        nivel: f[1],
        bloom: f[2],
        verbo: f[3],
        explicacion: f[4],
      })),
    },
  };
  fs.writeFileSync(path.join(WEB_CURSOS_DIR, 'taxonomia-bloom.json'), JSON.stringify(cursoBloom), 'utf8');
  areaCounts.taxonomia_bloom.cursos += 1;

  // 5. Guía Maestra ESE Hospital Rubén Cruz Vélez 2025
  const hrcvVars = runFirstScriptVars('Convocatorias/ESE - Empresas Sociales del Estado/Guia_estudio_HRCV_2025.html', [
    'cargosData',
    'estrategiaData',
    'competenciasData',
    'glosarioData',
    'recursosData',
    'cronogramaData',
  ]);
  const cursoEse = {
    id: 'guia-ese-hrcv',
    titulo: 'Guía Maestra de Estudio — ESE (Hospital Rubén Cruz Vélez)',
    areaId: 'convocatorias',
    categoria: 'Convocatorias Específicas (9 Entidades)',
    convocatoriaId: 'ese',
    subtitulo: 'Mapa completo de cargos por nivel, estrategia de 7 componentes, competencias comportamentales, glosario de 34 siglas en salud y cronograma de 8 semanas.',
    modulos: ['Estrategia (7 Componentes)', 'Cargos por Nivel (5)', 'Competencias Comportamentales', 'Glosario Salud (34) y Cronograma 8 Semanas'],
    data: {
      cargos: hrcvVars.cargosData || {},
      estrategia: hrcvVars.estrategiaData || [],
      competencias: hrcvVars.competenciasData || {},
      glosario: hrcvVars.glosarioData || [],
      recursos: hrcvVars.recursosData || [],
      cronograma: hrcvVars.cronogramaData || [],
    },
  };
  fs.writeFileSync(path.join(WEB_CURSOS_DIR, 'guia-ese-hrcv.json'), JSON.stringify(cursoEse), 'utf8');
  areaCounts.convocatorias.cursos += 1;
  if (convMap['ESE - Empresas Sociales del Estado']) convMap['ESE - Empresas Sociales del Estado'].cursosCount += 1;

  // 6. Plan Entrenador DIAN 21 Días (extraído de Convocatorias/DIAN/Promt (1).txt + Semanas 1-8)
  const dianPromptRaw = fs.readFileSync(path.join(SOURCE_ROOT, 'Convocatorias/DIAN/Promt (1).txt'), 'utf8').replace(/\r/g, '').trim();
  const dianSemanas = documentosCatalog
    .filter((d) => d.convocatoriaId === 'dian' && /^Semana\s+\d+/i.test(d.titulo))
    .sort((a, b) => a.titulo.localeCompare(b.titulo, 'es', { numeric: true }));
  const cursoDian21 = {
    id: 'plan-dian-21-dias',
    titulo: 'Plan Entrenador DIAN — Metodología Intensiva 21 Días + 8 Semanas',
    areaId: 'convocatorias',
    categoria: 'Convocatorias Específicas (9 Entidades)',
    convocatoriaId: 'dian',
    subtitulo: 'Metodología diaria estructurada de 3 semanas para ejes temáticos DIAN, ciclo de evaluación sin spoilers y guías oficiales Semanas 1 a 8.',
    modulos: ['Metodología Diaria (9 Pasos)', 'Prompt Entrenador 21 Días', 'Ruta Semanas 1 a 8 DIAN'],
    data: {
      promptBase: dianPromptRaw,
      pasosDiarios: [
        'Objetivo concreto del día según ejes temáticos del cargo OPEC DIAN.',
        'Lecturas y fuentes normativas oficiales verificadas (vigencia normativa).',
        'Método de lectura: qué memorizar, qué comprender y cómo aplicar al cargo.',
        'Explicación práctica con casos reales tributarios, aduaneros o de servicio.',
        'Resumen ejecutivo de puntos críticos e hitos normativos.',
        'Evaluación diaria tipo concurso sin respuestas visibles inicialmente.',
        'Retroalimentación detallada por opción (correcta y distractores).',
        'Refuerzo inteligente sobre errores recurrentes antes de avanzar.',
        'Simulacro acumulativo semanal y simulacro integral de 120 ítems al día 21.',
      ],
      semanasPdf: dianSemanas,
    },
  };
  fs.writeFileSync(path.join(WEB_CURSOS_DIR, 'plan-dian-21-dias.json'), JSON.stringify(cursoDian21), 'utf8');
  areaCounts.convocatorias.cursos += 1;
  if (convMap.DIAN) convMap.DIAN.cursosCount += 1;

  const cursosCatalog = [cursoLectura, cursoMetodologias, cursoEmocional, cursoBloom, cursoEse, cursoDian21].map((c) => ({
    id: c.id,
    titulo: c.titulo,
    areaId: c.areaId,
    categoria: c.categoria,
    convocatoriaId: c.convocatoriaId,
    subtitulo: c.subtitulo,
    modulos: c.modulos,
    dataUrl: `data/cursos/${c.id}.json`,
  }));

  const areasCatalog = AREA_META.map((a) => ({
    id: a.id,
    orden: a.orden,
    nombre: a.nombre,
    ...areaCounts[a.id],
  }));

  const convocatoriasCatalog = Object.values(convMap).sort((a, b) => a.nombre.localeCompare(b.nombre, 'es'));

  const masterCatalog = {
    meta: {
      version: '2.1.0',
      generadoEn: new Date().toISOString(),
      fuenteLocal: 'Material Concursos',
      totalArchivosOrigen: allFiles.length,
      totalSimulacros: simulacrosCatalog.length,
      totalPreguntas,
      totalCursos: cursosCatalog.length,
      totalDocumentos: documentosCatalog.length,
      totalConvocatorias: convocatoriasCatalog.length,
    },
    areas: areasCatalog,
    convocatorias: convocatoriasCatalog,
    simulacros: simulacrosCatalog,
    cursos: cursosCatalog,
    documentos: documentosCatalog,
  };

  fs.writeFileSync(path.join(WEB_DATA_DIR, 'training-catalog.json'), JSON.stringify(masterCatalog, null, 2), 'utf8');
  fs.writeFileSync(path.join(FN_DATA_DIR, 'simulacros-index.json'), JSON.stringify(serverIndex, null, 2), 'utf8');

  console.log('=== Build Training Catalog Completado (Zero-Trust) ===');
  console.log(`  Archivos origen analizados : ${allFiles.length}`);
  console.log(`  Simulacros generados       : ${simulacrosCatalog.length} (${totalPreguntas} preguntas)`);
  console.log(`  Cursos interactivos JSON   : ${cursosCatalog.length}`);
  console.log(`  Documentos indexados       : ${documentosCatalog.length}`);
  console.log(`  Convocatorias indexadas    : ${convocatoriasCatalog.length}`);
}

processAll();
