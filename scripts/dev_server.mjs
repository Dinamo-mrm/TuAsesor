/**
 * Servidor local de desarrollo y pruebas Zero-Trust de Tú Asesor (v2.2).
 * - Sirve la SPA modular desde `web/`.
 * - Monta en modo SOLO LECTURA los documentos descargables (PDF, PNG, JPG, ZIP, TXT) de
 *   `Material Concursos/` bajo `/material-local/<ruta>` con protección estricta anti path-traversal.
 * - Regla Zero-Trust: JAMÁS sirve los .html originales desde `/material-local/` para no exponer claves.
 * - Cuando existe `.local-dev/users.json` (gitignored, contraseñas hasheadas con scrypt),
 *   habilita autenticación real local, calificación 100 % server-side de los 64 simulacros
 *   (`functions/data/simulacros-claves/`), chatbot con guardrails, RBAC, bienestar, contabilidad y bóveda cifrada.
 *
 * Uso:
 *   node scripts/dev_server.mjs [--port=8080]
 */

import crypto from 'node:crypto';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  answerDeterministicFAQ,
  isValidPaymentStatus,
  scoreDetailedQuizAnswers,
  scoreQuizAnswers,
  scrubPII,
  validatePaymentOrderPayload,
  validateQuizPayload,
  validateRoleChange,
} from '../functions/src/guardrails.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const REPO_ROOT = path.resolve(__dirname, '..');
const WEB_DIR = path.join(REPO_ROOT, 'web');
const MATERIAL_DIR = path.join(REPO_ROOT, 'Material Concursos');
const SERVER_CLAVES_DIR = path.join(REPO_ROOT, 'functions', 'data', 'simulacros-claves');
const LOCAL_DEV_DIR = path.join(REPO_ROOT, '.local-dev');
const LOCAL_USERS_FILE = path.join(LOCAL_DEV_DIR, 'users.json');
const LOCAL_STATE_FILE = path.join(LOCAL_DEV_DIR, 'state.json');

const argPort = process.argv.find((a) => a.startsWith('--port='))?.slice('--port='.length);
const PORT = Number.parseInt(argPort || process.env.PORT || '8080', 10) || 8080;

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.webmanifest': 'application/manifest+json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.pdf': 'application/pdf',
  '.zip': 'application/zip',
  '.txt': 'text/plain; charset=utf-8',
  '.woff2': 'font/woff2',
};

const ALLOWED_MATERIAL_EXTS = new Set(['.pdf', '.png', '.jpg', '.jpeg', '.webp', '.zip', '.txt']);

const BASE_QUESTIONS = [
  {
    id: 'q1',
    enunciado: '¿Qué principio constitucional rige el ingreso y ascenso en la carrera administrativa (Ley 909 de 2004)?',
    opciones: ['El mérito demostrado en concurso público', 'La recomendación política', 'El sorteo entre inscritos'],
    activa: true,
  },
  {
    id: 'q2',
    enunciado: '¿Qué plataforma oficial administra la CNSC para cargar hojas de vida e inscribirse a empleos OPEC?',
    opciones: ['SECOP II', 'SIMO (Sistema de Apoyo para la Igualdad, el Mérito y la Oportunidad)', 'SIGEP'],
    activa: true,
  },
  {
    id: 'q3',
    enunciado: 'En el Manual de Funciones Nivel Asistencial (Secretario Cód. 4178), ¿cuál es un requisito clave en correspondencia externa?',
    opciones: [
      'Entregar sin radicado para ahorrar papel',
      'Asignar numeración consecutiva y cronológica, registrar en base de datos y controlar pruebas de entrega',
      'Guardar los documentos 30 días antes de distribuirlos',
    ],
    activa: true,
  },
];
const BASE_KEYS = new Map([
  ['q1', 0],
  ['q2', 1],
  ['q3', 1],
]);

// Sesiones activas en memoria (se revocan atómicamente al cerrar sesión)
const sessions = new Map();

function hasLocalAuth() {
  return fs.existsSync(LOCAL_USERS_FILE);
}

function readLocalUsers() {
  if (!hasLocalAuth()) return [];
  try {
    const parsed = JSON.parse(fs.readFileSync(LOCAL_USERS_FILE, 'utf8'));
    return Array.isArray(parsed.users) ? parsed.users : [];
  } catch {
    return [];
  }
}

function writeLocalUsers(users) {
  fs.mkdirSync(LOCAL_DEV_DIR, { recursive: true });
  fs.writeFileSync(LOCAL_USERS_FILE, JSON.stringify({ users }, null, 2), 'utf8');
}

function defaultState() {
  const firstStudent = readLocalUsers().find((u) => u.rol === 'usuario');
  const studentUid = firstStudent?.uid || 'uid-usuario-1';
  const studentName = firstStudent?.nombre || 'Aspirante 1';
  return {
    tareas: {
      [studentUid]: [
        { id: 't-init-1', titulo: 'Verificar certificados laborales y funciones en SIMO', completada: false, prioridad: 'alta' },
        { id: 't-init-2', titulo: 'Presentar simulacro rápido Ley 909 de 2004', completada: false, prioridad: 'media' },
      ],
    },
    bienestar: {},
    resultados: [],
    citas: [],
    contabilidad: [
      {
        id: 'acc-init-1',
        tipo: 'ingreso',
        categoria: 'Auditoría SIMO',
        concepto: 'Diagnóstico inicial perfil OPEC y carga SIMO',
        cliente: studentName,
        monto: 120000,
        estado: 'pagado',
        fecha: new Date().toISOString().slice(0, 10),
      },
      {
        id: 'acc-init-2',
        tipo: 'ingreso',
        categoria: 'Plan Simulacros',
        concepto: 'Acceso Centro de Entrenamiento (64 simulacros)',
        cliente: studentName,
        monto: 95000,
        estado: 'pendiente',
        fecha: new Date().toISOString().slice(0, 10),
      },
    ],
    pagos: [
      {
        id: 'pay-init-1',
        referencia: 'MP-TA-2026A1',
        usuarioId: studentUid,
        usuarioNombre: studentName,
        usuarioEmail: firstStudent?.email || '',
        productoId: 'pack-simulacros-64',
        productoNombre: 'Acceso Total 64 Simulacros CNSC + 6 Cursos',
        categoria: 'Entrenamiento',
        cantidad: 1,
        monto: 95000,
        moneda: 'COP',
        pasarela: 'mercadopago',
        metodo: 'pse',
        estado: 'aprobado',
        mpPreferenceId: 'pref-local-001',
        mpPaymentId: '9842100412',
        notas: 'Acceso activado automáticamente',
        fecha: new Date().toISOString().slice(0, 10),
        creadoEn: new Date().toISOString(),
      },
      {
        id: 'pay-init-2',
        referencia: 'MP-TA-2026B2',
        usuarioId: studentUid,
        usuarioNombre: studentName,
        usuarioEmail: firstStudent?.email || '',
        productoId: 'auditoria-simo-vrm',
        productoNombre: 'Blindaje y Optimización Hoja de Vida SIMO',
        categoria: 'SIMO / VRM',
        cantidad: 1,
        monto: 120000,
        moneda: 'COP',
        pasarela: 'mercadopago',
        metodo: 'mercadopago_checkout',
        estado: 'pendiente',
        mpPreferenceId: 'pref-local-002',
        mpPaymentId: '',
        notas: 'Pendiente confirmación de pago',
        fecha: new Date().toISOString().slice(0, 10),
        creadoEn: new Date().toISOString(),
      },
    ],
    noticias: [],
    habitos: {},
    comunidadPerfiles: [
      {
        uid: 'peer-laura-cvc',
        alias: 'Laura M. · CVC',
        ciudad: 'Cali',
        metaConvocatoria: 'CVC Asistencial Cód. 4178',
        nivelEtiqueta: 'Nivel Asistencial',
        bio: 'Bachiller sin experiencia preparándome con simulacros de 7 min y el pódcast Hablemos de Mérito.',
        rachaDias: 12,
        evaluaciones: 9,
        visible: true,
        activoEn: new Date().toISOString(),
      },
      {
        uid: 'peer-andres-dian',
        alias: 'Andrés R. · DIAN',
        ciudad: 'Bogotá',
        metaConvocatoria: 'DIAN — Gestión Tributaria',
        nivelEtiqueta: 'Profesional',
        bio: 'En el Día 14 del Plan Entrenador DIAN 21 días. ¡Abierto a retos de Ley 909!',
        rachaDias: 18,
        evaluaciones: 14,
        visible: true,
        activoEn: new Date().toISOString(),
      },
      {
        uid: 'peer-camila-ese',
        alias: 'Camila V. · Salud ESE',
        ciudad: 'Medellín',
        metaConvocatoria: 'ESE Hospitales · Técnico',
        nivelEtiqueta: 'Técnico / Tecnólogo',
        bio: 'Reforzando SGSSS y carga SIMO para sumar +10 pts en Valoración de Antecedentes.',
        rachaDias: 8,
        evaluaciones: 6,
        visible: true,
        activoEn: new Date().toISOString(),
      },
    ],
    comunidadConexiones: [],
    comunidadPublicaciones: [
      {
        id: 'post-init-1',
        usuarioId: 'peer-laura-cvc',
        alias: 'Laura M. · CVC',
        categoria: 'racha',
        contenido: '¡12 días seguidos practicando! Hoy subí a 83 % en Gestión Documental y escuché el pódcast camino a casa.',
        aplausos: 7,
        creadoEn: new Date(Date.now() - 3600 * 1000 * 3).toISOString(),
      },
      {
        id: 'post-init-2',
        usuarioId: 'peer-andres-dian',
        alias: 'Andrés R. · DIAN',
        categoria: 'logro',
        contenido: 'Completé mi auditoría de funciones SIMO y 20 preguntas de Ley 909 en 18 minutos. ¡Vamos por lista de elegibles!',
        aplausos: 11,
        creadoEn: new Date(Date.now() - 3600 * 1000 * 8).toISOString(),
      },
    ],
    boveda: [],
  };
}

function readLocalState() {
  if (!fs.existsSync(LOCAL_STATE_FILE)) {
    const init = defaultState();
    fs.mkdirSync(LOCAL_DEV_DIR, { recursive: true });
    fs.writeFileSync(LOCAL_STATE_FILE, JSON.stringify(init, null, 2), 'utf8');
    return init;
  }
  try {
    return JSON.parse(fs.readFileSync(LOCAL_STATE_FILE, 'utf8'));
  } catch {
    return defaultState();
  }
}

function writeLocalState(state) {
  fs.mkdirSync(LOCAL_DEV_DIR, { recursive: true });
  fs.writeFileSync(LOCAL_STATE_FILE, JSON.stringify(state, null, 2), 'utf8');
}

function sanitizeUser(u) {
  if (!u) return null;
  const { passwordHash, passwordSalt, ...pub } = u;
  void passwordHash;
  void passwordSalt;
  return pub;
}

function verifyPassword(password, saltHex, expectedHashHex) {
  if (!password || !saltHex || !expectedHashHex) return false;
  try {
    const derived = crypto.scryptSync(String(password), Buffer.from(saltHex, 'hex'), 64);
    const expected = Buffer.from(expectedHashHex, 'hex');
    if (derived.length !== expected.length) return false;
    return crypto.timingSafeEqual(derived, expected);
  } catch {
    return false;
  }
}

function sendJson(res, status, payload) {
  const raw = Buffer.from(JSON.stringify(payload), 'utf8');
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Content-Length': raw.length,
    'Cache-Control': 'no-store',
    'X-Content-Type-Options': 'nosniff',
  });
  res.end(raw);
}

function readJsonBody(req, maxBytes = 256 * 1024) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let total = 0;
    req.on('data', (chunk) => {
      total += chunk.length;
      if (total > maxBytes) {
        reject(new Error('Payload demasiado grande'));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on('end', () => {
      try {
        const text = Buffer.concat(chunks).toString('utf8');
        resolve(text ? JSON.parse(text) : {});
      } catch {
        reject(new Error('JSON inválido'));
      }
    });
    req.on('error', reject);
  });
}

function getAuthUser(req) {
  const header = String(req.headers.authorization || '');
  if (!header.startsWith('Bearer ')) return null;
  const token = header.slice('Bearer '.length).trim();
  const uid = sessions.get(token);
  if (!uid) return null;
  const user = readLocalUsers().find((u) => u.uid === uid);
  return user ? { token, user } : null;
}

function safeJoin(baseDir, rawRelPath) {
  const cleanRel = rawRelPath.replace(/^\/+/, '');
  const resolved = path.resolve(baseDir, cleanRel);
  if (resolved !== baseDir && !resolved.startsWith(`${baseDir}${path.sep}`)) {
    return null;
  }
  return resolved;
}

function streamFile(req, res, filePath, extraHeaders = {}) {
  let stat;
  try {
    stat = fs.statSync(filePath);
    if (!stat.isFile()) return false;
  } catch {
    return false;
  }
  const ext = path.extname(filePath).toLowerCase();
  res.writeHead(200, {
    'Content-Type': MIME[ext] || 'application/octet-stream',
    'Content-Length': stat.size,
    'Cache-Control': 'no-store',
    'X-Content-Type-Options': 'nosniff',
    ...extraHeaders,
  });
  if (req.method === 'HEAD') {
    res.end();
    return true;
  }
  fs.createReadStream(filePath).pipe(res);
  return true;
}

async function handleLocalApi(req, res, pathname) {
  if (!hasLocalAuth()) {
    return sendJson(res, 503, { error: 'Autenticación local no inicializada.' });
  }

  // Login público con verificación scrypt
  if (pathname === '/api/local/login' && req.method === 'POST') {
    let body;
    try {
      body = await readJsonBody(req);
    } catch (e) {
      return sendJson(res, 400, { error: e.message });
    }
    const idRaw = String(body.identifier || body.email || '').trim().toLowerCase();
    const pass = String(body.password || '');
    const users = readLocalUsers();
    const found = users.find(
      (u) => String(u.email || '').toLowerCase() === idRaw || String(u.username || '').toLowerCase() === idRaw
    );
    if (!found || !verifyPassword(pass, found.passwordSalt, found.passwordHash)) {
      return sendJson(res, 401, { error: 'Usuario/correo o contraseña incorrectos.' });
    }
    const token = crypto.randomBytes(32).toString('hex');
    sessions.set(token, found.uid);
    return sendJson(res, 200, { token, profile: sanitizeUser(found) });
  }

  // Logout atómico (revoca token en servidor)
  if (pathname === '/api/local/logout' && req.method === 'POST') {
    const header = String(req.headers.authorization || '');
    if (header.startsWith('Bearer ')) {
      sessions.delete(header.slice('Bearer '.length).trim());
    }
    return sendJson(res, 200, { ok: true });
  }

  // Rutas protegidas por token Bearer
  const auth = getAuthUser(req);
  if (!auth) {
    return sendJson(res, 401, { error: 'Sesión no válida o expirada.' });
  }
  const { user } = auth;
  const isAdmin = user.rol === 'root' || user.rol === 'admin';

  if (pathname === '/api/local/me' && req.method === 'GET') {
    return sendJson(res, 200, { profile: sanitizeUser(user) });
  }

  if (pathname === '/api/local/profile' && req.method === 'PATCH') {
    const body = await readJsonBody(req);
    const users = readLocalUsers();
    const idx = users.findIndex((u) => u.uid === user.uid);
    if (idx < 0) return sendJson(res, 404, { error: 'Perfil no encontrado.' });
    const allowedPatch = {
      nombre: String(body.nombre ?? users[idx].nombre ?? '').trim().slice(0, 120),
      ciudad: String(body.ciudad ?? users[idx].ciudad ?? '').trim().slice(0, 80),
      cargo: String(body.cargo ?? users[idx].cargo ?? '').trim().slice(0, 120),
      expAnios: Math.max(0, Math.min(70, Number.parseInt(body.expAnios, 10) || 0)),
      intereses: String(body.intereses ?? users[idx].intereses ?? '').trim().slice(0, 300),
      nivelEstudios: Math.max(0, Math.min(3, Number.parseInt(body.nivelEstudios, 10) || 0)),
      autoevaluacion: Array.isArray(body.autoevaluacion)
        ? body.autoevaluacion.slice(0, 3).map((v) => Math.max(1, Math.min(5, Number(v) || 3)))
        : users[idx].autoevaluacion || [3, 3, 3],
      visibleEnRed: body.visibleEnRed !== undefined ? Boolean(body.visibleEnRed) : users[idx].visibleEnRed ?? true,
      bioSocial: String(body.bioSocial ?? users[idx].bioSocial ?? '').trim().slice(0, 200),
      metaConvocatoria: String(body.metaConvocatoria ?? users[idx].metaConvocatoria ?? '').trim().slice(0, 100),
    };
    if (body.preferenciasWidget && typeof body.preferenciasWidget === 'object' && !Array.isArray(body.preferenciasWidget)) {
      const entries = Object.entries(body.preferenciasWidget).slice(0, 10);
      allowedPatch.preferenciasWidget = Object.fromEntries(entries);
    }
    users[idx] = { ...users[idx], ...allowedPatch };
    writeLocalUsers(users);
    return sendJson(res, 200, { profile: sanitizeUser(users[idx]) });
  }

  // Tareas
  if (pathname === '/api/local/tasks' && req.method === 'GET') {
    const st = readLocalState();
    return sendJson(res, 200, { items: st.tareas?.[user.uid] || [] });
  }
  if (pathname === '/api/local/tasks' && req.method === 'POST') {
    const body = await readJsonBody(req);
    const st = readLocalState();
    st.tareas = st.tareas || {};
    st.tareas[user.uid] = st.tareas[user.uid] || [];
    const item = {
      id: `t-${Date.now()}`,
      titulo: String(body.titulo || '').trim().slice(0, 200),
      completada: false,
      prioridad: body.prioridad || 'media',
    };
    st.tareas[user.uid].unshift(item);
    writeLocalState(st);
    return sendJson(res, 200, { item });
  }
  if (pathname.startsWith('/api/local/tasks/') && (req.method === 'PATCH' || req.method === 'DELETE')) {
    const taskId = decodeURIComponent(pathname.slice('/api/local/tasks/'.length));
    const st = readLocalState();
    const list = st.tareas?.[user.uid] || [];
    if (req.method === 'DELETE') {
      st.tareas[user.uid] = list.filter((t) => t.id !== taskId);
    } else {
      const body = await readJsonBody(req);
      const found = list.find((t) => t.id === taskId);
      if (found) found.completada = Boolean(body.completada);
    }
    writeLocalState(st);
    return sendJson(res, 200, { ok: true });
  }

  // Bienestar integral
  if (pathname === '/api/local/wellness' && req.method === 'GET') {
    const st = readLocalState();
    return sendJson(res, 200, { items: st.bienestar?.[user.uid] || [] });
  }
  if (pathname === '/api/local/wellness' && req.method === 'POST') {
    const body = await readJsonBody(req);
    const st = readLocalState();
    st.bienestar = st.bienestar || {};
    st.bienestar[user.uid] = st.bienestar[user.uid] || [];
    const item = {
      id: `w-${Date.now()}`,
      estadoEmocional: String(body.estadoEmocional || 'sereno'),
      energia: Math.max(1, Math.min(5, Number(body.energia) || 4)),
      pausaMotriz: Boolean(body.pausaMotriz),
      nota: String(body.nota || '').trim().slice(0, 400),
      creadoEn: new Date().toISOString(),
    };
    st.bienestar[user.uid].unshift(item);
    writeLocalState(st);
    return sendJson(res, 200, { item });
  }

  // Preguntas base, Resultados y Citas
  if (pathname === '/api/local/questions' && req.method === 'GET') {
    return sendJson(res, 200, { items: BASE_QUESTIONS });
  }
  if (pathname === '/api/local/results' && req.method === 'GET') {
    const st = readLocalState();
    const all = st.resultados || [];
    return sendJson(res, 200, { items: isAdmin ? all : all.filter((r) => r.usuarioId === user.uid) });
  }
  if (pathname === '/api/local/appointments' && req.method === 'GET') {
    const st = readLocalState();
    const all = st.citas || [];
    return sendJson(res, 200, { items: isAdmin ? all : all.filter((c) => c.usuarioId === user.uid) });
  }
  if (pathname === '/api/local/appointments' && req.method === 'POST') {
    const body = await readJsonBody(req);
    const st = readLocalState();
    st.citas = st.citas || [];
    const item = {
      id: `c-${Date.now()}`,
      usuarioId: user.uid,
      usuarioNombre: user.nombre || user.username,
      tipo: String(body.tipo || 'Asesoría').slice(0, 80),
      inicio: String(body.inicio || ''),
      estado: 'programada',
      notas: String(body.notas || '').slice(0, 400),
    };
    st.citas.push(item);
    writeLocalState(st);
    return sendJson(res, 200, { item });
  }
  if (pathname.startsWith('/api/local/appointments/') && req.method === 'PATCH') {
    const citaId = decodeURIComponent(pathname.slice('/api/local/appointments/'.length));
    const st = readLocalState();
    const found = (st.citas || []).find((c) => c.id === citaId && (isAdmin || c.usuarioId === user.uid));
    if (found) found.estado = 'cancelada';
    writeLocalState(st);
    return sendJson(res, 200, { ok: true });
  }

  // Endpoints exclusivos Admin / Root (Usuarios, Contabilidad, Bóveda Cifrada)
  if (pathname === '/api/local/users' && req.method === 'GET') {
    if (!isAdmin) return sendJson(res, 403, { error: 'Acceso restringido a administración.' });
    const list = readLocalUsers()
      .filter((u) => user.rol === 'root' || u.rol !== 'root')
      .map(sanitizeUser);
    return sendJson(res, 200, { items: list });
  }

  if (pathname === '/api/local/accounting' && req.method === 'GET') {
    if (!isAdmin) return sendJson(res, 403, { error: 'Acceso restringido a administración.' });
    return sendJson(res, 200, { items: readLocalState().contabilidad || [] });
  }
  if (pathname === '/api/local/accounting' && req.method === 'POST') {
    if (!isAdmin) return sendJson(res, 403, { error: 'Acceso restringido a administración.' });
    const body = await readJsonBody(req);
    const st = readLocalState();
    st.contabilidad = st.contabilidad || [];
    const item = {
      id: `acc-${Date.now()}`,
      tipo: body.tipo === 'egreso' ? 'egreso' : 'ingreso',
      categoria: String(body.categoria || 'General').slice(0, 60),
      concepto: String(body.concepto || '').trim().slice(0, 180),
      cliente: String(body.cliente || '').trim().slice(0, 120),
      monto: Math.max(0, Number(body.monto) || 0),
      estado: body.estado === 'pendiente' ? 'pendiente' : 'pagado',
      fecha: String(body.fecha || new Date().toISOString().slice(0, 10)).slice(0, 32),
    };
    st.contabilidad.unshift(item);
    writeLocalState(st);
    return sendJson(res, 200, { item });
  }
  if (pathname.startsWith('/api/local/accounting/') && req.method === 'PATCH') {
    if (!isAdmin) return sendJson(res, 403, { error: 'Acceso restringido a administración.' });
    const id = decodeURIComponent(pathname.slice('/api/local/accounting/'.length));
    const body = await readJsonBody(req);
    const st = readLocalState();
    const found = (st.contabilidad || []).find((m) => m.id === id);
    if (found) found.estado = body.estado === 'pendiente' ? 'pendiente' : 'pagado';
    writeLocalState(st);
    return sendJson(res, 200, { ok: true });
  }

  if (pathname === '/api/local/vault' && req.method === 'GET') {
    if (!isAdmin) return sendJson(res, 403, { error: 'Acceso restringido a administración.' });
    return sendJson(res, 200, { items: readLocalState().boveda || [] });
  }
  if (pathname === '/api/local/vault' && req.method === 'POST') {
    if (!isAdmin) return sendJson(res, 403, { error: 'Acceso restringido a administración.' });
    const body = await readJsonBody(req);
    if ('password' in body || 'contrasena' in body || 'clave' in body) {
      return sendJson(res, 400, { error: 'CISO Zero-Knowledge: prohibido enviar contraseñas en texto plano.' });
    }
    const st = readLocalState();
    st.boveda = st.boveda || [];
    const item = {
      id: `v-${Date.now()}`,
      sitio: String(body.sitio || '').slice(0, 100),
      url: String(body.url || '').slice(0, 300),
      usuario: String(body.usuario || '').slice(0, 140),
      categoria: String(body.categoria || 'otro').slice(0, 32),
      cifrado: String(body.cifrado || '').slice(0, 2048),
      iv: String(body.iv || '').slice(0, 64),
      salt: String(body.salt || '').slice(0, 64),
      algoritmo: 'AES-GCM-256-PBKDF2',
      rotacionDias: Number(body.rotacionDias) || 90,
      notas: String(body.notas || '').slice(0, 300),
      creadoEn: new Date().toISOString(),
    };
    st.boveda.unshift(item);
    writeLocalState(st);
    return sendJson(res, 200, { item });
  }
  if (pathname.startsWith('/api/local/vault/') && req.method === 'DELETE') {
    if (!isAdmin) return sendJson(res, 403, { error: 'Acceso restringido a administración.' });
    const id = decodeURIComponent(pathname.slice('/api/local/vault/'.length));
    const st = readLocalState();
    st.boveda = (st.boveda || []).filter((v) => v.id !== id);
    writeLocalState(st);
    return sendJson(res, 200, { ok: true });
  }

  // Registros de Pago y Mercado Pago (Zero-Trust local)
  if (pathname === '/api/local/payments' && req.method === 'GET') {
    const st = readLocalState();
    const all = st.pagos || [];
    return sendJson(res, 200, { items: isAdmin ? all : all.filter((p) => p.usuarioId === user.uid) });
  }
  if ((pathname === '/api/local/payments' || pathname === '/api/pagos/mercadopago/preferencia') && req.method === 'POST') {
    const body = await readJsonBody(req);
    const valid = validatePaymentOrderPayload(body);
    if (!valid.ok) return sendJson(res, 400, { error: valid.error });
    const st = readLocalState();
    st.pagos = st.pagos || [];
    const order = valid.order;
    const referencia = `MP-TA-${Date.now().toString(36).toUpperCase()}-${crypto.randomBytes(2).toString('hex').toUpperCase()}`;
    const nextEstado = isAdmin && isValidPaymentStatus(body.estado) ? body.estado : 'pendiente';
    const item = {
      id: `pay-${Date.now()}`,
      referencia,
      usuarioId: isAdmin && body.usuarioId ? String(body.usuarioId).slice(0, 128) : user.uid,
      usuarioNombre: String((isAdmin && body.usuarioNombre) || user.nombre || user.username).slice(0, 120),
      usuarioEmail: String((isAdmin && body.usuarioEmail) || user.email || '').slice(0, 160),
      ...order,
      estado: nextEstado,
      mpPreferenceId: `pref-local-${Date.now().toString(36)}`,
      mpPaymentId: isAdmin ? String(body.mpPaymentId || '').slice(0, 120) : '',
      fecha: new Date().toISOString().slice(0, 10),
      creadoEn: new Date().toISOString(),
    };
    st.pagos.unshift(item);
    if (nextEstado === 'aprobado') {
      st.contabilidad = st.contabilidad || [];
      st.contabilidad.unshift({
        id: `acc-${Date.now()}`,
        tipo: 'ingreso',
        categoria: item.categoria,
        concepto: `${item.productoNombre} (${item.referencia})`,
        cliente: item.usuarioNombre,
        monto: item.monto,
        estado: 'pagado',
        fecha: item.fecha,
      });
    }
    writeLocalState(st);
    return sendJson(res, 200, { item, id: item.id, referencia, estado: nextEstado, initPoint: null, checkoutLive: false });
  }
  if (pathname.startsWith('/api/local/payments/') && req.method === 'PATCH') {
    if (!isAdmin) return sendJson(res, 403, { error: 'Solo administración puede actualizar estados de pago.' });
    const id = decodeURIComponent(pathname.slice('/api/local/payments/'.length));
    const body = await readJsonBody(req);
    if (!isValidPaymentStatus(body.estado)) return sendJson(res, 400, { error: 'Estado de pago inválido.' });
    const st = readLocalState();
    const found = (st.pagos || []).find((p) => p.id === id);
    if (!found) return sendJson(res, 404, { error: 'Registro de pago no encontrado.' });
    const prevEstado = found.estado;
    found.estado = body.estado;
    if (body.mpPaymentId !== undefined) found.mpPaymentId = String(body.mpPaymentId).slice(0, 120);
    if (prevEstado !== 'aprobado' && body.estado === 'aprobado') {
      st.contabilidad = st.contabilidad || [];
      st.contabilidad.unshift({
        id: `acc-${Date.now()}`,
        tipo: 'ingreso',
        categoria: found.categoria || 'Tienda',
        concepto: `${found.productoNombre} (${found.referencia})`,
        cliente: found.usuarioNombre || 'Cliente',
        monto: Number(found.monto) || 0,
        estado: 'pagado',
        fecha: new Date().toISOString().slice(0, 10),
      });
    }
    writeLocalState(st);
    return sendJson(res, 200, { ok: true, item: found });
  }

  // Noticias CNSC locales
  if (pathname === '/api/local/news' && req.method === 'GET') {
    return sendJson(res, 200, { items: readLocalState().noticias || [] });
  }
  if (pathname === '/api/local/news' && req.method === 'POST') {
    if (!isAdmin) return sendJson(res, 403, { error: 'Solo administración puede publicar noticias.' });
    const body = await readJsonBody(req);
    const titulo = String(body.titulo || '').trim().slice(0, 200);
    const fuente = String(body.fuente || 'CNSC').trim().slice(0, 80);
    const url = String(body.url || '').trim().slice(0, 1000);
    if (titulo.length < 3 || !/^https:\/\/[^\s]+$/.test(url)) {
      return sendJson(res, 400, { error: 'Título (>=3) y URL https:// válidos requeridos.' });
    }
    const st = readLocalState();
    st.noticias = st.noticias || [];
    const item = {
      id: `n-${Date.now()}`,
      titulo,
      fuente,
      url,
      resumen: String(body.resumen || '').slice(0, 500),
      entidad: String(body.entidad || fuente || 'CNSC').trim().slice(0, 120),
      nivelMinimo: Math.max(0, Math.min(3, Number.parseInt(body.nivelMinimo, 10) || 0)),
      expMinima: Math.max(0, Math.min(20, Number.parseInt(body.expMinima, 10) || 0)),
      etiquetas: String(body.etiquetas || '').trim().slice(0, 200),
      vacantes: Math.max(0, Math.min(100000, Number.parseInt(body.vacantes, 10) || 0)),
      cierreInscripcion: String(body.cierreInscripcion || '').trim().slice(0, 32),
      activa: true,
      creadoEn: new Date().toISOString(),
    };
    st.noticias.unshift(item);
    writeLocalState(st);
    return sendJson(res, 200, { item });
  }

  // Hábitos y Programador de Alertas estilo Duolingo
  if (pathname === '/api/local/habits' && req.method === 'GET') {
    const st = readLocalState();
    const cur = st.habitos?.[user.uid] || null;
    return sendJson(res, 200, { item: cur });
  }
  if (pathname === '/api/local/habits' && req.method === 'PUT') {
    const body = await readJsonBody(req);
    const st = readLocalState();
    st.habitos = st.habitos || {};
    st.habitos[user.uid] = {
      activo: Boolean(body.activo ?? true),
      horaRecordatorio: /^([01]\d|2[0-3]):[0-5]\d$/.test(String(body.horaRecordatorio || '')) ? body.horaRecordatorio : '08:00',
      diasSemana: String(body.diasSemana || 'L,M,X,J,V,S').slice(0, 21),
      intensidad: ['suave', 'constante', 'intensivo'].includes(body.intensidad) ? body.intensidad : 'constante',
      canalNoticias: Boolean(body.canalNoticias ?? true),
      canalMotivacion: Boolean(body.canalMotivacion ?? true),
      canalPodcast: Boolean(body.canalPodcast ?? true),
      canalMensualidad: Boolean(body.canalMensualidad ?? true),
      rachaDias: Math.max(0, Math.min(3650, Number.parseInt(body.rachaDias, 10) || 0)),
      xpMerito: Math.max(0, Math.min(1000000, Number.parseInt(body.xpMerito, 10) || 0)),
      metaDiariaMin: Math.max(5, Math.min(120, Number.parseInt(body.metaDiariaMin, 10) || 15)),
      ultimoCheckin: String(body.ultimoCheckin || '').slice(0, 32),
      notificacionesLeidas: String(body.notificacionesLeidas || '').slice(0, 800),
      actualizadoEn: new Date().toISOString(),
    };
    writeLocalState(st);
    return sendJson(res, 200, { item: st.habitos[user.uid] });
  }

  // Mini Red Social (Cero PII privada: solo perfiles públicos opt-in, conexiones y muro)
  if (pathname === '/api/local/social/profiles' && req.method === 'GET') {
    const st = readLocalState();
    const list = (st.comunidadPerfiles || []).filter((p) => p.visible || p.uid === user.uid || isAdmin);
    return sendJson(res, 200, { items: list });
  }
  if (pathname === '/api/local/social/profile' && req.method === 'PUT') {
    const body = await readJsonBody(req);
    const st = readLocalState();
    st.comunidadPerfiles = st.comunidadPerfiles || [];
    const card = {
      uid: user.uid,
      alias: String(body.alias || user.nombre || 'Aspirante').trim().slice(0, 60),
      ciudad: String(body.ciudad || user.ciudad || '').trim().slice(0, 60),
      metaConvocatoria: String(body.metaConvocatoria || user.metaConvocatoria || user.intereses || 'CNSC General').trim().slice(0, 100),
      nivelEtiqueta: String(body.nivelEtiqueta || 'Aspirante CNSC').trim().slice(0, 40),
      bio: String(body.bio || '').trim().slice(0, 200),
      rachaDias: Math.max(0, Math.min(3650, Number.parseInt(body.rachaDias, 10) || 0)),
      evaluaciones: Math.max(0, Math.min(10000, Number.parseInt(body.evaluaciones, 10) || 0)),
      visible: Boolean(body.visible ?? true),
      activoEn: new Date().toISOString(),
    };
    const idx = st.comunidadPerfiles.findIndex((p) => p.uid === user.uid);
    if (idx >= 0) st.comunidadPerfiles[idx] = card;
    else st.comunidadPerfiles.unshift(card);
    writeLocalState(st);
    return sendJson(res, 200, { item: card });
  }
  if (pathname === '/api/local/social/connections' && req.method === 'GET') {
    const st = readLocalState();
    const all = st.comunidadConexiones || [];
    const items = isAdmin ? all : all.filter((c) => c.deUid === user.uid || c.paraUid === user.uid);
    return sendJson(res, 200, { items });
  }
  if (pathname === '/api/local/social/connections' && req.method === 'POST') {
    const body = await readJsonBody(req);
    const paraUid = String(body.paraUid || '').trim().slice(0, 128);
    if (!paraUid || paraUid === user.uid) return sendJson(res, 400, { error: 'Destino de conexión inválido.' });
    const tipo = ['conexion', 'animo', 'reto_7min'].includes(body.tipo) ? body.tipo : 'conexion';
    const st = readLocalState();
    st.comunidadConexiones = st.comunidadConexiones || [];
    const item = {
      id: `conn-${Date.now()}-${Math.floor(Math.random() * 999)}`,
      deUid: user.uid,
      deAlias: String(body.deAlias || user.nombre || 'Aspirante').trim().slice(0, 60),
      paraUid,
      paraAlias: String(body.paraAlias || 'Compañero').trim().slice(0, 60),
      tipo,
      estado: tipo === 'conexion' ? 'pendiente' : 'enviado',
      mensaje: String(body.mensaje || '').trim().slice(0, 180),
      creadoEn: new Date().toISOString(),
      actualizadoEn: new Date().toISOString(),
    };
    st.comunidadConexiones.unshift(item);
    writeLocalState(st);
    return sendJson(res, 200, { item });
  }
  if (pathname.startsWith('/api/local/social/connections/') && req.method === 'PATCH') {
    const id = decodeURIComponent(pathname.slice('/api/local/social/connections/'.length));
    const st = readLocalState();
    const found = (st.comunidadConexiones || []).find((c) => c.id === id);
    if (!found) return sendJson(res, 404, { error: 'Conexión no encontrada.' });
    if (found.paraUid !== user.uid && !isAdmin) return sendJson(res, 403, { error: 'Solo el destinatario puede aceptar.' });
    found.estado = 'aceptada';
    found.actualizadoEn = new Date().toISOString();
    writeLocalState(st);
    return sendJson(res, 200, { item: found });
  }
  if (pathname === '/api/local/social/posts' && req.method === 'GET') {
    return sendJson(res, 200, { items: readLocalState().comunidadPublicaciones || [] });
  }
  if (pathname === '/api/local/social/posts' && req.method === 'POST') {
    const body = await readJsonBody(req);
    const contenido = String(body.contenido || '').trim().slice(0, 280);
    if (contenido.length < 3) return sendJson(res, 400, { error: 'Escribe al menos 3 caracteres para compartir.' });
    const categoria = ['logro', 'racha', 'podcast', 'convocatoria', 'motivacion'].includes(body.categoria)
      ? body.categoria
      : 'logro';
    const st = readLocalState();
    st.comunidadPublicaciones = st.comunidadPublicaciones || [];
    const item = {
      id: `post-${Date.now()}`,
      usuarioId: user.uid,
      alias: String(body.alias || user.nombre || 'Aspirante').trim().slice(0, 60),
      categoria,
      contenido: scrubPII(contenido),
      aplausos: 0,
      creadoEn: new Date().toISOString(),
    };
    st.comunidadPublicaciones.unshift(item);
    writeLocalState(st);
    return sendJson(res, 200, { item });
  }
  if (pathname.startsWith('/api/local/social/posts/') && req.method === 'PATCH') {
    const id = decodeURIComponent(pathname.slice('/api/local/social/posts/'.length));
    const st = readLocalState();
    const found = (st.comunidadPublicaciones || []).find((p) => p.id === id);
    if (!found) return sendJson(res, 404, { error: 'Publicación no encontrada.' });
    found.aplausos = Math.min(100000, (Number(found.aplausos) || 0) + 1);
    writeLocalState(st);
    return sendJson(res, 200, { item: found });
  }
  if (pathname === '/api/local/advisor-evals' && req.method === 'GET') {
    const targetUid = String(urlObj.searchParams.get('uid') || user.uid).trim();
    if (!isAdmin && targetUid !== user.uid) return sendJson(res, 403, { error: 'Sin permiso para ver evaluaciones ajenas.' });
    const st = readLocalState();
    const items = (st.evaluacionesAsesor?.[targetUid] || []);
    return sendJson(res, 200, { items });
  }
  if (pathname === '/api/local/advisor-evals' && req.method === 'POST') {
    if (!isAdmin) return sendJson(res, 403, { error: 'Solo el asesor puede emitir evaluaciones.' });
    const body = await readJsonBody(req);
    const targetUid = String(body.usuarioId || '').trim().slice(0, 128);
    if (!targetUid) return sendJson(res, 400, { error: 'Falta usuarioId.' });
    const st = readLocalState();
    st.evaluacionesAsesor = st.evaluacionesAsesor || {};
    st.evaluacionesAsesor[targetUid] = st.evaluacionesAsesor[targetUid] || [];
    const item = {
      id: `eval-${Date.now()}-${Math.floor(Math.random() * 999)}`,
      ...body,
      usuarioId: targetUid,
      evaluadorUid: user.uid,
      evaluadorNombre: String(body.evaluadorNombre || user.nombre || 'Asesor TuAsesorCM').slice(0, 120),
      creadoEn: new Date().toISOString(),
      actualizadoEn: new Date().toISOString(),
    };
    st.evaluacionesAsesor[targetUid].unshift(item);
    writeLocalState(st);
    return sendJson(res, 200, { item });
  }
  if (pathname.startsWith('/api/local/advisor-evals/') && req.method === 'DELETE') {
    if (!isAdmin) return sendJson(res, 403, { error: 'Solo el asesor puede eliminar evaluaciones.' });
    const parts = pathname.slice('/api/local/advisor-evals/'.length).split('/');
    const targetUid = decodeURIComponent(parts[0] || '');
    const evalId = decodeURIComponent(parts[1] || '');
    const st = readLocalState();
    if (st.evaluacionesAsesor?.[targetUid]) {
      st.evaluacionesAsesor[targetUid] = st.evaluacionesAsesor[targetUid].filter((e) => e.id !== evalId);
      writeLocalState(st);
    }
    return sendJson(res, 200, { ok: true });
  }

  // APIs homólogas a Cloud Functions v2 (100 % Zero-Trust server-side)
  if (pathname === '/api/calificar' && req.method === 'POST') {
    if (!isAdmin && !user.puedePruebas) {
      return sendJson(res, 403, { error: 'Tu usuario aún no tiene permiso para presentar pruebas.' });
    }
    const body = await readJsonBody(req);
    const valid = validateQuizPayload(body);
    if (!valid.ok) return sendJson(res, 400, { error: valid.error });

    const st = readLocalState();
    st.resultados = st.resultados || [];

    if (valid.simulacroId) {
      const clavePath = safeJoin(SERVER_CLAVES_DIR, `${valid.simulacroId}.json`);
      if (!clavePath || !fs.existsSync(clavePath)) {
        return sendJson(res, 404, { error: 'Simulacro no encontrado en servidor.' });
      }
      const srv = JSON.parse(fs.readFileSync(clavePath, 'utf8'));
      const keysMap = new Map(Object.entries(srv.claves || {}));
      const scored = scoreDetailedQuizAnswers(valid.respuestas, keysMap);
      const saved = {
        id: `res-${Date.now()}`,
        usuarioId: user.uid,
        usuarioNombre: user.nombre || user.username,
        simulacroId: valid.simulacroId,
        simulacroTitulo: srv.titulo || valid.simulacroId,
        puntaje: scored.puntaje,
        total: scored.total,
        porcentaje: scored.porcentaje,
        creadoEn: new Date().toISOString(),
      };
      st.resultados.unshift(saved);
      writeLocalState(st);
      return sendJson(res, 200, {
        resultadoId: saved.id,
        simulacroId: saved.simulacroId,
        simulacroTitulo: saved.simulacroTitulo,
        ...scored,
      });
    }

    const scored = scoreQuizAnswers(valid.respuestas, BASE_KEYS);
    const saved = {
      id: `res-${Date.now()}`,
      usuarioId: user.uid,
      usuarioNombre: user.nombre || user.username,
      simulacroTitulo: 'Simulacro CNSC Base',
      ...scored,
      creadoEn: new Date().toISOString(),
    };
    st.resultados.unshift(saved);
    writeLocalState(st);
    return sendJson(res, 200, { resultadoId: saved.id, ...scored });
  }

  if (pathname === '/api/chatbot' && req.method === 'POST') {
    const body = await readJsonBody(req);
    const cleanMsg = scrubPII(String(body.mensaje || ''));
    const reply = answerDeterministicFAQ(cleanMsg);
    return sendJson(res, 200, {
      ...reply,
      disclaimer: 'Orientación verificada por Tú Asesor (servidor local). Confirma fechas en cnsc.gov.co.',
    });
  }

  if (pathname === '/api/admin/usuario' && req.method === 'POST') {
    if (!isAdmin) return sendJson(res, 403, { error: 'Acceso reservado a administración.' });
    const body = await readJsonBody(req);
    const targetUid = String(body.targetUid || '').trim();
    const users = readLocalUsers();
    const idx = users.findIndex((u) => u.uid === targetUid);
    if (idx < 0) return sendJson(res, 404, { error: 'Usuario objetivo no encontrado.' });
    const target = users[idx];
    const nextRol = body.rol !== undefined ? String(body.rol) : target.rol;
    const check = validateRoleChange(user.rol, target.rol, nextRol, targetUid === user.uid);
    if (!check.allowed) return sendJson(res, 403, { error: check.reason });
    if (body.rol !== undefined) target.rol = nextRol;
    if (body.puedePruebas !== undefined) target.puedePruebas = Boolean(body.puedePruebas);
    if (body.controlPagosActivo !== undefined) target.controlPagosActivo = Boolean(body.controlPagosActivo);
    if (body.planMensualidad !== undefined) target.planMensualidad = String(body.planMensualidad).slice(0, 30);
    if (body.montoMensualidad !== undefined) target.montoMensualidad = Math.max(0, Math.min(10000000, Number(body.montoMensualidad) || 0));
    if (body.estadoMensualidad !== undefined) target.estadoMensualidad = String(body.estadoMensualidad).slice(0, 30);
    if (body.proximoVencimiento !== undefined) target.proximoVencimiento = String(body.proximoVencimiento).slice(0, 32);
    if (body.accesoTienda !== undefined) target.accesoTienda = Boolean(body.accesoTienda);
    if (body.accesoComunidad !== undefined) target.accesoComunidad = Boolean(body.accesoComunidad);
    if (body.alertasHabitoActivas !== undefined) target.alertasHabitoActivas = Boolean(body.alertasHabitoActivas);
    if (body.notaSeguimiento !== undefined) target.notaSeguimiento = String(body.notaSeguimiento).trim().slice(0, 600);
    writeLocalUsers(users);
    return sendJson(res, 200, { ok: true, targetUid });
  }

  if (pathname === '/api/cuenta/eliminar' && req.method === 'POST') {
    const body = await readJsonBody(req);
    if (String(body.confirmar || '').trim().toUpperCase() !== 'ELIMINAR') {
      return sendJson(res, 400, { error: 'Confirmación explícita ELIMINAR requerida.' });
    }
    if (user.rol === 'root') {
      return sendJson(res, 403, { error: 'La cuenta root no puede autoeliminarse desde la app.' });
    }
    const users = readLocalUsers().filter((u) => u.uid !== user.uid);
    writeLocalUsers(users);
    const st = readLocalState();
    delete st.tareas?.[user.uid];
    delete st.bienestar?.[user.uid];
    st.citas = (st.citas || []).filter((c) => c.usuarioId !== user.uid);
    st.resultados = (st.resultados || []).filter((r) => r.usuarioId !== user.uid);
    writeLocalState(st);
    sessions.delete(auth.token);
    return sendJson(res, 200, { eliminado: true });
  }

  return sendJson(res, 404, { error: 'Endpoint local no encontrado.' });
}

const server = http.createServer(async (req, res) => {
  let pathname;
  try {
    const u = new URL(req.url || '/', `http://127.0.0.1:${PORT}`);
    pathname = decodeURIComponent(u.pathname);
  } catch {
    res.writeHead(400);
    res.end('Solicitud inválida');
    return;
  }

  // API local Zero-Trust (solo en 127.0.0.1)
  if (pathname.startsWith('/api/')) {
    try {
      await handleLocalApi(req, res, pathname);
    } catch (err) {
      sendJson(res, 500, { error: err instanceof Error ? err.message : 'Error interno local.' });
    }
    return;
  }

  if (req.method !== 'GET' && req.method !== 'HEAD') {
    res.writeHead(405, { 'Content-Type': 'application/json; charset=utf-8' });
    res.end(JSON.stringify({ error: 'Método no permitido en servidor estático local.' }));
    return;
  }

  // Sonda rápida para detectar biblioteca local de PDFs/ZIPs y auth local activa
  if (pathname === '/material-local/__health') {
    const ok = fs.existsSync(MATERIAL_DIR);
    return sendJson(res, 200, { available: ok, localAuth: hasLocalAuth() });
  }

  // Recursos documentales locales desde Material Concursos (CERO HTML con claves)
  if (pathname.startsWith('/material-local/')) {
    const rel = pathname.slice('/material-local/'.length);
    const target = safeJoin(MATERIAL_DIR, rel);
    const ext = target ? path.extname(target).toLowerCase() : '';
    if (!target || !ALLOWED_MATERIAL_EXTS.has(ext)) {
      res.writeHead(403, { 'Content-Type': 'text/plain; charset=utf-8' });
      res.end('Recurso no permitido o fuera de alcance.');
      return;
    }
    const headers = ext === '.zip' ? { 'Content-Disposition': `attachment; filename="${path.basename(target)}"` } : {};
    if (!streamFile(req, res, target, headers)) {
      res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
      res.end('Documento no encontrado.');
    }
    return;
  }

  // Archivos estáticos de la SPA en web/
  const relWeb = pathname === '/' ? 'index.html' : pathname.slice(1);
  const targetWeb = safeJoin(WEB_DIR, relWeb);
  if (targetWeb && streamFile(req, res, targetWeb)) {
    return;
  }

  // Fallback SPA solo para rutas sin extensión de archivo
  if (!path.extname(pathname)) {
    streamFile(req, res, path.join(WEB_DIR, 'index.html'));
    return;
  }

  res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
  res.end('No encontrado');
});

server.listen(PORT, '127.0.0.1', () => {
  console.log(`Tú Asesor dev server listo en http://127.0.0.1:${PORT}`);
  console.log(`  SPA web/         : ${WEB_DIR}`);
  console.log(`  Auth local       : ${hasLocalAuth() ? `Activa (${readLocalUsers().length} usuarios scrypt en .local-dev/users.json)` : 'Desactivada'}`);
  console.log(`  Material local   : ${fs.existsSync(MATERIAL_DIR) ? `${MATERIAL_DIR} (/material-local/)` : 'No encontrado'}`);
});
