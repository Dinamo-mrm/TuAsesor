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
    rx: /material|estudi|manual\s*de\s*funciones/,
    reply:
      'El material de estudio se alinea al manual de funciones de tu convocatoria. Organiza tus metas diarias desde los widgets de Mi Panel.',
    action: 'mio',
  },
  {
    rx: /vacante|encaje/,
    reply: 'Te llevo al simulador de Encaje para evaluar afinidad por estudios, experiencia y actitud.',
    action: 'encaje',
  },
  {
    rx: /prueba|simulacro|examen/,
    reply: 'Te llevo al portal de pruebas (calificación segura en servidor).',
    action: 'pruebas',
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
    rx: /precio|costo|valor|tarifa/,
    reply: 'Las tarifas personalizadas se confirman por WhatsApp (+57 317 687 1395).',
    action: null,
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
  const lower = clean.toLowerCase();
  const match = LOCAL_FAQ.find((f) => f.rx.test(lower));
  if (match) {
    return { blocked: false, reply: match.reply, action: match.action, tier: 'deterministic' };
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
  const allowedTipos = new Set(['Asesoría', 'Simulacro de prueba', 'Revisión de hoja de vida SIMO']);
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
