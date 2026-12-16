# PLAN.md — Hoja de Ruta Viva de Tú Asesor (v2.0 Firebase + Play Store)

**Última actualización:** `2026-12-15`  
**Arquitectura Vigente:** Firebase (Hosting + Auth + Firestore Zero-Trust + Cloud Functions v2 + App Check + FCM + Crashlytics) + PWA Modular ES Modules + Capacitor Android (`AppWidgetProvider` para Google Play Store).  
**Avance Separado:** *Visual / Local / Pruebas: 95 %* | *Productivo en Nube / Play Store: 55 %*

---

## Fase 1 — Línea Base en Git (Completada)
- [x] Clonado oficial de `Dinamo-mrm/TuAsesor` y commit base (`0214118`) preservando archivos originales de `Downloads/TuAsesor` + `.gitignore`.

## Fase 2 — Backend Firebase Zero-Trust y Cumplimiento Play Store (Completada en Código)
- [x] `firestore.rules` (528 líneas) redactadas por `firestore-rules-author` (RBAC vía Custom Claims, aislamiento de `/claves` y `/resultados`, anti-escalación, límites de tamaño/tipo, deny-by-default).
- [x] `firestore.indexes.json`, `firebase.json` (CSP, HSTS, `Referrer-Policy`, `Permissions-Policy`, `X-Frame-Options: DENY` y rewrites `/api/*`), `.firebaserc.example`.
- [x] Cloud Functions v2 (`functions/index.js` + `functions/src/guardrails.js`): `calificarPrueba`, `chatbotAsesor` (híbrido + Prompt Injection + PII scrubbing), `eliminarCuentaYDatos` (Play Store + Ley 1581) y `gestionarUsuarioAdmin` (RBAC + Custom Claims).
- [x] Plantilla nativa Android (`capacitor.config.json` + `android-widget-template/TuAsesorWidgetProvider.kt` + XML + guía `.aab` Play Store).

## Fase 3 — Frontend Creativo, Serio, Modular, Widgets y Seguridad (Completada y Probada)
- [x] Estructura modular `web/src/{core,services,widgets,features}`, `web/styles/main.css`, `web/manifest.webmanifest`, `web/sw.js` y eliminación de `web/auth.js`, modo demo y PII quemada.
- [x] Fix P0 de cierre de sesión atómico verificado con recarga (F5).
- [x] Arte visual propio optimizado (`assets/hero-editorial.webp` 45 KB con `fetchpriority="high"`, `assets/icon.svg`, `assets/icon-192.png`, `assets/icon-512.png`) + animaciones compositor-only respetando `prefers-reduced-motion`.
- [x] 5 Widgets Bento interactivos en Mi Panel + sincronización con Widget Android (`CapacitorStorage`).
- [x] Conexiones en redes (Web Share API + WhatsApp/Facebook/X/LinkedIn sin rastreo), barra de consentimiento analítico no modal y páginas públicas `/#privacidad` y `/#eliminar-cuenta`.
- [x] Chatbot híbrido con chips de consulta, protección IME `Enter` y guardrails anti-Prompt Injection.

## Fase 4 — Verificación Reality-Checker (Completada en Local) y Despliegue Real (Siguiente)
- [x] Pruebas unitarias, guardrails IA, matriz RBAC, CSV injection y estrés de 5,000 peticiones rate-limit (`tests/unit_and_stress.mjs`).
- [x] Pruebas de estrés HTTP concurrente (`tests/stress_http.py`) y E2E Headless Playwright (`tests/e2e_verify.py` desktop + móvil, claro + oscuro, 0 errores de consola).
- [ ] Vincular `projectId` real de Firebase en `.firebaserc` y `web/config.js` y ejecutar `firebase deploy`.
- [ ] Construir `.aab` firmado con Capacitor Android, correr pruebas cerradas de 14 días en Firebase App Distribution + **Google ARTEMIS** y publicar en Google Play Store.
- [ ] Evaluar evolución Fase 2 de `Neuro.md`: **Cal.diy**, **Chatwoot + OpenWA** y **PostHog**.
