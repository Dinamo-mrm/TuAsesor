# ARCHITECTURE.md — Arquitectura Técnica Zero-Trust de Tú Asesor (v2.2)

> [!IMPORTANT]
> **Documento técnico canónico de arquitectura (verificado contra código vivo v2.2).**  
> Complementa a [PRD.md](./PRD.md), [DESIGN.md](./DESIGN.md), [SECURITY.md](./SECURITY.md) y [PLAN.md](./PLAN.md).  
> **Proyecto Firebase en vivo:** `studio-5397446431-138d8` (*Tu Asesor dinamodev*, Hosting `https://studio-5397446431-138d8.web.app`, App Android `co.dinamodev.tuasesor`).

---

## 1. Vista General del Sistema

```mermaid
flowchart LR
  subgraph Client["Cliente Zero-Trust (SPA / PWA / Android)"]
    Web["web/ SPA ES Modules<br/>13 vistas data-view · sw.js"]
    Android["android/ Capacitor v2.2.0<br/>TuAsesorWidgetProvider.java"]
  end

  subgraph Edge["Firebase Hosting (studio-5397446431-138d8)"]
    Hosting["Static Assets + 8 Cabeceras<br/>CSP / HSTS / COOP / CORP"]
    Rewrites["Rewrites /api/* -> us-central1"]
  end

  subgraph Backend["Cloud Functions v2 (functions/index.js)"]
    Calificar["POST /api/calificar<br/>calificarPrueba"]
    Chatbot["POST /api/chatbot<br/>chatbotAsesor"]
    Eliminar["POST /api/cuenta/eliminar<br/>eliminarCuentaYDatos"]
    AdminFn["POST /api/admin/usuario<br/>gestionarUsuarioAdmin"]
    Claves["functions/data/simulacros-claves/<br/>64 JSON exclusivos servidor"]
  end

  subgraph Data["Datos y Seguridad Firebase"]
    Auth["Firebase Auth<br/>Custom Claims RBAC"]
    Firestore["Firestore (default us-central1)<br/>13 colecciones Zero-Trust"]
    Storage["Cloud Storage<br/>/material-concursos/** (125 docs)"]
  end

  Web --> Hosting
  Android --> Hosting
  Hosting --> Rewrites
  Rewrites --> Calificar
  Rewrites --> Chatbot
  Rewrites --> Eliminar
  Rewrites --> AdminFn
  Calificar --> Claves
  Calificar --> Firestore
  Chatbot --> Firestore
  Eliminar --> Auth
  Eliminar --> Firestore
  AdminFn --> Auth
  AdminFn --> Firestore
  Web --> Auth
  Web --> Firestore
  Web --> Storage
```

---

## 2. Mapa Modular del Repositorio

### 2.1 Frontend SPA / PWA (`web/`)
Construido en **ES Modules nativos** sin bundler pesado, sin inline JS y con CSP `style-src 'self'`:

| Capa | Ruta | Responsabilidad |
| --- | --- | --- |
| **Entrada y Config** | `web/index.html`, `web/config.js`, `web/manifest.webmanifest`, `web/sw.js` | Shell semántico de 13 `data-view`, configuración pública Firebase Web App (`G-EZBLSYYNF9`), metadatos SEO/JSON-LD y caché App Shell (`sw.js`, excluyendo `/api/*` y `/material-local/*`). |
| **Estilos** | `web/styles/main.css` | Tokens `light-dark()` (Azul Medianoche `#061126` + Dorado `#f0b94a`), Bento Grid, CSS Scroll-Driven Animations, `progress-ring`, tabs y acordeones nativos. |
| **Orquestador** | `web/src/app.js` | Router por hash (`PUBLIC_VIEWS` + `PROTECTED_VIEWS`), preservación de destino pre-login, limpieza de timers al salir de vista, cierre de sesión atómico (`await api.logout()`), tema `ta-theme` y registro de SW. |
| **Núcleo (`core/`)** | `dom.js`, `guardrails.js`, `tabs.js`, `cryptoVault.js` | Creación segura del DOM sin `innerHTML` ni estilos inline, guardrails cliente del chatbot/validaciones, pestañas WCAG `hidden="until-found"` y cifrado Zero-Knowledge **PBKDF2 + AES-GCM-256** para la bóveda admin. |
| **Servicios (`services/`)** | `firebaseClient.js`, `api.js` | Adaptador unificado Firebase SDK v11.6.1 / modo local dev (`dev_server.mjs`), Auth, Firestore, Storage y llamadas autenticadas a `/api/*`. |
| **Widgets (`widgets/`)** | `dashboardWidgets.js` | 5 widgets Bento del aspirante en `#mio` (espejo conceptual del widget nativo Android). |
| **Features (`features/`)** | `views.js`, `promoSimulator.js`, `training.js`, `simulator.js`, `courses.js`, `wellnessCoach.js`, `adminCenter.js`, `chatbot.js`, `consent.js` | Landing, simulacro promocional 7 min, Centro de Entrenamiento (`64` simulacros / `6` cursos / `125` docs), bienestar psicológico/motriz + Agente Coach, Centro de Mando Ejecutivo (`6` pestañas + Red Neuronal SVG + `.ics`), asistente híbrido y consentimiento Ley 1581. |
| **Datos cliente (`data/`)** | `training-catalog.json`, `simulacros/` (`64`), `cursos/` (`6`) | Preguntas y cursos **100 % libres de claves de respuesta** (verificado automáticamente en `tests/unit_and_stress.mjs`). |

### 2.2 Backend Cloud Functions v2 (`functions/`)
- **`functions/index.js`** (`region: us-central1`, CORS restringido a orígenes explícitos de Hosting, `localhost` y Capacitor, `Cache-Control: no-store`, `auth.verifyIdToken(idToken, true)` con verificación de revocación):
  1. `POST /api/calificar` (`calificarPrueba`): valida payload, aplica rate-limit transaccional en Firestore (`rate_limits`), lee claves desde `functions/data/simulacros-claves/<id>.json` (o `/claves`), calcula puntaje + diagnóstico por subtema + retroalimentación normativa y escribe en `/resultados`.
  2. `POST /api/chatbot` (`chatbotAsesor`): aplica `detectPromptInjection`, `scrubPII`, rate-limit y responde con Capa 1 determinista (`answerDeterministicFAQ`) + Capa 2 LLM opcional.
  3. `POST /api/cuenta/eliminar` (`eliminarCuentaYDatos`): borrado atómico de Firebase Auth, perfil, subcolecciones `tareas` y `bienestar`, `citas` y `resultados` en cumplimiento de Google Play y Ley 1581.
  4. `POST /api/admin/usuario` (`gestionarUsuarioAdmin`): gestión RBAC con Custom Claims y validación `validateRoleChange` anti-escalación de privilegios.
- **`functions/src/guardrails.js`:** motor compartido de scoring, validación de payload, anti-Prompt Injection, enmascaramiento PII, rate-limit y matriz RBAC.
- **`functions/seed_firestore.mjs`:** carga inicial controlada de colecciones base.

### 2.3 Automatización, Pruebas y Android
- **`scripts/`:**
  - `build_training_catalog.mjs`: ingesta determinista de `Material Concursos` → separa preguntas cliente (`web/data/simulacros/`) y claves servidor (`functions/data/simulacros-claves/`).
  - `dev_server.mjs`: servidor local HTTP (`127.0.0.1:8080`) con 3 usuarios `scrypt` en `.local-dev/` (ignorado por Git) y montaje `/material-local/` de solo lectura bloqueando `.html` con `403`.
  - `upload_material_storage.mjs`: carga idempotente de los 125 documentos a Cloud Storage.
- **`android/` + `android-widget-template/`:** Capacitor Android (`capacitor.config.json`: `androidScheme: "https"`, `cleartext: false`, `allowMixedContent: false`, `webContentsDebuggingEnabled: false`), `google-services.json`, `TuAsesorWidgetProvider.java` y guía `.aab` Play Store.
- **`tests/`:** `unit_and_stress.mjs` (`11/11` suites), `stress_http.py` (`500 req / 20 hilos`) y `e2e_verify.py` (Playwright desktop + móvil + entrenamiento + chatbot).

---

## 3. Modelo de Datos y Fronteras Zero-Trust

### 3.1 Las 13 Colecciones en `firestore.rules`
Todas protegidas bajo denegación por defecto (`match /{document=**} { allow read, write: if false; }`):

1. `perfiles/{uid}` (datos voluntarios del aspirante, sin auto-escalación de `rol`).
2. `perfiles/{uid}/tareas/{tareaId}` (plan de estudio del propietario).
3. `perfiles/{uid}/bienestar/{entryId}` (check-ins emocionales y pausas motrices del propietario).
4. `preguntas/{preguntaId}` (enunciados públicos para autenticados, sin respuestas).
5. `claves/{preguntaId}` (**bloqueada 100 % al cliente**; lectura exclusiva Admin SDK en Cloud Functions).
6. `resultados/{resultadoId}` (escritura exclusiva servidor; lectura solo propietario o admin).
7. `citas/{citaId}` (agenda de asesorías con validación temporal y de propiedad).
8. `noticias/{noticiaId}` (lectura autenticados; escritura solo `admin`/`root`).
9. `rate_limits/{uid}` (control transaccional exclusivo servidor).
10. `auditoria/{logId}` (registro inmutable exclusivo servidor).
11. `contabilidad/{movId}` (acceso exclusivo `admin`/`root`).
12. `boveda_admin/{entryId}` (acceso exclusivo `admin`/`root`; los secretos viajan y se persisten únicamente cifrados cliente-side con **PBKDF2 + AES-GCM-256**).
13. Regla catch-all `/{document=**}` en `false`.

### 3.2 Cloud Storage (`storage.rules`)
- `/material-concursos/{allPaths=**}`: lectura solo para usuarios autenticados (`request.auth != null`); escritura solo `admin`/`root` con tamaño `<= 50 MB` y MIME anclado (`pdf`, `png`, `jpeg`, `webp`, `zip`, `txt`); `delete` separado solo `admin`/`root`. Toda otra ruta bloqueada.

### 3.3 Endurecimiento HTTP en `firebase.json`
- **8 cabeceras de seguridad:** `Content-Security-Policy` (`default-src 'self'`, `script-src 'self'` + `gstatic`/`googletagmanager`, `style-src 'self'` + `fonts.googleapis.com`, `object-src 'none'`, `frame-ancestors 'none'`, `base-uri 'none'`, `form-action 'self'`, `upgrade-insecure-requests`), `COOP`, `CORP`, `HSTS` (`max-age=31536000; includeSubDomains; preload`), `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy` y `Permissions-Policy`.
- **Caché diferenciado:** activos multimedia inmutables (`1 año`), JSONs de entrenamiento (`1 hora + must-revalidate`), `sw.js` (`no-cache, no-store`).

---

## 4. Ciclo de Despliegue y Verificación Obligatoria

```powershell
# 1. Validación sintáctica y suite unitaria + Zero-Trust (64 simulacros) + crypto + 5,000 req rate-limit
npm run check
npm run test:unit

# 2. Estrés HTTP concurrente y auditoría visual E2E Playwright (0 console.error, 0 pageerror, 0 HTTP>=400)
npm run test:stress
npm run test:e2e

# 3. Despliegue Hosting / Firestore (proyecto studio-5397446431-138d8)
npx -y firebase-tools@latest deploy --only hosting --non-interactive --project studio-5397446431-138d8
```
