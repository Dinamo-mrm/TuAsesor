/**
 * Carga idempotente de los 125 documentos (PDF, PNG, JPG, ZIP) de `Material Concursos/`
 * hacia Firebase Cloud Storage (`gs://<bucket>/material-concursos/...`) protegidos por `storage.rules`.
 *
 * REGLA ZERO-TRUST: NUNCA sube archivos .html con claves al bucket.
 *
 * Uso:
 *   node scripts/upload_material_storage.mjs --project=<PROJECT_ID> [--bucket=<BUCKET>] [--dry-run]
 */

import fs from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const REPO_ROOT = path.resolve(__dirname, '..');
const SOURCE_ROOT = path.join(REPO_ROOT, 'Material Concursos');
const CATALOG_PATH = path.join(REPO_ROOT, 'web', 'data', 'training-catalog.json');

const args = Object.fromEntries(
  process.argv.slice(2).map((a) => {
    const [k, ...rest] = a.replace(/^--/, '').split('=');
    return [k, rest.join('=') || 'true'];
  })
);

const dryRun = args['dry-run'] === 'true';
const projectId = args.project || process.env.GCLOUD_PROJECT || process.env.FIREBASE_PROJECT_ID;
const bucketName = args.bucket || (projectId ? `${projectId}.firebasestorage.app` : '');

if (!fs.existsSync(CATALOG_PATH)) {
  console.error('Ejecuta primero `npm run training:build` para generar web/data/training-catalog.json.');
  process.exit(1);
}

const catalog = JSON.parse(fs.readFileSync(CATALOG_PATH, 'utf8'));
const docs = catalog.documentos || [];

const CONTENT_TYPES = {
  PDF: 'application/pdf',
  PNG: 'image/png',
  JPG: 'image/jpeg',
  JPEG: 'image/jpeg',
  WEBP: 'image/webp',
  ZIP: 'application/zip',
};

if (dryRun) {
  let missing = 0;
  for (const d of docs) {
    const localFile = path.join(SOURCE_ROOT, ...d.relPath.split('/'));
    if (!fs.existsSync(localFile)) missing += 1;
  }
  console.log(`[DRY-RUN] Documentos listos para Cloud Storage: ${docs.length - missing}/${docs.length} (faltantes=${missing})`);
  process.exit(missing ? 1 : 0);
}

if (!projectId || !bucketName) {
  console.error('Uso: node scripts/upload_material_storage.mjs --project=<PROJECT_ID> [--bucket=<BUCKET>] [--dry-run]');
  process.exit(1);
}

const requireFromFunctions = createRequire(path.join(REPO_ROOT, 'functions', 'package.json'));
const admin = requireFromFunctions('firebase-admin');

admin.initializeApp({ projectId, storageBucket: bucketName });
const bucket = admin.storage().bucket();

async function run() {
  let uploaded = 0;
  let skipped = 0;
  for (const doc of docs) {
    const localFile = path.join(SOURCE_ROOT, ...doc.relPath.split('/'));
    if (!fs.existsSync(localFile)) {
      console.warn(`  [SKIP] No existe en disco: ${doc.relPath}`);
      skipped += 1;
      continue;
    }
    const remoteFile = bucket.file(doc.storagePath);
    const [exists] = await remoteFile.exists();
    if (exists && args.force !== 'true') {
      skipped += 1;
      continue;
    }
    await bucket.upload(localFile, {
      destination: doc.storagePath,
      metadata: {
        contentType: CONTENT_TYPES[doc.extension] || 'application/octet-stream',
        cacheControl: 'private, max-age=86400',
      },
    });
    uploaded += 1;
    if (uploaded % 10 === 0 || uploaded === docs.length) {
      console.log(`  Subidos ${uploaded} documentos...`);
    }
  }
  console.log(`Carga completada en gs://${bucketName}/material-concursos/: subidos=${uploaded}, omitidos=${skipped}`);
}

run().catch((err) => {
  console.error('Error subiendo material a Firebase Storage:', err.message);
  process.exit(1);
});
