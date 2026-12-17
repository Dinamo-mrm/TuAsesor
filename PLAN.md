# PLAN.md — Hoja de Ruta Viva de Tú Asesor (v2.2 Conversión + Bienestar Integral + Centro de Mando Ejecutivo)

**Última actualización:** `2026-12-17`  
**Arquitectura Vigente:** Firebase (Hosting + Auth + Firestore Zero-Trust + Cloud Storage Zero-Trust + Cloud Functions v2 + App Check + FCM + Crashlytics) + PWA Modular ES Modules + Capacitor Android (`AppWidgetProvider` para Google Play Store).  
**Avance Separado:** *Visual / Local / Entrenamiento / Bienestar / Centro de Mando / Android Project / Pruebas: 99 %* | *Activación Cloud Firebase / Play Console: 65 %*

---

## Fase 1 — Línea Base en Git (Completada)
- [x] Clonado oficial de `Dinamo-mrm/TuAsesor` y commit base (`0214118`) preservando archivos originales de `Downloads/TuAsesor` + `.gitignore`.

## Fase 2 — Backend Firebase Zero-Trust y Cumplimiento Play Store (Completada y Verificada en Runtime)
- [x] `firestore.rules` redactadas por `firestore-rules-author` (compiladas con 0 errores en Firebase Firestore Emulator) cubriendo 13 colecciones Zero-Trust (incluyendo `perfiles/{uid}/bienestar`, `contabilidad` y `boveda_admin` AES-GCM-256) + `storage.rules` Zero-Trust para `/material-concursos/**`.
- [x] `firestore.indexes.json`, `firebase.json` (CSP, HSTS, `Referrer-Policy`, `Permissions-Policy`, `X-Frame-Options: DENY`, rewrites `/api/*` y reglas Storage), `.firebaserc.example`.
- [x] Cloud Functions v2 (`functions/index.js` + `functions/src/guardrails.js` + `functions/seed_firestore.mjs`): dependencias instaladas (`252` paquetes) y 4 funciones verificadas en runtime ESM (`calificarPrueba` con soporte a los 64 simulacros server-side hasta 160 ítems y retroalimentación normativa post-envío, `chatbotAsesor`, `eliminarCuentaYDatos` con purga de `tareas` + `bienestar`, `gestionarUsuarioAdmin`).
- [x] Proyecto nativo Android real generado con Capacitor (`android/`), `allowBackup="false"`, `versionName "2.1.0"`, `TuAsesorWidgetProvider.java`, layouts XML e íconos de marca `mdpi`–`xxxhdpi` sincronizados (`npx cap sync android`).

## Fase 3 — Frontend Creativo, Serio, Modular, Widgets, Entrenamiento, Bienestar y Centro de Mando (Completada y Probada)
- [x] Estructura modular `web/src/{core,services,widgets,features}`, `web/styles/main.css`, `web/manifest.webmanifest`, `web/sw.js` (`tuasesor-shell-v11`), `web/robots.txt`, `web/sitemap.xml`, JSON-LD (`EducationalOrganization`/`WebSite`/`ItemList`/`FAQPage`), `canonical` + Open Graph/Twitter absolutos y eliminación de `web/auth.js`, modo demo y PII quemada.
- [x] Gobernanza documental completa (`PRD.md`, `ARCHITECTURE.md`, `DESIGN.md` v3.0 canónico), registro en **DinamoDev M6** (`dashboard/index.html`, `centro.html`, `agency_state.json`, `agents_registry.json`, `8_TUASESOR_context.md`), **Gemelo `Neuro.md` `v1.0.5`** (4 espejos SHA-256) y auditoría `SkillSpector v2.14.0 --no-llm` (`12/12` skills locales `SAFE`).
- [x] **Landing Editorial Premium v3.0 (Síntesis de 8 Referentes Visuales) + Centro de Aprendizaje (`#aprendizaje`) + SEO Técnico Integral (`web/index.html`, `web/styles/main.css`, `web/src/core/tabs.js`, `web/src/app.js`):**
  - Síntesis de `Prosperum`, `Rent H&U`, `ISK`, `Antix-R`, `WealthBridge`, `Lawfy`, `Strategix` y `FinAcc`: Hero Azul Medianoche (`color-scheme: only dark`) con acento dorado (*"por mérito"*) + puente flotante 4 KPIs (`.kpi-bridge`), pestañas declarativas HTML-first (`#laboratorio` Simulacro 7 min | Calculadora OPEC y `#publicos` Jóvenes | Universitarios | SIMO), tarjetas prestigio invertidas (`.card-prestige`), botones `.btn-navy`, panel narrativo oscuro + cuadrícula 2×2 KPIs, línea de tiempo horizontal 4 etapas (`1 → 2 → 3 → 4`), testimonios editoriales con comillas doradas/monogramas + FAQ exclusivo `<details name="faq-cnsc">`, cierre ejecutivo oscuro y footer institucional 4 columnas.
  - **Centro de Aprendizaje (`#aprendizaje`):** Acción de Formación Certificable (`+10 pts HV`, `forms.gle/BqNCcMcSwnZzPkLMA`), Carpeta de Material en Google Drive con requisito obligatorio `@gmail.com`, cápsulas de Spotify y FAQ + chips del **Asistente CNSC** con enlaces clicables seguros.
  - Simulacro promocional de **7 minutos** en portada con caso real Nivel Asistencial sin experiencia (*CVC Secretario Cód. 4178 Grado 11*), SIMO/VRM, Ley 909, competencias comportamentales y **Progress Ring** accesible.
  - Segmentación explícita para **jóvenes recién salidos del colegio, universitarios y actualización de carga SIMO**, vinculación con Podcast **[Hablemos de Mérito en Spotify](https://open.spotify.com/show/1GzCSkzDix1jmQth5ZzvKK)**, `tuasesorcm.blogspot.com`, TikTok, Instagram, Facebook y YouTube + Testimonios y FAQ nativo `<details>`.
- [x] **Acompañamiento Integral del Aspirante (`web/src/features/wellnessCoach.js`):** Agente Coach de análisis/sugerencias, check-in emocional, respiración cuadrada 4-4-4-4 con botón Pausar/Detener (WCAG 2.2.2) y pausas activas motrices/ergonómicas (3 min) en **Mi Panel**.
- [x] **Centro de Mando Ejecutivo Administrador (`web/src/features/adminCenter.js`):** 6 módulos en pestañas accesibles: Usuarios & Apoyo RBAC, Alertas & Agente Analista, Área Contable COP + CSV seguro, **Grafo Interactivo Red Neuronal SVG**, Agenda Maestra + descarga **`.ics` Google Calendar**, y **Bóveda Cifrada Zero-Knowledge (`AES-GCM-256 + PBKDF2`)** para sitios vinculados.
- [x] **Análisis Competitivo Permanente (`docs/ANALISIS_COMPETENCIA.md` + `C:\SecBrain\Neuro.md` v1.0.3):** Misión Mérito, Concursa con Éxito, Talento Público, Grupo Geard CO y TuAsesorCM indexados en la memoria de Gemelo (`D1N4-Twin`).
- [x] **Centro de Entrenamiento CNSC (`#entrenamiento`) vinculado a `Material Concursos` (`195` archivos analizados):** `64` simulacros (`3.260` preguntas Zero-Trust), `6` cursos interactivos, `125` documentos, `9` convocatorias y servidor local `/material-local/` (bloqueando `.html` con 403).

## Fase 4 — Verificación Reality-Checker, Push GitHub y Despliegue Cloud
- [x] Pruebas unitarias, guardrails IA, matriz RBAC, CSV injection, estrés de 5,000 peticiones rate-limit, cifrado AES-GCM-256, exportador `.ics`, bienestar e integridad Zero-Trust de los 64 simulacros (`3.260` ítems) en `tests/unit_and_stress.mjs` (`11/11 PASS`).
- [x] Pruebas de estrés HTTP concurrente (`tests/stress_http.py`) y E2E Headless Playwright (`tests/e2e_verify.py`, `0 console.error`, `0 pageerror`, `0 HTTP>=400`, `9` capturas verificadas).
- [x] Publicación en repositorio oficial `Dinamo-mrm/TuAsesor` (`git push origin main`).
- [ ] Iniciar sesión Firebase CLI (`npx -y firebase-tools@latest login`), vincular/crear `projectId` real en `.firebaserc` y `web/config.js`, ejecutar `firebase deploy`, `node functions/seed_firestore.mjs` y `npm run training:upload -- --project=<PROJECT_ID>`.
- [ ] Compilar `.aab` firmado (`.\gradlew bundleRelease` con Android SDK / Android Studio), correr Closed Testing de 14 días en Firebase App Distribution + **Google ARTEMIS** y publicar en Google Play Store.
- [ ] Evaluar evolución Fase 2 de `Neuro.md`: **Cal.diy**, **Chatwoot + OpenWA** y **PostHog**.
