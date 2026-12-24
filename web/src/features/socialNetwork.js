/**
 * Mini Red Social de Crecimiento CNSC (#red-social) con Psicología Positiva del Comportamiento.
 * Principios psicológicos aplicados éticamente (cero dark patterns, cero PII privada expuesta):
 *  1. Efecto de Similitud-Atracción: recomienda compañeros con la misma convocatoria, ciudad o nivel (% afinidad).
 *  2. Efecto Zeigarnik: progreso visible del "Círculo de Mérito (X/5 compañeros)" que estimula ver y agregar perfiles.
 *  3. Reciprocidad y Micro-Refuerzo: botones 1-clic de "+ Agregar", "👏 Enviar ánimo" y "⚡ Retar a 7 min".
 *  4. Identidad de Grupo y Prueba Social Amable: muro de hitos de estudio + tabla de constancia semanal.
 *  5. Privacidad Ley 1581: opt-in con <input type="checkbox" switch> visible/oculto; jamás expone email/teléfono.
 *  6. 100 % createElement / textContent (CERO innerHTML), modal <dialog> con light-dismiss accesible.
 */
import { $, clear, el, setStatus } from '../core/dom.js';
import { enableDialogLightDismiss, enhanceAccessibleSwitches, showToastNotification } from '../core/formA11y.js';
import { api } from '../services/api.js';
import { DEFAULT_HABIT_CONFIG, refreshNotificationCenter } from './habitNotifier.js';
import { NIVELES_LABEL } from './postulationsEngine.js';

const DEMO_COMMUNITY_PEERS = [
  {
    uid: 'peer-laura-cvc',
    alias: 'Laura M. · CVC',
    ciudad: 'Cali',
    metaConvocatoria: 'CVC Asistencial Cód. 4178',
    nivelEtiqueta: 'Bachiller / Asistencial',
    bio: 'Bachiller sin experiencia preparándome con simulacros de 7 min y el pódcast Hablemos de Mérito.',
    rachaDias: 12,
    evaluaciones: 9,
    visible: true,
  },
  {
    uid: 'peer-andres-dian',
    alias: 'Andrés R. · DIAN',
    ciudad: 'Bogotá',
    metaConvocatoria: 'DIAN — Gestión Tributaria',
    nivelEtiqueta: 'Profesional',
    bio: 'En el Día 14 del Plan Entrenador DIAN 21 días. ¡Abierto a retos rápidos de Ley 909!',
    rachaDias: 18,
    evaluaciones: 14,
    visible: true,
  },
  {
    uid: 'peer-camila-ese',
    alias: 'Camila V. · Salud ESE',
    ciudad: 'Medellín',
    metaConvocatoria: 'ESE Hospitales · Técnico',
    nivelEtiqueta: 'Técnico / Tecnólogo',
    bio: 'Reforzando SGSSS y hoja de vida SIMO para sumar +10 pts en Valoración de Antecedentes.',
    rachaDias: 8,
    evaluaciones: 6,
    visible: true,
  },
  {
    uid: 'peer-mateo-sena',
    alias: 'Mateo G. · SENA',
    ciudad: 'Barranquilla',
    metaConvocatoria: 'SENA / Territorial 2026',
    nivelEtiqueta: 'Tecnólogo',
    bio: 'Buscando compañeros para mantener racha de 15 min diarios y repasar CPACA.',
    rachaDias: 6,
    evaluaciones: 5,
    visible: true,
  },
];

function getInitials(name) {
  const parts = String(name || 'AS').trim().split(/\s+/).filter(Boolean);
  if (!parts.length) return 'AS';
  return parts.length === 1 ? parts[0].slice(0, 2).toUpperCase() : `${parts[0][0]}${parts[1][0]}`.toUpperCase();
}

function norm(s) {
  return String(s || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');
}

/**
 * Calcula la afinidad psicológica y académica (0..99 %) entre el usuario actual y un compañero.
 */
export function computePeerAffinity(myProfile = {}, peer = {}) {
  let score = 62;
  const reasons = [];

  if (myProfile.ciudad && peer.ciudad && norm(myProfile.ciudad) === norm(peer.ciudad)) {
    score += 18;
    reasons.push(`Misma ciudad (${peer.ciudad})`);
  }

  const myWords = norm(`${myProfile.metaConvocatoria || ''} ${myProfile.intereses || ''} ${myProfile.cargo || ''}`)
    .split(/[^a-z0-9]+/)
    .filter((w) => w.length >= 3);
  const peerHay = norm(`${peer.metaConvocatoria || ''} ${peer.nivelEtiqueta || ''} ${peer.bio || ''}`);
  const shared = [...new Set(myWords)].filter((w) => peerHay.includes(w));
  if (shared.length) {
    score += Math.min(16, shared.length * 7);
    reasons.push(`Meta afín (${shared[0].toUpperCase()})`);
  }

  if ((peer.rachaDias || 0) >= 7) {
    score += 4;
    reasons.push(`Alta constancia (${peer.rachaDias}d)`);
  }

  if (!reasons.length) {
    reasons.push('Comunidad CNSC activa hoy');
  }

  return { score: Math.min(99, score), reasons };
}

function getRankBadge(rachaDias, evaluaciones) {
  const pts = (Number(rachaDias) || 0) * 3 + (Number(evaluaciones) || 0) * 5;
  if (pts >= 80) return { label: 'Top Elegible', tone: 'ok' };
  if (pts >= 40) return { label: 'Estratega CNSC', tone: 'info' };
  return { label: 'Impulso Mérito', tone: 'warn' };
}

function openSocialProfileDialog({ peer, affinity, connectionState, onConnect, onKudos, onChallenge }) {
  let dialog = $('social-profile-dialog');
  if (!dialog) {
    dialog = el('dialog', null, document.body, {
      id: 'social-profile-dialog',
      className: 'app-dialog mp-dialog',
      'aria-labelledby': 'social-profile-title',
    });
    enableDialogLightDismiss(dialog);
  }
  clear(dialog);

  const head = el('div', null, dialog, { className: 'mp-dialog-head' });
  const userCell = el('div', null, head, { className: 'table-user-cell' });
  el('span', getInitials(peer.alias), userCell, { className: 'advisor-monogram', 'aria-hidden': 'true' });
  const meta = el('div', null, userCell);
  const rank = getRankBadge(peer.rachaDias, peer.evaluaciones);
  el('span', `${rank.label} · ${affinity.score}% afinidad contigo`, meta, { className: `status-pill is-${rank.tone}` });
  el('h3', peer.alias, meta, { id: 'social-profile-title', className: 'u-mt-8 u-mb-0' });
  el('p', `${peer.ciudad || 'Colombia'} · ${peer.nivelEtiqueta || 'Aspirante CNSC'}`, meta, { className: 'hint u-mb-0' });

  const closeBtn = el('button', '✕', head, {
    type: 'button',
    className: 'btn-secondary btn-compact icon-close-btn',
    'aria-label': 'Cerrar perfil social',
  });
  closeBtn.addEventListener('click', () => dialog.close());

  const stats = el('div', null, dialog, { className: 'kpi-strip' });
  [
    [`${peer.rachaDias || 0} días`, 'Racha activa'],
    [String(peer.evaluaciones || 0), 'Evaluaciones'],
    [`${affinity.score} %`, 'Afinidad contigo'],
  ].forEach(([v, l]) => {
    const t = el('div', null, stats, { className: 'kpi-tile' });
    el('strong', v, t);
    el('span', l, t);
  });

  el('p', `Meta CNSC: ${peer.metaConvocatoria || 'Convocatoria Nacional'}`, dialog, { className: 'u-bold u-mb-0' });
  el('p', peer.bio || 'Aspirante enfocado en carrera administrativa por mérito.', dialog, { className: 'hint' });

  const reasonsRow = el('div', null, dialog, { className: 'badge-row u-mb-12' });
  affinity.reasons.forEach((r) => el('span', r, reasonsRow, { className: 'widget-badge' }));

  const actions = el('div', null, dialog, { className: 'cta-row' });
  const connLabel =
    connectionState === 'accepted'
      ? 'En tu círculo ✓'
      : connectionState === 'pending_out'
        ? 'Solicitud enviada ✓'
        : '+ Agregar a mi círculo';
  const addBtn = el('button', connLabel, actions, {
    type: 'button',
    className: connectionState ? 'btn-secondary btn-compact' : 'btn-primary-glow btn-compact',
    disabled: Boolean(connectionState),
  });
  addBtn.addEventListener('click', async () => {
    addBtn.disabled = true;
    await onConnect(peer);
    dialog.close();
  });

  const kudosBtn = el('button', 'Enviar ánimo', actions, { type: 'button', className: 'btn-secondary btn-compact' });
  kudosBtn.addEventListener('click', async () => {
    kudosBtn.disabled = true;
    await onKudos(peer);
    dialog.close();
  });

  const chalBtn = el('button', 'Retar a 7 min', actions, { type: 'button', className: 'btn-secondary btn-compact' });
  chalBtn.addEventListener('click', async () => {
    chalBtn.disabled = true;
    await onChallenge(peer);
    dialog.close();
  });

  dialog.showModal();
}

/**
 * Renderiza la Mini Red Social de Crecimiento (#red-social).
 */
export async function renderSocialNetworkView({ flashMessage = '' } = {}) {
  const box = $('d-red-social');
  if (!box || !api.profile) return;
  clear(box);

  if (api.profile.accesoComunidad === false && api.profile.rol === 'usuario') {
    const locked = el('article', null, box, { className: 'card' });
    el('h3', 'Acceso a Comunidad pausado', locked);
    el(
      'p',
      'Tu cuenta tiene temporalmente desactivado el módulo de Mini Red Social desde Control de Usuario. Contacta a tu asesor para reactivarlo.',
      locked,
      { className: 'hint' }
    );
    return;
  }

  el('p', 'Cargando tu círculo de estudio y compañeros afines...', box, { className: 'hint' });

  const [profilesRaw, connections, posts, results, habitRaw] = await Promise.all([
    api.listSocialProfiles().catch(() => []),
    api.listSocialConnections().catch(() => []),
    api.listSocialPosts().catch(() => []),
    api.listResults().catch(() => []),
    api.getHabitConfig().catch(() => null),
  ]);

  const myHabit = { ...DEFAULT_HABIT_CONFIG, ...(habitRaw || {}) };
  const myEvalCount = results.filter((r) => r.usuarioId === api.profile.uid).length;

  const DEMO_UID_SET = new Set(DEMO_COMMUNITY_PEERS.map((d) => d.uid));
  const realActiveCount = profilesRaw.filter((p) => p?.uid && p.visible !== false).length;

  // Fusionar perfiles reales + perfiles guía cuando la comunidad recién arranca
  const mergedMap = new Map();
  for (const p of [...profilesRaw, ...DEMO_COMMUNITY_PEERS]) {
    if (p?.uid && !mergedMap.has(p.uid)) {
      mergedMap.set(p.uid, { ...p, isReferencePeer: DEMO_UID_SET.has(p.uid) });
    }
  }
  const allPeers = [...mergedMap.values()].filter((p) => p.uid !== api.profile.uid && p.visible !== false);

  const myConns = connections.filter((c) => c.tipo === 'conexion');
  const acceptedCount = myConns.filter((c) => c.estado === 'aceptada').length;
  const sentPendingCount = myConns.filter((c) => c.deUid === api.profile.uid && c.estado === 'pendiente').length;
  const incomingPending = myConns.filter((c) => c.paraUid === api.profile.uid && c.estado === 'pendiente');
  const circleTotal = acceptedCount + sentPendingCount;
  const circleGoal = 5;
  const circlePct = Math.min(100, Math.round((circleTotal / circleGoal) * 100));

  const getConnState = (peerUid) => {
    const found = myConns.find(
      (c) => (c.deUid === api.profile.uid && c.paraUid === peerUid) || (c.paraUid === api.profile.uid && c.deUid === peerUid)
    );
    if (!found) return null;
    if (found.estado === 'aceptada') return 'accepted';
    return found.deUid === api.profile.uid ? 'pending_out' : 'pending_in';
  };

  clear(box);
  const statusMsg = el('p', '', box, { className: 'status-msg', role: 'status', 'aria-live': 'polite' });
  if (flashMessage) setStatus(statusMsg, flashMessage, 'ok');

  // 1. BANNER PSICOLÓGICO DE CRECIMIENTO (Efecto Zeigarnik: "Completa tu Círculo de Mérito")
  const hero = el('article', null, box, { className: 'card social-hero-card' });
  const hHead = el('div', null, hero, { className: 'widget-head' });
  const hTitle = el('div', null, hHead);
  el('span', 'Círculo de Mérito · Psicología de Constancia', hTitle, { className: 'card-tag' });
  el('h3', `Tu Círculo de Estudio: ${circleTotal} de ${circleGoal} compañeros`, hTitle, { className: 'u-mt-8 u-mb-0' });
  el('span', `${circlePct} % meta`, hHead, { className: 'status-pill is-ok' });

  el(
    'p',
    'Quienes estudian acompañados multiplican x2,4 su probabilidad de sostener el hábito hasta el día del examen. Explora perfiles con tu misma meta y agrega compañeros para impulsarse juntos.',
    hero,
    { className: 'hint' }
  );

  const prog = el('progress', `${circlePct} %`, hero, {
    className: 'social-goal-progress',
    value: circlePct,
    max: 100,
    'aria-label': `Progreso del círculo de estudio: ${circleTotal} de ${circleGoal} compañeros`,
  });
  void prog;

  // Solicitudes entrantes pendientes (Estímulo de reciprocidad inmediata)
  if (incomingPending.length) {
    const reqBox = el('div', null, hero, { className: 'social-requests-box u-mt-12' });
    el('strong', `Tienes ${incomingPending.length} invitación(es) para unirte a un círculo:`, reqBox);
    for (const req of incomingPending) {
      const rRow = el('div', null, reqBox, { className: 'mini-stat-row' });
      el('span', `${req.deAlias} quiere estudiar contigo`, rRow);
      const acceptBtn = el('button', 'Aceptar conexión ✓', rRow, {
        type: 'button',
        className: 'btn-ok-soft btn-compact',
      });
      acceptBtn.addEventListener('click', async () => {
        acceptBtn.disabled = true;
        await api.acceptSocialConnection(req.id);
        await renderSocialNetworkView({ flashMessage: `¡Ahora ${req.deAlias} hace parte de tu Círculo de Mérito!` });
        await refreshNotificationCenter();
      });
    }
  }

  // 2. DESCUBRE Y AGREGA COMPAÑEROS AFINES (Efecto de Similitud-Atracción)
  const discoverHead = el('div', null, box, { className: 'training-toolbar u-mt-16' });
  const dLeft = el('div', null, discoverHead);
  el('h3', 'Compañeros sugeridos por afinidad CNSC', dLeft, { className: 'u-mb-0' });
  el(
    'span',
    `${realActiveCount} miembro(s) registrado(s) activo(s) · ${DEMO_COMMUNITY_PEERS.length} perfiles guía CNSC de referencia.`,
    dLeft,
    { className: 'hint' }
  );

  const searchIn = el('input', null, discoverHead, {
    id: 'social-peer-search',
    type: 'search',
    className: 'promo-filter-input',
    placeholder: 'Buscar por ciudad, DIAN, CVC, ESE...',
    'aria-label': 'Filtrar compañeros de estudio',
  });

  const peersGrid = el('div', null, box, { className: 'social-peers-grid' });

  const handleConnect = async (peer) => {
    try {
      await api.sendSocialInteraction({
        paraUid: peer.uid,
        paraAlias: peer.alias,
        tipo: 'conexion',
        mensaje: `¡Hola ${peer.alias}! Vi que compartimos meta CNSC. Sumémonos al mismo círculo de estudio.`,
      });
      showToastNotification({
        title: `Invitación enviada a ${peer.alias}`,
        body: 'Agregar compañeros afines fortalece tu compromiso semanal.',
        tone: 'ok',
      });
      await renderSocialNetworkView({ flashMessage: `Solicitud enviada a ${peer.alias}.` });
      await refreshNotificationCenter();
    } catch (err) {
      setStatus(statusMsg, err.message || 'No se pudo enviar la invitación.', 'error');
    }
  };

  const handleKudos = async (peer) => {
    try {
      await api.sendSocialInteraction({
        paraUid: peer.uid,
        paraAlias: peer.alias,
        tipo: 'animo',
        mensaje: '¡Mucho ánimo con tus simulacros de hoy! Vamos por esa lista de elegibles.',
      });
      showToastNotification({
        title: `Ánimo enviado a ${peer.alias}`,
        body: 'El refuerzo positivo activa la reciprocidad en tu círculo de estudio.',
        tone: 'info',
      });
      setStatus(statusMsg, `Enviaste un mensaje de ánimo a ${peer.alias}.`, 'ok');
    } catch (err) {
      setStatus(statusMsg, err.message || 'No se pudo enviar el ánimo.', 'error');
    }
  };

  const handleChallenge = async (peer) => {
    try {
      await api.sendSocialInteraction({
        paraUid: peer.uid,
        paraAlias: peer.alias,
        tipo: 'reto_7min',
        mensaje: 'Te reto a completar hoy un simulacro de 7 minutos y compartir tu puntaje.',
      });
      showToastNotification({
        title: `Reto de 7 min enviado a ${peer.alias}`,
        body: '¡Ahora haz el tuyo en Entrenamiento o en los 11 Simuladores!',
        tone: 'ok',
        actionHref: '#entrenamiento',
        actionLabel: 'Ir a entrenar',
      });
      setStatus(statusMsg, `Reto de 7 minutos enviado a ${peer.alias}.`, 'ok');
    } catch (err) {
      setStatus(statusMsg, err.message || 'No se pudo enviar el reto.', 'error');
    }
  };

  const paintPeers = () => {
    clear(peersGrid);
    const q = norm(searchIn.value.trim());
    const scored = allPeers
      .map((peer) => ({ peer, affinity: computePeerAffinity(api.profile, peer) }))
      .filter(({ peer }) => {
        if (!q) return true;
        return norm(`${peer.alias} ${peer.ciudad} ${peer.metaConvocatoria} ${peer.nivelEtiqueta} ${peer.bio}`).includes(q);
      })
      .sort((a, b) => b.affinity.score - a.affinity.score);

    if (!scored.length) {
      el('p', 'No hay compañeros con ese filtro todavía.', peersGrid, { className: 'hint' });
      return;
    }

    for (const { peer, affinity } of scored) {
      const card = el('article', null, peersGrid, { className: 'card social-peer-card' });
      const head = el('div', null, card, { className: 'widget-head' });
      const cell = el('div', null, head, { className: 'table-user-cell' });
      el('span', getInitials(peer.alias), cell, { className: 'table-avatar', 'aria-hidden': 'true' });
      const idBox = el('div', null, cell);
      el('strong', peer.alias, idBox);
      el('div', `${peer.ciudad || 'Colombia'} · ${peer.nivelEtiqueta || 'CNSC'}`, idBox, { className: 'hint u-mt-0' });

      el('span', `${affinity.score}% afín`, head, { className: 'delta-pill is-up' });

      const badges = el('div', null, card, { className: 'badge-row u-mt-8' });
      el('span', peer.isReferencePeer ? 'Perfil guía CNSC' : 'Miembro activo', badges, {
        className: peer.isReferencePeer ? 'widget-badge' : 'status-pill is-ok',
      });
      el('span', `Racha ${peer.rachaDias || 0}d`, badges, { className: 'widget-badge' });
      el('span', `${peer.evaluaciones || 0} eval.`, badges, { className: 'widget-badge' });
      el('span', affinity.reasons[0], badges, { className: 'status-pill is-info' });

      el('p', peer.metaConvocatoria || 'Convocatoria CNSC', card, { className: 'u-bold u-mt-8 u-mb-0' });
      el('p', peer.bio || 'Preparando concurso de mérito en TuAsesorCM.', card, { className: 'hint u-mt-0' });

      const cState = getConnState(peer.uid);
      const actions = el('div', null, card, { className: 'cta-row widget-foot-cta' });

      const viewBtn = el('button', 'Ver perfil', actions, {
        type: 'button',
        className: 'btn-secondary btn-compact',
        dataset: { viewPeer: peer.uid },
      });
      viewBtn.addEventListener('click', () => {
        openSocialProfileDialog({
          peer,
          affinity,
          connectionState: cState,
          onConnect: handleConnect,
          onKudos: handleKudos,
          onChallenge: handleChallenge,
        });
      });

      const addBtn = el(
        'button',
        cState === 'accepted' ? 'Conectado ✓' : cState === 'pending_out' ? 'Enviada ✓' : '+ Agregar',
        actions,
        {
          type: 'button',
          className: cState ? 'btn-secondary btn-compact' : 'btn-compact',
          disabled: Boolean(cState),
          dataset: { addPeer: peer.uid },
        }
      );
      addBtn.addEventListener('click', () => handleConnect(peer));

      const animoBtn = el('button', 'Ánimo', actions, {
        type: 'button',
        className: 'btn-secondary btn-compact',
        dataset: { kudosPeer: peer.uid },
      });
      animoBtn.addEventListener('click', () => handleKudos(peer));
    }
  };
  searchIn.addEventListener('input', paintPeers);
  paintPeers();

  // 3. MURO DE HITOS Y LOGROS + TABLA DE CONSTANCIA + MI PERFIL SOCIAL OPT-IN
  const bottomGrid = el('div', null, box, { className: 'exec-analytics-grid u-mt-16' });

  // Columna izquierda: Muro de Logros
  const wallCard = el('article', null, bottomGrid, { className: 'card' });
  el('h3', 'Muro de Logros y Constancia', wallCard);
  const postForm = el('form', null, wallCard, { id: 'social-post-form' });
  const catF = el('div', null, postForm, { className: 'field' });
  el('label', 'Tipo de hito', catF, { for: 'social-post-cat' });
  const catSel = el('select', null, catF, { id: 'social-post-cat' });
  [
    ['logro', 'Logro de simulacro'],
    ['racha', 'Racha de estudio'],
    ['podcast', 'Aprendizaje del Pódcast Spotify'],
    ['convocatoria', 'Postulación CNSC'],
    ['motivacion', 'Mensaje de ánimo'],
  ].forEach(([v, l]) => el('option', l, catSel, { value: v }));

  const txtF = el('div', null, postForm, { className: 'field' });
  el('label', 'Comparte un avance (sin datos personales privados)', txtF, { for: 'social-post-text' });
  const txtIn = el('textarea', null, txtF, {
    id: 'social-post-text',
    rows: 2,
    maxLength: 280,
    required: true,
    placeholder: 'Ej. Hoy subí a 80 % en Ley 909 y llevo 5 días de racha...',
  });
  const pubBtn = el('button', 'Publicar logro en comunidad', postForm, {
    type: 'submit',
    id: 'social-post-submit',
    className: 'btn-compact',
  });

  postForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    pubBtn.disabled = true;
    try {
      await api.createSocialPost({ categoria: catSel.value, contenido: txtIn.value });
      txtIn.value = '';
      await renderSocialNetworkView({ flashMessage: '¡Avance publicado en el muro de comunidad!' });
    } catch (err) {
      setStatus(statusMsg, err.message || 'No se pudo publicar tu logro.', 'error');
      pubBtn.disabled = false;
    }
  });

  const postsList = el('div', null, wallCard, { className: 'social-wall-list u-mt-12' });
  if (!posts.length) {
    el('p', 'Sé el primero en compartir tu logro de hoy.', postsList, { className: 'hint' });
  } else {
    for (const p of posts.slice(0, 12)) {
      const pCard = el('article', null, postsList, { className: 'social-post-item' });
      const pHead = el('div', null, pCard, { className: 'widget-head' });
      el('strong', p.alias || 'Aspirante', pHead);
      el('span', (p.categoria || 'logro').toUpperCase(), pHead, { className: 'widget-badge' });
      el('p', p.contenido, pCard, { className: 'u-mt-8 u-mb-8' });
      const clapBtn = el('button', `Aplaudir (${p.aplausos || 0})`, pCard, {
        type: 'button',
        className: 'btn-secondary btn-compact',
        dataset: { applaudPost: p.id },
      });
      clapBtn.addEventListener('click', async () => {
        clapBtn.disabled = true;
        try {
          await api.applaudSocialPost(p.id, p.aplausos || 0);
          p.aplausos = (Number(p.aplausos) || 0) + 1;
          clapBtn.textContent = `Aplaudir (${p.aplausos}) ✓`;
        } catch {
          clapBtn.disabled = false;
        }
      });
    }
  }

  // Columna derecha: Tabla de Constancia Semanal + Mi Ficha Pública Opt-In
  const rightCol = el('div', null, bottomGrid, { className: 'exec-right-stack' });

  const boardCard = el('article', null, rightCol, { className: 'card' });
  el('h3', 'Tabla de Constancia Semanal', boardCard);
  el('p', 'Celebramos el hábito diario, no la competencia negativa.', boardCard, { className: 'hint u-mt-0' });
  const leaderboard = [
    ...allPeers.map((p) => ({
      alias: p.alias,
      racha: p.rachaDias || 0,
      evals: p.evaluaciones || 0,
      isMe: false,
    })),
    {
      alias: `${api.profile.nombre || 'Tú'} (Tú)`,
      racha: myHabit.rachaDias || 0,
      evals: myEvalCount,
      isMe: true,
    },
  ].sort((a, b) => b.racha * 3 + b.evals * 5 - (a.racha * 3 + a.evals * 5));

  leaderboard.slice(0, 6).forEach((entry, idx) => {
    const row = el('div', null, boardCard, {
      className: `mini-stat-row${entry.isMe ? ' is-me-row' : ''}`,
    });
    const info = el('div', null, row, { className: 'mini-stat-info' });
    el('strong', `#${idx + 1} · ${entry.alias}`, info);
    el('small', `${entry.evals} evaluaciones analizadas`, info);
    el('span', `${entry.racha}d racha`, row, { className: 'delta-pill is-up' });
  });

  // Mi tarjeta pública opt-in (Ley 1581: cero correo/teléfono)
  const myCard = el('article', null, rightCol, { className: 'card' });
  el('h3', 'Mi Ficha Pública en la Comunidad', myCard);
  el('p', 'Privacidad Ley 1581: nunca se muestra tu correo ni teléfono. Controlas si apareces en sugerencias.', myCard, {
    className: 'hint u-mt-0',
  });
  const myForm = el('form', null, myCard, { id: 'social-my-profile-form' });
  const visRow = el('label', null, myForm, { className: 'switch-row u-mb-12' });
  el('span', 'Visible para que otros aspirantes me agreguen', visRow, { className: 'switch-label-text' });
  const visSw = el('input', null, visRow, {
    id: 'social-visible-switch',
    type: 'checkbox',
    checked: api.profile.visibleEnRed !== false,
  });
  visSw.setAttribute('switch', '');

  const metaF = el('div', null, myForm, { className: 'field' });
  el('label', 'Tu convocatoria meta', metaF, { for: 'social-meta-input' });
  const metaIn = el('input', null, metaF, {
    id: 'social-meta-input',
    type: 'text',
    maxLength: 100,
    value: api.profile.metaConvocatoria || api.profile.intereses || '',
    placeholder: 'Ej. CVC Asistencial Cód. 4178 / DIAN',
  });

  const bioF = el('div', null, myForm, { className: 'field' });
  el('label', 'Frase o propósito de estudio', bioF, { for: 'social-bio-input' });
  const bioIn = el('input', null, bioF, {
    id: 'social-bio-input',
    type: 'text',
    maxLength: 200,
    value: api.profile.bioSocial || '',
    placeholder: 'Ej. Practico 15 min al día para lograr lista de elegibles',
  });

  const saveSocBtn = el('button', 'Actualizar mi ficha social', myForm, {
    type: 'submit',
    className: 'btn-secondary btn-compact',
  });
  myForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    saveSocBtn.disabled = true;
    try {
      await api.updateMyProfile({
        visibleEnRed: visSw.checked,
        metaConvocatoria: metaIn.value,
        bioSocial: bioIn.value,
      });
      await api.upsertMySocialProfile({
        alias: api.profile.nombre,
        ciudad: api.profile.ciudad,
        metaConvocatoria: metaIn.value,
        nivelEtiqueta: NIVELES_LABEL[Number(api.profile.nivelEstudios) || 0] || 'Aspirante CNSC',
        bio: bioIn.value,
        rachaDias: myHabit.rachaDias || 0,
        evaluaciones: myEvalCount,
        visible: visSw.checked,
      });
      setStatus(statusMsg, 'Ficha social actualizada de forma segura.', 'ok');
    } catch (err) {
      setStatus(statusMsg, err.message || 'No se pudo actualizar tu ficha social.', 'error');
    } finally {
      saveSocBtn.disabled = false;
    }
  });

  enhanceAccessibleSwitches(box);
}
