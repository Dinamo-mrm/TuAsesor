/**
 * Bóveda Cifrada Zero-Knowledge (Web Crypto API: PBKDF2-SHA256 + AES-GCM-256)
 * y exportador estándar de calendario (.ics RFC 5545) para sincronización con Google Calendar.
 *
 * REGLA CISO INMUTABLE:
 * - Las contraseñas de sitios vinculados JAMÁS se almacenan en texto plano.
 * - El cifrado y descifrado ocurren 100 % en el cliente mediante una Llave Maestra en memoria.
 */

export const VAULT_ALGO = 'AES-GCM-256-PBKDF2';
const PBKDF2_ITERATIONS = 150000;

function toBase64(bytes) {
  const arr = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes);
  let binary = '';
  for (let i = 0; i < arr.length; i += 1) {
    binary += String.fromCharCode(arr[i]);
  }
  return btoa(binary);
}

function fromBase64(b64) {
  const binary = atob(String(b64 || ''));
  const out = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) {
    out[i] = binary.charCodeAt(i);
  }
  return out;
}

async function deriveAesKey(passphrase, saltBytes) {
  const cleanPass = String(passphrase || '');
  if (cleanPass.length < 8) {
    throw new Error('La llave maestra de la bóveda debe tener al menos 8 caracteres.');
  }
  const enc = new TextEncoder();
  const baseKey = await globalThis.crypto.subtle.importKey(
    'raw',
    enc.encode(cleanPass),
    { name: 'PBKDF2' },
    false,
    ['deriveKey']
  );
  return globalThis.crypto.subtle.deriveKey(
    {
      name: 'PBKDF2',
      salt: saltBytes,
      iterations: PBKDF2_ITERATIONS,
      hash: 'SHA-256',
    },
    baseKey,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt']
  );
}

/**
 * Cifra un secreto con AES-GCM-256 usando salt e IV aleatorios por registro.
 * @param {string} plainSecret
 * @param {string} masterPassphrase
 * @returns {Promise<{cifrado: string, iv: string, salt: string, algoritmo: string}>}
 */
export async function encryptVaultSecret(plainSecret, masterPassphrase) {
  const secretStr = String(plainSecret ?? '');
  if (!secretStr) {
    throw new Error('Ingresa la credencial o clave a cifrar.');
  }
  const salt = globalThis.crypto.getRandomValues(new Uint8Array(16));
  const iv = globalThis.crypto.getRandomValues(new Uint8Array(12));
  const key = await deriveAesKey(masterPassphrase, salt);
  const encoded = new TextEncoder().encode(secretStr);
  const cipherBuf = await globalThis.crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, encoded);
  return {
    cifrado: toBase64(new Uint8Array(cipherBuf)),
    iv: toBase64(iv),
    salt: toBase64(salt),
    algoritmo: VAULT_ALGO,
  };
}

/**
 * Descifra un registro de bóveda únicamente si la Llave Maestra coincide.
 * @param {{cifrado: string, iv: string, salt: string}} record
 * @param {string} masterPassphrase
 * @returns {Promise<string>}
 */
export async function decryptVaultSecret(record, masterPassphrase) {
  if (!record?.cifrado || !record?.iv || !record?.salt) {
    throw new Error('Registro cifrado incompleto.');
  }
  const salt = fromBase64(record.salt);
  const iv = fromBase64(record.iv);
  const data = fromBase64(record.cifrado);
  const key = await deriveAesKey(masterPassphrase, salt);
  try {
    const plainBuf = await globalThis.crypto.subtle.decrypt({ name: 'AES-GCM', iv }, key, data);
    return new TextDecoder().decode(plainBuf);
  } catch {
    throw new Error('Llave maestra incorrecta o registro alterado.');
  }
}

/**
 * Evalúa fortaleza de contraseña sin exponer su valor.
 */
export function evaluatePasswordStrength(secret) {
  const s = String(secret || '');
  let score = 0;
  if (s.length >= 10) score += 1;
  if (s.length >= 14) score += 1;
  if (/[a-z]/.test(s) && /[A-Z]/.test(s)) score += 1;
  if (/\d/.test(s)) score += 1;
  if (/[^a-zA-Z0-9]/.test(s)) score += 1;
  if (score >= 4) return { label: 'Fuerte', level: 'ok', score };
  if (score >= 3) return { label: 'Media', level: 'warn', score };
  return { label: 'Débil (rotar)', level: 'err', score };
}

/**
 * Genera contenido iCalendar (.ics RFC 5545) importable en Google Calendar, Outlook y Apple Calendar.
 */
export function buildAppointmentsIcs(appointments = []) {
  const esc = (v) =>
    String(v || '')
      .replace(/\\/g, '\\\\')
      .replace(/\n/g, '\\n')
      .replace(/,/g, '\\,')
      .replace(/;/g, '\\;');
  const fmt = (iso) => {
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return null;
    return d.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}Z$/, 'Z');
  };

  const lines = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//DinamoDev//TuAsesor CM 2.2//ES',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
  ];

  const nowStamp = fmt(new Date().toISOString());
  for (const c of appointments) {
    if (c.estado === 'cancelada') continue;
    const start = fmt(c.inicio);
    if (!start) continue;
    const endDate = new Date(new Date(c.inicio).getTime() + 60 * 60 * 1000);
    const end = fmt(endDate.toISOString());
    const uid = `${String(c.id || Math.random().toString(36).slice(2))}@tuasesor.dinamodev`;
    lines.push(
      'BEGIN:VEVENT',
      `UID:${uid}`,
      `DTSTAMP:${nowStamp}`,
      `DTSTART:${start}`,
      `DTEND:${end}`,
      `SUMMARY:${esc(`Tú Asesor · ${c.tipo || 'Asesoría'} (${c.usuarioNombre || 'Aspirante'})`)}`,
      `DESCRIPTION:${esc(c.notas || 'Sesión de acompañamiento en concursos de mérito CNSC/SIMO.')}`,
      'END:VEVENT'
    );
  }
  lines.push('END:VCALENDAR');
  return `${lines.join('\r\n')}\r\n`;
}
