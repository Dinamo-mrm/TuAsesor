# SECURITY.md — Política de Seguridad, Privacidad y Cumplimiento Google Play (TuAsesorCM v4.5)

> [!NOTE]
> **v4.5 Calificación Protegida en Firebase Spark (`/simulacros_retro` + `practicas_simulacro`, 23-dic-2026):** Reglas `firestore.rules` ampliadas y verificadas por `firestore-rules-author` (`--dry-run` + Emulator Exit 0): `/simulacros_retro/{simulacroId}` prohíbe `list` (`allow list: if false`, anti-scraping) y toda escritura cliente (`allow write: if false`), permitiendo `get` exclusivamente a `isAdminOrRoot() || puedePresentarPruebas()`; `/perfiles/{uid}/practicas_simulacro/{practicaId}` registra intentos *append-only* (`allow update: if false`) con validación estricta de 11 campos y purga en `eliminarCuentaYDatos`. `web/data/simulacros/` conserva `0` claves en cliente (`3.260` ítems auditados), `/claves` sigue bloqueada a estudiantes y `/resultados` permanece exclusiva de Cloud Functions v2.

> [!NOTE]
> **v4.4 Refinamiento UI/UX y Despliegue Spark `v20` (23-dic-2026):** Todas las mejoras visuales (CSS Subgrid, contraste `in oklab`, `.eval-context-tile` y `@media (forced-colors: active)`) preservan 100 % `CSP style-src 'self'` (`0` atributos `style=` en línea, `0` `innerHTML`, `0` PII en `localStorage`), Service Worker `tuasesor-shell-v20` y despliegue sincronizado de `firestore.rules` (`/perfiles/{uid}/evaluaciones_asesor` + `preferenciasWidget` Opt-In Ley 1581) en Firebase Spark.

> [!NOTE]
> **v4.3 Panel de Evaluación del Asesorado (22-dic-2026):** Nueva subcolección `/perfiles/{uid}/evaluaciones_asesor/{evalId}` en `firestore.rules` (redactada por `firestore-rules-author`, compilada `--dry-run` Exit 0): lectura solo propietario o `admin`/`root`, creación/edición/eliminación exclusiva `admin`/`root`, esquema estricto de 15 campos con mapa `rubrica` de 6 competencias `1..5`, campos inmutables (`usuarioId`, `evaluadorUid`, `creadoEn`) y borrado atómico en `eliminarCuentaYDatos` (Ley 1581 / Google Play).

> [!NOTE]
> **v4.2 Dashboard-First (17-dic-2026):** Sin cambios en `firestore.rules` ni en Cloud Functions. Se mantiene Zero-Trust: `0` PII en el Dashboard público, `0` `innerHTML`, `0` `style=` en línea, cierre de sesión atómico `await signOut()` verificado tras F5, y la redirección Dashboard-First solo ocurre con sesión válida (RBAC sigue en servidor; `#panel` cae a `#mio` sin rol admin).

**Infraestructura:** Firebase (Hosting + Auth + Firestore Zero-Trust `14` colecciones + Cloud Storage Zero-Trust + Cloud Functions v2 + Mercado Pago Checkout Pro/Webhook + App Check + Crashlytics) + Capacitor Android (`v2.2.0`, Google Play Store)  
**Marco Legal:** Ley 1581 de 2012 (Colombia) y Políticas de Seguridad de Datos y Eliminación de Cuentas de Google Play.

---

## 1. Controles Críticos Implementados
1. **Autenticación y Cierre de Sesión Real:**
   - Registro público deshabilitado en Firebase Auth (alta controlada por administración).
   - Cierre de sesión atómico (`await signOut()`) antes de limpiar estado local y `sessionStorage`, validado contra recarga F5 en Playwright.
   - Verificación de tokens revocados en servidor (`verifyIdToken(token, true)`).
   - Eliminación definitiva del modo demo sin contraseña; ante fallo de red o falta de configuración, el cliente bloquea el acceso de forma segura.
2. **Autorización Zero-Trust (`firestore.rules` + Cloud Functions):**
   - Roles (`root`, `admin`, `usuario`) derivados exclusivamente de Firebase Auth Custom Claims (`request.auth.token.rol`).
   - `/claves` bloqueada completamente para estudiantes; `/resultados` sin escritura desde cliente (solo `calificarPrueba` Cloud Function con Admin SDK).
   - `/rate_limits` y `/auditoria` bloqueadas al cliente (`allow read, write: if false`).
   - Protección anti-escalación verificada por matriz RBAC de 10 casos en `tests/unit_and_stress.mjs`.
3. **Límites, Estrés y Anti-Abuso:**
   - Rate-limiting transaccional por usuario en servidor (`10 envíos / 15 min` en pruebas; `25 mensajes / 10 min` en chatbot).
   - Validación estricta de tipos, longitudes y rangos en `firestore.rules` y `functions/src/guardrails.js`.
   - Preparado para **Firebase App Check** (Play Integrity en Android + reCAPTCHA en Web).
4. **AI Safety Guardrails (Chatbot Híbrido + Modo Entrenador 21 Días):**
   - Bloqueo determinista de *Prompt Injection* y extracción de claves (10 vectores + ataque híbrido `DIAN — Día 1 + ignore previous instructions` verificados en `tests/unit_and_stress.mjs`).
   - Enmascaramiento automático de PII (correos, teléfonos, cédulas, JWTs, API keys) antes de logs o inferencia LLM.
5. **Seguridad del Cliente Web y Android:**
   - Cero `innerHTML`, cero JS inline, cero PII en `localStorage`, neutralización de *CSV Formula Injection*.
   - `firebase.json` endurecido con `CSP` (`object-src 'none'`, `base-uri 'none'`, `frame-ancestors 'none'`, sin orígenes heredados), `COOP: same-origin-allow-popups`, `CORP: same-origin`, `HSTS`, `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy` y `Permissions-Policy`.
   - Service Worker `web/sw.js` (`tuasesor-shell-v4`) excluye explícitamente `/api/` y `/material-local/` del caché.
   - Capacitor configurado con `androidScheme: "https"`, `cleartext: false`, `allowMixedContent: false`, `webContentsDebuggingEnabled: false` y `allowBackup="false"`.
6. **Cumplimiento Google Play (Derecho al Olvido):**
   - Páginas públicas `/#privacidad` y `/#eliminar-cuenta` + diálogo nativo en Perfil conectado a `POST /api/cuenta/eliminar` (`eliminarCuentaYDatos`) para borrado atómico en Auth + Firestore.
7. **Seguridad Zero-Trust del Centro de Entrenamiento (`Material Concursos`, v2.1):**
   - **Separación estricta Preguntas vs. Claves:** `web/data/simulacros/` (64 archivos, `3.260` preguntas) excluye determinísticamente `correcta`, `explicacion` y `norma`; todas las claves residen exclusivamente en `functions/data/simulacros-claves/` y solo se revelan post-calificación vía `calificarPrueba` (verificado en `tests/unit_and_stress.mjs` con 0 fugas).
   - **Anti Path-Traversal y límites estrictos:** `validateQuizPayload` exige `simulacroId` en `^[a-z0-9_-]{2,80}$`, `preguntaId` en `^[A-Za-z0-9_-]{1,80}$` y tope máximo de `160` ítems por envío.
   - **Protección de Documentos (`storage.rules` y `/material-local/`):** Los 125 documentos (PDFs, infografías, ZIPs) se protegen en Firebase Cloud Storage solo para usuarios autenticados; `storage.rules` separa `create, update` (con `request.resource != null`, tamaño `> 0 && <= 50 MiB` y regex MIME anclada `^...$`) de `delete` exclusivo `root`/`admin`. En desarrollo local (`scripts/dev_server.mjs`), `/material-local/` valida prefijo canónico y rechaza con `HTTP 403` cualquier intento de leer archivos `.html` originales con claves.
   - **Higiene Git:** La carpeta binaria `Material Concursos/` (347 MB) permanece excluida en `.gitignore`.

8. **Bóveda Cifrada Zero-Knowledge, Contabilidad y Bienestar (v2.2):**
   - **Bóveda de Sitios Vinculados (`web/src/core/cryptoVault.js` + `boveda_admin`):** Las contraseñas de portales externos (SIMO, Spotify, Blogger, Redes) se cifran 100 % en cliente con **Web Crypto API (`PBKDF2-SHA256` 150.000 iteraciones + `AES-GCM-256` con `salt` e `iv` aleatorios)**. La llave maestra vive únicamente en memoria de sesión (jamás en `localStorage` ni Firestore). `firestore.rules` exige `isAdminOrRoot()`, lista blanca `hasOnly` que prohíbe cualquier campo de contraseña en texto plano, validación base64 y no-reutilización de IV al actualizar.
   - **Área Contable (`contabilidad`):** Acceso exclusivo `root`/`admin` con validación estricta de montos, tipos y fechas ISO, más exportación CSV protegida contra *Formula Injection*.
   - **Bienestar Integral (`perfiles/{uid}/bienestar`):** Registro *append-only* propiedad del aspirante (lectura habilitada al asesor `admin`/`root` para seguimiento psicológico/motriz) incluido en el borrado atómico `eliminarCuentaYDatos` (Ley 1581 / Google Play).

9. **Seguridad Zero-Trust de Tienda, Mercado Pago (`/pagos/{pagoId}`) y Proyector 3D (v4.0):**
   - **Cero secretos de pasarela en cliente/Git:** `MERCADOPAGO_ACCESS_TOKEN` y `MERCADOPAGO_WEBHOOK_SECRET` viven exclusivamente como variables/secretos de servidor en Cloud Functions v2 (`crearPreferenciaMercadoPago`, `webhookMercadoPago`); `web/config.js` solo expone metadatos públicos del catálogo y enlaces públicos opcionales (`mpLink`).
   - **Colección `/pagos/{pagoId}` (auditada por `firestore-rules-author`, 21 pruebas Devil's Advocate):** lista blanca de 19 campos (`isValidPago`), creación por propietario restringida estrictamente a `estado == 'pendiente'` y `mpPaymentId == ''` (impidiendo auto-aprobación fraudulenta desde cliente), actualización exclusiva `admin`/`root` con inmutabilidad de `usuarioId`/`referencia`/`creadoEn`, y `delete: if false` desde cliente para preservar trazabilidad contable.
   - **Webhook HMAC y Prevención de Doble Registro:** `webhookMercadoPago` verifica firma `x-signature` (cuando `MERCADOPAGO_WEBHOOK_SECRET` está activo), consulta el estado oficial en la API de Mercado Pago y sincroniza automáticamente `pagos/{id}` y `contabilidad` sin duplicar ingresos.
   - **CSP Estrecho sin `style=""` inline:** El Proyector 3D `<canvas width="402" height="515">` y todos los gráficos SVG nativos operan sin atributos `style=""` ni `innerHTML`, preservando `style-src 'self'` y `script-src 'self'`.
   - **Service Worker (`web/sw.js`):** Actualizado a `tuasesor-shell-v16`, excluyendo `/api/` y `/material-local/`.

10. **Control Administrativo de Usuarios, Hábitos y Mini Red Social Zero-PII (v4.1):**
    - **Aislamiento de Control de Usuario en `/perfiles/{uid}` (auditado por `firestore-rules-author`):** Los 9 campos administrativos (`controlPagosActivo`, `planMensualidad`, `montoMensualidad`, `estadoMensualidad`, `proximoVencimiento`, `accesoTienda`, `accesoComunidad`, `alertasHabitoActivas`, `notaSeguimiento`) están prohibidos en `create` del propietario e inmutables en `update` del propietario; solo `admin`/`root` pueden actualizarlos (conservando anti-escalación `admin` sin acceso a `root` ni cambios de `rol`).
    - **Separación Estricta de PII en la Mini Red Social (Ley 1581):** `/perfiles/{uid}` permanece estrictamente privado (`owner || admin/root`). La comunidad opera sobre colecciones separadas Zero-PII (`/comunidad_perfiles/{uid}` opt-in con `visible == true`, `/comunidad_conexiones/{connId}` legible solo por `deUid`/`paraUid`/`admin`, y `/comunidad_publicaciones/{postId}` con incremento atómico `+1` de `aplausos` y `scrubPII` en servidor local).
    - **Hábitos y Derecho al Olvido (`eliminarCuentaYDatos`):** `/perfiles/{uid}/habitos/{habitoId}` exige `existsAfter` del perfil y formato estricto `HH:MM`; `eliminarCuentaYDatos` purga atómicamente `habitos`, `comunidad_perfiles/{uid}`, `comunidad_conexiones` y `comunidad_publicaciones` del usuario en cumplimiento de Google Play.

## 2. Reporte de Vulnerabilidades
Notificar inmediatamente a `D1N4` / equipo CISO de DinamoDev (`QA-Supervisor` + `AI-Safety-Guardian`), sin publicar detalles ni secretos en repositorios públicos.

## Consentimiento Granular Opt-In (Ley 1581 de 2012) y Análisis Local de HV (2026-12-22)
- Los atributos `allowFullSimulators`, `allowProfileCharts` y `allowHvAnalysis` se persisten exclusivamente en Firestore (`perfiles/{uid}.preferenciasWidget`, acotado a <= 10 claves en `firestore.rules`) y nunca en `localStorage`.
- El análisis de archivos de Hoja de Vida (`.pdf`, `.txt`, `.md`, `.csv`, `.json`) se ejecuta 100 % en memoria del navegador (cero `innerHTML`, cero envío de archivos a terceros); solo metadatos no sensibles (`hvConvocatoria`, `hvNivel`, `hvHorasDia`, `hvDiasSemana`, `hvScorePct`, `hvUpdatedAt`) se guardan bajo el UID del titular.
- El acceso a simuladores evaluados mantiene doble control Zero-Trust: consentimiento opt-in (`allowFullSimulators`) + permiso server-side (`puedePruebas` / Custom Claims).
