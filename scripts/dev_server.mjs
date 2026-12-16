/**
 * Servidor local de desarrollo de Tú Asesor (v2.1).
 * - Sirve la SPA modular desde `web/`.
 * - Monta en modo SOLO LECTURA los documentos descargables (PDF, PNG, JPG, ZIP, TXT) de
 *   `Material Concursos/` bajo `/material-local/<ruta>` con protección estricta anti path-traversal.
 * - Regla Zero-Trust: JAMÁS sirve los .html originales desde `/material-local/` para no exponer claves.
 *
 * Uso:
 *   node scripts/dev_server.mjs [--port=8080]
 */

import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const REPO_ROOT = path.resolve(__dirname, '..');
const WEB_DIR = path.join(REPO_ROOT, 'web');
const MATERIAL_DIR = path.join(REPO_ROOT, 'Material Concursos');

const argPort = process.argv.find((a) => a.startsWith('--port='))?.slice('--port='.length);
const PORT = Number.parseInt(argPort || process.env.PORT || '8080', 10) || 8080;

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.webmanifest': 'application/manifest+json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.pdf': 'application/pdf',
  '.zip': 'application/zip',
  '.txt': 'text/plain; charset=utf-8',
  '.woff2': 'font/woff2',
};

const ALLOWED_MATERIAL_EXTS = new Set(['.pdf', '.png', '.jpg', '.jpeg', '.webp', '.zip', '.txt']);

function safeJoin(baseDir, rawRelPath) {
  const cleanRel = rawRelPath.replace(/^\/+/, '');
  const resolved = path.resolve(baseDir, cleanRel);
  if (resolved !== baseDir && !resolved.startsWith(`${baseDir}${path.sep}`)) {
    return null;
  }
  return resolved;
}

function streamFile(req, res, filePath, extraHeaders = {}) {
  let stat;
  try {
    stat = fs.statSync(filePath);
    if (!stat.isFile()) return false;
  } catch {
    return false;
  }
  const ext = path.extname(filePath).toLowerCase();
  res.writeHead(200, {
    'Content-Type': MIME[ext] || 'application/octet-stream',
    'Content-Length': stat.size,
    'X-Content-Type-Options': 'nosniff',
    ...extraHeaders,
  });
  if (req.method === 'HEAD') {
    res.end();
    return true;
  }
  fs.createReadStream(filePath).pipe(res);
  return true;
}

const server = http.createServer((req, res) => {
  if (req.method !== 'GET' && req.method !== 'HEAD') {
    res.writeHead(405, { 'Content-Type': 'application/json; charset=utf-8' });
    res.end(JSON.stringify({ error: 'Método no permitido en servidor estático local.' }));
    return;
  }

  let pathname;
  try {
    const u = new URL(req.url || '/', `http://127.0.0.1:${PORT}`);
    pathname = decodeURIComponent(u.pathname);
  } catch {
    res.writeHead(400);
    res.end('Solicitud inválida');
    return;
  }

  // Sonda rápida para detectar si la biblioteca local de PDFs/ZIPs está montada
  if (pathname === '/material-local/__health') {
    const ok = fs.existsSync(MATERIAL_DIR);
    res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' });
    res.end(JSON.stringify({ available: ok }));
    return;
  }

  // Recursos documentales locales desde Material Concursos (CERO HTML con claves)
  if (pathname.startsWith('/material-local/')) {
    const rel = pathname.slice('/material-local/'.length);
    const target = safeJoin(MATERIAL_DIR, rel);
    const ext = target ? path.extname(target).toLowerCase() : '';
    if (!target || !ALLOWED_MATERIAL_EXTS.has(ext)) {
      res.writeHead(403, { 'Content-Type': 'text/plain; charset=utf-8' });
      res.end('Recurso no permitido o fuera de alcance.');
      return;
    }
    const headers = ext === '.zip' ? { 'Content-Disposition': `attachment; filename="${path.basename(target)}"` } : {};
    if (!streamFile(req, res, target, headers)) {
      res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
      res.end('Documento no encontrado.');
    }
    return;
  }

  // Archivos estáticos de la SPA en web/
  const relWeb = pathname === '/' ? 'index.html' : pathname.slice(1);
  const targetWeb = safeJoin(WEB_DIR, relWeb);
  if (targetWeb && streamFile(req, res, targetWeb)) {
    return;
  }

  // Fallback SPA solo para rutas sin extensión de archivo
  if (!path.extname(pathname)) {
    streamFile(req, res, path.join(WEB_DIR, 'index.html'));
    return;
  }

  res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
  res.end('No encontrado');
});

server.listen(PORT, '127.0.0.1', () => {
  console.log(`Tú Asesor dev server listo en http://127.0.0.1:${PORT}`);
  console.log(`  SPA web/         : ${WEB_DIR}`);
  console.log(`  Material local   : ${fs.existsSync(MATERIAL_DIR) ? `${MATERIAL_DIR} (/material-local/)` : 'No encontrado'}`);
});
