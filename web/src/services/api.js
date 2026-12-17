/**
 * Capa unificada de datos, autenticación, RBAC, widgets Android (Capacitor) y Cloud Functions.
 * Garantiza:
 *  - Fix P0 Logout: await signOut() ANTES de limpiar estado local + limpieza de Storage de sesión.
 *  - Cero PII en localStorage.
 *  - Calificación, Chatbot Capa 2, Admin RBAC y Eliminación de Cuenta 100 % vía backend autenticado.
 */
import { CFG } from '../../config.js';
import { answerLocalAssistant } from '../core/guardrails.js';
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
  preferenciasWidget: {},
});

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
        sessionStorage.clear();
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
      nombre: String(patch.nombre ?? '').trim().slice(0, 120),
      ciudad: String(patch.ciudad ?? '').trim().slice(0, 80),
      cargo: String(patch.cargo ?? '').trim().slice(0, 120),
      expAnios: Math.max(0, Math.min(70, Number.parseInt(patch.expAnios, 10) || 0)),
      intereses: String(patch.intereses ?? '').trim().slice(0, 300),
      nivelEstudios: Math.max(0, Math.min(3, Number.parseInt(patch.nivelEstudios, 10) || 0)),
      autoevaluacion: Array.isArray(patch.autoevaluacion)
        ? patch.autoevaluacion.slice(0, 3).map((v) => Math.max(1, Math.min(5, Number(v) || 3)))
        : [3, 3, 3],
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
    return this._postProtected(`${CFG.apiBase}/calificar`, payload);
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
        'Este documento PDF/ZIP está indexado y listo para sincronizarse con Firebase Cloud Storage (npm run training:upload) o consultarse en servidor local (npm run dev).',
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
    const snap = await fsMod.getDocs(q);
    return snap.docs.map((d) => {
      const data = d.data();
      return {
        id: d.id,
        ...data,
        creadoEn: data.creadoEn?.toDate ? data.creadoEn.toDate().toISOString() : data.creadoEn,
      };
    });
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
    // En Firebase Spark (sin Cloud Functions/Blaze), la habilitación de `puedePruebas`
    // está autorizada y validada por `firestore.rules` Zero-Trust (solo admin/root).
    // Cualquier cambio de `rol` exige siempre Cloud Function `/api/admin/usuario` + Custom Claims.
    if (this.runtime?.mode === 'firebase' && typeof patch?.puedePruebas === 'boolean' && !patch?.rol) {
      const { db, fsMod } = this.runtime;
      await fsMod.updateDoc(fsMod.doc(db, 'perfiles', targetUid), {
        puedePruebas: Boolean(patch.puedePruebas),
        actualizadoEn: fsMod.serverTimestamp(),
      });
      return { ok: true, targetUid, puedePruebas: Boolean(patch.puedePruebas), mode: 'firestore-spark' };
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
          'Esta acción en la nube requiere activar Cloud Functions (plan Blaze, actualmente aplazado). En local (127.0.0.1:8080) y en los 11 simuladores de 7 min en portada funciona sin Blaze.'
        );
      }
      throw new Error(data.error || `Error de servidor (${resp.status}).`);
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
