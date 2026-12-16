# PLAN.md — Hoja de Ruta Viva de Tú Asesor (v2.1 Firebase + Play Store + Centro de Entrenamiento)

**Última actualización:** `2026-12-16`  
**Arquitectura Vigente:** Firebase (Hosting + Auth + Firestore Zero-Trust + Cloud Storage Zero-Trust + Cloud Functions v2 + App Check + FCM + Crashlytics) + PWA Modular ES Modules + Capacitor Android (`AppWidgetProvider` para Google Play Store).  
**Avance Separado:** *Visual / Local / Entrenamiento / Android Project / Pruebas: 99 %* | *Activación Cloud Firebase / Play Console: 65 %*

---

## Fase 1 — Línea Base en Git (Completada)
- [x] Clonado oficial de `Dinamo-mrm/TuAsesor` y commit base (`0214118`) preservando archivos originales de `Downloads/TuAsesor` + `.gitignore`.

## Fase 2 — Backend Firebase Zero-Trust y Cumplimiento Play Store (Completada y Verificada en Runtime)
- [x] `firestore.rules` (528 líneas) redactadas por `firestore-rules-author` y auditadas bajo checklist CISO Red-Team (**5/5 SECURE**) + `storage.rules` Zero-Trust para `/material-concursos/**`.
- [x] `firestore.indexes.json`, `firebase.json` (CSP, HSTS, `Referrer-Policy`, `Permissions-Policy`, `X-Frame-Options: DENY`, rewrites `/api/*` y reglas Storage), `.firebaserc.example`.
- [x] Cloud Functions v2 (`functions/index.js` + `functions/src/guardrails.js` + `functions/seed_firestore.mjs`): dependencias instaladas (`252` paquetes) y 4 funciones verificadas en runtime ESM (`calificarPrueba` con soporte a los 64 simulacros server-side hasta 160 ítems y retroalimentación normativa post-envío, `chatbotAsesor`, `eliminarCuentaYDatos`, `gestionarUsuarioAdmin`).
- [x] Proyecto nativo Android real generado con Capacitor (`android/`), `allowBackup="false"`, `versionName "2.0.0"`, `TuAsesorWidgetProvider.java`, layouts XML e íconos de marca `mdpi`–`xxxhdpi` sincronizados (`npx cap sync android`).

## Fase 3 — Frontend Creativo, Serio, Modular, Widgets, Entrenamiento y Seguridad (Completada y Probada)
- [x] Estructura modular `web/src/{core,services,widgets,features}`, `web/styles/main.css`, `web/manifest.webmanifest`, `web/sw.js` (`v3`) y eliminación de `web/auth.js`, modo demo y PII quemada.
- [x] Fix P0 de cierre de sesión atómico verificado con recarga (F5).
- [x] Arte visual propio optimizado (`assets/hero-editorial.webp` 45 KB con `fetchpriority="high"`, `assets/icon.svg`, `assets/icon-192.png`, `assets/icon-512.png`) + animaciones compositor-only respetando `prefers-reduced-motion`.
- [x] 5 Widgets Bento interactivos en Mi Panel + sincronización con Widget Android (`CapacitorStorage`).
- [x] **Centro de Entrenamiento CNSC (`#entrenamiento`) vinculado a `Material Concursos` (`195` archivos analizados):**
  - Pipeline determinista `scripts/build_training_catalog.mjs` (`64` simulacros / `3.260` preguntas TRI-PJS con separación Zero-Trust cliente/servidor, `6` cursos interactivos JSON, `125` documentos indexados, `9` convocatorias).
  - Motor nativo de simulacros (`web/src/features/simulator.js`) con cronómetro, sesiones rápida/intermedia/completa, diagnóstico por subtema, envío de temas débiles a Tareas y retroalimentación normativa post-envío.
  - Visor nativo de los 6 cursos interactivos (`web/src/features/courses.js`: Comprensión Lectora, Metodologías de Ítems, Preparación Emocional, Taxonomía de Bloom con 87 verbos y tarjetas, Guía Maestra ESE HRCV 2025, Plan Entrenador DIAN 21 Días).
  - Servidor local `scripts/dev_server.mjs` montando los 125 PDFs/infografías/ZIPs en `/material-local/` (bloqueando `.html` con 403) + cargador `scripts/upload_material_storage.mjs` (`125/125` verificados en `--dry-run`).
- [x] Conexiones en redes (Web Share API + WhatsApp/Facebook/X/LinkedIn sin rastreo), barra de consentimiento analítico no modal y páginas públicas `/#privacidad` y `/#eliminar-cuenta`.
- [x] Chatbot híbrido con chips de consulta, protección IME `Enter`, enrutamiento a `#entrenamiento` y guardrails anti-Prompt Injection.

## Fase 4 — Verificación Reality-Checker, Push GitHub y Despliegue Cloud
- [x] Pruebas unitarias, guardrails IA, matriz RBAC, CSV injection, estrés de 5,000 peticiones rate-limit e integridad Zero-Trust de los 64 simulacros (`3.260` ítems, 0 fugas en cliente) en `tests/unit_and_stress.mjs` (`8/8 PASS`).
- [x] Pruebas de estrés HTTP concurrente (`tests/stress_http.py`, `500 req`, `p95=66.82ms`, `0` errores) y E2E Headless Playwright (`tests/e2e_verify.py`, `0 console.error`, `0 pageerror`, `0 HTTP>=400`, `7` capturas verificadas).
- [x] Publicación en repositorio oficial `Dinamo-mrm/TuAsesor` (`git push origin main`).
- [ ] Iniciar sesión Firebase CLI (`npx -y firebase-tools@latest login`), vincular/crear `projectId` real en `.firebaserc` y `web/config.js`, ejecutar `firebase deploy`, `node functions/seed_firestore.mjs` y `npm run training:upload -- --project=<PROJECT_ID>`.
- [ ] Compilar `.aab` firmado (`.\gradlew bundleRelease` con Android SDK / Android Studio), correr Closed Testing de 14 días en Firebase App Distribution + **Google ARTEMIS** y publicar en Google Play Store.
- [ ] Evaluar evolución Fase 2 de `Neuro.md`: **Cal.diy**, **Chatwoot + OpenWA** y **PostHog**.
