# Tú Asesor — Plataforma de Apoyo para Concursos de Mérito (v2.2)

[![Agencia](https://img.shields.io/badge/Desarrolla-DinamoDev-blue)](../../DinamoDev/README.md)
[![Backend](https://img.shields.io/badge/Backend-Firebase_Zero--Trust-FFCA28?logo=firebase&logoColor=black)](./firebase.json)
[![Play Store](https://img.shields.io/badge/Android-Capacitor_%2B_Widgets-3DDC84?logo=android&logoColor=black)](./android-widget-template/INTEGRACION_PLAY_STORE.md)
[![Entrenamiento](https://img.shields.io/badge/Entrenamiento-64_Simulacros_%7C_3.260_%C3%8Dtems-10B981)](./web/data/training-catalog.json)
[![Calidad](https://img.shields.io/badge/Playwright_E2E_%2B_Estrés-Verificado-brightgreen)](./tests/e2e_verify.py)
[![Seguridad](https://img.shields.io/badge/CISO-Zero--Trust_%7C_AES--256_%7C_Ley_1581-critical)](./SECURITY.md)

> **Plataforma web/PWA y app Android (Google Play Store) para acompañar aspirantes a concursos de mérito CNSC/SIMO** (jóvenes recién egresados del colegio, universitarios y profesionales) con **Simulacro Promocional de 7 minutos en portada**, **Centro de Entrenamiento completo** (`64` simulacros TRI/PJS con `3.260` ítems Zero-Trust, `6` cursos interactivos, `9` convocatorias y `125` documentos), **Acompañamiento Integral Psicológico/Motriz + Agente Coach**, **Centro de Mando Ejecutivo** (Contabilidad, Red Neuronal SVG, Google Calendar `.ics` y Bóveda Cifrada AES-GCM-256) y vinculación con **[Podcast Hablemos de Mérito en Spotify](https://open.spotify.com/show/1GzCSkzDix1jmQth5ZzvKK)**.

[PRD (`PRD.md`)](./PRD.md) • [Arquitectura (`ARCHITECTURE.md`)](./ARCHITECTURE.md) • [Plan (`PLAN.md`)](./PLAN.md) • [Reglas (`AGENTS.md`)](./AGENTS.md) • [Diseño (`DESIGN.md`)](./DESIGN.md) • [Seguridad (`SECURITY.md`)](./SECURITY.md) • [Análisis Competitivo](./docs/ANALISIS_COMPETENCIA.md) • [Puesta en Marcha](./docs/PUESTA_EN_MARCHA.md) • [Guía Play Store](./android-widget-template/INTEGRACION_PLAY_STORE.md) • [Nodo Gemelo (`Neuro.md`)](../../Neuro.md)

---

## Tabla de Contenidos

- [Características Principales](#características-principales)
- [Estructura del Proyecto](#estructura-del-proyecto)
- [Ejecución Local y Verificación](#ejecución-local-y-verificación)
- [Despliegue en Firebase y Google Play Store](#despliegue-en-firebase-y-google-play-store)
- [Estado Real de Madurez](#estado-real-de-madurez)

---

## Características Principales

- **Portada de Alta Conversión + Simulacro Promocional de 7 Minutos (`#inicio`):** Prueba gratuita cronometrada en portada (con caso real de Nivel Asistencial sin experiencia CVC Cód. 4178, VRM/SIMO y Ley 909) con anillo visual (`progress-ring`), rutas segmentadas para **jóvenes bachilleres, universitarios y actualización SIMO**, catálogo oficial WhatsApp (`wa.me/c/573176871395`), testimonios, FAQ accesible y ecosistema multimedia (**Spotify Podcast**, Blogspot, TikTok, Instagram, Facebook y YouTube).
- **Acompañamiento Integral del Aspirante (`#mio`):** 5 Widgets Bento + **Agente Coach** de análisis y sugerencias + **Apoyo Psicológico** (check-in emocional y respiración cuadrada 4-4-4-4 con pausa WCAG) + **Apoyo Motriz** (pausas activas ergonómicas de 3 minutos) + sincronización con Widget Android (`TuAsesorWidgetProvider.java`).
- **Centro de Mando Ejecutivo Administrador (`#panel`):** Control de usuarios RBAC (`/api/admin/usuario`), alertas inteligentes del Agente Analista, **Área Contable COP** con CSV seguro, **Grafo Interactivo Red Neuronal SVG** de usuarios y competencias, Agenda Maestra con exportación **`.ics` para Google Calendar**, y **Bóveda Cifrada Zero-Knowledge (`PBKDF2 + AES-GCM-256`)** para sitios vinculados.
- **Centro de Entrenamiento CNSC (`#entrenamiento`, extraído de `Material Concursos`):**
  - **64 Simulacros Interactivos (`3.260` preguntas casuísticas TRI, Situacionales y PJS):** Separación **Zero-Trust** cliente/servidor (`web/data/simulacros/` sin claves vs. `functions/data/simulacros-claves/` exclusivo servidor) con diagnóstico por subtema y retroalimentación normativa post-envío.
  - **6 Cursos Interactivos Nativos:** Comprensión Lectora, Metodologías de Ítems, Preparación Emocional, Taxonomía de Bloom (`87` verbos + flashcards), Guía Maestra ESE HRCV 2025 y Plan Entrenador DIAN 21 Días.
  - **Biblioteca Normativa (`125` documentos · `9` convocatorias):** Servidos en local vía `/material-local/` (bloqueando `.html` con 403) y en la nube vía Firebase Cloud Storage (`storage.rules` Zero-Trust).
- **Seguridad Zero-Trust y Asistente Híbrido IA:** Firebase Auth sin registro público, cierre de sesión atómico verificado tras F5, `firestore.rules` (13 colecciones Zero-Trust), borrado definitivo de cuenta exigido por Google Play y chatbot con defensa anti-Prompt Injection y enmascaramiento de PII.

## Estructura del Proyecto

```text
TuAsesor/
├── firebase.json · firestore.rules · storage.rules · firestore.indexes.json · capacitor.config.json
├── scripts/
│   ├── build_training_catalog.mjs     # Ingesta determinista Material Concursos -> JSON Zero-Trust
│   ├── dev_server.mjs                 # Servidor local web/ + /material-local/ (solo lectura, sin .html)
│   └── upload_material_storage.mjs    # Carga idempotente de los 125 documentos a Firebase Storage
├── functions/                         # Cloud Functions v2 (calificarPrueba, chatbotAsesor, eliminarCuentaYDatos, gestionarUsuarioAdmin)
│   ├── src/guardrails.js              # Prompt Injection, PII scrubbing, RBAC, Rate-Limit, Scoring detallado
│   └── data/simulacros-claves/        # 64 archivos de claves y retroalimentación (EXCLUSIVO SERVIDOR)
├── web/                               # PWA modular ES Modules (cero build pesado, cero inline JS, cero innerHTML)
│   ├── index.html · config.js · manifest.webmanifest · sw.js · robots.txt · sitemap.xml
│   ├── assets/                        # hero-editorial.webp, icon.svg, icon-192.png, icon-512.png
│   ├── data/                          # training-catalog.json · simulacros/ (64, SIN claves) · cursos/ (6)
│   ├── styles/main.css                # Sistema de diseño claro/oscuro, Bento Grid, Tabs, Acordeones, Simulador
│   └── src/                           # core/ (dom, guardrails, tabs), services/, widgets/, features/ (views, training, simulator, courses, chatbot, consent), app.js
├── android/ · android-widget-template/ # Proyecto Android Capacitor + Widget nativo + guía .aab Play Store
├── tests/                             # unit_and_stress.mjs · stress_http.py · e2e_verify.py
├── docs/ · agencia/                   # Bitácoras y guías de puesta en marcha
└── README.md · PRD.md · ARCHITECTURE.md · AGENTS.md · PLAN.md · DESIGN.md · SECURITY.md
```

## Ejecución Local y Verificación

```powershell
# Reconstruir catálogo Zero-Trust si actualizas la carpeta local "Material Concursos"
npm run training:build

# Levantar sitio local con montaje seguro de PDFs/ZIPs (/material-local/)
npm run dev

# Verificar sintaxis JS + suite unitaria, Zero-Trust de los 64 simulacros, RBAC y 5,000 req rate-limit
npm run check
npm run test:unit

# Estrés HTTP concurrente (500 req / 20 hilos) y E2E Playwright (desktop + móvil + entrenamiento)
npm run test:stress
npm run test:e2e
```

## Despliegue en Firebase y Google Play Store

Ver paso a paso en [docs/PUESTA_EN_MARCHA.md](./docs/PUESTA_EN_MARCHA.md) y [android-widget-template/INTEGRACION_PLAY_STORE.md](./android-widget-template/INTEGRACION_PLAY_STORE.md).

## Estado Real de Madurez

- **Visual / Frontend / Centro de Entrenamiento (64 simulacros + 6 cursos + 125 docs) / Widgets / Reglas / Pruebas Locales:** **99 %** (verificado con 0 errores de consola, 0 errores HTTP, 0 fugas de claves en cliente, 0 PII).
- **Activación en Nube / Play Console:** **65 %** (pendiente vincular `projectId` real en `.firebaserc` y `web/config.js`, correr `firebase deploy`, ejecutar `npm run training:upload -- --project=<PROJECT_ID>` para subir los 125 PDFs/ZIPs a Cloud Storage y generar `.aab` firmado para Closed Testing de 14 días).