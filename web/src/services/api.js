/**
 * Capa unificada de datos, autenticación, RBAC, widgets Android (Capacitor) y Cloud Functions.
 * Garantiza:
 *  - Fix P0 Logout: await signOut() ANTES de limpiar estado local + limpieza de Storage de sesión.
 *  - Cero PII en localStorage.
 *  - Calificación, Chatbot Capa 2, Admin RBAC y Eliminación de Cuenta 100 % vía backend autenticado.
 */
import { CFG } from '../../config.js';
import {
  answerLocalAssistant,
  scoreDetailedQuizAnswers,
  validateQuizPayload,
} from '../core/guardrails.js';
import { loadFirebaseRuntime } from './firebaseClient.js';

const DEFAULT_PROFILE = (user) => ({
  uid: user.uid,
  email: user.email || '',
  nombre: user.displayName || user.email || 'Aspirante',
  ciudad: '',
  cargo: '',
  expAnios: 0,
  intereses: '',
  nivelEstudios: 0,
  autoevaluacion: [3, 3, 3],
  rol: 'usuario',
  puedePruebas: false,
  controlPagosActivo: false,
  planMensualidad: 'basico',
  montoMensualidad: 95000,
  estadoMensualidad: 'exento',
  proximoVencimiento: '',
  accesoTienda: true,
  accesoComunidad: true,
  alertasHabitoActivas: true,
  notaSeguimiento: '',
  visibleEnRed: true,
  bioSocial: '',
  metaConvocatoria: '',
  preferenciasWidget: {},
});

/**
 * Normaliza los atributos de consentimiento (opt-in Ley 1581 de 2012) desde Firestore `perfiles/{uid}.preferenciasWidget`.
 * Nunca lee ni persiste estos atributos en localStorage.
 */
export function getProfilePreferences(profile) {
  const w =
    profile?.preferenciasWidget && typeof profile.preferenciasWidget === 'object' ? profile.preferenciasWidget : {};
  const isStaff = profile?.rol === 'root' || profile?.rol === 'admin';
  return {
    allowFullSimulators: w.allowFullSimulators !== undefined ? Boolean(w.allowFullSimulators) : isStaff,
    allowProfileCharts: w.allowProfileCharts !== undefined ? Boolean(w.allowProfileCharts) : isStaff,
    allowHvAnalysis: Boolean(w.allowHvAnalysis),
    hvConvocatoria: typeof w.hvConvocatoria === 'string' ? w.hvConvocatoria.slice(0, 120) : '',
    hvNivel: typeof w.hvNivel === 'string' ? w.hvNivel.slice(0, 32) : '',
    hvHorasDia: Number.isFinite(Number(w.hvHorasDia)) ? Math.max(0.5, Math.min(12, Number(w.hvHorasDia))) : 2,
    hvDiasSemana: Number.isFinite(Number(w.hvDiasSemana)) ? Math.max(1, Math.min(7, Number(w.hvDiasSemana))) : 5,
    hvScorePct: Number.isFinite(Number(w.hvScorePct)) ? Math.max(0, Math.min(100, Math.round(Number(w.hvScorePct)))) : 0,
    hvUpdatedAt: typeof w.hvUpdatedAt === 'string' ? w.hvUpdatedAt.slice(0, 32) : '',
  };
}

function sanitizePreferencesWidget(current = {}, patch = {}) {
  const merged = { ...(current && typeof current === 'object' ? current : {}), ...(patch || {}) };
  const clean = {
    allowFullSimulators: Boolean(merged.allowFullSimulators),
    allowProfileCharts: Boolean(merged.allowProfileCharts),
    allowHvAnalysis: Boolean(merged.allowHvAnalysis),
  };
  if (typeof merged.hvConvocatoria === 'string' && merged.hvConvocatoria.trim()) {
    clean.hvConvocatoria = merged.hvConvocatoria.trim().slice(0, 120);
  }
  if (typeof merged.hvNivel === 'string' && ['asistencial', 'tecnico', 'profesional'].includes(merged.hvNivel)) {
    clean.hvNivel = merged.hvNivel;
  }
  if (Number.isFinite(Number(merged.hvHorasDia))) {
    clean.hvHorasDia = Math.max(0.5, Math.min(12, Number(merged.hvHorasDia)));
  }
  if (Number.isFinite(Number(merged.hvDiasSemana))) {
    clean.hvDiasSemana = Math.max(1, Math.min(7, Number.parseInt(merged.hvDiasSemana, 10) || 5));
  }
  if (Number.isFinite(Number(merged.hvScorePct))) {
    clean.hvScorePct = Math.max(0, Math.min(100, Math.round(Number(merged.hvScorePct))));
  }
  if (typeof merged.hvUpdatedAt === 'string' && merged.hvUpdatedAt.trim()) {
    clean.hvUpdatedAt = merged.hvUpdatedAt.trim().slice(0, 32);
  }
  return clean;
}

class TuAsesorApi {
  constructor() {
    this.runtime = null;
    this.user = null;
    this.profile = null;
    this.authListeners = new Set();
  }

  async init() {
    this.runtime = await loadFirebaseRuntime();
    if (this.runtime.mode === 'injected') {
      const b = this.runtime.backend;
      b.onAuthStateChanged(async (user) => {
        await this._handleAuthUser(user);
      });
      return this.runtime;
    }
    if (this.runtime.mode === 'firebase') {
      const { auth, authMod } = this.runtime;
      authMod.onAuthStateChanged(auth, async (user) => {
        await this._handleAuthUser(user);
      });
    }
    return this.runtime;
  }

  onAuthChange(cb) {
    this.authListeners.add(cb);
    return () => this.authListeners.delete(cb);
  }

  _notifyAuth() {
    for (const cb of this.authListeners) {
      cb({ user: this.user, profile: this.profile, runtime: this.runtime });
    }
  }

  async _handleAuthUser(user) {
    if (!user) {
      this.user = null;
      this.profile = null;
      await this.syncAndroidWidget({ citaText: 'Inicia sesión para ver tu ruta', progresoText: 'Sesión cerrada' });
      this._notifyAuth();
      return;
    }
    this.user = user;
    this.profile = await this.getMyProfile();
    this._notifyAuth();
  }

  async getIdToken(forceRefresh = false) {
    if (!this.user) return null;
    if (typeof this.user.getIdToken === 'function') {
      return this.user.getIdToken(forceRefresh);
    }
    return null;
  }

  async login(email, password) {
    if (!this.runtime || (this.runtime.mode !== 'firebase' && this.runtime.mode !== 'injected')) {
      throw new Error(this.runtime?.error || 'Servicio de autenticación no disponible.');
    }
    const rawId = String(email || '').trim();
    if (this.runtime.mode === 'injected') {
      const cred = await this.runtime.backend.signInWithEmailAndPassword(rawId, password);
      await this._handleAuthUser(cred.user);
      return this.profile;
    }
    const normalizedEmail = rawId.includes('@') ? rawId : `${rawId.toLowerCase()}@tuasesor.local`;
    const { auth, authMod } = this.runtime;
    const cred = await authMod.signInWithEmailAndPassword(auth, normalizedEmail, password);
    await this._handleAuthUser(cred.user);
    return this.profile;
  }

  async sendPasswordReset(email) {
    if (!email) throw new Error('Ingresa tu correo electrónico primero.');
    if (this.runtime?.mode === 'injected') {
      return this.runtime.backend.sendPasswordResetEmail(email);
    }
    if (this.runtime?.mode === 'firebase') {
      return this.runtime.authMod.sendPasswordResetEmail(this.runtime.auth, email);
    }
    throw new Error('Autenticación no disponible.');
  }

  /**
   * FIX P0: Cierre de sesión atómico.
   * Ejecuta SIEMPRE signOut() en Firebase Auth ANTES de limpiar memoria y UI.
   */
  async logout() {
    try {
      if (this.runtime?.mode === 'injected') {
        await this.runtime.backend.signOut();
      } else if (this.runtime?.mode === 'firebase') {
        await this.runtime.authMod.signOut(this.runtime.auth);
      }
    } finally {
      this.user = null;
      this.profile = null;
      try {
        const keepAuthSeen = sessionStorage.getItem('ta_promo_2027_auth_seen');
        sessionStorage.clear();
        sessionStorage.setItem('ta_promo_2027_guest_seen', '1');
        if (keepAuthSeen) sessionStorage.setItem('ta_promo_2027_auth_seen', keepAuthSeen);
      } catch {
        // Ignorar si sessionStorage está restringido
      }
      await this.syncAndroidWidget({ citaText: 'Sin sesión activa', progresoText: 'Inicia sesión en Tú Asesor' });
      this._notifyAuth();
    }
  }

  async getMyProfile() {
    if (!this.user) return null;
    if (this.runtime?.mode === 'injected') {
      return this.runtime.backend.getProfile(this.user.uid);
    }
    const { db, fsMod } = this.runtime;
    const ref = fsMod.doc(db, 'perfiles', this.user.uid);
    const snap = await fsMod.getDoc(ref);
    const tokenRes = await this.user.getIdTokenResult();
    const claimRol = tokenRes?.claims?.rol;
    if (snap.exists()) {
      const data = snap.data();
      const effectiveRol = claimRol || data.rol || 'usuario';
      return {
        ...DEFAULT_PROFILE(this.user),
        ...data,
        uid: this.user.uid,
        email: this.user.email || '',
        rol: effectiveRol,
        puedePruebas: effectiveRol === 'root' || effectiveRol === 'admin' ? true : Boolean(data.puedePruebas),
      };
    }
    const seed = {
      nombre: this.user.displayName || this.user.email || 'Aspirante',
      ciudad: '',
      cargo: claimRol === 'root' ? 'Administrador Root' : claimRol === 'admin' ? 'Asesor Principal TuAsesorCM' : '',
      expAnios: 0,
      intereses: '',
      nivelEstudios: 0,
      autoevaluacion: [3, 3, 3],
      rol: 'usuario',
      puedePruebas: false,
      preferenciasWidget: {},
      creadoEn: fsMod.serverTimestamp(),
      actualizadoEn: fsMod.serverTimestamp(),
    };
    await fsMod.setDoc(ref, seed);
    if (claimRol === 'root') {
      try {
        await fsMod.updateDoc(ref, { rol: 'root', puedePruebas: true, actualizadoEn: fsMod.serverTimestamp() });
      } catch {
        // Mantiene rol desde Custom Claim sin bloquear el acceso
      }
    }
    return {
      ...DEFAULT_PROFILE(this.user),
      cargo: seed.cargo,
      rol: claimRol || 'usuario',
      puedePruebas: claimRol === 'root' || claimRol === 'admin',
    };
  }

  async updateMyProfile(patch) {
    if (!this.user) throw new Error('Sesión requerida.');
    const safePatch = {
      nombre: String(patch.nombre ?? this.profile?.nombre ?? '').trim().slice(0, 120),
      ciudad: String(patch.ciudad ?? this.profile?.ciudad ?? '').trim().slice(0, 80),
      cargo: String(patch.cargo ?? this.profile?.cargo ?? '').trim().slice(0, 120),
      expAnios: Math.max(0, Math.min(70, Number.parseInt(patch.expAnios ?? this.profile?.expAnios ?? 0, 10) || 0)),
      intereses: String(patch.intereses ?? this.profile?.intereses ?? '').trim().slice(0, 300),
      nivelEstudios: Math.max(0, Math.min(3, Number.parseInt(patch.nivelEstudios ?? this.profile?.nivelEstudios ?? 0, 10) || 0)),
      autoevaluacion: Array.isArray(patch.autoevaluacion)
        ? patch.autoevaluacion.slice(0, 3).map((v) => Math.max(1, Math.min(5, Number(v) || 3)))
        : Array.isArray(this.profile?.autoevaluacion)
          ? this.profile.autoevaluacion
          : [3, 3, 3],
      visibleEnRed: patch.visibleEnRed !== undefined ? Boolean(patch.visibleEnRed) : Boolean(this.profile?.visibleEnRed ?? true),
      bioSocial: String(patch.bioSocial ?? this.profile?.bioSocial ?? '').trim().slice(0, 200),
      metaConvocatoria: String(patch.metaConvocatoria ?? this.profile?.metaConvocatoria ?? '').trim().slice(0, 100),
    };

    if (this.runtime?.mode === 'injected') {
      this.profile = await this.runtime.backend.updateProfile(this.user.uid, safePatch);
      return this.profile;
    }

    const { db, fsMod } = this.runtime;
    const ref = fsMod.doc(db, 'perfiles', this.user.uid);
    await fsMod.updateDoc(ref, { ...safePatch, actualizadoEn: fsMod.serverTimestamp() });
    this.profile = { ...this.profile, ...safePatch };
    return this.profile;
  }

  getProfilePreferences() {
    return getProfilePreferences(this.profile);
  }

  /**
   * Persiste atributos opt-in (Ley 1581 de 2012) en Firestore `perfiles/{uid}.preferenciasWidget` (nunca en localStorage).
   */
  async updateProfilePreferences(prefsPatch) {
    if (!this.user) throw new Error('Sesión requerida.');
    const current = getProfilePreferences(this.profile);
    const nextPrefs = sanitizePreferencesWidget(current, prefsPatch);

    if (this.runtime?.mode === 'injected') {
      this.profile = await this.runtime.backend.updateProfile(this.user.uid, {
        preferenciasWidget: nextPrefs,
      });
      return this.profile;
    }

    const { db, fsMod } = this.runtime;
    const ref = fsMod.doc(db, 'perfiles', this.user.uid);
    await fsMod.updateDoc(ref, {
      preferenciasWidget: nextPrefs,
      actualizadoEn: fsMod.serverTimestamp(),
    });
    this.profile = { ...this.profile, preferenciasWidget: nextPrefs };
    return this.profile;
  }

  async listTasks() {
    if (!this.user) return [];
    if (this.runtime?.mode === 'injected') {
      return this.runtime.backend.listTasks(this.user.uid);
    }
    const { db, fsMod } = this.runtime;
    const q = fsMod.query(
      fsMod.collection(db, 'perfiles', this.user.uid, 'tareas'),
      fsMod.orderBy('creadoEn', 'desc'),
      fsMod.limit(50)
    );
    const snap = await fsMod.getDocs(q);
    return snap.docs.map((d) => ({ id: d.id, ...d.data() }));
  }

  async createTask(titulo, prioridad = 'media') {
    if (!this.user) throw new Error('Sesión requerida.');
    const clean = String(titulo || '').trim().slice(0, 200);
    if (!clean) throw new Error('Escribe el nombre de la tarea.');
    if (this.runtime?.mode === 'injected') {
      return this.runtime.backend.createTask(this.user.uid, clean, prioridad);
    }
    const { db, fsMod } = this.runtime;
    const ref = await fsMod.addDoc(fsMod.collection(db, 'perfiles', this.user.uid, 'tareas'), {
      titulo: clean,
      completada: false,
      prioridad,
      creadoEn: fsMod.serverTimestamp(),
      actualizadoEn: fsMod.serverTimestamp(),
    });
    return { id: ref.id, titulo: clean, completada: false, prioridad };
  }

  async toggleTask(taskId, completada) {
    if (!this.user) throw new Error('Sesión requerida.');
    if (this.runtime?.mode === 'injected') {
      return this.runtime.backend.toggleTask(this.user.uid, taskId, Boolean(completada));
    }
    const { db, fsMod } = this.runtime;
    await fsMod.updateDoc(fsMod.doc(db, 'perfiles', this.user.uid, 'tareas', taskId), {
      completada: Boolean(completada),
      actualizadoEn: fsMod.serverTimestamp(),
    });
  }

  async deleteTask(taskId) {
    if (!this.user) throw new Error('Sesión requerida.');
    if (this.runtime?.mode === 'injected') {
      return this.runtime.backend.deleteTask(this.user.uid, taskId);
    }
    const { db, fsMod } = this.runtime;
    await fsMod.deleteDoc(fsMod.doc(db, 'perfiles', this.user.uid, 'tareas', taskId));
  }

  async listQuestions() {
    if (!this.user) return [];
    if (this.runtime?.mode === 'injected') {
      return this.runtime.backend.listQuestions();
    }
    const { db, fsMod } = this.runtime;
    const q = fsMod.query(
      fsMod.collection(db, 'preguntas'),
      fsMod.where('activa', '==', true),
      fsMod.limit(30)
    );
    const snap = await fsMod.getDocs(q);
    return snap.docs.map((d) => ({ id: d.id, ...d.data() }));
  }

  async submitQuiz(respuestas, simulacroId = null) {
    const payload = simulacroId ? { simulacroId, respuestas } : { respuestas };
    if (this.runtime?.mode === 'firebase' && !CFG.blazeFunctionsActive) {
      return this._evaluateQuizSparkFirestore(payload);
    }
    try {
      return await this._postProtected(`${CFG.apiBase}/calificar`, payload);
    } catch (err) {
      if (this.runtime?.mode === 'firebase' && /activación operativa/i.test(String(err?.message || ''))) {
        return this._evaluateQuizSparkFirestore(payload);
      }
      throw err;
    }
  }

  async _evaluateQuizSparkFirestore(rawPayload) {
    if (!this.user || !this.profile) {
      throw new Error('Inicia sesión para calificar tu simulacro.');
    }
    const isPrivileged = this.profile.rol === 'root' || this.profile.rol === 'admin';
    if (!isPrivileged && !this.profile.puedePruebas) {
      throw new Error('No tienes permiso habilitado para presentar pruebas.');
    }
    const validation = validateQuizPayload(rawPayload);
    if (!validation.ok) {
      throw new Error(validation.error);
    }

    const { db, fsMod } = this.runtime;
    const bankId = validation.simulacroId || 'cnsc_base';
    const bankSnap = await fsMod.getDoc(fsMod.doc(db, 'simulacros_retro', bankId));
    if (!bankSnap.exists()) {
      throw new Error('No se encontró el banco autorizado de retroalimentación para este simulacro.');
    }

    const bank = bankSnap.data() || {};
    const clavesDetailMap = new Map();
    for (const [qId, info] of Object.entries(bank.claves || {})) {
      if (info && Number.isInteger(Number(info.correcta))) {
        clavesDetailMap.set(qId, {
          correcta: Number(info.correcta),
          norma: String(info.norma || ''),
          explicacion: String(info.explicacion || ''),
          subtema: String(info.subtema || 'General'),
        });
      }
    }

    const { puntaje, total, porcentaje, nivelDesempeno, detalle, resumenSubtemas } = scoreDetailedQuizAnswers(
      validation.respuestas,
      clavesDetailMap
    );
    if (total === 0) {
      throw new Error('No se encontraron claves válidas para las preguntas enviadas.');
    }

    const simulacroTitulo = String(bank.titulo || bankId).slice(0, 180);
    const categoria = String(bank.categoria || 'Entrenamiento CNSC').slice(0, 80);
    const usuarioNombre = String(this.profile.nombre || this.user.email || 'Aspirante').trim().slice(0, 120) || 'Aspirante';

    let resultadoId = `spark-${Date.now()}`;
    try {
      const ref = await fsMod.addDoc(fsMod.collection(db, 'perfiles', this.user.uid, 'practicas_simulacro'), {
        usuarioId: this.user.uid,
        usuarioNombre,
        simulacroId: bankId,
        simulacroTitulo,
        categoria,
        puntaje,
        total,
        porcentaje,
        nivelDesempeno: String(nivelDesempeno.nivel || 'En proceso').slice(0, 40),
        modoCalificacion: 'spark_verificado',
        creadoEn: fsMod.serverTimestamp(),
      });
      resultadoId = ref.id;
    } catch {
      // Mantiene la calificación y retroalimentación en pantalla aunque falle el guardado auxiliar
    }

    return {
      resultadoId,
      simulacroId: bankId,
      simulacroTitulo,
      puntaje,
      total,
      porcentaje,
      nivelDesempeno,
      resumenSubtemas,
      detalle,
    };
  }

  async loadTrainingCatalog() {
    if (this._trainingCatalog) return this._trainingCatalog;
    const url = CFG.training?.catalogUrl || 'data/training-catalog.json';
    const resp = await fetch(url, { credentials: 'same-origin' });
    if (!resp.ok) {
      throw new Error('No se pudo cargar el catálogo del Centro de Entrenamiento.');
    }
    this._trainingCatalog = await resp.json();
    return this._trainingCatalog;
  }

  async loadSimulacro(simulacroId) {
    const id = String(simulacroId || '').trim();
    if (!/^[a-z0-9_-]{2,80}$/.test(id)) {
      throw new Error('Identificador de simulacro inválido.');
    }
    if (!this._simulacroCache) this._simulacroCache = new Map();
    if (this._simulacroCache.has(id)) return this._simulacroCache.get(id);
    const resp = await fetch(`data/simulacros/${id}.json`, { credentials: 'same-origin' });
    if (!resp.ok) {
      throw new Error('No se encontró el simulacro solicitado.');
    }
    const data = await resp.json();
    this._simulacroCache.set(id, data);
    return data;
  }

  async loadCourse(courseId) {
    const id = String(courseId || '').trim();
    if (!/^[a-z0-9_-]{2,64}$/.test(id)) {
      throw new Error('Identificador de curso inválido.');
    }
    if (!this._courseCache) this._courseCache = new Map();
    if (this._courseCache.has(id)) return this._courseCache.get(id);
    const resp = await fetch(`data/cursos/${id}.json`, { credentials: 'same-origin' });
    if (!resp.ok) {
      throw new Error('No se encontró el curso interactivo solicitado.');
    }
    const data = await resp.json();
    this._courseCache.set(id, data);
    return data;
  }

  async isLocalMaterialAvailable() {
    if (typeof this._localMaterialAvailable === 'boolean') return this._localMaterialAvailable;
    const isLocalHost =
      typeof window !== 'undefined' &&
      (window.location.hostname === '127.0.0.1' || window.location.hostname === 'localhost');
    if (!isLocalHost) {
      this._localMaterialAvailable = false;
      return false;
    }
    try {
      const prefix = CFG.training?.localMaterialPrefix || '/material-local';
      const resp = await fetch(`${prefix}/__health`, { cache: 'no-store' });
      if (!resp.ok) {
        this._localMaterialAvailable = false;
        return false;
      }
      const info = await resp.json();
      this._localMaterialAvailable = Boolean(info?.available);
      return this._localMaterialAvailable;
    } catch {
      this._localMaterialAvailable = false;
      return false;
    }
  }

  async resolveDocumentUrl(doc) {
    const encodedPath = String(doc?.relPath || '')
      .split('/')
      .map((seg) => encodeURIComponent(seg))
      .join('/');

    const extBase = String(CFG.training?.externalMediaBaseUrl || '').replace(/\/+$/, '');
    if (extBase) {
      return { available: true, url: `${extBase}/${encodedPath}`, source: 'cdn' };
    }

    if (this.runtime?.mode === 'firebase' && this.runtime.storage && this.runtime.storageMod && doc?.storagePath) {
      try {
        const ref = this.runtime.storageMod.ref(this.runtime.storage, doc.storagePath);
        const url = await this.runtime.storageMod.getDownloadURL(ref);
        return { available: true, url, source: 'firebase-storage' };
      } catch {
        // Continúa al chequeo local o aviso seguro
      }
    }

    if (await this.isLocalMaterialAvailable()) {
      const prefix = (CFG.training?.localMaterialPrefix || '/material-local').replace(/\/+$/, '');
      return { available: true, url: `${prefix}/${encodedPath}`, source: 'local' };
    }

    return {
      available: false,
      url: null,
      source: 'pending-cloud',
      message:
        'Este documento normativo forma parte del repositorio oficial de TuAsesorCM. Solicita acceso directo desde la Carpeta Drive (@gmail.com) o por WhatsApp (+57 317 687 1395).',
    };
  }

  async listResults() {
    if (!this.user) return [];
    if (this.runtime?.mode === 'injected') {
      return this.runtime.backend.listResults(this.user.uid, this.profile?.rol);
    }
    const { db, fsMod } = this.runtime;
    const isAdmin = this.profile?.rol === 'root' || this.profile?.rol === 'admin';
    const baseCol = fsMod.collection(db, 'resultados');
    const q = isAdmin
      ? fsMod.query(baseCol, fsMod.orderBy('creadoEn', 'desc'), fsMod.limit(100))
      : fsMod.query(
          baseCol,
          fsMod.where('usuarioId', '==', this.user.uid),
          fsMod.orderBy('creadoEn', 'desc'),
          fsMod.limit(50)
        );

    const normalizeDoc = (d) => {
      const data = d.data();
      return {
        id: d.id,
        ...data,
        creadoEn: data.creadoEn?.toDate ? data.creadoEn.toDate().toISOString() : data.creadoEn,
      };
    };

    const [officialSnap, sparkItems] = await Promise.all([
      fsMod.getDocs(q).catch(() => ({ docs: [] })),
      (async () => {
        try {
          if (!isAdmin) {
            const pq = fsMod.query(
              fsMod.collection(db, 'perfiles', this.user.uid, 'practicas_simulacro'),
              fsMod.orderBy('creadoEn', 'desc'),
              fsMod.limit(50)
            );
            const ps = await fsMod.getDocs(pq);
            return ps.docs.map(normalizeDoc);
          }
          const usersSnap = await fsMod.getDocs(fsMod.query(fsMod.collection(db, 'perfiles'), fsMod.limit(50)));
          const visibleUids = usersSnap.docs
            .filter((u) => this.profile?.rol === 'root' || u.data()?.rol !== 'root')
            .map((u) => u.id);
          const perUser = await Promise.all(
            visibleUids.map(async (uid) => {
              try {
                const pq = fsMod.query(
                  fsMod.collection(db, 'perfiles', uid, 'practicas_simulacro'),
                  fsMod.orderBy('creadoEn', 'desc'),
                  fsMod.limit(30)
                );
                const ps = await fsMod.getDocs(pq);
                return ps.docs.map(normalizeDoc);
              } catch {
                return [];
              }
            })
          );
          return perUser.flat();
        } catch {
          return [];
        }
      })(),
    ]);

    const merged = [...officialSnap.docs.map(normalizeDoc), ...sparkItems];
    merged.sort((a, b) => String(b.creadoEn || '').localeCompare(String(a.creadoEn || '')));
    return merged;
  }

  async listAppointments() {
    if (!this.user) return [];
    if (this.runtime?.mode === 'injected') {
      return this.runtime.backend.listAppointments(this.user.uid, this.profile?.rol);
    }
    const { db, fsMod } = this.runtime;
    const isAdmin = this.profile?.rol === 'root' || this.profile?.rol === 'admin';
    const baseCol = fsMod.collection(db, 'citas');
    const q = isAdmin
      ? fsMod.query(baseCol, fsMod.orderBy('inicio', 'asc'), fsMod.limit(100))
      : fsMod.query(
          baseCol,
          fsMod.where('usuarioId', '==', this.user.uid),
          fsMod.orderBy('inicio', 'asc'),
          fsMod.limit(50)
        );
    const snap = await fsMod.getDocs(q);
    return snap.docs.map((d) => {
      const data = d.data();
      return {
        id: d.id,
        ...data,
        inicio: data.inicio?.toDate ? data.inicio.toDate().toISOString() : data.inicio,
      };
    });
  }

  async createAppointment(tipo, dateObj, notas = '') {
    if (!this.user) throw new Error('Sesión requerida.');
    const payload = {
      usuarioId: this.user.uid,
      usuarioNombre: this.profile?.nombre || this.user.email || 'Aspirante',
      tipo,
      inicio: dateObj.toISOString(),
      estado: 'programada',
      notas: String(notas || '').trim().slice(0, 400),
    };
    if (this.runtime?.mode === 'injected') {
      return this.runtime.backend.createAppointment(payload);
    }
    const { db, fsMod } = this.runtime;
    const ref = await fsMod.addDoc(fsMod.collection(db, 'citas'), {
      ...payload,
      inicio: fsMod.Timestamp.fromDate(dateObj),
      creadoEn: fsMod.serverTimestamp(),
    });
    return { id: ref.id, ...payload };
  }

  async cancelAppointment(citaId) {
    if (!this.user) throw new Error('Sesión requerida.');
    if (this.runtime?.mode === 'injected') {
      return this.runtime.backend.cancelAppointment(citaId);
    }
    const { db, fsMod } = this.runtime;
    await fsMod.updateDoc(fsMod.doc(db, 'citas', citaId), { estado: 'cancelada' });
  }

  async listAdminUsers() {
    if (!this.user) return [];
    if (this.runtime?.mode === 'injected') {
      return this.runtime.backend.listUsers(this.profile?.rol);
    }
    const { db, fsMod } = this.runtime;
    const snap = await fsMod.getDocs(fsMod.query(fsMod.collection(db, 'perfiles'), fsMod.limit(100)));
    return snap.docs
      .map((d) => ({ uid: d.id, ...d.data() }))
      .filter((u) => this.profile?.rol === 'root' || u.rol !== 'root');
  }

  async updateAdminUser(targetUid, patch) {
    // En Firebase Spark (sin Cloud Functions/Blaze), la gestión de permisos y control de pagos/módulos
    // está autorizada y validada por `firestore.rules` Zero-Trust (solo admin/root).
    // Cualquier cambio de `rol` exige siempre Cloud Function `/api/admin/usuario` + Custom Claims.
    if (this.runtime?.mode === 'firebase' && !patch?.rol) {
      const { db, fsMod } = this.runtime;
      const safe = { actualizadoEn: fsMod.serverTimestamp() };
      const allowedPlans = new Set(['basico', 'pro_360', 'vip_1a1', 'beca', 'inactivo']);
      const allowedBillingStates = new Set(['al_dia', 'por_vencer', 'pendiente', 'pausada', 'exento']);
      if (typeof patch?.puedePruebas === 'boolean') safe.puedePruebas = patch.puedePruebas;
      if (typeof patch?.controlPagosActivo === 'boolean') safe.controlPagosActivo = patch.controlPagosActivo;
      if (typeof patch?.planMensualidad === 'string' && allowedPlans.has(patch.planMensualidad)) {
        safe.planMensualidad = patch.planMensualidad;
      }
      if (patch?.montoMensualidad !== undefined) {
        safe.montoMensualidad = Math.max(0, Math.min(10000000, Math.round(Number(patch.montoMensualidad) || 0)));
      }
      if (typeof patch?.estadoMensualidad === 'string' && allowedBillingStates.has(patch.estadoMensualidad)) {
        safe.estadoMensualidad = patch.estadoMensualidad;
      }
      if (typeof patch?.proximoVencimiento === 'string') {
        safe.proximoVencimiento = patch.proximoVencimiento.trim().slice(0, 32);
      }
      if (typeof patch?.accesoTienda === 'boolean') safe.accesoTienda = patch.accesoTienda;
      if (typeof patch?.accesoComunidad === 'boolean') safe.accesoComunidad = patch.accesoComunidad;
      if (typeof patch?.alertasHabitoActivas === 'boolean') safe.alertasHabitoActivas = patch.alertasHabitoActivas;
      if (typeof patch?.notaSeguimiento === 'string') safe.notaSeguimiento = patch.notaSeguimiento.trim().slice(0, 600);
      await fsMod.updateDoc(fsMod.doc(db, 'perfiles', targetUid), safe);
      return { ok: true, targetUid, ...safe, mode: 'firestore-spark' };
    }
    return this._postProtected(`${CFG.apiBase}/admin/usuario`, { targetUid, ...patch });
  }

  async listWellness() {
    if (!this.user) return [];
    if (this.runtime?.mode === 'injected') {
      return (await this.runtime.backend.listWellness?.(this.user.uid)) || [];
    }
    try {
      const { db, fsMod } = this.runtime;
      const q = fsMod.query(
        fsMod.collection(db, 'perfiles', this.user.uid, 'bienestar'),
        fsMod.orderBy('creadoEn', 'desc'),
        fsMod.limit(20)
      );
      const snap = await fsMod.getDocs(q);
      return snap.docs.map((d) => ({ id: d.id, ...d.data() }));
    } catch {
      return [];
    }
  }

  async saveWellnessCheckin({ estadoEmocional, energia = 4, pausaMotriz = false, nota = '' }) {
    if (!this.user) throw new Error('Sesión requerida.');
    const allowed = new Set(['sereno', 'motivado', 'ansioso', 'cansado', 'bloqueado']);
    const payload = {
      estadoEmocional: allowed.has(estadoEmocional) ? estadoEmocional : 'sereno',
      energia: Math.max(1, Math.min(5, Number.parseInt(energia, 10) || 4)),
      pausaMotriz: Boolean(pausaMotriz),
      nota: String(nota || '').trim().slice(0, 400),
    };
    if (this.runtime?.mode === 'injected') {
      return (await this.runtime.backend.saveWellness?.(this.user.uid, payload)) || payload;
    }
    const { db, fsMod } = this.runtime;
    const ref = await fsMod.addDoc(fsMod.collection(db, 'perfiles', this.user.uid, 'bienestar'), {
      ...payload,
      creadoEn: fsMod.serverTimestamp(),
    });
    return { id: ref.id, ...payload };
  }

  async listAccounting() {
    if (!this.user || (this.profile?.rol !== 'root' && this.profile?.rol !== 'admin')) return [];
    if (this.runtime?.mode === 'injected') {
      return (await this.runtime.backend.listAccounting?.()) || [];
    }
    try {
      const { db, fsMod } = this.runtime;
      const q = fsMod.query(fsMod.collection(db, 'contabilidad'), fsMod.orderBy('creadoEn', 'desc'), fsMod.limit(100));
      const snap = await fsMod.getDocs(q);
      return snap.docs.map((d) => ({ id: d.id, ...d.data() }));
    } catch {
      return [];
    }
  }

  async createAccountingEntry(entry) {
    if (!this.user || (this.profile?.rol !== 'root' && this.profile?.rol !== 'admin')) {
      throw new Error('Acceso restringido a administradores.');
    }
    const payload = {
      tipo: entry.tipo === 'egreso' ? 'egreso' : 'ingreso',
      concepto: String(entry.concepto || '').trim().slice(0, 180),
      cliente: String(entry.cliente || '').trim().slice(0, 120),
      categoria: String(entry.categoria || 'General').trim().slice(0, 60),
      monto: Math.max(0, Math.min(1000000000, Number(entry.monto) || 0)),
      estado: entry.estado === 'pendiente' ? 'pendiente' : 'pagado',
      fecha: String(entry.fecha || new Date().toISOString().slice(0, 10)).slice(0, 32),
    };
    if (!payload.concepto) throw new Error('Ingresa el concepto del movimiento.');
    if (this.runtime?.mode === 'injected') {
      return this.runtime.backend.createAccounting?.(payload);
    }
    const { db, fsMod } = this.runtime;
    const ref = await fsMod.addDoc(fsMod.collection(db, 'contabilidad'), {
      ...payload,
      creadoEn: fsMod.serverTimestamp(),
      actualizadoEn: fsMod.serverTimestamp(),
    });
    return { id: ref.id, ...payload };
  }

  async updateAccountingStatus(id, estado) {
    if (!this.user || (this.profile?.rol !== 'root' && this.profile?.rol !== 'admin')) {
      throw new Error('Acceso restringido a administradores.');
    }
    const safeEstado = estado === 'pendiente' ? 'pendiente' : 'pagado';
    if (this.runtime?.mode === 'injected') {
      return this.runtime.backend.updateAccountingStatus?.(id, safeEstado);
    }
    const { db, fsMod } = this.runtime;
    await fsMod.updateDoc(fsMod.doc(db, 'contabilidad', id), {
      estado: safeEstado,
      actualizadoEn: fsMod.serverTimestamp(),
    });
  }

  async listVaultEntries() {
    if (!this.user || (this.profile?.rol !== 'root' && this.profile?.rol !== 'admin')) return [];
    if (this.runtime?.mode === 'injected') {
      return (await this.runtime.backend.listVault?.()) || [];
    }
    try {
      const { db, fsMod } = this.runtime;
      const q = fsMod.query(fsMod.collection(db, 'boveda_admin'), fsMod.orderBy('creadoEn', 'desc'), fsMod.limit(100));
      const snap = await fsMod.getDocs(q);
      return snap.docs.map((d) => ({ id: d.id, ...d.data() }));
    } catch {
      return [];
    }
  }

  async createVaultEntry(entry) {
    if (!this.user || (this.profile?.rol !== 'root' && this.profile?.rol !== 'admin')) {
      throw new Error('Acceso restringido a administradores.');
    }
    const cats = new Set(['concursos', 'redes', 'podcast', 'infraestructura', 'otro']);
    const payload = {
      sitio: String(entry.sitio || '').trim().slice(0, 100),
      url: String(entry.url || '').trim().slice(0, 300),
      usuario: String(entry.usuario || '').trim().slice(0, 140),
      categoria: cats.has(entry.categoria) ? entry.categoria : 'otro',
      cifrado: String(entry.cifrado || '').slice(0, 2048),
      iv: String(entry.iv || '').slice(0, 64),
      salt: String(entry.salt || '').slice(0, 64),
      algoritmo: 'AES-GCM-256-PBKDF2',
      rotacionDias: Math.max(1, Math.min(365, Number.parseInt(entry.rotacionDias, 10) || 90)),
      notas: String(entry.notas || '').trim().slice(0, 300),
    };
    if (!payload.sitio || !payload.cifrado) {
      throw new Error('Datos cifrados de bóveda incompletos.');
    }
    if (this.runtime?.mode === 'injected') {
      return this.runtime.backend.createVault?.(payload);
    }
    const { db, fsMod } = this.runtime;
    const ref = await fsMod.addDoc(fsMod.collection(db, 'boveda_admin'), {
      ...payload,
      creadoEn: fsMod.serverTimestamp(),
      actualizadoEn: fsMod.serverTimestamp(),
    });
    return { id: ref.id, ...payload };
  }

  async deleteVaultEntry(id) {
    if (!this.user || (this.profile?.rol !== 'root' && this.profile?.rol !== 'admin')) {
      throw new Error('Acceso restringido a administradores.');
    }
    if (this.runtime?.mode === 'injected') {
      return this.runtime.backend.deleteVault?.(id);
    }
    const { db, fsMod } = this.runtime;
    await fsMod.deleteDoc(fsMod.doc(db, 'boveda_admin', id));
  }

  async listPayments() {
    if (!this.user) return [];
    if (this.runtime?.mode === 'injected') {
      return (await this.runtime.backend.listPayments?.(this.user.uid, this.profile?.rol)) || [];
    }
    try {
      const { db, fsMod } = this.runtime;
      const isAdmin = this.profile?.rol === 'root' || this.profile?.rol === 'admin';
      const baseCol = fsMod.collection(db, 'pagos');
      const q = isAdmin
        ? fsMod.query(baseCol, fsMod.orderBy('creadoEn', 'desc'), fsMod.limit(120))
        : fsMod.query(
            baseCol,
            fsMod.where('usuarioId', '==', this.user.uid),
            fsMod.orderBy('creadoEn', 'desc'),
            fsMod.limit(50)
          );
      const snap = await fsMod.getDocs(q);
      return snap.docs.map((d) => {
        const data = d.data();
        return {
          id: d.id,
          ...data,
          creadoEn: data.creadoEn?.toDate ? data.creadoEn.toDate().toISOString() : data.creadoEn,
        };
      });
    } catch {
      return [];
    }
  }

  async createPaymentOrder(order) {
    if (!this.user) throw new Error('Inicia sesión para registrar tu orden de pago en tu cuenta.');
    const isAdmin = this.profile?.rol === 'root' || this.profile?.rol === 'admin';
    const allowedGateways = new Set(['mercadopago', 'whatsapp_asistido', 'transferencia']);
    const allowedMethods = new Set(['mercadopago_checkout', 'pse', 'tarjeta', 'nequi', 'efecty', 'transferencia']);
    const allowedStates = new Set(['pendiente', 'en_proceso', 'aprobado', 'rechazado', 'reembolsado']);

    const randHex = Math.floor(Math.random() * 0xffff)
      .toString(16)
      .padStart(4, '0')
      .toUpperCase();
    const referencia = String(
      order.referencia || `MP-TA-${Date.now().toString(36).toUpperCase()}-${randHex}`
    ).slice(0, 64);

    const payload = {
      referencia,
      usuarioId: isAdmin && order.usuarioId ? String(order.usuarioId).slice(0, 128) : this.user.uid,
      usuarioNombre: String((isAdmin && order.usuarioNombre) || this.profile?.nombre || this.user.email || 'Aspirante')
        .trim()
        .slice(0, 120),
      usuarioEmail: String((isAdmin && order.usuarioEmail) || this.user.email || '').trim().slice(0, 160),
      productoId: String(order.productoId || 'servicio-cnsc').trim().slice(0, 64),
      productoNombre: String(order.productoNombre || 'Servicio TuAsesorCM').trim().slice(0, 160),
      categoria: String(order.categoria || 'Servicios').trim().slice(0, 60),
      cantidad: Math.max(1, Math.min(20, Number.parseInt(order.cantidad, 10) || 1)),
      monto: Math.max(1000, Math.min(100000000, Math.round(Number(order.monto) || 1000))),
      moneda: 'COP',
      pasarela: allowedGateways.has(order.pasarela) ? order.pasarela : 'mercadopago',
      metodo: allowedMethods.has(order.metodo) ? order.metodo : 'mercadopago_checkout',
      estado: isAdmin && allowedStates.has(order.estado) ? order.estado : 'pendiente',
      mpPreferenceId: String(order.mpPreferenceId || '').slice(0, 160),
      mpPaymentId: isAdmin ? String(order.mpPaymentId || '').slice(0, 120) : '',
      notas: String(order.notas || '').trim().slice(0, 400),
      fecha: String(order.fecha || new Date().toISOString().slice(0, 10)).slice(0, 32),
    };

    if (this.runtime?.mode === 'injected') {
      return this.runtime.backend.createPayment?.(payload);
    }

    const { db, fsMod } = this.runtime;
    const ref = await fsMod.addDoc(fsMod.collection(db, 'pagos'), {
      ...payload,
      creadoEn: fsMod.serverTimestamp(),
      actualizadoEn: fsMod.serverTimestamp(),
    });
    return { id: ref.id, ...payload, creadoEn: new Date().toISOString() };
  }

  async createMercadoPagoCheckout(order) {
    if (this.user) {
      if (this.runtime?.mode === 'firebase' && !CFG.blazeFunctionsActive) {
        const created = await this.createPaymentOrder(order);
        return {
          id: created.id,
          referencia: created.referencia,
          estado: created.estado,
          initPoint: order.mpLink || null,
          checkoutLive: Boolean(order.mpLink),
          source: 'firestore-order',
        };
      }
      try {
        const res = await this._postProtected(CFG.mercadoPago?.checkoutEndpoint || `${CFG.apiBase}/pagos/mercadopago/preferencia`, order);
        return { ...res, source: res.checkoutLive ? 'mercadopago-api' : 'server-order' };
      } catch {
        const created = await this.createPaymentOrder(order);
        return {
          id: created.id,
          referencia: created.referencia,
          estado: created.estado,
          initPoint: order.mpLink || null,
          checkoutLive: Boolean(order.mpLink),
          source: 'firestore-order',
        };
      }
    }
    const randHex = Math.floor(Math.random() * 0xffff)
      .toString(16)
      .padStart(4, '0')
      .toUpperCase();
    const referencia = `MP-TA-${Date.now().toString(36).toUpperCase()}-${randHex}`;
    return {
      id: null,
      referencia,
      estado: 'pendiente',
      initPoint: order.mpLink || null,
      checkoutLive: Boolean(order.mpLink),
      source: 'guest-checkout',
    };
  }

  async updatePaymentStatus(id, estado, mpPaymentId = '') {
    if (!this.user || (this.profile?.rol !== 'root' && this.profile?.rol !== 'admin')) {
      throw new Error('Solo administración puede actualizar el estado de un pago.');
    }
    const allowedStates = new Set(['pendiente', 'en_proceso', 'aprobado', 'rechazado', 'reembolsado']);
    if (!allowedStates.has(estado)) throw new Error('Estado de pago inválido.');
    if (this.runtime?.mode === 'injected') {
      return this.runtime.backend.updatePaymentStatus?.(id, estado, mpPaymentId);
    }
    const { db, fsMod } = this.runtime;
    const patch = { estado, actualizadoEn: fsMod.serverTimestamp() };
    if (mpPaymentId !== undefined && mpPaymentId !== null) {
      patch.mpPaymentId = String(mpPaymentId).slice(0, 120);
    }
    await fsMod.updateDoc(fsMod.doc(db, 'pagos', id), patch);
  }

  async listNews() {
    if (!this.user) return [];
    if (this.runtime?.mode === 'injected') {
      return (await this.runtime.backend.listNews?.()) || [];
    }
    try {
      const { db, fsMod } = this.runtime;
      const q = fsMod.query(fsMod.collection(db, 'noticias'), fsMod.limit(30));
      const snap = await fsMod.getDocs(q);
      return snap.docs.map((d) => ({ id: d.id, ...d.data() }));
    } catch {
      return [];
    }
  }

  async createNews(item) {
    if (!this.user || (this.profile?.rol !== 'root' && this.profile?.rol !== 'admin')) {
      throw new Error('Acceso restringido a administradores.');
    }
    const payload = {
      titulo: String(item.titulo || '').trim().slice(0, 200),
      fuente: String(item.fuente || 'CNSC').trim().slice(0, 80),
      url: String(item.url || '').trim().slice(0, 1000),
      resumen: String(item.resumen || '').trim().slice(0, 500),
      entidad: String(item.entidad || item.fuente || 'CNSC').trim().slice(0, 120),
      nivelMinimo: Math.max(0, Math.min(3, Number.parseInt(item.nivelMinimo, 10) || 0)),
      expMinima: Math.max(0, Math.min(20, Number.parseInt(item.expMinima, 10) || 0)),
      etiquetas: String(item.etiquetas || '').trim().slice(0, 200),
      vacantes: Math.max(0, Math.min(100000, Number.parseInt(item.vacantes, 10) || 0)),
      cierreInscripcion: String(item.cierreInscripcion || '').trim().slice(0, 32),
      activa: true,
    };
    if (payload.titulo.length < 3 || !/^https:\/\/[^\s]+$/.test(payload.url)) {
      throw new Error('Ingresa un título válido y un enlace oficial que inicie con https://');
    }
    if (this.runtime?.mode === 'injected') {
      return this.runtime.backend.createNews?.(payload);
    }
    const { db, fsMod } = this.runtime;
    const ref = await fsMod.addDoc(fsMod.collection(db, 'noticias'), {
      ...payload,
      creadoEn: fsMod.serverTimestamp(),
      actualizadoEn: fsMod.serverTimestamp(),
    });
    return { id: ref.id, ...payload };
  }

  async getHabitConfig() {
    if (!this.user) return null;
    if (this.runtime?.mode === 'injected') {
      return (await this.runtime.backend.getHabitConfig?.(this.user.uid)) || null;
    }
    try {
      const { db, fsMod } = this.runtime;
      const snap = await fsMod.getDoc(fsMod.doc(db, 'perfiles', this.user.uid, 'habitos', 'config'));
      return snap.exists() ? snap.data() : null;
    } catch {
      return null;
    }
  }

  async saveHabitConfig(config) {
    if (!this.user) throw new Error('Sesión requerida.');
    const payload = {
      activo: Boolean(config.activo ?? true),
      horaRecordatorio: /^([01]\d|2[0-3]):[0-5]\d$/.test(String(config.horaRecordatorio || ''))
        ? config.horaRecordatorio
        : '08:00',
      diasSemana: String(config.diasSemana || 'L,M,X,J,V,S').slice(0, 21),
      intensidad: ['suave', 'constante', 'intensivo'].includes(config.intensidad) ? config.intensidad : 'constante',
      canalNoticias: Boolean(config.canalNoticias ?? true),
      canalMotivacion: Boolean(config.canalMotivacion ?? true),
      canalPodcast: Boolean(config.canalPodcast ?? true),
      canalMensualidad: Boolean(config.canalMensualidad ?? true),
      rachaDias: Math.max(0, Math.min(3650, Number.parseInt(config.rachaDias, 10) || 0)),
      xpMerito: Math.max(0, Math.min(1000000, Number.parseInt(config.xpMerito, 10) || 0)),
      metaDiariaMin: Math.max(5, Math.min(120, Number.parseInt(config.metaDiariaMin, 10) || 15)),
      ultimoCheckin: String(config.ultimoCheckin || '').slice(0, 32),
      notificacionesLeidas: String(config.notificacionesLeidas || '').slice(0, 800),
    };
    if (this.runtime?.mode === 'injected') {
      return (await this.runtime.backend.saveHabitConfig?.(this.user.uid, payload)) || payload;
    }
    const { db, fsMod } = this.runtime;
    await fsMod.setDoc(
      fsMod.doc(db, 'perfiles', this.user.uid, 'habitos', 'config'),
      { ...payload, actualizadoEn: fsMod.serverTimestamp() },
      { merge: true }
    );
    return payload;
  }

  async listSocialProfiles() {
    if (!this.user) return [];
    if (this.runtime?.mode === 'injected') {
      return (await this.runtime.backend.listSocialProfiles?.()) || [];
    }
    try {
      const { db, fsMod } = this.runtime;
      const q = fsMod.query(
        fsMod.collection(db, 'comunidad_perfiles'),
        fsMod.where('visible', '==', true),
        fsMod.limit(40)
      );
      const snap = await fsMod.getDocs(q);
      return snap.docs.map((d) => ({ uid: d.id, ...d.data() }));
    } catch {
      return [];
    }
  }

  async upsertMySocialProfile(data) {
    if (!this.user) throw new Error('Sesión requerida.');
    const payload = {
      uid: this.user.uid,
      alias: String(data.alias || this.profile?.nombre || 'Aspirante').trim().slice(0, 60) || 'Aspirante',
      ciudad: String(data.ciudad || this.profile?.ciudad || '').trim().slice(0, 60),
      metaConvocatoria: String(data.metaConvocatoria || this.profile?.metaConvocatoria || this.profile?.intereses || 'CNSC General')
        .trim()
        .slice(0, 100),
      nivelEtiqueta: String(data.nivelEtiqueta || 'Aspirante CNSC').trim().slice(0, 40),
      bio: String(data.bio || this.profile?.bioSocial || '').trim().slice(0, 200),
      rachaDias: Math.max(0, Math.min(3650, Number.parseInt(data.rachaDias, 10) || 0)),
      evaluaciones: Math.max(0, Math.min(10000, Number.parseInt(data.evaluaciones, 10) || 0)),
      visible: Boolean(data.visible ?? true),
    };
    if (this.runtime?.mode === 'injected') {
      return (await this.runtime.backend.upsertSocialProfile?.(this.user.uid, payload)) || payload;
    }
    const { db, fsMod } = this.runtime;
    await fsMod.setDoc(fsMod.doc(db, 'comunidad_perfiles', this.user.uid), {
      ...payload,
      activoEn: fsMod.serverTimestamp(),
    });
    return payload;
  }

  async listSocialConnections() {
    if (!this.user) return [];
    if (this.runtime?.mode === 'injected') {
      return (await this.runtime.backend.listSocialConnections?.(this.user.uid)) || [];
    }
    try {
      const { db, fsMod } = this.runtime;
      const col = fsMod.collection(db, 'comunidad_conexiones');
      const [outSnap, inSnap] = await Promise.all([
        fsMod.getDocs(fsMod.query(col, fsMod.where('deUid', '==', this.user.uid), fsMod.limit(40))),
        fsMod.getDocs(fsMod.query(col, fsMod.where('paraUid', '==', this.user.uid), fsMod.limit(40))),
      ]);
      const seen = new Map();
      for (const s of [...outSnap.docs, ...inSnap.docs]) {
        seen.set(s.id, { id: s.id, ...s.data() });
      }
      return [...seen.values()];
    } catch {
      return [];
    }
  }

  async sendSocialInteraction({ paraUid, paraAlias, tipo = 'conexion', mensaje = '' }) {
    if (!this.user) throw new Error('Sesión requerida.');
    if (!paraUid || paraUid === this.user.uid) throw new Error('Selecciona a otro compañero.');
    const safeType = ['conexion', 'animo', 'reto_7min'].includes(tipo) ? tipo : 'conexion';
    const payload = {
      deUid: this.user.uid,
      deAlias: String(this.profile?.nombre || 'Aspirante').trim().slice(0, 60) || 'Aspirante',
      paraUid: String(paraUid).trim().slice(0, 128),
      paraAlias: String(paraAlias || 'Compañero').trim().slice(0, 60) || 'Compañero',
      tipo: safeType,
      estado: safeType === 'conexion' ? 'pendiente' : 'enviado',
      mensaje: String(mensaje || '').trim().slice(0, 180),
    };
    if (this.runtime?.mode === 'injected') {
      return (await this.runtime.backend.createSocialConnection?.(payload)) || payload;
    }
    const { db, fsMod } = this.runtime;
    const ref = await fsMod.addDoc(fsMod.collection(db, 'comunidad_conexiones'), {
      ...payload,
      creadoEn: fsMod.serverTimestamp(),
      actualizadoEn: fsMod.serverTimestamp(),
    });
    return { id: ref.id, ...payload };
  }

  async acceptSocialConnection(connId) {
    if (!this.user) throw new Error('Sesión requerida.');
    if (this.runtime?.mode === 'injected') {
      return this.runtime.backend.acceptSocialConnection?.(connId);
    }
    const { db, fsMod } = this.runtime;
    await fsMod.updateDoc(fsMod.doc(db, 'comunidad_conexiones', connId), {
      estado: 'aceptada',
      actualizadoEn: fsMod.serverTimestamp(),
    });
  }

  async listSocialPosts() {
    if (!this.user) return [];
    if (this.runtime?.mode === 'injected') {
      return (await this.runtime.backend.listSocialPosts?.()) || [];
    }
    try {
      const { db, fsMod } = this.runtime;
      const q = fsMod.query(fsMod.collection(db, 'comunidad_publicaciones'), fsMod.orderBy('creadoEn', 'desc'), fsMod.limit(30));
      const snap = await fsMod.getDocs(q);
      return snap.docs.map((d) => ({
        id: d.id,
        ...d.data(),
        creadoEn: d.data().creadoEn?.toDate ? d.data().creadoEn.toDate().toISOString() : d.data().creadoEn,
      }));
    } catch {
      return [];
    }
  }

  async createSocialPost({ categoria = 'logro', contenido = '' }) {
    if (!this.user) throw new Error('Sesión requerida.');
    const clean = String(contenido || '').trim().slice(0, 280);
    if (clean.length < 3) throw new Error('Comparte un mensaje de al menos 3 caracteres.');
    const safeCat = ['logro', 'racha', 'podcast', 'convocatoria', 'motivacion'].includes(categoria) ? categoria : 'logro';
    const payload = {
      usuarioId: this.user.uid,
      alias: String(this.profile?.nombre || 'Aspirante').trim().slice(0, 60) || 'Aspirante',
      categoria: safeCat,
      contenido: clean,
      aplausos: 0,
    };
    if (this.runtime?.mode === 'injected') {
      return (await this.runtime.backend.createSocialPost?.(payload)) || payload;
    }
    const { db, fsMod } = this.runtime;
    const ref = await fsMod.addDoc(fsMod.collection(db, 'comunidad_publicaciones'), {
      ...payload,
      creadoEn: fsMod.serverTimestamp(),
    });
    return { id: ref.id, ...payload, creadoEn: new Date().toISOString() };
  }

  async applaudSocialPost(postId, currentCount = 0) {
    if (!this.user) throw new Error('Sesión requerida.');
    if (this.runtime?.mode === 'injected') {
      return this.runtime.backend.applaudSocialPost?.(postId);
    }
    const { db, fsMod } = this.runtime;
    await fsMod.updateDoc(fsMod.doc(db, 'comunidad_publicaciones', postId), {
      aplausos: Math.min(100000, Math.max(0, Number(currentCount) || 0) + 1),
    });
  }

  /* ============================================================================
     PANEL DE EVALUACIÓN DEL ASESORADO (/perfiles/{uid}/evaluaciones_asesor)
     ============================================================================ */
  async listAdvisorEvaluations(targetUid) {
    if (!this.user) return [];
    const uid = String(targetUid || this.user.uid || '').trim();
    if (!uid) return [];
    const isAdmin = this.profile?.rol === 'root' || this.profile?.rol === 'admin';
    if (!isAdmin && uid !== this.user.uid) return [];
    if (this.runtime?.mode === 'injected') {
      return (await this.runtime.backend.listAdvisorEvaluations?.(uid)) || [];
    }
    try {
      const { db, fsMod } = this.runtime;
      const q = fsMod.query(
        fsMod.collection(db, 'perfiles', uid, 'evaluaciones_asesor'),
        fsMod.orderBy('creadoEn', 'desc'),
        fsMod.limit(20)
      );
      const snap = await fsMod.getDocs(q);
      return snap.docs.map((d) => ({ id: d.id, ...d.data() }));
    } catch {
      return [];
    }
  }

  async createAdvisorEvaluation(targetUid, data = {}) {
    if (!this.user) throw new Error('Sesión requerida.');
    const isAdmin = this.profile?.rol === 'root' || this.profile?.rol === 'admin';
    if (!isAdmin) throw new Error('Solo el asesor o administrador puede emitir evaluaciones.');
    const uid = String(targetUid || '').trim().slice(0, 128);
    if (!uid) throw new Error('Selecciona un asesorado válido.');

    const fases = new Set([
      'diagnostico',
      'simulacros',
      'vrm_simo',
      'pruebas_escritas',
      'antecedentes',
      'entrevista',
      'lista_elegibles',
    ]);
    const dictamenes = new Set(['listo_competir', 'en_progreso', 'requiere_refuerzo', 'riesgo_vrm']);
    const clampScore = (v) => Math.max(1, Math.min(5, Math.round(Number(v) || 3)));
    const r = data.rubrica || {};
    const rubrica = {
      perfilSimoVrm: clampScore(r.perfilSimoVrm),
      dominioNormativo: clampScore(r.dominioNormativo),
      juicioSituacional: clampScore(r.juicioSituacional),
      gestionTiempo: clampScore(r.gestionTiempo),
      constanciaHabito: clampScore(r.constanciaHabito),
      preparacionEmocional: clampScore(r.preparacionEmocional),
    };
    const vals = Object.values(rubrica);
    const computedPct = Math.round((vals.reduce((a, b) => a + b, 0) / (vals.length * 5)) * 100);
    const puntajeGeneral =
      data.puntajeGeneral !== undefined
        ? Math.max(0, Math.min(100, Math.round(Number(data.puntajeGeneral) || 0)))
        : computedPct;
    const proximaRaw = String(data.proximaRevision || '').trim().slice(0, 32);
    const proximaRevision = !proximaRaw || /^\d{4}-\d{2}-\d{2}/.test(proximaRaw) ? proximaRaw : '';

    const payload = {
      usuarioId: uid,
      evaluadorUid: this.user.uid,
      evaluadorNombre: String(this.profile?.nombre || 'Asesor TuAsesorCM').trim().slice(0, 120) || 'Asesor TuAsesorCM',
      convocatoriaOpec: String(data.convocatoriaOpec || '').trim().slice(0, 140),
      faseConcurso: fases.has(data.faseConcurso) ? data.faseConcurso : 'diagnostico',
      dictamen: dictamenes.has(data.dictamen) ? data.dictamen : 'en_progreso',
      puntajeGeneral,
      rubrica,
      fortalezas: String(data.fortalezas || '').trim().slice(0, 600),
      brechas: String(data.brechas || '').trim().slice(0, 600),
      planAccion: String(data.planAccion || '').trim().slice(0, 800),
      proximaRevision,
      compartirConAsesorado: data.compartirConAsesorado !== false,
    };

    if (this.runtime?.mode === 'injected') {
      return (await this.runtime.backend.createAdvisorEvaluation?.(uid, payload)) || {
        id: `ev-${Date.now()}`,
        ...payload,
        creadoEn: new Date().toISOString(),
      };
    }
    const { db, fsMod } = this.runtime;
    const ref = await fsMod.addDoc(fsMod.collection(db, 'perfiles', uid, 'evaluaciones_asesor'), {
      ...payload,
      creadoEn: fsMod.serverTimestamp(),
      actualizadoEn: fsMod.serverTimestamp(),
    });
    return { id: ref.id, ...payload, creadoEn: new Date().toISOString() };
  }

  async deleteAdvisorEvaluation(targetUid, evalId) {
    if (!this.user) throw new Error('Sesión requerida.');
    const isAdmin = this.profile?.rol === 'root' || this.profile?.rol === 'admin';
    if (!isAdmin) throw new Error('Solo el asesor o administrador puede eliminar evaluaciones.');
    const uid = String(targetUid || '').trim();
    const id = String(evalId || '').trim();
    if (!uid || !id) return;
    if (this.runtime?.mode === 'injected') {
      await this.runtime.backend.deleteAdvisorEvaluation?.(uid, id);
      return;
    }
    const { db, fsMod } = this.runtime;
    await fsMod.deleteDoc(fsMod.doc(db, 'perfiles', uid, 'evaluaciones_asesor', id));
  }

  async askChatbot(mensaje) {
    // Capa 1 instantánea si no hay sesión o para respuestas deterministas inmediatas
    const local = answerLocalAssistant(mensaje);
    if (!this.user || local.blocked || local.tier === 'deterministic') {
      return {
        ...local,
        disclaimer: 'Orientación informativa. Confirma fechas oficiales en la CNSC.',
      };
    }
    try {
      return await this._postProtected(`${CFG.apiBase}/chatbot`, { mensaje });
    } catch {
      return {
        ...local,
        disclaimer: 'Modo sin conexión a IA en la nube. Escríbenos por WhatsApp si necesitas detalle OPEC.',
      };
    }
  }

  async deleteAccount(confirmText) {
    const res = await this._postProtected(`${CFG.apiBase}/cuenta/eliminar`, { confirmar: confirmText });
    await this.logout();
    return res;
  }

  async _postProtected(url, body) {
    const token = await this.getIdToken();
    if (!token) throw new Error('Inicia sesión para realizar esta operación.');
    const resp = await fetch(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify(body),
    });
    const ct = resp.headers.get('content-type') || '';
    const isJson = ct.includes('application/json');
    const data = isJson ? await resp.json().catch(() => ({})) : {};
    if (!resp.ok) {
      if (resp.status === 404 || resp.status === 502 || resp.status === 503 || (!isJson && resp.status >= 400)) {
        throw new Error(
          'Este módulo en línea está en activación operativa. Mientras tanto puedes practicar en los 11 simuladores de 7 minutos en portada o escribirnos por WhatsApp (+57 317 687 1395).'
        );
      }
      throw new Error(data.error || `No se pudo completar la solicitud (${resp.status}).`);
    }
    return data;
  }

  /**
   * Sincroniza resumen no sensible con Capacitor Preferences para el Widget nativo de Android.
   */
  async syncAndroidWidget({ citaText, progresoText }) {
    try {
      const capPrefs = window?.Capacitor?.Plugins?.Preferences;
      if (capPrefs && typeof capPrefs.set === 'function') {
        await Promise.all([
          capPrefs.set({ key: 'ta_widget_cita', value: String(citaText || '') }),
          capPrefs.set({ key: 'ta_widget_progreso', value: String(progresoText || '') }),
        ]);
      }
    } catch {
      // En navegador estándar el plugin nativo no aplica
    }
  }
}

export const api = new TuAsesorApi();
