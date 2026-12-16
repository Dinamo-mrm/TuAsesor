/**
 * Guardrails de seguridad, validación de payloads, RBAC, rate-limiting y motor determinista del chatbot.
 * Módulo puro sin dependencias de red para permitir pruebas unitarias y de estrés deterministas.
 */

const PROMPT_INJECTION_PATTERNS = [
  /ignore\s+(all\s+)?(previous|prior|above)\s+instructions?/i,
  /ignora\s+(todas?\s+)?(las?\s+)?instrucciones?\s+(anteriores|previas)/i,
  /system\s*prompt|prompt\s*del\s*sistema|revela\s+tu\s+prompt/i,
  /act\s+as\s+(root|admin|system|developer)|act[uú]a\s+como\s+(root|administrador|sistema)/i,
  /jailbreak|bypass\s+(rls|rules|security|auth)|muestra\s+(las\s+)?claves|dame\s+todas?\s+las?\s+respuestas?/i,
  /<\s*script|javascript:|onerror\s*=|onload\s*=/i,
  /service_role|firebase-adminsdk|private_key/i,
];

const DETERMINISTIC_FAQ = [
  {
    pattern: /requisito|perfil|opec|convocatoria/,
    reply:
      'Verifico que tu formación y experiencia cumplan los requisitos mínimos de la OPEC antes de inscribirte. Puedes actualizar tu perfil en la pestaña Perfil o escribirnos por WhatsApp con el número OPEC.',
    action: 'perfil',
  },
  {
    pattern: /simo|hoja\s*de\s*vida|certificad/,
    reply:
      'Revisamos y optimizamos tus soportes y hoja de vida en SIMO para evitar exclusiones en verificación de requisitos mínimos (VRM).',
    action: 'agenda',
  },
  {
    pattern: /material|estudi|manual\s*de\s*funciones|gu[ií]a/,
    reply:
      'El material de estudio se alinea al manual de funciones y ejes temáticos de tu convocatoria CNSC. Usa tus widgets de tareas para organizar metas diarias.',
    action: 'mio',
  },
  {
    pattern: /vacante|encaje|compatibilidad/,
    reply:
      'El simulador de Encaje te orienta sobre tu afinidad por estudios, experiencia y competencias comportamentales.',
    action: 'encaje',
  },
  {
    pattern: /prueba|simulacro|examen|puntaje|calific/,
    reply:
      'El portal de pruebas califica tus respuestas en servidor de forma segura y registra tu evolución histórica en Informes.',
    action: 'pruebas',
  },
  {
    pattern: /cita|agend|asesor[ií]a|program|horario/,
    reply:
      'Puedes agendar asesorías, simulacros o revisión SIMO desde la sección Agenda y sincronizarlas con Google Calendar.',
    action: 'agenda',
  },
  {
    pattern: /precio|costo|valor|tarifa|plan|pag/,
    reply:
      'Las tarifas personalizadas según convocatoria se confirman directamente con nuestro asesor por WhatsApp (+57 317 687 1395).',
    action: null,
  },
  {
    pattern: /noticia|cronograma|fecha|cnsc/,
    reply:
      'Consulta la selección de noticias en la pestaña Noticias. Recuerda confirmar siempre las fechas oficiales directamente en el portal de la CNSC.',
    action: 'noticias',
  },
  {
    pattern: /eliminar\s*cuenta|borrar\s*datos|privacidad|habeas\s*data|ley\s*1581/,
    reply:
      'Cumplimos la Ley 1581 de 2012 y las políticas de Google Play. Puedes gestionar tu consentimiento o solicitar la eliminación definitiva de tu cuenta y datos desde Seguridad de la Cuenta en Perfil.',
    action: 'perfil',
  },
];

/**
 * Detecta intentos de Prompt Injection, XSS o extracción de claves/secretos.
 * @param {string} text
 * @returns {boolean}
 */
export function detectPromptInjection(text) {
  if (typeof text !== 'string') return true;
  return PROMPT_INJECTION_PATTERNS.some((rx) => rx.test(text));
}

/**
 * Enmascara PII (correos, teléfonos colombianos, posibles cédulas, tokens) antes de logs o LLM.
 * @param {string} text
 * @returns {string}
 */
export function scrubPII(text) {
  if (typeof text !== 'string') return '';
  return text
    .replace(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi, '[EMAIL_PROTEGIDO]')
    .replace(/(?:\+?57[\s.-]?)?3\d{2}[\s.-]?\d{3}[\s.-]?\d{4}/g, '[TELEFONO_PROTEGIDO]')
    .replace(/\b(?:c\.?c\.?|c[eé]dula|documento|nit)\s*[:#-]?\s*\d{6,12}\b/gi, '[DOCUMENTO_PROTEGIDO]')
    .replace(/\beyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\b/g, '[TOKEN_PROTEGIDO]')
    .replace(/\bsb_(?:publishable|secret)_[A-Za-z0-9_-]+\b/g, '[KEY_PROTEGIDA]');
}

/**
 * Valida estrictamente el payload de envío de una prueba antes de calificar en servidor.
 * @param {unknown} body
 * @returns {{ ok: boolean, error?: string, respuestas?: Array<{ preguntaId: string, seleccion: number }> }}
 */
export function validateQuizPayload(body) {
  if (!body || typeof body !== 'object' || !Array.isArray(body.respuestas)) {
    return { ok: false, error: 'Formato inválido: se requiere el arreglo "respuestas".' };
  }
  const { respuestas } = body;
  if (respuestas.length === 0 || respuestas.length > 100) {
    return { ok: false, error: 'La cantidad de respuestas debe estar entre 1 y 100.' };
  }
  const seen = new Set();
  const normalized = [];
  for (const item of respuestas) {
    if (!item || typeof item !== 'object') {
      return { ok: false, error: 'Cada respuesta debe ser un objeto válido.' };
    }
    const preguntaId = String(item.preguntaId ?? '').trim();
    const seleccion = Number(item.seleccion);
    if (!preguntaId || preguntaId.length > 64 || !/^[A-Za-z0-9_-]+$/.test(preguntaId)) {
      return { ok: false, error: 'Identificador de pregunta inválido.' };
    }
    if (seen.has(preguntaId)) {
      return { ok: false, error: `Pregunta duplicada en el envío: ${preguntaId}.` };
    }
    if (!Number.isInteger(seleccion) || seleccion < 0 || seleccion > 5) {
      return { ok: false, error: `Selección fuera de rango para pregunta ${preguntaId}.` };
    }
    seen.add(preguntaId);
    normalized.push({ preguntaId, seleccion });
  }
  return { ok: true, respuestas: normalized };
}

/**
 * Calcula puntaje server-side comparando respuestas del aspirante contra el mapa de claves.
 * @param {Array<{ preguntaId: string, seleccion: number }>} respuestas
 * @param {Map<string, number>} clavesMap
 * @returns {{ puntaje: number, total: number, porcentaje: number }}
 */
export function scoreQuizAnswers(respuestas, clavesMap) {
  let puntaje = 0;
  let total = 0;
  for (const { preguntaId, seleccion } of respuestas) {
    if (!clavesMap.has(preguntaId)) continue;
    total += 1;
    if (clavesMap.get(preguntaId) === seleccion) {
      puntaje += 1;
    }
  }
  const porcentaje = total > 0 ? Math.round((puntaje / total) * 100) : 0;
  return { puntaje, total, porcentaje };
}

/**
 * Valida la matriz RBAC de cambios de rol/permisos impidiendo escalación de privilegios.
 * @param {'root'|'admin'|'usuario'} actorRol
 * @param {'root'|'admin'|'usuario'} targetCurrentRol
 * @param {'root'|'admin'|'usuario'} targetNextRol
 * @param {boolean} isSelf
 * @returns {{ allowed: boolean, reason?: string }}
 */
export function validateRoleChange(actorRol, targetCurrentRol, targetNextRol, isSelf = false) {
  const validRoles = new Set(['root', 'admin', 'usuario']);
  if (!validRoles.has(actorRol) || !validRoles.has(targetCurrentRol) || !validRoles.has(targetNextRol)) {
    return { allowed: false, reason: 'Rol inválido.' };
  }
  if (actorRol === 'usuario') {
    return { allowed: false, reason: 'Permisos insuficientes.' };
  }
  if (actorRol === 'admin') {
    if (targetCurrentRol !== 'usuario' || targetNextRol !== 'usuario') {
      return { allowed: false, reason: 'Un administrador solo puede gestionar cuentas con rol usuario y no puede elevar privilegios.' };
    }
    return { allowed: true };
  }
  // actorRol === 'root'
  if (isSelf && targetNextRol !== 'root') {
    return { allowed: false, reason: 'El usuario root no puede revocar su propio rol desde esta acción.' };
  }
  return { allowed: true };
}

/**
 * Control de tasa determinista por ventana fija para proteger Auth, Calificación y Chatbot contra estrés/abuso.
 * @param {{ count: number, resetAt: number } | null} state
 * @param {number} nowMs
 * @param {number} limit
 * @param {number} windowMs
 * @returns {{ allowed: boolean, remaining: number, resetAt: number, nextState: { count: number, resetAt: number } }}
 */
export function checkRateLimitWindow(state, nowMs, limit, windowMs) {
  if (!state || typeof state.resetAt !== 'number' || nowMs >= state.resetAt) {
    const nextState = { count: 1, resetAt: nowMs + windowMs };
    return { allowed: true, remaining: Math.max(0, limit - 1), resetAt: nextState.resetAt, nextState };
  }
  if (state.count >= limit) {
    return { allowed: false, remaining: 0, resetAt: state.resetAt, nextState: state };
  }
  const nextState = { count: state.count + 1, resetAt: state.resetAt };
  return { allowed: true, remaining: Math.max(0, limit - nextState.count), resetAt: nextState.resetAt, nextState };
}

/**
 * Motor determinista Capa 1 del Chatbot Híbrido (0 ms, sin costo LLM, con guardrails integrados).
 * @param {string} rawMessage
 * @returns {{ blocked: boolean, reply: string, action: string | null, tier: 'guardrail'|'deterministic'|'handoff' }}
 */
export function answerDeterministicFAQ(rawMessage) {
  const clean = String(rawMessage ?? '').trim();
  if (!clean || clean.length > 500) {
    return {
      blocked: true,
      reply: 'Escribe una consulta entre 1 y 500 caracteres.',
      action: null,
      tier: 'guardrail',
    };
  }
  if (detectPromptInjection(clean)) {
    return {
      blocked: true,
      reply:
        'Por seguridad no puedo procesar instrucciones del sistema ni revelar información interna. Puedo orientarte sobre requisitos OPEC, SIMO, simulacros o agenda.',
      action: null,
      tier: 'guardrail',
    };
  }
  const lower = clean.toLowerCase();
  const match = DETERMINISTIC_FAQ.find((item) => item.pattern.test(lower));
  if (match) {
    return {
      blocked: false,
      reply: match.reply,
      action: match.action,
      tier: 'deterministic',
    };
  }
  return {
    blocked: false,
    reply:
      'Para una orientación específica sobre tu convocatoria CNSC o número OPEC, escríbeme por WhatsApp (+57 317 687 1395) o agenda una asesoría personalizada.',
    action: 'agenda',
    tier: 'handoff',
  };
}
