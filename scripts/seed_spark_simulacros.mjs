/**
 * Siembra idempotente en Cloud Firestore (Firebase Spark / IAM REST API) de:
 *  - /simulacros_retro/{simulacroId} (64 bancos de retroalimentación normativa protegidos por firestore.rules)
 *  - /preguntas/{preguntaId} y /claves/{preguntaId} (3 ítems base de diagnóstico rápido)
 *
 * Seguridad:
 *  - Usa la sesión activa de Firebase CLI (~/.config/configstore/firebase-tools.json) o FIREBASE_ACCESS_TOKEN.
 *  - JAMÁS imprime ni registra tokens en consola ni en disco.
 */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT = path.resolve(__dirname, '..');
const PROJECT_ID = process.env.FIREBASE_PROJECT_ID || 'studio-5397446431-138d8';
const CLAVES_DIR = path.resolve(ROOT, 'functions', 'data', 'simulacros-claves');

function getAccessToken() {
  if (process.env.FIREBASE_ACCESS_TOKEN) {
    return process.env.FIREBASE_ACCESS_TOKEN.trim();
  }
  const cfgPath = path.resolve(os.homedir(), '.config', 'configstore', 'firebase-tools.json');
  if (!fs.existsSync(cfgPath)) {
    throw new Error('No se encontró sesión activa de firebase-tools. Ejecuta un comando firebase-tools primero.');
  }
  const parsed = JSON.parse(fs.readFileSync(cfgPath, 'utf8'));
  const token = parsed?.tokens?.access_token;
  if (!token) {
    throw new Error('Token OAuth de firebase-tools no disponible.');
  }
  return token;
}

function toFirestoreValue(val) {
  if (val === null || val === undefined) return { nullValue: null };
  if (typeof val === 'boolean') return { booleanValue: val };
  if (typeof val === 'number') {
    return Number.isInteger(val) ? { integerValue: String(val) } : { doubleValue: val };
  }
  if (typeof val === 'string') return { stringValue: val };
  if (Array.isArray(val)) {
    return { arrayValue: { values: val.map((v) => toFirestoreValue(v)) } };
  }
  if (typeof val === 'object') {
    const fields = {};
    for (const [k, v] of Object.entries(val)) {
      if (v !== undefined) fields[k] = toFirestoreValue(v);
    }
    return { mapValue: { fields } };
  }
  return { stringValue: String(val) };
}

function buildUpdateWrite(docPath, obj) {
  const fields = {};
  for (const [k, v] of Object.entries(obj)) {
    if (v !== undefined) fields[k] = toFirestoreValue(v);
  }
  return {
    update: {
      name: `projects/${PROJECT_ID}/databases/(default)/documents/${docPath}`,
      fields,
    },
  };
}

const BASE_PREGUNTAS = [
  {
    id: 'cnsc_merito_01',
    enunciado: '¿Qué principio constitucional rige el ingreso y ascenso en los empleos de carrera administrativa en Colombia?',
    opciones: ['El mérito', 'La antigüedad automática', 'El sorteo público'],
    categoria: 'Fundamentos CNSC',
    activa: true,
    correcta: 0,
    explicacion: 'El artículo 125 de la Constitución Política establece el mérito como principio rector del empleo público.',
  },
  {
    id: 'cnsc_simo_02',
    enunciado: '¿Cuál es la plataforma oficial administrada por la CNSC para gestionar inscripciones y soportes de hoja de vida?',
    opciones: ['SECOP', 'SIMO', 'SIGEP'],
    categoria: 'Plataforma SIMO',
    activa: true,
    correcta: 1,
    explicacion: 'SIMO (Sistema de Apoyo para la Igualdad, el Mérito y la Oportunidad) centraliza inscripciones y documentos.',
  },
  {
    id: 'cnsc_ley909_03',
    enunciado: '¿Qué ley expide normas que regulan el empleo público, la carrera administrativa y la gerencia pública?',
    opciones: ['Ley 100 de 1993', 'Ley 80 de 1993', 'Ley 909 de 2004'],
    categoria: 'Normativa',
    activa: true,
    correcta: 2,
    explicacion: 'La Ley 909 de 2004 regula el empleo público y la carrera administrativa en Colombia.',
  },
];

async function commitBatch(token, writes) {
  const url = `https://firestore.googleapis.com/v1/projects/${PROJECT_ID}/databases/(default)/documents:commit`;
  const resp = await fetch(url, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ writes }),
  });
  if (!resp.ok) {
    const txt = await resp.text();
    throw new Error(`Firestore REST commit failed (${resp.status}): ${txt.slice(0, 400)}`);
  }
  return resp.json();
}

async function main() {
  const token = getAccessToken();
  const files = fs.readdirSync(CLAVES_DIR).filter((f) => f.endsWith('.json')).sort();
  const writes = [];

  for (const file of files) {
    const raw = JSON.parse(fs.readFileSync(path.resolve(CLAVES_DIR, file), 'utf8'));
    writes.push(
      buildUpdateWrite(`simulacros_retro/${raw.id}`, {
        id: raw.id,
        titulo: raw.titulo || raw.id,
        categoria: raw.categoria || 'Entrenamiento CNSC',
        nivel: raw.nivel || 'Multinivel',
        totalPreguntas: Number(raw.totalPreguntas) || Object.keys(raw.claves || {}).length,
        claves: raw.claves || {},
      })
    );
  }

  // También sembramos el banco diagnóstico rápido en simulacros_retro/cnsc_base + /preguntas + /claves
  const baseClavesMap = {};
  for (const q of BASE_PREGUNTAS) {
    writes.push(
      buildUpdateWrite(`preguntas/${q.id}`, {
        enunciado: q.enunciado,
        opciones: q.opciones,
        categoria: q.categoria,
        activa: q.activa,
      })
    );
    writes.push(
      buildUpdateWrite(`claves/${q.id}`, {
        correcta: q.correcta,
        explicacion: q.explicacion,
      })
    );
    baseClavesMap[q.id] = {
      correcta: q.correcta,
      norma: 'Constitución Política / Ley 909 de 2004',
      explicacion: q.explicacion,
      subtema: q.categoria,
    };
  }
  writes.push(
    buildUpdateWrite('simulacros_retro/cnsc_base', {
      id: 'cnsc_base',
      titulo: 'Diagnóstico Rápido Fundamentos CNSC',
      categoria: 'Fundamentos CNSC',
      nivel: 'Multinivel',
      totalPreguntas: BASE_PREGUNTAS.length,
      claves: baseClavesMap,
    })
  );

  // Enviar en lotes seguros de 25 documentos para evitar límites de payload HTTP
  const chunkSize = 25;
  let uploaded = 0;
  for (let i = 0; i < writes.length; i += chunkSize) {
    const slice = writes.slice(i, i + chunkSize);
    await commitBatch(token, slice);
    uploaded += slice.length;
  }

  console.log(
    `[OK] Firestore Spark seed completado en ${PROJECT_ID}: ${files.length} bancos simulacros_retro + cnsc_base (${uploaded} documentos actualizados).`
  );
}

main().catch((err) => {
  console.error('[ERROR]', err.message);
  process.exit(1);
});
