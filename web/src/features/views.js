/**
 * Renderizado seguro (100 % createElement / textContent) de todas las vistas de Tú Asesor.
 */
import { CFG } from '../../config.js';
import {
  $,
  buildGoogleCalendarUrl,
  clear,
  el,
  escapeCsvCell,
  formatDateCO,
  formatShortDateCO,
  setStatus,
} from '../core/dom.js';
import { validateAppointmentInput } from '../core/guardrails.js';
import { api } from '../services/api.js';
import { computeProfileCompleteness, renderDashboardWidgets } from '../widgets/dashboardWidgets.js';
import { renderExecutiveAdminCenter } from './adminCenter.js';
import { getAnalyticsConsent, setAnalyticsConsent } from './consent.js';
import { renderWellnessCoachSection } from './wellnessCoach.js';

const SERVICIOS = [
  [
    'Verificación de perfiles por convocatoria',
    'Validamos que tu formación académica y experiencia cumplan exactamente los requisitos mínimos de la OPEC.',
  ],
  [
    'Selección estratégica de vacante',
    'Analizamos afinidad, competencia y objetivos para elegir la vacante con mayor probabilidad de éxito.',
  ],
  [
    'Verificación y optimización SIMO',
    'Auditamos certificados y hoja de vida en SIMO para blindarte en la etapa de verificación de requisitos mínimos.',
  ],
  [
    'Material y simulacros alineados al manual',
    'Entrena con bancos de preguntas evaluados en servidor y seguimiento real de tu progreso.',
  ],
];

const NOTICIAS_CURADAS = [
  {
    titulo: 'Concurso docente: inscripciones reprogramadas hacia 2027 (RCN Radio)',
    url: 'https://newsroom.rcnradio.com/colombia/concurso-docente-2026-cnsc-cambia-fechas-de-inscripcion-y-asi-queda-el-cronograma',
    fuente: 'RCN Radio',
  },
  {
    titulo: 'Cifras de vacantes reportadas por la CNSC en 2026 (Pulzo)',
    url: 'https://www.pulzo.com/nacion/cnsc-reporto-65000-vacantes-2026-PP5371893',
    fuente: 'Pulzo',
  },
];

const ACTITUDES = ['Disciplina de estudio', 'Trabajo en equipo', 'Orientación al servicio'];
const NIVELES_ESTUDIO = ['Sin indicar', 'Bachiller', 'Técnico o tecnólogo', 'Profesional'];
const encajePesos = [40, 40, 20];

export function initLandingStatic() {
  const ruta = $('serv-list');
  if (ruta && !ruta.children.length) {
    for (const [titulo, desc] of SERVICIOS) {
      const li = el('li', null, ruta);
      el('b', titulo, li);
      el('span', desc, li, { className: 'hint' });
    }
  }

  // Vista previa interactiva del Simulador de Encaje OPEC directo en Portada (sin login)
  const opecPreview = $('landing-opec-preview');
  if (opecPreview && !opecPreview.dataset.bound) {
    opecPreview.dataset.bound = '1';
    clear(opecPreview);
    const grid = el('div', null, opecPreview, { className: 'opec-preview-grid' });
    const controls = el('div', null, grid);
    const results = el('div', null, grid);

    const estF = el('div', null, controls, { className: 'field' });
    el('label', 'Tu nivel educativo actual', estF, { for: 'preview-opec-est' });
    const estSel = el('select', null, estF, { id: 'preview-opec-est' });
    [
      ['1', 'Secundaria / Bachiller (o recién egresado)'],
      ['2', 'Técnico laboral / Tecnólogo'],
      ['3', 'Profesional / Universitario graduado'],
    ].forEach(([v, l]) => el('option', l, estSel, { value: v }));
    estSel.value = '1';

    const expF = el('div', null, controls, { className: 'field' });
    const expHead = el('div', null, expF, { className: 'range-head' });
    el('label', 'Años de experiencia certificable', expHead, { for: 'preview-opec-exp' });
    const expOut = el('output', '0 años', expHead, { for: 'preview-opec-exp' });
    const expRange = el('input', null, expF, {
      id: 'preview-opec-exp',
      type: 'range',
      min: 0,
      max: 10,
      value: 0,
    });

    const waBtn = el('a', 'Validar mi OPEC real por WhatsApp →', controls, {
      href: CFG.contact.whatsappCatalogUrl,
      target: '_blank',
      rel: 'noopener noreferrer',
      className: 'btn btn-compact btn-primary-glow',
    });

    const paintPreview = () => {
      const est = Number(estSel.value);
      const exp = Number(expRange.value);
      expOut.textContent = exp === 1 ? '1 año' : `${exp} años`;
      clear(results);

      const tracks = [
        { nombre: 'Nivel Asistencial (ej. CVC Secretario Cód. 4178 · 0 exp.)', reqEst: 1, reqExp: 0 },
        { nombre: 'Nivel Técnico / Tecnólogo', reqEst: 2, reqExp: 1 },
        { nombre: 'Nivel Profesional', reqEst: 3, reqExp: 2 },
      ];
      let best = tracks[0];
      let bestPct = 0;

      for (const t of tracks) {
        const sEst = est >= t.reqEst ? 1 : 0;
        const sExp = t.reqExp > 0 ? Math.max(0, Math.min(1, exp / t.reqExp)) : 1;
        const pct = Math.round((sEst * 0.65 + sExp * 0.35) * 100);
        if (pct > bestPct) {
          bestPct = pct;
          best = t;
        }
        const row = el('div', null, results, { className: 'opec-preview-row' });
        const head = el('div', null, row, { className: 'widget-head', style: 'margin-bottom:4px' });
        el('strong', t.nombre, head, { style: 'font-size:0.9rem' });
        el('span', `${pct} %`, head, { className: 'widget-badge' });
        el('progress', `${pct}%`, row, { max: 100, value: pct, 'aria-label': `Afinidad ${t.nombre}` });
      }

      const estTxt = estSel.options[estSel.selectedIndex]?.textContent || '';
      waBtn.href = `https://wa.me/${CFG.contact.whatsappNumber}?text=${encodeURIComponent(
        `Hola Tú Asesor, probé el simulador rápido en portada (${estTxt}, ${exp} años de exp.). Mi mayor afinidad salió en ${best.nombre} (${bestPct}%). Quiero evaluar vacantes OPEC.`
      )}`;
    };

    estSel.addEventListener('change', paintPreview);
    expRange.addEventListener('input', paintPreview);
    paintPreview();
  }

  // Conexiones sociales: enlaces sin rastreo + Web Share API nativa (Android/iOS/Web)
  const shareUrl = CFG.contact.whatsappPortfolioUrl;
  const encUrl = encodeURIComponent(shareUrl);
  const encText = encodeURIComponent(CFG.contact.shareText);

  const fb = $('share-fb');
  const x = $('share-x');
  const li = $('share-li');
  const wa = $('share-wa');
  const nativeBtn = $('share-native');

  if (fb) fb.href = `https://www.facebook.com/sharer/sharer.php?u=${encUrl}`;
  if (x) x.href = `https://x.com/intent/tweet?text=${encText}&url=${encUrl}`;
  if (li) li.href = `https://www.linkedin.com/sharing/share-offsite/?url=${encUrl}`;
  if (wa) wa.href = `https://wa.me/?text=${encText}%20${encUrl}`;

  if (nativeBtn) {
    nativeBtn.addEventListener('click', async () => {
      const msg = $('share-msg');
      try {
        const capShare = window?.Capacitor?.Plugins?.Share;
        if (capShare && typeof capShare.share === 'function') {
          await capShare.share({ title: CFG.appName, text: CFG.contact.shareText, url: shareUrl });
          setStatus(msg, 'Enlace compartido.', 'ok');
          return;
        }
        if (navigator.share) {
          await navigator.share({ title: CFG.appName, text: CFG.contact.shareText, url: shareUrl });
          setStatus(msg, 'Enlace compartido.', 'ok');
          return;
        }
        await navigator.clipboard.writeText(shareUrl);
        setStatus(msg, 'Enlace copiado al portapapeles.', 'ok');
      } catch {
        setStatus(msg, 'Usa los botones de redes para compartir.', '');
      }
    });
  }

  const noticiasBox = $('d-noticias');
  if (noticiasBox && !noticiasBox.children.length) {
    for (const n of NOTICIAS_CURADAS) {
      const card = el('article', null, noticiasBox, { className: 'card' });
      el('a', n.titulo, card, {
        href: n.url,
        target: '_blank',
        rel: 'noopener noreferrer',
        style: 'font-weight:700;color:var(--tx)',
      });
      el('div', `Fuente: ${n.fuente}`, card, { className: 'hint' });
    }
    el(
      'p',
      'Selección editorial de referencia. Verifica siempre cronogramas y acuerdos vigentes directamente en cnsc.gov.co.',
      noticiasBox,
      { className: 'hint' }
    );
  }
}

export function renderLoginView({ onLoginSuccess }) {
  const box = $('login-box');
  if (!box) return;
  clear(box);

  if (api.runtime && api.runtime.mode !== 'firebase' && api.runtime.mode !== 'injected') {
    el('h3', 'Acceso seguro en preparación', box);
    el('p', api.runtime.error || 'El proveedor de autenticación seguro no respondió.', box, {
      className: 'status-msg is-error',
      role: 'alert',
    });
    el(
      'p',
      'Por política Zero-Trust de Tú Asesor, el acceso de demostración sin contraseña está deshabilitado permanentemente.',
      box,
      { className: 'hint' }
    );
    return;
  }

  const form = el('form', null, box, { id: 'login-form', noValidate: false });

  const emailField = el('div', null, form, { className: 'field' });
  el('label', 'Correo electrónico o usuario', emailField, { for: 'login-email' });
  const emailInput = el('input', null, emailField, {
    id: 'login-email',
    name: 'email',
    type: 'text',
    inputmode: 'email',
    required: true,
    autocomplete: 'username',
    autocorrect: 'off',
    autocapitalize: 'none',
    spellcheck: false,
    enterkeyhint: 'next',
    placeholder: 'usuario o correo@ejemplo.com',
  });

  const passField = el('div', null, form, { className: 'field' });
  el('label', 'Contraseña', passField, { for: 'login-password' });
  const passWrap = el('div', null, passField, { className: 'password-wrap' });
  const passInput = el('input', null, passWrap, {
    id: 'login-password',
    name: 'password',
    type: 'password',
    required: true,
    minLength: 6,
    autocomplete: 'current-password',
    enterkeyhint: 'done',
    placeholder: '••••••••',
  });
  const toggleBtn = el('button', 'Mostrar', passWrap, {
    type: 'button',
    className: 'btn-secondary btn-compact',
    'aria-pressed': 'false',
    'aria-label': 'Mostrar contraseña',
  });
  toggleBtn.addEventListener('click', () => {
    const showing = passInput.type === 'text';
    passInput.type = showing ? 'password' : 'text';
    toggleBtn.textContent = showing ? 'Mostrar' : 'Ocultar';
    toggleBtn.setAttribute('aria-pressed', String(!showing));
    toggleBtn.setAttribute('aria-label', showing ? 'Mostrar contraseña' : 'Ocultar contraseña');
  });

  const actions = el('div', null, form, { className: 'cta-row' });
  const submitBtn = el('button', 'Entrar a mi cuenta', actions, { type: 'submit', id: 'login-submit' });
  const resetBtn = el('button', 'Recuperar contraseña', actions, {
    type: 'button',
    className: 'btn-secondary',
  });

  const msg = el('p', '', form, {
    id: 'login-msg',
    className: 'status-msg',
    role: 'status',
    'aria-live': 'polite',
  });

  el(
    'p',
    'El acceso es exclusivo para aspirantes habilitados por Tú Asesor (registro público cerrado por seguridad).',
    box,
    { className: 'hint' }
  );

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (!form.reportValidity()) return;
    submitBtn.disabled = true;
    setStatus(msg, 'Verificando credenciales seguras...');
    try {
      await api.login(emailInput.value.trim(), passInput.value);
      passInput.value = '';
      setStatus(msg, 'Sesión iniciada.', 'ok');
      onLoginSuccess();
    } catch {
      setStatus(msg, 'Correo o contraseña incorrectos, o cuenta deshabilitada.', 'error');
      passInput.focus();
    } finally {
      submitBtn.disabled = false;
    }
  });

  resetBtn.addEventListener('click', async () => {
    const mail = emailInput.value.trim();
    if (!mail) {
      setStatus(msg, 'Escribe tu correo electrónico arriba para enviarte el enlace de recuperación.', 'error');
      emailInput.focus();
      return;
    }
    resetBtn.disabled = true;
    try {
      await api.sendPasswordReset(mail);
      setStatus(msg, 'Si tu correo está registrado, recibirás un enlace para restablecer tu contraseña.', 'ok');
    } catch {
      setStatus(msg, 'No se pudo enviar el correo de recuperación en este momento.', 'error');
    } finally {
      resetBtn.disabled = false;
    }
  });
}

export async function renderMiPanelView() {
  const box = $('d-mio');
  if (!box || !api.profile) return;
  clear(box);
  el('p', 'Cargando tus widgets y acompañamiento integral...', box, { className: 'hint' });

  const [tasks, results, appointments, wellnessHistory] = await Promise.all([
    api.listTasks(),
    api.listResults(),
    api.listAppointments(),
    api.listWellness(),
  ]);

  const redraw = async () => renderMiPanelView();

  renderDashboardWidgets(box, {
    profile: api.profile,
    tasks,
    results,
    appointments,
    onCreateTask: async (titulo) => {
      await api.createTask(titulo);
      await redraw();
    },
    onToggleTask: async (id, done) => {
      await api.toggleTask(id, done);
      await redraw();
    },
    onDeleteTask: async (id) => {
      await api.deleteTask(id);
      await redraw();
    },
    onSyncWidget: (summary) => api.syncAndroidWidget(summary),
  });

  renderWellnessCoachSection(box, {
    profile: api.profile,
    results,
    tasks,
    appointments,
    wellnessHistory,
    onSaveCheckin: async (entry) => {
      await api.saveWellnessCheckin(entry);
    },
    onQuickTask: async (titulo) => {
      await api.createTask(titulo, 'media');
      await redraw();
    },
  });
}

export function renderPerfilView({ onAccountDeleted }) {
  const box = $('d-perfil');
  if (!box || !api.profile) return;
  clear(box);

  const p = api.profile;
  const card = el('div', null, box, { className: 'card' });
  const form = el('form', null, card, { id: 'perfil-form' });

  const fields = [
    ['nombre', 'Nombre completo', 'text', p.nombre, 120],
    ['ciudad', 'Ciudad', 'text', p.ciudad, 80],
    ['cargo', 'Cargo actual o aspirado', 'text', p.cargo, 120],
    ['expAnios', 'Años de experiencia laboral', 'number', p.expAnios ?? 0, null],
    ['intereses', 'Convocatorias o áreas de interés', 'text', p.intereses, 300],
  ];

  const refs = {};
  for (const [key, labelTxt, type, val, maxLength] of fields) {
    const f = el('div', null, form, { className: 'field' });
    const id = `perfil-${key}`;
    el('label', labelTxt, f, { for: id });
    refs[key] = el('input', null, f, {
      id,
      name: key,
      type,
      value: val ?? '',
      maxLength: maxLength || undefined,
      min: type === 'number' ? 0 : undefined,
      max: type === 'number' ? 70 : undefined,
    });
  }

  const estField = el('div', null, form, { className: 'field' });
  el('label', 'Nivel de estudios terminado', estField, { for: 'perfil-estudios' });
  const estSelect = el('select', null, estField, { id: 'perfil-estudios', name: 'nivelEstudios' });
  NIVELES_ESTUDIO.forEach((txt, idx) => el('option', txt, estSelect, { value: idx }));
  estSelect.value = String(p.nivelEstudios ?? 0);

  const actValues = Array.isArray(p.autoevaluacion) && p.autoevaluacion.length === 3 ? [...p.autoevaluacion] : [3, 3, 3];
  const actInputs = ACTITUDES.map((titulo, idx) => {
    const f = el('div', null, form, { className: 'field' });
    const id = `perfil-act-${idx}`;
    const head = el('div', null, f, { className: 'range-head' });
    el('label', `${titulo} (1 a 5)`, head, { for: id });
    const out = el('output', `${actValues[idx]}/5`, head, { for: id });
    const range = el('input', null, f, {
      id,
      type: 'range',
      min: 1,
      max: 5,
      value: actValues[idx],
    });
    range.addEventListener('input', () => {
      out.textContent = `${range.value}/5`;
    });
    return range;
  });

  const saveBtn = el('button', 'Guardar perfil', form, { type: 'submit', id: 'perfil-save' });
  const msg = el('p', '', form, { className: 'status-msg', role: 'status', 'aria-live': 'polite' });

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    saveBtn.disabled = true;
    setStatus(msg, 'Guardando cambios en Firebase...');
    try {
      await api.updateMyProfile({
        nombre: refs.nombre.value,
        ciudad: refs.ciudad.value,
        cargo: refs.cargo.value,
        expAnios: refs.expAnios.value,
        intereses: refs.intereses.value,
        nivelEstudios: estSelect.value,
        autoevaluacion: actInputs.map((i) => Number(i.value)),
      });
      setStatus(msg, 'Perfil actualizado correctamente.', 'ok');
    } catch (err) {
      setStatus(msg, err.message || 'No se pudo actualizar el perfil.', 'error');
    } finally {
      saveBtn.disabled = false;
    }
  });

  // Tarjeta de Seguridad de Cuenta, Privacidad y Eliminación (Google Play Store + Ley 1581)
  const secCard = el('article', null, box, { className: 'card' });
  el('h3', 'Seguridad de la cuenta y privacidad (Ley 1581 / Google Play)', secCard);
  el('p', `Cuenta activa: ${p.email || p.uid} · Rol: ${p.rol}`, secCard, { className: 'hint' });

  const consentState = getAnalyticsConsent() === 'granted' ? 'Activada (con tu permiso)' : 'Desactivada';
  const consentP = el('p', `Medición analítica opcional: ${consentState}`, secCard, { className: 'hint' });
  const secActions = el('div', null, secCard, { className: 'cta-row' });

  const toggleConsentBtn = el(
    'button',
    getAnalyticsConsent() === 'granted' ? 'Desactivar analítica' : 'Permitir analítica',
    secActions,
    { type: 'button', className: 'btn-secondary btn-compact' }
  );
  toggleConsentBtn.addEventListener('click', () => {
    const next = getAnalyticsConsent() === 'granted' ? 'denied' : 'granted';
    setAnalyticsConsent(next);
    consentP.textContent = `Medición analítica opcional: ${next === 'granted' ? 'Activada (con tu permiso)' : 'Desactivada'}`;
    toggleConsentBtn.textContent = next === 'granted' ? 'Desactivar analítica' : 'Permitir analítica';
  });

  if (p.rol !== 'root') {
    const delOpenBtn = el('button', 'Eliminar mi cuenta y datos', secActions, {
      type: 'button',
      id: 'open-delete-account',
      className: 'btn-danger btn-compact',
    });

    const dialog = el('dialog', null, secCard, { className: 'app-dialog', id: 'delete-account-dialog' });
    el('h3', 'Confirmar eliminación definitiva de cuenta', dialog);
    el(
      'p',
      'Esta acción elimina permanentemente tu perfil, tareas, citas y resultados en Firebase Auth y Firestore. Escribe ELIMINAR para confirmar.',
      dialog,
      { className: 'hint' }
    );
    const delForm = el('form', null, dialog);
    const delField = el('div', null, delForm, { className: 'field' });
    el('label', 'Palabra de confirmación', delField, { for: 'confirm-delete-input' });
    const confirmInput = el('input', null, delField, {
      id: 'confirm-delete-input',
      type: 'text',
      required: true,
      placeholder: 'ELIMINAR',
    });
    const delMsg = el('p', '', delForm, { className: 'status-msg', role: 'status', 'aria-live': 'polite' });
    const dlgBtns = el('div', null, delForm, { className: 'cta-row' });
    const confirmBtn = el('button', 'Eliminar definitivamente', dlgBtns, {
      type: 'submit',
      className: 'btn-danger btn-compact',
    });
    const cancelBtn = el('button', 'Cancelar', dlgBtns, {
      type: 'button',
      className: 'btn-secondary btn-compact',
    });

    delOpenBtn.addEventListener('click', () => dialog.showModal());
    cancelBtn.addEventListener('click', () => dialog.close());
    delForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      if (confirmInput.value.trim().toUpperCase() !== 'ELIMINAR') {
        setStatus(delMsg, 'Debes escribir exactamente ELIMINAR.', 'error');
        return;
      }
      confirmBtn.disabled = true;
      setStatus(delMsg, 'Eliminando cuenta y datos...');
      try {
        await api.deleteAccount('ELIMINAR');
        dialog.close();
        if (typeof onAccountDeleted === 'function') onAccountDeleted();
      } catch (err) {
        setStatus(delMsg, err.message || 'No se pudo eliminar la cuenta.', 'error');
      } finally {
        confirmBtn.disabled = false;
      }
    });
  }
}

export function renderEncajeView() {
  const box = $('d-encaje');
  if (!box || !api.profile) return;
  clear(box);

  const p = api.profile;
  const controlsCard = el('div', null, box, { className: 'card' });
  const resultsBox = el('div', null, box);

  const renderBars = () => {
    clear(resultsBox);
    const sum = encajePesos.reduce((a, b) => a + b, 0);
    const est = Number(p.nivelEstudios || 0);
    const exp = Number(p.expAnios || 0);
    const act = Array.isArray(p.autoevaluacion) ? p.autoevaluacion : [3, 3, 3];
    const actNorm = act.reduce((a, v) => a + (Number(v) || 3), 0) / 15;

    const perfiles = [
      ['Profesional TIC', 3, 2],
      ['Técnico TIC', 2, 1],
      ['Asistencial administrativo', 1, 0],
    ];
    for (const [nombre, reqEst, reqExp] of perfiles) {
      const vec = [
        est >= reqEst ? 1 : 0,
        reqExp ? Math.max(0, Math.min(1, exp / reqExp)) : 1,
        actNorm,
      ];
      const pct = sum ? Math.round((vec.reduce((a, v, i) => a + v * encajePesos[i], 0) / sum) * 100) : 0;
      const card = el('article', null, resultsBox, { className: 'card' });
      const head = el('div', null, card, { className: 'widget-head' });
      el('b', nombre, head);
      el('span', `${pct} %`, head, { className: 'widget-badge' });
      el('progress', `${pct}%`, card, { max: 100, value: pct, 'aria-label': `Encaje ${nombre}` });
      if (!vec[0]) {
        el('small', 'Revisa el requisito mínimo de estudios en tu perfil.', card);
      }
    }
  };

  ['Peso de estudios', 'Peso de experiencia', 'Peso actitudinal'].forEach((labelTxt, idx) => {
    const f = el('div', null, controlsCard, { className: 'field' });
    const id = `encaje-peso-${idx}`;
    const head = el('div', null, f, { className: 'range-head' });
    el('label', labelTxt, head, { for: id });
    const out = el('output', `${encajePesos[idx]} %`, head, { for: id });
    const range = el('input', null, f, { id, type: 'range', min: 0, max: 100, value: encajePesos[idx] });
    range.addEventListener('input', () => {
      encajePesos[idx] = Number(range.value);
      out.textContent = `${encajePesos[idx]} %`;
      renderBars();
    });
  });

  el('small', 'Simulador orientador basado en tu perfil real. No reemplaza la verificación oficial OPEC de la CNSC.', box);
  renderBars();
}

export async function renderPruebasView() {
  const box = $('quiz-box');
  if (!box || !api.profile) return;
  clear(box);

  const canTake = api.profile.rol === 'root' || api.profile.rol === 'admin' || Boolean(api.profile.puedePruebas);
  if (!canTake) {
    const card = el('div', null, box, { className: 'card' });
    el('p', 'Aún no tienes habilitado el permiso para presentar pruebas.', card);
    el('p', 'Solicita la activación al administrador de Tú Asesor por WhatsApp.', card, { className: 'hint' });
    return;
  }

  el('p', 'Cargando preguntas desde el servidor...', box, { className: 'hint' });
  const preguntas = await api.listQuestions();
  clear(box);

  const banner = el('article', null, box, { className: 'card' });
  const bHead = el('div', null, banner, { className: 'widget-head' });
  el('b', 'Banco ampliado: 64 simulacros (3.260 preguntas TRI) y 6 cursos', bHead);
  el('span', 'Material Concursos', bHead, { className: 'widget-badge' });
  el(
    'p',
    'Además del examen rápido de diagnóstico abajo, puedes presentar simulacros completos por Ley, Nivel (Asistencial/Técnico/Profesional), Comportamental/PJS y Convocatoria (DIAN, SENA, Fiscalía, PGN, Docente, ESE) con retroalimentación normativa.',
    banner,
    { className: 'hint' }
  );
  el('a', 'Abrir Centro de Entrenamiento →', banner, { href: '#entrenamiento', className: 'btn btn-compact' });

  if (!preguntas.length) {
    const card = el('div', null, box, { className: 'card' });
    el('p', 'Todavía no hay preguntas activas publicadas en el examen rápido base.', card);
    return;
  }

  const form = el('form', null, box, { id: 'quiz-form' });
  preguntas.forEach((q, idx) => {
    const fs = el('fieldset', null, form, { className: 'card' });
    el('legend', `${idx + 1}. ${q.enunciado}`, fs, { style: 'font-weight:700;padding:0 6px' });
    (q.opciones || []).forEach((opt, optIdx) => {
      const label = el('label', null, fs, { className: 'field-inline' });
      el('input', null, label, {
        type: 'radio',
        name: `q_${q.id}`,
        value: String(optIdx),
        required: true,
      });
      el('span', opt, label);
    });
  });

  const submitBtn = el('button', 'Enviar respuestas para calificación segura', form, {
    type: 'submit',
    id: 'quiz-submit',
  });
  const msg = el('p', '', form, {
    id: 'quiz-msg',
    className: 'status-msg',
    role: 'status',
    'aria-live': 'polite',
  });

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const respuestas = [];
    for (const q of preguntas) {
      const checked = form.querySelector(`input[name="q_${q.id}"]:checked`);
      if (!checked) {
        setStatus(msg, 'Responde todas las preguntas antes de enviar.', 'error');
        return;
      }
      respuestas.push({ preguntaId: q.id, seleccion: Number(checked.value) });
    }
    submitBtn.disabled = true;
    setStatus(msg, 'Calificando en servidor (claves protegidas)...');
    try {
      const res = await api.submitQuiz(respuestas);
      setStatus(
        msg,
        `Resultado verificado: ${res.puntaje} de ${res.total} (${res.porcentaje} %). Guardado en Informes.`,
        'ok'
      );
    } catch (err) {
      setStatus(msg, err.message || 'No se pudo calificar la prueba.', 'error');
    } finally {
      submitBtn.disabled = false;
    }
  });
}

export async function renderAgendaView() {
  const listBox = $('citas-list');
  const form = $('agenda-form');
  const msg = $('agenda-msg');
  if (!listBox || !form || !api.profile) return;

  const paintList = async () => {
    clear(listBox);
    const citas = await api.listAppointments();
    if (!citas.length) {
      el('p', 'No hay actividades programadas aún.', listBox, { className: 'hint' });
      return;
    }
    for (const c of citas) {
      const row = el('article', null, listBox, { className: 'card' });
      const head = el('div', null, row, { className: 'widget-head' });
      el('b', `${c.tipo} · ${c.usuarioNombre || ''}`, head);
      el('span', c.estado === 'cancelada' ? 'Cancelada' : 'Programada', head, { className: 'widget-badge' });
      el('p', formatDateCO(c.inicio), row, { className: 'hint' });
      if (c.notas) el('p', c.notas, row);
      const actions = el('div', null, row, { className: 'cta-row' });
      if (c.estado !== 'cancelada') {
        el('a', 'Añadir a Google Calendar', actions, {
          className: 'btn btn-secondary btn-compact',
          target: '_blank',
          rel: 'noopener noreferrer',
          href: buildGoogleCalendarUrl(c.tipo, c.inicio),
        });
        const cancelBtn = el('button', 'Cancelar cita', actions, {
          type: 'button',
          className: 'btn-secondary btn-compact',
        });
        cancelBtn.addEventListener('click', async () => {
          cancelBtn.disabled = true;
          await api.cancelAppointment(c.id);
          await paintList();
        });
      }
    }
  };

  if (!form.dataset.bound) {
    form.dataset.bound = '1';
    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      const tipo = $('agenda-tipo').value;
      const cuando = $('agenda-cuando').value;
      const notas = $('agenda-notas').value;
      const valid = validateAppointmentInput(tipo, cuando);
      if (!valid.ok) {
        // FIX P2: Muestra error en #agenda-msg SIN borrar nunca #citas-list
        setStatus(msg, valid.error, 'error');
        return;
      }
      const btn = $('agenda-submit');
      btn.disabled = true;
      setStatus(msg, 'Guardando cita...');
      try {
        await api.createAppointment(tipo, valid.date, notas);
        $('agenda-cuando').value = '';
        $('agenda-notas').value = '';
        setStatus(msg, 'Actividad programada correctamente.', 'ok');
        await paintList();
      } catch (err) {
        setStatus(msg, err.message || 'No se pudo programar la actividad.', 'error');
      } finally {
        btn.disabled = false;
      }
    });
  }

  await paintList();
}

export async function renderInformesView() {
  const box = $('rep-box');
  if (!box || !api.profile) return;
  clear(box);

  const [results, tasks] = await Promise.all([api.listResults(), api.listTasks()]);
  const isAdmin = api.profile.rol === 'root' || api.profile.rol === 'admin';

  if (!results.length) {
    const empty = el('div', null, box, { className: 'card' });
    el('p', 'Aún no hay resultados registrados. Presenta una prueba en el portal para ver tus informes.', empty);
  } else {
    const card = el('article', null, box, { className: 'card' });
    const wrap = el('div', null, card, {
      className: 'table-wrapper',
      tabIndex: 0,
      role: 'region',
      'aria-labelledby': 'rep-table-caption',
    });
    const table = el('table', null, wrap);
    el('caption', 'Historial de simulacros evaluados en servidor', table, { id: 'rep-table-caption' });

    const thead = el('thead', null, table);
    const headRow = el('tr', null, thead);
    for (const col of ['Aspirante', 'Simulacro', 'Puntaje', 'Porcentaje', 'Fecha']) {
      el('th', col, headRow, { scope: 'col' });
    }

    const tbody = el('tbody', null, table);
    for (const r of results) {
      const tr = el('tr', null, tbody);
      const pct = r.total ? `${Math.round((r.puntaje / r.total) * 100)} %` : '0 %';
      const cells = [
        ['Aspirante', r.usuarioNombre || r.usuarioId],
        ['Simulacro', r.simulacroTitulo || 'Simulacro CNSC Base'],
        ['Puntaje', `${r.puntaje}/${r.total}`],
        ['Porcentaje', pct],
        ['Fecha', formatShortDateCO(r.creadoEn)],
      ];
      for (const [label, val] of cells) {
        el('td', val, tr, { dataset: { label } });
      }
    }

    const avg = (
      results.reduce((acc, r) => acc + (r.total ? (r.puntaje / r.total) * 100 : 0), 0) / results.length
    ).toFixed(1);
    el('p', `Promedio general: ${avg} % (${results.length} pruebas)`, card, { style: 'margin-top:12px;font-weight:700' });

    const csvBtn = el('button', 'Copiar CSV seguro', card, { type: 'button', id: 'csv-export-btn' });
    csvBtn.addEventListener('click', async () => {
      const lines = [
        'usuario_id,aspirante,simulacro,puntaje,total,fecha',
        ...results.map((r) =>
          [
            escapeCsvCell(r.usuarioId),
            escapeCsvCell(r.usuarioNombre || ''),
            escapeCsvCell(r.simulacroTitulo || 'Simulacro CNSC Base'),
            r.puntaje,
            r.total,
            escapeCsvCell(formatShortDateCO(r.creadoEn)),
          ].join(',')
        ),
      ].join('\n');
      try {
        await navigator.clipboard.writeText(lines);
        csvBtn.textContent = 'CSV copiado';
      } catch {
        csvBtn.textContent = 'No se pudo copiar';
      }
    });
  }

  // Resumen personal o administrativo
  const summaryCard = el('article', null, box, { className: 'card' });
  el('h3', isAdmin ? 'Resumen de seguimiento' : 'Tu progreso integral', summaryCard);
  el(
    'p',
    `Perfil completado: ${computeProfileCompleteness(api.profile)} % · Tareas completadas: ${
      tasks.filter((t) => t.completada).length
    }/${tasks.length}`,
    summaryCard
  );
}

export async function renderAdminView() {
  const box = $('admin-box');
  if (!box || !api.profile) return;
  clear(box);

  const isAdmin = api.profile.rol === 'root' || api.profile.rol === 'admin';
  if (!isAdmin) {
    el('p', 'Acceso restringido al equipo administrador.', box, { className: 'status-msg is-error' });
    return;
  }

  await renderExecutiveAdminCenter(box);
}
