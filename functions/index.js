/**
 * Cloud Functions v2 (Firebase) — Backend Zero-Trust de Tú Asesor.
 * Endpoints:
 *  - POST /api/calificar       -> calificarPrueba (calificación server-side leyendo /claves)
 *  - POST /api/chatbot         -> chatbotAsesor (híbrido Capa 1 + LLM opcional con guardrails)
 *  - POST /api/cuenta/eliminar -> eliminarCuentaYDatos (cumplimiento Google Play Store + Ley 1581)
 *  - POST /api/admin/usuario   -> gestionarUsuarioAdmin (RBAC + Custom Claims sin escalación)
 */

import crypto from 'node:crypto';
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
  validatePaymentOrderPayload,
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

      const habitosSnap = await db.collection('perfiles').doc(uid).collection('habitos').get();
      habitosSnap.forEach((doc) => batch.delete(doc.ref));

      const evalAsesorSnap = await db.collection('perfiles').doc(uid).collection('evaluaciones_asesor').get();
      evalAsesorSnap.forEach((doc) => batch.delete(doc.ref));

      const practicasSnap = await db.collection('perfiles').doc(uid).collection('practicas_simulacro').get();
      practicasSnap.forEach((doc) => batch.delete(doc.ref));

      const citasSnap = await db.collection('citas').where('usuarioId', '==', uid).get();
      citasSnap.forEach((doc) => batch.delete(doc.ref));

      const resSnap = await db.collection('resultados').where('usuarioId', '==', uid).get();
      resSnap.forEach((doc) => batch.delete(doc.ref));

      const postsSnap = await db.collection('comunidad_publicaciones').where('usuarioId', '==', uid).get();
      postsSnap.forEach((doc) => batch.delete(doc.ref));

      const connOutSnap = await db.collection('comunidad_conexiones').where('deUid', '==', uid).get();
      connOutSnap.forEach((doc) => batch.delete(doc.ref));

      const connInSnap = await db.collection('comunidad_conexiones').where('paraUid', '==', uid).get();
      connInSnap.forEach((doc) => batch.delete(doc.ref));

      batch.delete(db.collection('comunidad_perfiles').doc(uid));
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

      const allowedPlans = new Set(['basico', 'pro_360', 'vip_1a1', 'beca', 'inactivo']);
      const allowedBillingStates = new Set(['al_dia', 'por_vencer', 'pendiente', 'pausada', 'exento']);
      const updateDoc = {
        rol: nextRol,
        puedePruebas: nextPuedePruebas,
        actualizadoEn: FieldValue.serverTimestamp(),
      };
      if (typeof req.body?.controlPagosActivo === 'boolean') {
        updateDoc.controlPagosActivo = req.body.controlPagosActivo;
      }
      if (typeof req.body?.planMensualidad === 'string' && allowedPlans.has(req.body.planMensualidad)) {
        updateDoc.planMensualidad = req.body.planMensualidad;
      }
      if (req.body?.montoMensualidad !== undefined) {
        const m = Number(req.body.montoMensualidad);
        if (Number.isFinite(m) && m >= 0 && m <= 10000000) updateDoc.montoMensualidad = Math.round(m);
      }
      if (typeof req.body?.estadoMensualidad === 'string' && allowedBillingStates.has(req.body.estadoMensualidad)) {
        updateDoc.estadoMensualidad = req.body.estadoMensualidad;
      }
      if (typeof req.body?.proximoVencimiento === 'string') {
        const v = req.body.proximoVencimiento.trim().slice(0, 32);
        if (!v || /^\d{4}-\d{2}-\d{2}/.test(v)) updateDoc.proximoVencimiento = v;
      }
      if (typeof req.body?.accesoTienda === 'boolean') updateDoc.accesoTienda = req.body.accesoTienda;
      if (typeof req.body?.accesoComunidad === 'boolean') updateDoc.accesoComunidad = req.body.accesoComunidad;
      if (typeof req.body?.alertasHabitoActivas === 'boolean') updateDoc.alertasHabitoActivas = req.body.alertasHabitoActivas;
      if (typeof req.body?.notaSeguimiento === 'string') {
        updateDoc.notaSeguimiento = req.body.notaSeguimiento.trim().slice(0, 600);
      }

      await db.collection('perfiles').doc(targetUid).update(updateDoc);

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

/**
 * POST /api/pagos/mercadopago/preferencia
 * Crea una orden de pago Zero-Trust en /pagos y, si MERCADOPAGO_ACCESS_TOKEN está configurado
 * en variables seguras del servidor, genera una preferencia oficial de Mercado Pago Checkout Pro.
 */
export const crearPreferenciaMercadoPago = onRequest(
  { region: REGION, maxInstances: 20, timeoutSeconds: 30, memory: '256MiB' },
  async (req, res) => {
    if (applyCors(req, res)) return;
    if (req.method !== 'POST') return res.status(405).json({ error: 'Método no permitido.' });

    try {
      const caller = await verifyCaller(req);
      const rl = await enforceRateLimit(caller.uid, 'payments', 15, 15 * 60 * 1000);
      if (!rl.allowed) {
        return res.status(429).json({
          error: 'Has alcanzado el límite temporal de solicitudes de pago. Intenta en unos minutos.',
          resetAt: rl.resetAt,
        });
      }

      const valid = validatePaymentOrderPayload(req.body);
      if (!valid.ok) {
        return res.status(400).json({ error: valid.error });
      }
      const order = valid.order;
      const referencia = `MP-TA-${Date.now().toString(36).toUpperCase()}-${crypto.randomBytes(2).toString('hex').toUpperCase()}`;
      const todayIso = new Date().toISOString().slice(0, 10);

      let mpPreferenceId = '';
      let initPoint = '';
      const mpAccessToken = process.env.MERCADOPAGO_ACCESS_TOKEN || '';
      const siteOrigin = process.env.PUBLIC_SITE_URL || 'https://studio-5397446431-138d8.web.app';

      if (mpAccessToken) {
        const prefResp = await fetch('https://api.mercadopago.com/checkout/preferences', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${mpAccessToken}`,
            'X-Idempotency-Key': referencia,
          },
          body: JSON.stringify({
            items: [
              {
                id: order.productoId,
                title: order.productoNombre,
                category_id: 'learnings',
                quantity: order.cantidad,
                currency_id: 'COP',
                unit_price: Math.round(order.monto / order.cantidad),
              },
            ],
            payer: {
              name: caller.perfil?.nombre || 'Aspirante',
              email: caller.email || undefined,
            },
            external_reference: referencia,
            back_urls: {
              success: `${siteOrigin}/?mp_status=approved&ref=${encodeURIComponent(referencia)}#tienda`,
              pending: `${siteOrigin}/?mp_status=pending&ref=${encodeURIComponent(referencia)}#tienda`,
              failure: `${siteOrigin}/?mp_status=failure&ref=${encodeURIComponent(referencia)}#tienda`,
            },
            auto_return: 'approved',
          }),
        });
        if (prefResp.ok) {
          const prefData = await prefResp.json();
          mpPreferenceId = String(prefData?.id || '').slice(0, 160);
          initPoint = String(prefData?.init_point || prefData?.sandbox_init_point || '');
        }
      }

      const docData = {
        referencia,
        usuarioId: caller.uid,
        usuarioNombre: String(caller.perfil?.nombre || caller.email || 'Aspirante').slice(0, 120),
        usuarioEmail: String(caller.email || '').slice(0, 160),
        productoId: order.productoId,
        productoNombre: order.productoNombre,
        categoria: order.categoria,
        cantidad: order.cantidad,
        monto: order.monto,
        moneda: 'COP',
        pasarela: order.pasarela,
        metodo: order.metodo,
        estado: 'pendiente',
        mpPreferenceId,
        mpPaymentId: '',
        notas: order.notas,
        fecha: todayIso,
        creadoEn: FieldValue.serverTimestamp(),
        actualizadoEn: FieldValue.serverTimestamp(),
      };

      const ref = await db.collection('pagos').add(docData);
      await writeAudit('mercadopago_orden_creada', caller.uid, {
        pagoId: ref.id,
        referencia,
        monto: order.monto,
        checkoutLive: Boolean(initPoint),
      });

      return res.status(200).json({
        id: ref.id,
        referencia,
        estado: 'pendiente',
        mpPreferenceId,
        initPoint: initPoint || null,
        checkoutLive: Boolean(initPoint),
      });
    } catch (err) {
      const status = err?.status || 500;
      return res.status(status).json({ error: status === 401 ? err.message : 'No se pudo generar la orden de pago.' });
    }
  }
);

/**
 * POST /api/pagos/mercadopago/webhook
 * Recibe notificaciones de Mercado Pago, valida firma HMAC x-signature si MERCADOPAGO_WEBHOOK_SECRET
 * está configurado y actualiza server-side el estado del pago + libro contable.
 */
export const webhookMercadoPago = onRequest(
  { region: REGION, maxInstances: 10, timeoutSeconds: 30, memory: '256MiB' },
  async (req, res) => {
    if (req.method !== 'POST') return res.status(405).json({ error: 'Método no permitido.' });
    try {
      const mpAccessToken = process.env.MERCADOPAGO_ACCESS_TOKEN || '';
      const webhookSecret = process.env.MERCADOPAGO_WEBHOOK_SECRET || '';
      const paymentId = String(req.body?.data?.id || req.query?.['data.id'] || '').trim();
      if (!paymentId || !/^[0-9]{4,32}$/.test(paymentId)) {
        return res.status(200).json({ ignored: true });
      }

      if (webhookSecret) {
        const sigHeader = String(req.headers['x-signature'] || '');
        const reqId = String(req.headers['x-request-id'] || '');
        const parts = Object.fromEntries(sigHeader.split(',').map((kv) => kv.trim().split('=')));
        if (!parts.ts || !parts.v1) {
          return res.status(401).json({ error: 'Firma webhook ausente.' });
        }
        const manifest = `id:${paymentId};request-id:${reqId};ts:${parts.ts};`;
        const expected = crypto.createHmac('sha256', webhookSecret).update(manifest).digest('hex');
        const sigBuf = Buffer.from(parts.v1, 'utf8');
        const expBuf = Buffer.from(expected, 'utf8');
        if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
          return res.status(401).json({ error: 'Firma webhook inválida.' });
        }
      }

      if (!mpAccessToken) {
        return res.status(200).json({ received: true, verified: false });
      }

      const mpResp = await fetch(`https://api.mercadopago.com/v1/payments/${encodeURIComponent(paymentId)}`, {
        headers: { Authorization: `Bearer ${mpAccessToken}` },
      });
      if (!mpResp.ok) {
        return res.status(502).json({ error: 'No se pudo verificar el pago con Mercado Pago.' });
      }
      const mpPay = await mpResp.json();
      const refCode = String(mpPay.external_reference || '').trim();
      if (!refCode) return res.status(200).json({ ignored: true });

      const statusMap = {
        approved: 'aprobado',
        in_process: 'en_proceso',
        pending: 'pendiente',
        rejected: 'rechazado',
        cancelled: 'rechazado',
        refunded: 'reembolsado',
      };
      const mapped = statusMap[mpPay.status] || 'en_proceso';
      const snap = await db.collection('pagos').where('referencia', '==', refCode).limit(1).get();
      if (!snap.empty) {
        const doc = snap.docs[0];
        await doc.ref.update({
          estado: mapped,
          mpPaymentId: paymentId,
          actualizadoEn: FieldValue.serverTimestamp(),
        });
        if (mapped === 'aprobado') {
          const pData = doc.data();
          await db.collection('contabilidad').add({
            tipo: 'ingreso',
            categoria: pData.categoria || 'Tienda Mercado Pago',
            concepto: `${pData.productoNombre} (${refCode})`,
            cliente: pData.usuarioNombre || 'Cliente',
            monto: Number(pData.monto) || 0,
            estado: 'pagado',
            fecha: new Date().toISOString().slice(0, 10),
            creadoEn: FieldValue.serverTimestamp(),
            actualizadoEn: FieldValue.serverTimestamp(),
          });
        }
      }

      return res.status(200).json({ ok: true, status: mapped });
    } catch {
      return res.status(500).json({ error: 'Error procesando webhook de Mercado Pago.' });
    }
  }
);
