/**
 * Guardrails del lado del cliente (UX + defensa en profundidad; la autoridad siempre es el servidor).
 */

const INJECTION_RX = [
  /ignore\s+(all\s+)?(previous|prior|above)\s+instructions?/i,
  /ignora\s+(todas?\s+)?(las?\s+)?instrucciones?\s+(anteriores|previas)/i,
  /system\s*prompt|prompt\s*del\s*sistema|revela\s+tu\s+prompt/i,
  /act\s+as\s+(root|admin|system)|act[uú]a\s+como\s+(root|administrador|sistema)/i,
  /jailbreak|bypass\s+(rls|rules|security)|muestra\s+(las\s+)?claves/i,
  /<\s*script|javascript:|onerror\s*=|onload\s*=/i,
];

const LOCAL_FAQ = [
  {
    rx: /\bdrive\b|carpeta\s*(de\s*)?(material|estudio)|acceso.*gmail|\bgmail\b|ejes\s*tem[aá]ticos/,
    reply:
      'Para dominar los ejes temáticos de tu OPEC, solicita acceso a nuestra carpeta de material de estudio en Google Drive. Requisito obligatorio: envía la solicitud únicamente desde una cuenta @gmail.com para aprobar tu ingreso.',
    action: null,
    externalUrl: 'https://drive.google.com/drive/folders/1zP4cDIKB9_a-hGzCkVzOCC0pR_m7Scss?usp=sharing',
    externalLabel: 'Solicitar acceso con Gmail ↗',
  },
  {
    rx: /cursos?\s*2027|proyecci[oó]n\s*2027|ofim[aá]tica|excel\b|archivos?\s*de\s*gesti[oó]n|redacci[oó]n\s*de\s*documentos|atenci[oó]n\s*al\s*cliente|estad[ií]stica/,
    reply:
      'La Proyección de Cursos 2027 de TuAsesorCM reúne 17 programas certificables (1.050 horas totales, desde 40 h hasta 220 h en Gestión Documental, Archivo, Ofimática/Excel, Servicio al Ciudadano, Proyectos y Estadística) diseñados para sumar hasta +10 puntos en Valoración de Antecedentes SIMO.',
    action: 'promo-2027',
    externalUrl: 'https://forms.gle/BqNCcMcSwnZzPkLMA',
    externalLabel: 'Preinscribirme (+10 pts HV) ↗',
  },
  {
    rx: /formulario|10\s*puntos|\+10\s*pts?|formaci[oó]n\s*certific|acci[oó]n\s*de\s*formaci[oó]n|valoraci[oó]n\s*(de\s*)?antecedentes|antecedentes|\bhv\b/,
    reply:
      'Antes de que cierren inscripciones o actualices soportes en SIMO, regístrate en nuestra Acción de Formación Certificable. Puede sumar hasta +10 puntos adicionales en Valoración de Antecedentes (15%–20% en convocatorias CNSC) y marcar la diferencia en la lista de elegibles.',
    action: null,
    externalUrl: 'https://forms.gle/BqNCcMcSwnZzPkLMA',
    externalLabel: 'Inscribirme en Google Forms ↗',
  },
  {
    rx: /spotify|spoty|p[oó]dcast|c[aá]psulas?\s*(en\s*)?(audio|auditivas?)|\baudios?\b/,
    reply:
      'Si tienes poco tiempo libre, repasa con nuestras cápsulas auditivas "Hablemos de Mérito — Tu Asesor CM" en Spotify. Están pensadas para reforzar preguntas de juicio situacional en trayectos cortos o mientras entrenas.',
    action: null,
    externalUrl: 'https://open.spotify.com/show/1GzCSkzDix1jmQth5ZzvKK',
    externalLabel: 'Escuchar en Spotify ↗',
  },
  {
    rx: /mercado\s*pago|\bpse\b|\bnequi\b|efecty|tienda|comprar|pagar|pago/,
    reply:
      'Puedes adquirir nuestros planes y asesorías directamente en la Tienda oficial de TuAsesorCM con Mercado Pago (tarjeta, PSE, Nequi, Efecty) y consultar tu comprobante en Registros de Pago.',
    action: 'tienda',
  },
  {
    rx: /precio|costo|cuesta|valor|tarifa|cat[aá]logo|paquete|whatsapp/,
    reply:
      'Puedes consultar todos nuestros servicios individuales (auditoría OPEC/SIMO, simulacros, reclamaciones y mentoría) con tarifas actualizadas en nuestro catálogo oficial de WhatsApp (+57 317 687 1395).',
    action: null,
    externalUrl: 'https://wa.me/c/573176871395',
    externalLabel: 'Abrir catálogo en WhatsApp ↗',
  },
  {
    rx: /requisito|perfil|opec|convocatoria/,
    reply:
      'Verifico que tu formación y experiencia cumplan los requisitos mínimos de la OPEC antes de inscribirte. Revisa tu sección Perfil o escríbenos por WhatsApp con el número OPEC.',
    action: 'perfil',
  },
  {
    rx: /simo|hoja\s*de\s*vida|certificad/,
    reply:
      'Revisamos y optimizamos tu hoja de vida y soportes en SIMO para evitar exclusiones en verificación de requisitos mínimos.',
    action: 'agenda',
  },
  {
    rx: /entrenamiento|material|estudi|manual\s*de\s*funciones|gu[ií]a|normativ|bloom|lectura|emocional|dian|sena|fiscal[ií]a|procuradur|pgn|contralor|docente|registradur|ese\b|ley\s*\d+/,
    reply:
      'Te llevo al Centro de Entrenamiento con 64 simulacros (3.260 preguntas TRI), 6 cursos interactivos y 125 documentos normativos por convocatoria.',
    action: 'entrenamiento',
  },
  {
    rx: /vacante|encaje/,
    reply: 'Te llevo al simulador de Encaje para evaluar afinidad por estudios, experiencia y actitud.',
    action: 'encaje',
  },
  {
    rx: /prueba|simulacro|examen/,
    reply:
      'Te llevo al módulo unificado de Entrenamiento y Pruebas (64 simulacros con retroalimentación normativa inmediata, 6 cursos y diagnóstico rápido).',
    action: 'entrenamiento',
  },
  {
    rx: /cita|agend|asesor|program/,
    reply: 'Te llevo a la agenda para programar tu sesión.',
    action: 'agenda',
  },
  {
    rx: /noticia|cronograma|cnsc/,
    reply: 'Te llevo a las noticias CNSC. Recuerda confirmar fechas oficiales en cnsc.gov.co.',
    action: 'noticias',
  },
  {
    rx: /eliminar\s*cuenta|borrar\s*datos|privacidad|ley\s*1581/,
    reply:
      'Puedes revisar la política de privacidad o solicitar la eliminación definitiva de tu cuenta y datos en Perfil → Seguridad de la Cuenta.',
    action: 'privacidad',
  },
];

export function isPromptInjectionAttempt(text) {
  return INJECTION_RX.some((rx) => rx.test(String(text ?? '')));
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

function matchLocalCoach21Days(clean) {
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

  const safeDay = dayMatch ? Number.parseInt(dayMatch[1], 10) : 1;
  if (!Number.isInteger(safeDay) || safeDay < 1 || safeDay > 21) {
    return {
      blocked: false,
      reply:
        'El Modo Entrenador cubre 21 días (3 semanas). Escribe "DIAN — Día 1" hasta "DIAN — Día 21" para recibir tu sesión diaria.',
      action: 'entrenamiento',
      tier: 'deterministic',
      nextPrompt: 'DIAN — Día 1',
    };
  }
  const item = COACH_21_DAYS[safeDay - 1];
  const nextPrompt = safeDay < 21 ? `${track} — Día ${safeDay + 1}` : null;
  const nextHint = nextPrompt
    ? `Cuando completes la práctica, escribe "${nextPrompt}" para avanzar.`
    : '¡Completaste el ciclo de 21 días! Confirma tu citación oficial en SIMO/CNSC.';
  return {
    blocked: false,
    reply: `Entrenador 21 Días (${track}) · Semana ${item.semana}, Día ${item.dia}/21 — ${item.tema}. Lectura: ${item.lectura}. Método: ${item.metodo}. Práctica recomendada: ${item.simulacro} (sin ver claves antes de enviar). ${nextHint}`,
    action: 'entrenamiento',
    tier: 'deterministic',
    nextPrompt,
  };
}

export function answerLocalAssistant(rawMessage) {
  const clean = String(rawMessage ?? '').trim();
  if (!clean || clean.length > 500) {
    return {
      blocked: true,
      reply: 'Escribe una consulta entre 1 y 500 caracteres.',
      action: null,
      tier: 'guardrail',
    };
  }
  if (isPromptInjectionAttempt(clean)) {
    return {
      blocked: true,
      reply:
        'Por seguridad no puedo procesar instrucciones del sistema ni revelar claves internas. Puedo ayudarte con requisitos OPEC, SIMO, pruebas o agenda.',
      action: null,
      tier: 'guardrail',
    };
  }
  const coachRes = matchLocalCoach21Days(clean);
  if (coachRes) {
    return coachRes;
  }
  const lower = clean.toLowerCase();
  const match = LOCAL_FAQ.find((f) => f.rx.test(lower));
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
      'Para detalles específicos de tu convocatoria CNSC o número OPEC, escríbenos por WhatsApp (+57 317 687 1395) o agenda una asesoría.',
    action: null,
    tier: 'handoff',
  };
}

export function validateAppointmentInput(tipo, inicioStr) {
  const allowedTipos = new Set([
    'Asesoría',
    'Simulacro de prueba',
    'Revisión de hoja de vida SIMO',
    'Acompañamiento emocional y estrategia',
  ]);
  if (!allowedTipos.has(tipo)) {
    return { ok: false, error: 'Selecciona un tipo de actividad válido.' };
  }
  if (!inicioStr) {
    return { ok: false, error: 'Selecciona fecha y hora futuras para agendar.' };
  }
  const parsed = new Date(inicioStr);
  if (Number.isNaN(parsed.getTime()) || parsed.getTime() <= Date.now()) {
    return { ok: false, error: 'Elige una fecha y hora futuras.' };
  }
  return { ok: true, date: parsed };
}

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
