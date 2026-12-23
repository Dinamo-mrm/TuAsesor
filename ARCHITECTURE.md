# ARCHITECTURE.md — Arquitectura Técnica Zero-Trust de TuAsesorCM (v4.1)

> [!NOTE]
> **v4.3 Panel de Evaluación del Asesorado (22-dic-2026):** **Panel de Evaluación del Asesorado v4.3 (Rúbrica CNSC 6D, Dictamen, Plan de Acción e Historial):** nuevo módulo `web/src/features/advisorEvaluator.js` integrado como pestaña dedicada `Evaluar (6D)` en `#panel` (con acceso directo desde el saludo del Dashboard Ejecutivo y desde cada tarjeta de usuario); incluye selector de asesorado con contexto en vivo (simulacros, madurez PDCA y última evaluación), rúbrica interactiva de 6 competencias CNSC ponderadas (`SIMO/VRM`, `Normativa`, `Juicio PJS`, `Tiempo`, `Constancia`, `Temple` en escala 1–5 con `<output>`), prellenado inteligente desde la analítica real, vista previa en vivo (anillo SVG `/100`, dictamen de viabilidad y barras horizontales SVG), fortalezas/brechas/plan de acción, exportación WhatsApp/PDF, sincronización opcional en `notaSeguimiento` e historial evolutivo con delta de puntaje; subcolección Zero-Trust `/perfiles/{uid}/evaluaciones_asesor/{evalId}` redactada y compilada por `firestore-rules-author` (escritura exclusiva `admin`/`root`, lectura propietario/admin, purga en `eliminarCuentaYDatos`), tarjeta oficial visible para el asesorado en `#informes` y en `<dialog id="user-report-dialog">`, y `sw.js` `v19`.

> [!NOTE]
> **v4.2 Dashboard-First (17-dic-2026):** **Dashboard-First v4.2 (Dashboard como página principal + pestañas optimizadas + navegación agrupada):** `#inicio` convertido en *Dashboard Principal* público (hero compacto con `hero-editorial.webp` LCP, 4 KPIs con sparklines SVG, 4 pestañas declarativas `Resumen y Simuladores` / `Proyector 3D CNSC` (montaje perezoso `<canvas 402×515>`) / `Tienda y Mercado Pago` / `Postulaciones y Recursos`); sesión iniciada redirige `/` e `#inicio` al Dashboard del rol (`#panel` root/admin, `#mio` aspirante; `#portada` conserva la vista pública); sidebar oscuro persistente ≥1024px con 3 grupos (`Principal`, `Crecimiento`, `Gestión`), íconos SVG, contadores y `aria-current="page"` con barra no cromática; barra inferior móvil de 5 accesos ≤1023px (reemplaza la tira de 12 píldoras); `#panel` consolidado de 7 a 5 pestañas (`Resumen`, `Usuarios y Control`, `Pagos y Contabilidad`, `Alertas y Agenda`, `Red y Bóveda`) justo bajo saludo + 4 KPIs; `#mio` con saludo + 4 KPIs (`Promedio CNSC`, `Racha`, `Postulaciones`, `Avance del Perfil`) + 3 pestañas; subrayado deslizante Anchor Positioning (`anchor-scope`, insets lógicos, `forced-colors`, fallback `@supports`); `#user-badge` clicable sin duplicado *Aspirante · Aspirante*; clave `noticias` duplicada eliminada de `VIEW_SEO`; `sw.js` `v18`.

> [!IMPORTANT]
> **Documento técnico canónico de arquitectura (verificado contra código vivo v4.1).**  
> Complementa a [PRD.md](./PRD.md), [DESIGN.md](./DESIGN.md), [SECURITY.md](./SECURITY.md) y [PLAN.md](./PLAN.md).  
> **Proyecto Firebase en vivo:** `studio-5397446431-138d8` (*Tu Asesor dinamodev*, Hosting `https://studio-5397446431-138d8.web.app`, App Android `co.dinamodev.tuasesor`).

---

## 1. Vista General del Sistema

```mermaid
flowchart LR
  subgraph Client["Cliente Zero-Trust (SPA / PWA / Android)"]
    Web["web/ SPA ES Modules v4.0<br/>14 vistas · Proyector 3D · Charts SVG · sw.js v14"]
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
    MpPref["POST /api/pagos/mercadopago/preferencia<br/>crearPreferenciaMercadoPago"]
    MpHook["POST /api/pagos/mercadopago/webhook<br/>webhookMercadoPago (HMAC)"]
    Claves["functions/data/simulacros-claves/<br/>64 JSON exclusivos servidor"]
  end

  subgraph Data["Datos y Seguridad Firebase"]
    Auth["Firebase Auth<br/>Custom Claims RBAC"]
    Firestore["Firestore (default us-central1)<br/>14 colecciones Zero-Trust (+ /pagos)"]
    Storage["Cloud Storage<br/>/material-concursos/** (125 docs)"]
  end

  Web --> Hosting
  Android --> Hosting
  Hosting --> Rewrites
  Rewrites --> Calificar
  Rewrites --> Chatbot
  Rewrites --> Eliminar
  Rewrites --> AdminFn
  Rewrites --> MpPref
  Rewrites --> MpHook
  Calificar --> Claves
  Calificar --> Firestore
  Chatbot --> Firestore
  Eliminar --> Auth
  Eliminar --> Firestore
  AdminFn --> Auth
  AdminFn --> Firestore
  MpPref --> Firestore
  MpHook --> Firestore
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
| **Entrada y Config** | `web/index.html`, `web/config.js`, `web/manifest.webmanifest`, `web/sw.js` | Shell semántico de **14 `data-view`** (incluye `#tienda`), App Shell Sidebar oscuro + `<dialog class="Drawer">` móvil, configuración pública Firebase + catálogo público `store.products` (sin secretos), metadatos SEO/JSON-LD y caché App Shell (`sw.js` `v14`). |
| **Estilos** | `web/styles/main.css` | Tokens `light-dark()` (Azul Medianoche `#061126` + Dorado `#f0b94a`), App Shell 180°, Proyector 3D (`402×515`), Gráficos SVG, Tienda MP, `@media print`, Bento Grid, CSS Scroll-Driven Animations, `progress-ring`, tabs y acordeones nativos. |
| **Orquestador** | `web/src/app.js` | Router por hash (`PUBLIC_VIEWS` + `PROTECTED_VIEWS`), mobile drawer `<dialog>` (`navigation-drawer`), buscador contextual (`#global-search-form`), ciclo de vida del Proyector 3D, cierre de sesión atómico (`await api.logout()`), tema `ta-theme` y registro de SW. |
| **Núcleo (`core/`)** | `dom.js`, `guardrails.js`, `tabs.js`, `charts.js`, `formA11y.js`, `cryptoVault.js` | DOM seguro sin `innerHTML`, motor nativo de gráficos SVG (`sparkline`, área multi-serie, Donut, barras), accesibilidad de formularios/diálogos (`:user-invalid` ↔ `aria-invalid`, `closedby="any"` + fallback Safari), pestañas WCAG y cifrado Zero-Knowledge **PBKDF2 + AES-GCM-256**. |
| **Servicios (`services/`)** | `firebaseClient.js`, `api.js`, `localDevAdapter.js` | Adaptador unificado Firebase SDK v11.6.1 / modo local dev (`dev_server.mjs`), Auth, Firestore (incluyendo `/pagos` y `/noticias`), Storage y llamadas autenticadas a `/api/*`. |
| **Widgets (`widgets/`)** | `dashboardWidgets.js` | 5 widgets Bento de altura equilibrada con sparkline del aspirante en `#mio`. |
| **Features (`features/`)** | `embeddingProjector.js`, `storePayments.js`, `postulationsEngine.js`, `habitNotifier.js`, `socialNetwork.js`, `adminCenter.js`, `views.js`, `promoSimulator.js`, `training.js`, `simulator.js`, `courses.js`, `wellnessCoach.js`, `chatbot.js`, `consent.js` | **Proyector 3D (`402×515`)**, **Tienda + Mercado Pago**, **Motor de Elegibilidad de Postulaciones + PDCA**, **Hábitos Duolingo + Pódcast + `#notif-popover`**, **Mini Red Social Zero-PII**, **Dashboard Ejecutivo + Control de Usuario + Informe Individual**, 11 simuladores 7 min, Centro de Entrenamiento (`64` simulacros / `6` cursos / `125` docs), bienestar, chatbot y consentimiento Ley 1581. |
| **Datos cliente (`data/`)** | `training-catalog.json`, `simulacros/` (`64`), `cursos/` (`6`) | Preguntas y cursos **100 % libres de claves de respuesta** (verificado automáticamente en `tests/unit_and_stress.mjs`). |

### 2.2 Backend Cloud Functions v2 (`functions/`)
- **`functions/index.js`** (`region: us-central1`, CORS restringido a orígenes explícitos de Hosting, `localhost` y Capacitor, `Cache-Control: no-store`, `auth.verifyIdToken(idToken, true)` con verificación de revocación):
  1. `POST /api/calificar` (`calificarPrueba`): valida payload, aplica rate-limit transaccional en Firestore (`rate_limits`), lee claves desde `functions/data/simulacros-claves/<id>.json` (o `/claves`), calcula puntaje + diagnóstico por subtema + retroalimentación normativa y escribe en `/resultados`.
  2. `POST /api/chatbot` (`chatbotAsesor`): aplica `detectPromptInjection`, `scrubPII`, rate-limit y responde con Capa 1 determinista (`answerDeterministicFAQ`) + Capa 2 LLM opcional.
  3. `POST /api/cuenta/eliminar` (`eliminarCuentaYDatos`): borrado atómico de Firebase Auth, perfil, subcolecciones `tareas` y `bienestar`, `citas` y `resultados` en cumplimiento de Google Play y Ley 1581.
  4. `POST /api/admin/usuario` (`gestionarUsuarioAdmin`): gestión RBAC con Custom Claims y validación `validateRoleChange` anti-escalación de privilegios.
  5. `POST /api/pagos/mercadopago/preferencia` (`crearPreferenciaMercadoPago`): valida payload de orden (`validatePaymentOrderPayload`), registra documento Zero-Trust en `/pagos` con estado `pendiente` y genera preferencia oficial Checkout Pro cuando `MERCADOPAGO_ACCESS_TOKEN` está configurado en servidor.
  6. `POST /api/pagos/mercadopago/webhook` (`webhookMercadoPago`): verifica firma HMAC `x-signature`, consulta estado real del pago en API Mercado Pago y sincroniza `/pagos/{id}` + `/contabilidad` sin duplicados.
- **`functions/src/guardrails.js`:** motor compartido de scoring, validación de payload, anti-Prompt Injection, enmascaramiento PII, rate-limit y matriz RBAC.
- **`functions/seed_firestore.mjs`:** carga inicial controlada de colecciones base.

### 2.3 Automatización, Pruebas y Android
- **`scripts/`:**
  - `build_training_catalog.mjs`: ingesta determinista de `Material Concursos` → separa preguntas cliente (`web/data/simulacros/`) y claves servidor (`functions/data/simulacros-claves/`).
  - `dev_server.mjs`: servidor local HTTP (`127.0.0.1:8080`) con 3 usuarios `scrypt` en `.local-dev/` (ignorado por Git) y montaje `/material-local/` de solo lectura bloqueando `.html` con `403`.
  - `upload_material_storage.mjs`: carga idempotente de los 125 documentos a Cloud Storage.
- **`android/` + `android-widget-template/`:** Capacitor Android (`capacitor.config.json`: `androidScheme: "https"`, `cleartext: false`, `allowMixedContent: false`, `webContentsDebuggingEnabled: false`), `google-services.json`, `TuAsesorWidgetProvider.java` y guía `.aab` Play Store.
- **`tests/`:** `unit_and_stress.mjs` (`13/13` suites), `stress_http.py` (`500 req / 20 hilos`) y `e2e_verify.py` (Playwright desktop + móvil + control de usuario + postulaciones + hábitos Duolingo + mini red social + tienda/MP + dashboard + informe por usuario + entrenamiento + chatbot).

---

## 3. Modelo de Datos y Fronteras Zero-Trust

### 3.1 Las 18 Colecciones/Subcolecciones en `firestore.rules`
Todas protegidas bajo denegación por defecto (`match /{document=**} { allow read, write: if false; }`):

1. `perfiles/{uid}` (datos voluntarios del aspirante + 9 campos administrativos de control de pagos/mensualidad y accesos bloqueados para el propietario).
2. `perfiles/{uid}/tareas/{tareaId}` (plan de estudio del propietario).
3. `perfiles/{uid}/bienestar/{entryId}` (check-ins emocionales y pausas motrices del propietario).
4. `perfiles/{uid}/habitos/{habitoId}` (configuración de alertas estilo Duolingo, horario `HH:MM`, canales, racha y XP; propietario + lectura admin).
5. `preguntas/{preguntaId}` (enunciados públicos para autenticados, sin respuestas).
6. `claves/{preguntaId}` (**bloqueada 100 % al cliente**; lectura exclusiva Admin SDK en Cloud Functions).
7. `resultados/{resultadoId}` (escritura exclusiva servidor; lectura solo propietario o admin).
8. `citas/{citaId}` (agenda de asesorías con validación temporal y de propiedad).
9. `noticias/{noticiaId}` (noticias y postulaciones CNSC con criterios de elegibilidad; lectura autenticados, escritura solo `admin`/`root`).
10. `rate_limits/{uid}` (control transaccional exclusivo servidor).
11. `auditoria/{logId}` (registro inmutable exclusivo servidor).
12. `contabilidad/{movId}` (acceso exclusivo `admin`/`root`).
13. `boveda_admin/{entryId}` (acceso exclusivo `admin`/`root`; secretos cifrados cliente-side con **PBKDF2 + AES-GCM-256**).
14. `pagos/{pagoId}` (registro de órdenes/pagos Mercado Pago: lista blanca de 19 campos, propietario solo crea `estado == 'pendiente'` con `mpPaymentId == ''`; actualización exclusiva `admin`/`root`; `delete: if false`).
15. `comunidad_perfiles/{uid}` (ficha pública opt-in cero PII para Mini Red Social; lectura autenticados solo si `visible == true || owner || admin`).
16. `comunidad_conexiones/{connId}` (invitaciones, ánimos y retos 7 min; lectura/borrado solo participantes `deUid`/`paraUid` o admin; transición `pendiente -> aceptada` solo destinatario).
17. `comunidad_publicaciones/{postId}` (muro de logros de estudio cero PII; incremento atómico `+1` de `aplausos` únicamente).
18. Regla catch-all `/{document=**}` en `false`.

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
