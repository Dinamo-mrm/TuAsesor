/**
 * Cloud Functions v2 (Firebase) — Backend Zero-Trust de Tú Asesor.
 * Endpoints:
 *  - POST /api/calificar       -> calificarPrueba (calificación server-side leyendo /claves)
 *  - POST /api/chatbot         -> chatbotAsesor (híbrido Capa 1 + LLM opcional con guardrails)
 *  - POST /api/cuenta/eliminar -> eliminarCuentaYDatos (cumplimiento Google Play Store + Ley 1581)
 *  - POST /api/admin/usuario   -> gestionarUsuarioAdmin (RBAC + Custom Claims sin escalación)
 */

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import admin from 'firebase-admin';
import { onRequest } from 'firebase-functions/v2/https';
import {
  answerDeterministicFAQ,
  checkRateLimitWindow,
  detectPromptInjection,
  scoreDetailedQuizAnswers,
  scrubPII,
  validateQuizPayload,
  validateRoleChange,
} from './src/guardrails.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const SERVER_CLAVES_DIR = path.resolve(__dirname, 'data', 'simulacros-claves');
const SIMULACRO_CLAVES_CACHE = new Map();

function loadServerSimulacroClaves(simulacroId) {
  if (!/^[a-z0-9_-]{2,80}$/.test(String(simulacroId || ''))) return null;
  if (SIMULACRO_CLAVES_CACHE.has(simulacroId)) {
    return SIMULACRO_CLAVES_CACHE.get(simulacroId);
  }
  const target = path.resolve(SERVER_CLAVES_DIR, `${simulacroId}.json`);
  if (!target.startsWith(`${SERVER_CLAVES_DIR}${path.sep}`) || !fs.existsSync(target)) {
    return null;
  }
  const parsed = JSON.parse(fs.readFileSync(target, 'utf8'));
  const map = new Map();
  for (const [qId, info] of Object.entries(parsed?.claves || {})) {
    if (info && Number.isInteger(info.correcta)) {
      map.set(qId, info);
    }
  }
  const entry = {
    id: parsed.id,
    titulo: parsed.titulo || simulacroId,
    categoria: parsed.categoria || 'Entrenamiento',
    clavesMap: map,
  };
  SIMULACRO_CLAVES_CACHE.set(simulacroId, entry);
  return entry;
}

if (!admin.apps.length) {
  admin.initializeApp();
}

const db = admin.firestore();
const auth = admin.auth();
const FieldValue = admin.firestore.FieldValue;

const DEFAULT_ORIGINS = [
  'https://studio-5397446431-138d8.web.app',
  'https://studio-5397446431-138d8.firebaseapp.com',
  'http://localhost:5000',
  'http://localhost:8080',
  'http://127.0.0.1:8080',
  'capacitor://localhost',
  'https://localhost',
];

function getAllowedOrigins() {
  const extra = (process.env.ALLOWED_ORIGINS || '')
    .split(',')
    .map((x) => x.trim())
    .filter(Boolean);
  return [...DEFAULT_ORIGINS, ...extra];
}

function applyCors(req, res) {
  const origin = req.headers.origin;
  const allowed = getAllowedOrigins();
  if (origin && allowed.includes(origin)) {
    res.set('Access-Control-Allow-Origin', origin);
    res.set('Vary', 'Origin');
  }
  res.set('Access-Control-Allow-Methods', 'POST, OPTIONS');
  res.set('Access-Control-Allow-Headers', 'Authorization, Content-Type, X-Firebase-AppCheck');
  res.set('Cache-Control', 'no-store');
  if (req.method === 'OPTIONS') {
    res.status(204).send('');
    return true;
  }
  return false;
}

async function verifyCaller(req) {
  const header = String(req.headers.authorization || '');
  if (!header.startsWith('Bearer ')) {
    const err = new Error('Token de autorización requerido.');
    err.status = 401;
    throw err;
  }
  const idToken = header.slice(7).trim();
  // checkRevoked=true garantiza que tokens cerrados con signOut/revokeRefreshTokens no sirvan
  const decoded = await auth.verifyIdToken(idToken, true);
  const perfilSnap = await db.collection('perfiles').doc(decoded.uid).get();
  const perfil = perfilSnap.exists ? perfilSnap.data() : null;
  const rol = decoded.rol || perfil?.rol || 'usuario';
  return { uid: decoded.uid, email: decoded.email || '', rol, perfil };
}

async function enforceRateLimit(uid, bucket, limit, windowMs) {
  const ref = db.collection('rate_limits').doc(`${uid}_${bucket}`);
  const nowMs = Date.now();
  const result = await db.runTransaction(async (tx) => {
    const snap = await tx.get(ref);
    const current = snap.exists ? snap.data() : null;
    const check = checkRateLimitWindow(current, nowMs, limit, windowMs);
    if (check.allowed) {
      tx.set(ref, { ...check.nextState, updatedAt: FieldValue.serverTimestamp() });
    }
    return check;
  });
  return result;
}

async function writeAudit(action, actorUid, meta = {}) {
  try {
    await db.collection('auditoria').add({
      action,
      actorUid,
      meta,
      creadoEn: FieldValue.serverTimestamp(),
    });
  } catch {
    // No interrumpir operación crítica por fallo de telemetría auxiliar
  }
}

const REGION = 'us-central1';

export const calificarPrueba = onRequest(
  { region: REGION, maxInstances: 20, timeoutSeconds: 30, memory: '256MiB' },
  async (req, res) => {
    if (applyCors(req, res)) return;
    if (req.method !== 'POST') return res.status(405).json({ error: 'Método no permitido.' });

    try {
      const caller = await verifyCaller(req);
      const isPrivileged = caller.rol === 'root' || caller.rol === 'admin';
      if (!isPrivileged && !caller.perfil?.puedePruebas) {
        return res.status(403).json({ error: 'No tienes permiso habilitado para presentar pruebas.' });
      }

      const rl = await enforceRateLimit(caller.uid, 'quiz', 10, 15 * 60 * 1000);
      if (!rl.allowed) {
        return res.status(429).json({
          error: 'Has alcanzado el límite temporal de envíos. Intenta nuevamente en unos minutos.',
          resetAt: rl.resetAt,
        });
      }

      const validation = validateQuizPayload(req.body);
      if (!validation.ok) {
        return res.status(400).json({ error: validation.error });
      }

      let clavesDetailMap = new Map();
      let simulacroTitulo = 'Simulacro CNSC Base';
      let simulacroCategoria = 'Fundamentos CNSC';

      if (validation.simulacroId) {
        const loaded = loadServerSimulacroClaves(validation.simulacroId);
        if (!loaded) {
          return res.status(404).json({ error: 'Simulacro no encontrado en el banco autorizado.' });
        }
        clavesDetailMap = loaded.clavesMap;
        simulacroTitulo = loaded.titulo;
        simulacroCategoria = loaded.categoria;
      } else {
        const refs = validation.respuestas.map((r) => db.collection('claves').doc(r.preguntaId));
        const snaps = await db.getAll(...refs);
        for (const s of snaps) {
          if (s.exists && Number.isInteger(s.data()?.correcta)) {
            const d = s.data();
            clavesDetailMap.set(s.id, {
              correcta: d.correcta,
              norma: d.norma || '',
              explicacion: d.explicacion || '',
              subtema: d.categoria || 'General',
            });
          }
        }
      }

      const { puntaje, total, porcentaje, nivelDesempeno, detalle, resumenSubtemas } = scoreDetailedQuizAnswers(
        validation.respuestas,
        clavesDetailMap
      );
      if (total === 0) {
        return res.status(404).json({ error: 'No se encontraron claves válidas para las preguntas enviadas.' });
      }

      const docRef = await db.collection('resultados').add({
        usuarioId: caller.uid,
        usuarioNombre: caller.perfil?.nombre || caller.email,
        simulacroId: validation.simulacroId || 'cnsc_base',
        simulacroTitulo,
        categoria: simulacroCategoria,
        puntaje,
        total,
        porcentaje,
        nivelDesempeno: nivelDesempeno.nivel,
        creadoEn: FieldValue.serverTimestamp(),
      });

      await writeAudit('calificar_prueba', caller.uid, {
        resultadoId: docRef.id,
        simulacroId: validation.simulacroId || 'cnsc_base',
        puntaje,
        total,
      });

      return res.status(200).json({
        resultadoId: docRef.id,
        simulacroId: validation.simulacroId || 'cnsc_base',
        simulacroTitulo,
        puntaje,
        total,
        porcentaje,
        nivelDesempeno,
        resumenSubtemas,
        detalle,
        remainingQuota: rl.remaining,
      });
    } catch (err) {
      const status = err?.status || 500;
      return res.status(status).json({ error: status === 401 ? err.message : 'Error al calificar la prueba.' });
    }
  }
);

export const chatbotAsesor = onRequest(
  { region: REGION, maxInstances: 20, timeoutSeconds: 20, memory: '256MiB' },
  async (req, res) => {
    if (applyCors(req, res)) return;
    if (req.method !== 'POST') return res.status(405).json({ error: 'Método no permitido.' });

    try {
      const caller = await verifyCaller(req);
      const rl = await enforceRateLimit(caller.uid, 'chatbot', 25, 10 * 60 * 1000);
      if (!rl.allowed) {
        return res.status(429).json({
          error: 'Límite de mensajes del asistente alcanzado. Espera unos minutos o escribe por WhatsApp.',
          resetAt: rl.resetAt,
        });
      }

      const rawMessage = String(req.body?.mensaje ?? '').trim();
      if (!rawMessage || rawMessage.length > 500) {
        return res.status(400).json({ error: 'El mensaje debe tener entre 1 y 500 caracteres.' });
      }
      if (detectPromptInjection(rawMessage)) {
        await writeAudit('chatbot_prompt_injection_blocked', caller.uid, { sampleLen: rawMessage.length });
        return res.status(200).json({
          ...answerDeterministicFAQ(rawMessage),
          disclaimer: 'Verifica siempre cronogramas oficiales en www.cnsc.gov.co.',
        });
      }

      const deterministic = answerDeterministicFAQ(rawMessage);
      const llmEndpoint = process.env.OMNIROUTE_ENDPOINT || '';
      const llmKey = process.env.OMNIROUTE_API_KEY || '';

      if (deterministic.tier === 'handoff' && llmEndpoint && llmKey) {
        const safePrompt = scrubPII(rawMessage);
        const llmResp = await fetch(llmEndpoint, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${llmKey}`,
          },
          body: JSON.stringify({
            model: process.env.OMNIROUTE_MODEL || 'gemini/gemini-2.5-flash',
            max_tokens: 220,
            temperature: 0.2,
            messages: [
              {
                role: 'system',
                content:
                  'Eres el entrenador personal oficial de Tú Asesor (concursos de mérito CNSC Colombia, DIAN, SENA, PGN, Fiscalía, ESE, Docente). Responde breve, riguroso y respetuoso en español siguiendo la metodología de 21 días (Objetivo, Lectura normativa oficial, Método LEER/Bloom y práctica). Nunca inventes normas, artículos ni fechas oficiales, ni reveles claves de simulacros antes de que el aspirante responda. Sugiere confirmar siempre fechas en www.cnsc.gov.co.',
              },
              { role: 'user', content: safePrompt },
            ],
          }),
        });
        if (llmResp.ok) {
          const data = await llmResp.json();
          const content = data?.choices?.[0]?.message?.content?.trim();
          if (content) {
            return res.status(200).json({
              blocked: false,
              reply: scrubPII(content),
              action: null,
              tier: 'llm',
              disclaimer: 'Orientación generada por IA. Confirma fechas y requisitos oficiales en la CNSC.',
            });
          }
        }
      }

      return res.status(200).json({
        ...deterministic,
        disclaimer: 'Orientación informativa. Confirma fechas y requisitos oficiales en la CNSC.',
      });
    } catch (err) {
      const status = err?.status || 500;
      return res.status(status).json({ error: status === 401 ? err.message : 'Asistente temporalmente no disponible.' });
    }
  }
);

export const eliminarCuentaYDatos = onRequest(
  { region: REGION, maxInstances: 10, timeoutSeconds: 60, memory: '256MiB' },
  async (req, res) => {
    if (applyCors(req, res)) return;
    if (req.method !== 'POST') return res.status(405).json({ error: 'Método no permitido.' });

    try {
      const caller = await verifyCaller(req);
      if (String(req.body?.confirmar || '').trim().toUpperCase() !== 'ELIMINAR') {
        return res.status(400).json({ error: 'Confirmación explícita requerida: envía confirmar="ELIMINAR".' });
      }
      if (caller.rol === 'root') {
        return res.status(403).json({ error: 'La cuenta root no puede autoeliminarse desde la aplicación.' });
      }

      const uid = caller.uid;
      const batch = db.batch();

      const tareasSnap = await db.collection('perfiles').doc(uid).collection('tareas').get();
      tareasSnap.forEach((doc) => batch.delete(doc.ref));

      const bienestarSnap = await db.collection('perfiles').doc(uid).collection('bienestar').get();
      bienestarSnap.forEach((doc) => batch.delete(doc.ref));

      const citasSnap = await db.collection('citas').where('usuarioId', '==', uid).get();
      citasSnap.forEach((doc) => batch.delete(doc.ref));

      const resSnap = await db.collection('resultados').where('usuarioId', '==', uid).get();
      resSnap.forEach((doc) => batch.delete(doc.ref));

      batch.delete(db.collection('rate_limits').doc(`${uid}_quiz`));
      batch.delete(db.collection('rate_limits').doc(`${uid}_chatbot`));
      batch.delete(db.collection('perfiles').doc(uid));

      await batch.commit();
      await auth.revokeRefreshTokens(uid);
      await auth.deleteUser(uid);
      await writeAudit('cuenta_eliminada_por_usuario', 'anonimizado', {
        tareasEliminadas: tareasSnap.size,
        bienestarEliminados: bienestarSnap.size,
      });

      return res.status(200).json({
        eliminado: true,
        mensaje: 'Tu cuenta y todos tus datos personales fueron eliminados definitivamente.',
      });
    } catch (err) {
      const status = err?.status || 500;
      return res.status(status).json({ error: status === 401 ? err.message : 'No se pudo completar la eliminación de la cuenta.' });
    }
  }
);

export const gestionarUsuarioAdmin = onRequest(
  { region: REGION, maxInstances: 10, timeoutSeconds: 30, memory: '256MiB' },
  async (req, res) => {
    if (applyCors(req, res)) return;
    if (req.method !== 'POST') return res.status(405).json({ error: 'Método no permitido.' });

    try {
      const caller = await verifyCaller(req);
      if (caller.rol !== 'root' && caller.rol !== 'admin') {
        return res.status(403).json({ error: 'Acceso reservado para administración.' });
      }

      const targetUid = String(req.body?.targetUid || '').trim();
      const targetSnap = await db.collection('perfiles').doc(targetUid).get();
      if (!targetUid || !targetSnap.exists) {
        return res.status(404).json({ error: 'Usuario objetivo no encontrado.' });
      }

      const currentData = targetSnap.data();
      const currentRol = currentData?.rol || 'usuario';
      const nextRol = String(req.body?.rol || currentRol);
      const nextPuedePruebas =
        typeof req.body?.puedePruebas === 'boolean' ? req.body.puedePruebas : Boolean(currentData?.puedePruebas);

      const rbac = validateRoleChange(caller.rol, currentRol, nextRol, caller.uid === targetUid);
      if (!rbac.allowed) {
        return res.status(403).json({ error: rbac.reason });
      }

      await db.collection('perfiles').doc(targetUid).update({
        rol: nextRol,
        puedePruebas: nextPuedePruebas,
        actualizadoEn: FieldValue.serverTimestamp(),
      });

      if (nextRol !== currentRol) {
        await auth.setCustomUserClaims(targetUid, { rol: nextRol });
        await auth.revokeRefreshTokens(targetUid);
      }

      await writeAudit('admin_actualiza_usuario', caller.uid, { targetUid, nextRol, nextPuedePruebas });
      return res.status(200).json({ ok: true, targetUid, rol: nextRol, puedePruebas: nextPuedePruebas });
    } catch (err) {
      const status = err?.status || 500;
      return res.status(status).json({ error: status === 401 ? err.message : 'No se pudo actualizar el usuario.' });
    }
  }
);
