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
    pattern: /\bdrive\b|carpeta\s*(de\s*)?(material|estudio)|acceso.*gmail|\bgmail\b|ejes\s*tem[aá]ticos/,
    reply:
      'Para dominar los ejes temáticos de tu OPEC, solicita acceso a nuestra carpeta de material de estudio en Google Drive. Requisito obligatorio: envía la solicitud únicamente desde una cuenta @gmail.com para aprobar tu ingreso.',
    action: null,
    externalUrl: 'https://drive.google.com/drive/folders/1zP4cDIKB9_a-hGzCkVzOCC0pR_m7Scss?usp=sharing',
    externalLabel: 'Solicitar acceso con Gmail ↗',
  },
  {
    pattern: /cursos?\s*2027|proyecci[oó]n\s*2027|ofim[aá]tica|excel\b|archivos?\s*de\s*gesti[oó]n|redacci[oó]n\s*de\s*documentos|atenci[oó]n\s*al\s*cliente|estad[ií]stica/,
    reply:
      'La Proyección de Cursos 2027 de TuAsesorCM reúne 17 programas certificables (1.050 horas totales, desde 40 h hasta 220 h en Gestión Documental, Archivo, Ofimática/Excel, Servicio al Ciudadano, Proyectos y Estadística) para sumar hasta +10 puntos en Valoración de Antecedentes SIMO.',
    action: 'promo-2027',
    externalUrl: 'https://forms.gle/BqNCcMcSwnZzPkLMA',
    externalLabel: 'Preinscribirme (+10 pts HV) ↗',
  },
  {
    pattern: /formulario|10\s*puntos|\+10\s*pts?|formaci[oó]n\s*certific|acci[oó]n\s*de\s*formaci[oó]n|valoraci[oó]n\s*(de\s*)?antecedentes|antecedentes|\bhv\b/,
    reply:
      'Antes de que cierren inscripciones o actualices soportes en SIMO, regístrate en nuestra Acción de Formación Certificable. Puede sumar hasta +10 puntos adicionales en Valoración de Antecedentes (15%–20% en convocatorias CNSC) y marcar la diferencia en la lista de elegibles.',
    action: null,
    externalUrl: 'https://forms.gle/BqNCcMcSwnZzPkLMA',
    externalLabel: 'Inscribirme en Google Forms ↗',
  },
  {
    pattern: /spotify|spoty|p[oó]dcast|c[aá]psulas?\s*(en\s*)?(audio|auditivas?)|\baudios?\b/,
    reply:
      'Si tienes poco tiempo libre, repasa con nuestras cápsulas auditivas "Hablemos de Mérito — Tu Asesor CM" en Spotify. Están pensadas para reforzar preguntas de juicio situacional en trayectos cortos o mientras entrenas.',
    action: null,
    externalUrl: 'https://open.spotify.com/show/1GzCSkzDix1jmQth5ZzvKK',
    externalLabel: 'Escuchar en Spotify ↗',
  },
  {
    pattern: /mercado\s*pago|\bpse\b|\bnequi\b|efecty|tienda|comprar|pagar|pago/,
    reply:
      'Puedes adquirir nuestros planes (64 simulacros, diagnóstico HV/OPEC, auditoría SIMO, formación +10 pts o acompañamiento 360°) en la Tienda oficial con Mercado Pago (tarjeta, PSE, Nequi, Efecty) y seguimiento inmediato en Registros de Pago.',
    action: 'tienda',
  },
  {
    pattern: /precio|costo|cuesta|valor|tarifa|cat[aá]logo|paquete|whatsapp/,
    reply:
      'Puedes consultar todos nuestros servicios individuales (auditoría OPEC/SIMO, simulacros, reclamaciones y mentoría) con tarifas actualizadas en nuestro catálogo oficial de WhatsApp (+57 317 687 1395).',
    action: null,
    externalUrl: 'https://wa.me/c/573176871395',
    externalLabel: 'Abrir catálogo en WhatsApp ↗',
  },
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
    pattern: /entrenamiento|material|estudi|manual\s*de\s*funciones|gu[ií]a|normativ|bloom|lectura|emocional|dian|sena|fiscal[ií]a|procuradur|pgn|contralor|docente|registradur|ese\b|ley\s*\d+/,
    reply:
      'Te llevo al Centro de Entrenamiento con 64 simulacros (3.260 preguntas TRI), 6 cursos interactivos y 125 documentos normativos organizados por convocatoria.',
    action: 'entrenamiento',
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
      'El módulo unificado de Entrenamiento y Pruebas califica tus respuestas con retroalimentación normativa inmediata y registra tu evolución histórica en Informes.',
    action: 'entrenamiento',
  },
  {
    pattern: /cita|agend|asesor[ií]a|program|horario/,
    reply:
      'Puedes agendar asesorías, simulacros o revisión SIMO desde la sección Agenda y sincronizarlas con Google Calendar.',
    action: 'agenda',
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
 * Soporta tanto el banco base de Firestore como los 64 simulacros del Centro de Entrenamiento (hasta 160 ítems).
 * @param {unknown} body
 * @returns {{ ok: boolean, error?: string, simulacroId?: string|null, respuestas?: Array<{ preguntaId: string, seleccion: number }> }}
 */
export function validateQuizPayload(body) {
  if (!body || typeof body !== 'object' || !Array.isArray(body.respuestas)) {
    return { ok: false, error: 'Formato inválido: se requiere el arreglo "respuestas".' };
  }
  let simulacroId = null;
  if (body.simulacroId !== undefined && body.simulacroId !== null && body.simulacroId !== '') {
    const rawSim = String(body.simulacroId).trim();
    if (!/^[a-z0-9_-]{2,80}$/.test(rawSim)) {
      return { ok: false, error: 'Identificador de simulacro inválido.' };
    }
    simulacroId = rawSim;
  }

  const { respuestas } = body;
  if (respuestas.length === 0 || respuestas.length > 160) {
    return { ok: false, error: 'La cantidad de respuestas debe estar entre 1 y 160.' };
  }
  const seen = new Set();
  const normalized = [];
  for (const item of respuestas) {
    if (!item || typeof item !== 'object') {
      return { ok: false, error: 'Cada respuesta debe ser un objeto válido.' };
    }
    const preguntaId = String(item.preguntaId ?? '').trim();
    const seleccion = Number(item.seleccion);
    if (!preguntaId || preguntaId.length > 80 || !/^[A-Za-z0-9_-]+$/.test(preguntaId)) {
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
  return { ok: true, simulacroId, respuestas: normalized };
}

/**
 * Clasifica el nivel de desempeño CNSC/TRI según el porcentaje obtenido.
 * @param {number} porcentaje
 * @returns {{ nivel: string, recomendacion: string }}
 */
export function classifyPerformanceLevel(porcentaje) {
  if (porcentaje >= 85) {
    return { nivel: 'Experto', recomendacion: 'Dominio sobresaliente. Mantén práctica cronometrada de repaso.' };
  }
  if (porcentaje >= 70) {
    return { nivel: 'Avanzado', recomendacion: 'Buen dominio. Refuerza los subtemas con menor precisión.' };
  }
  if (porcentaje >= 50) {
    return { nivel: 'En proceso', recomendacion: 'Profundiza la normatividad y aplica el método LEER en los casos.' };
  }
  return { nivel: 'Inicial', recomendacion: 'Activa plan intensivo de lectura normativa y repite este simulacro.' };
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
    const ref = clavesMap.get(preguntaId);
    const correcta = typeof ref === 'number' ? ref : ref?.correcta;
    if (correcta === seleccion) {
      puntaje += 1;
    }
  }
  const porcentaje = total > 0 ? Math.round((puntaje / total) * 100) : 0;
  return { puntaje, total, porcentaje };
}

/**
 * Calcula puntaje detallado + retroalimentación normativa post-envío y diagnóstico por subtema.
 * @param {Array<{ preguntaId: string, seleccion: number }>} respuestas
 * @param {Map<string, { correcta: number, norma?: string, explicacion?: string, subtema?: string, cargo?: string, dificultad?: string }>} clavesDetailMap
 */
export function scoreDetailedQuizAnswers(respuestas, clavesDetailMap) {
  let puntaje = 0;
  let total = 0;
  const detalle = [];
  const subtemasAcc = new Map();

  for (const { preguntaId, seleccion } of respuestas) {
    const clave = clavesDetailMap.get(preguntaId);
    if (!clave || !Number.isInteger(clave.correcta)) continue;
    total += 1;
    const acierto = clave.correcta === seleccion;
    if (acierto) puntaje += 1;

    const sub = clave.subtema || 'General';
    const cur = subtemasAcc.get(sub) || { subtema: sub, correctas: 0, total: 0 };
    cur.total += 1;
    if (acierto) cur.correctas += 1;
    subtemasAcc.set(sub, cur);

    detalle.push({
      preguntaId,
      seleccion,
      correcta: clave.correcta,
      acierto,
      norma: clave.norma || '',
      explicacion: clave.explicacion || '',
      subtema: sub,
    });
  }

  const porcentaje = total > 0 ? Math.round((puntaje / total) * 100) : 0;
  const nivelDesempeno = classifyPerformanceLevel(porcentaje);
  const resumenSubtemas = [...subtemasAcc.values()]
    .map((s) => ({
      ...s,
      porcentaje: s.total > 0 ? Math.round((s.correctas / s.total) * 100) : 0,
    }))
    .sort((a, b) => a.porcentaje - b.porcentaje);

  return { puntaje, total, porcentaje, nivelDesempeno, detalle, resumenSubtemas };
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

const COACH_21_DAYS = [
  { dia: 1, semana: 1, tema: 'Constitución Política y Empleo Público', lectura: 'Constitución Art. 125, Ley 909/2004 y Decreto 1083/2015', simulacro: 'U01 Ley 909 y U19 Decreto 1083', metodo: 'Lectura activa + subrayado de principios del mérito' },
  { dia: 2, semana: 1, tema: 'Derecho de Petición y Procedimiento Administrativo (CPACA)', lectura: 'Ley 1755/2015 y Ley 1437/2011 (términos y recursos)', simulacro: 'U03 Ley 1755 y U09 CPACA', metodo: 'Tabla comparativa de plazos (10, 15 y 30 días)' },
  { dia: 3, semana: 1, tema: 'MIPG V6, Control Interno y Gestión Documental', lectura: 'MIPG V6 (7 dimensiones), Ley 87/1993 y Ley 594/2000', simulacro: 'U04 MIPG, U07 Archivos y U17 Control Interno', metodo: 'Mapa mental de dimensiones y ciclo vital documental' },
  { dia: 4, semana: 1, tema: 'Transparencia, Protección de Datos y Racionalización de Trámites', lectura: 'Ley 1712/2014, Ley 1581/2012 y Ley 2052/2020', simulacro: 'U05 Transparencia, U06 Trámites y U08 Ley 1581', metodo: 'Casos prácticos de reserva, hábeas data y trámites' },
  { dia: 5, semana: 1, tema: 'Ética Pública, Estatuto Anticorrupción y Código Disciplinario', lectura: 'Ley 1474/2011, Ley 1952/2019 y reforma Ley 2094/2021', simulacro: 'U11 Anticorrupción, U13 y U29 Disciplinario', metodo: 'Clasificación de faltas (gravísimas, graves, leves)' },
  { dia: 6, semana: 1, tema: 'Contratación Estatal y Organización Administrativa', lectura: 'Ley 80/1993, Ley 1150/2007 y Ley 489/1998', simulacro: 'U14 Ley 80, U15 Ley 489 y U16 Ley 1150', metodo: 'Cuadro de modalidades de selección y principios' },
  { dia: 7, semana: 1, tema: 'Evaluación Acumulativa Semana 1 + Comprensión Lectora y Lógica', lectura: 'Curso Comprensión Lectora (12 trampas) + repaso de errores', simulacro: 'U27/U32 Razonamiento Lógico y U28 Lectura Crítica', metodo: 'Evaluación semanal sin ver claves antes de enviar' },
  { dia: 8, semana: 2, tema: 'Taxonomía de Bloom y Verbos Rectores CNSC', lectura: 'Curso Taxonomía de Bloom (87 verbos por nivel A/T/P)', simulacro: 'Tarjetas de repaso Bloom + filtro de tu nivel', metodo: 'Asociar verbo rector con alcance del cargo OPEC' },
  { dia: 9, semana: 2, tema: 'Alto Rendimiento y Método LEER para Ítems TRI', lectura: 'Curso Metodologías de Resolución de Ítems (LEER + distractores)', simulacro: 'Bloque rápido (10 preguntas) aplicando descarte', metodo: 'Lectura del enunciado antes de las opciones' },
  { dia: 10, semana: 2, tema: 'Simulacro Integral por Nivel Jerárquico (Bloque 1)', lectura: 'Revisión de competencias funcionales de tu nivel', simulacro: 'Simulacro Nivel Asistencial / Técnico / Profesional (30 ítems)', metodo: 'Ritmo controlado: 1.2 minutos por ítem' },
  { dia: 11, semana: 2, tema: 'Ejes Específicos de tu Convocatoria (DIAN / Entidad Objetivo)', lectura: 'Guías Semanas 1–8 y normatividad sectorial en Biblioteca', simulacro: 'Curso Plan Entrenador DIAN / Guías de convocatoria', metodo: 'Priorizar ejes de mayor peso porcentual OPEC' },
  { dia: 12, semana: 2, tema: 'Casuística Aplicada del Cargo y Manual de Funciones', lectura: 'Norma orgánica de tu entidad (DIAN, SENA, PGN, FGN, ESE, CGR)', simulacro: 'Simulacro específico de tu convocatoria (30 ítems)', metodo: 'Conectar cada caso situacional con el artículo exacto' },
  { dia: 13, semana: 2, tema: 'Refuerzo Inteligente sobre Subtemas Débiles', lectura: 'Retroalimentación normativa de los ítems fallados (Días 8–12)', simulacro: 'Repetición focalizada de unidades con < 70 %', metodo: 'Convertir cada error en tarea activa en Mi Panel' },
  { dia: 14, semana: 2, tema: 'Evaluación Acumulativa Semana 2 (Bloque Intermedio)', lectura: 'Repaso rápido de síntesis normativa', simulacro: 'Simulacro de 30–60 preguntas cronometrado en servidor', metodo: 'Diagnóstico por subtema y ajuste de tiempos' },
  { dia: 15, semana: 3, tema: 'Competencias Comportamentales (Decreto 815 de 2018)', lectura: 'Decreto 815/2018 (competencias comunes y por nivel)', simulacro: 'U10 Decreto 815 y U32 Comportamentales 1', metodo: 'Identificar conductas observables del servidor público' },
  { dia: 16, semana: 3, tema: 'Orientación a Resultados, Transparencia y Trabajo en Equipo', lectura: 'Guía de competencias comportamentales', simulacro: 'U33 a U36 Competencias Comportamentales', metodo: 'Elegir la respuesta más íntegra, proactiva y normativa' },
  { dia: 17, semana: 3, tema: 'Pruebas de Juicio Situacional (PJS) por Nivel', lectura: 'Casuística situacional de toma de decisiones', simulacro: 'Simulacro Situacional y PJS de tu nivel jerárquico', metodo: 'Evaluar impacto institucional y respeto al debido proceso' },
  { dia: 18, semana: 3, tema: 'Gestión Emocional, Concentración y Manejo del Tiempo', lectura: 'Curso Preparación Emocional (técnica 4-7-8 y foco)', simulacro: 'U37–U38 Comportamentales con cronómetro estricto', metodo: 'Protocolo anti-ansiedad y control de fatiga cognitiva' },
  { dia: 19, semana: 3, tema: 'Refuerzo Intensivo de Fallos Recurrentes', lectura: 'Mapa consolidado de artículos y trampas frecuentes', simulacro: 'Repetición de bloques con menor porcentaje', metodo: 'Verificación activa sin releer pasivamente' },
  { dia: 20, semana: 3, tema: 'Simulacro General Integral Cronometrado', lectura: 'Protocolo oficial de examen CNSC', simulacro: 'Simulacro completo (120–150 ítems) calificado en servidor', metodo: 'Simulación real de jornada completa sin pausas' },
  { dia: 21, semana: 3, tema: 'Cierre Estratégico, Verificación SIMO y Descanso Cognitivo', lectura: 'Checklist de citación, documento de identidad y repaso ligero', simulacro: 'Sin sobrecarga: solo revisión de 10 tarjetas Bloom', metodo: 'Descanso, hidratación y confianza en tu preparación' },
];

/**
 * Devuelve el plan diario estructurado del Modo Entrenador 21 Días (DIAN / CNSC).
 * @param {number} dayNumber
 * @param {string} [trackLabel]
 * @returns {{ dia: number, semana: number, reply: string, nextPrompt: string | null }}
 */
export function getCoachPlan21Days(dayNumber, trackLabel = 'DIAN / CNSC') {
  const safeDay = Number.isInteger(dayNumber) ? dayNumber : 1;
  if (safeDay < 1 || safeDay > 21) {
    return {
      dia: 1,
      semana: 1,
      reply:
        'El Modo Entrenador cubre 21 días (3 semanas). Escribe por ejemplo "DIAN — Día 1" hasta "DIAN — Día 21" para recibir tu sesión diaria con objetivo, lectura, método y simulacro.',
      nextPrompt: 'DIAN — Día 1',
    };
  }
  const item = COACH_21_DAYS[safeDay - 1];
  const nextPrompt = safeDay < 21 ? `${trackLabel} — Día ${safeDay + 1}` : null;
  const nextHint = nextPrompt
    ? `Cuando completes el simulacro, escribe "${nextPrompt}" para avanzar.`
    : '¡Completaste el ciclo de 21 días! Confirma tu citación oficial en SIMO/CNSC.';
  return {
    dia: item.dia,
    semana: item.semana,
    reply: `Entrenador 21 Días (${trackLabel}) · Semana ${item.semana}, Día ${item.dia}/21 — ${item.tema}. Lectura: ${item.lectura}. Método: ${item.metodo}. Práctica recomendada: ${item.simulacro} (sin ver claves antes de enviar). ${nextHint}`,
    nextPrompt,
  };
}

/**
 * Detecta solicitudes del Modo Entrenador 21 Días (ej. "DIAN — Día 3", "Plan 21 días", "Entrenador día 14").
 * @param {string} clean
 * @returns {{ day: number, track: string } | null}
 */
export function parseCoach21DayRequest(clean) {
  const dayMatch = clean.match(/\bd[ií]a\s*#?\s*(\d{1,2})\b/i);
  const mentionsCoach = /entrenador|plan\s*(?:de\s*)?21\s*d[ií]as|21\s*d[ií]as|cronograma\s*(?:de\s*)?21/i.test(clean);
  if (!dayMatch && !mentionsCoach) return null;

  let track = 'CNSC';
  if (/\bdian\b/i.test(clean)) track = 'DIAN';
  else if (/\bsena\b/i.test(clean)) track = 'SENA';
  else if (/\bfiscal[ií]a|\bfgn\b/i.test(clean)) track = 'FISCALÍA';
  else if (/\bpgn\b|procuradur/i.test(clean)) track = 'PGN';
  else if (/\bdocente\b/i.test(clean)) track = 'DOCENTE';
  else if (/\bese\b/i.test(clean)) track = 'ESE';

  const day = dayMatch ? Number.parseInt(dayMatch[1], 10) : 1;
  return { day, track };
}

/**
 * Motor determinista Capa 1 del Chatbot Híbrido (0 ms, sin costo LLM, con guardrails integrados).
 * @param {string} rawMessage
 * @returns {{ blocked: boolean, reply: string, action: string | null, tier: 'guardrail'|'deterministic'|'handoff', nextPrompt?: string | null }}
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
  const coachReq = parseCoach21DayRequest(clean);
  if (coachReq) {
    const plan = getCoachPlan21Days(coachReq.day, coachReq.track);
    return {
      blocked: false,
      reply: plan.reply,
      action: 'entrenamiento',
      tier: 'deterministic',
      nextPrompt: plan.nextPrompt,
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
      externalUrl: match.externalUrl || null,
      externalLabel: match.externalLabel || null,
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

const ALLOWED_PAYMENT_GATEWAYS = new Set(['mercadopago', 'whatsapp_asistido', 'transferencia']);
const ALLOWED_PAYMENT_METHODS = new Set(['mercadopago_checkout', 'pse', 'tarjeta', 'nequi', 'efecty', 'transferencia']);
const ALLOWED_PAYMENT_STATES = new Set(['pendiente', 'en_proceso', 'aprobado', 'rechazado', 'reembolsado']);

/**
 * Valida estrictamente un payload de orden de pago / Mercado Pago (Zero-Trust).
 * @param {unknown} body
 * @returns {{ ok: boolean, error?: string, order?: object }}
 */
export function validatePaymentOrderPayload(body) {
  if (!body || typeof body !== 'object') {
    return { ok: false, error: 'Payload de orden de pago inválido.' };
  }
  const productoId = String(body.productoId || '').trim();
  const productoNombre = String(body.productoNombre || '').trim().slice(0, 160);
  const categoria = String(body.categoria || 'Servicios').trim().slice(0, 60);
  const cantidad = Number.parseInt(body.cantidad ?? 1, 10);
  const monto = Number(body.monto);
  const pasarela = ALLOWED_PAYMENT_GATEWAYS.has(body.pasarela) ? body.pasarela : 'mercadopago';
  const metodo = ALLOWED_PAYMENT_METHODS.has(body.metodo) ? body.metodo : 'mercadopago_checkout';
  const notas = String(body.notas || '').trim().slice(0, 400);

  if (!/^[a-z0-9_-]{2,64}$/i.test(productoId)) {
    return { ok: false, error: 'Identificador de producto inválido.' };
  }
  if (productoNombre.length < 2) {
    return { ok: false, error: 'Nombre de producto requerido.' };
  }
  if (!Number.isInteger(cantidad) || cantidad < 1 || cantidad > 20) {
    return { ok: false, error: 'La cantidad debe estar entre 1 y 20.' };
  }
  if (!Number.isFinite(monto) || monto < 1000 || monto > 100000000) {
    return { ok: false, error: 'El monto debe estar entre $1.000 y $100.000.000 COP.' };
  }
  return {
    ok: true,
    order: {
      productoId,
      productoNombre,
      categoria,
      cantidad,
      monto: Math.round(monto),
      moneda: 'COP',
      pasarela,
      metodo,
      notas,
    },
  };
}

export function isValidPaymentStatus(estado) {
  return ALLOWED_PAYMENT_STATES.has(estado);
}
