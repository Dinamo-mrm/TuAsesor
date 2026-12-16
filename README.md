# Tú Asesor — Plataforma de Apoyo para Concursos de Mérito (v2.1)

[![Agencia](https://img.shields.io/badge/Desarrolla-DinamoDev-blue)](../../DinamoDev/README.md)
[![Backend](https://img.shields.io/badge/Backend-Firebase_Zero--Trust-FFCA28?logo=firebase&logoColor=black)](./firebase.json)
[![Play Store](https://img.shields.io/badge/Android-Capacitor_%2B_Widgets-3DDC84?logo=android&logoColor=black)](./android-widget-template/INTEGRACION_PLAY_STORE.md)
[![Entrenamiento](https://img.shields.io/badge/Entrenamiento-64_Simulacros_%7C_3.260_%C3%8Dtems-10B981)](./web/data/training-catalog.json)
[![Calidad](https://img.shields.io/badge/Playwright_E2E_%2B_Estrés-Verificado-brightgreen)](./tests/e2e_verify.py)
[![Seguridad](https://img.shields.io/badge/CISO-Zero--Trust_%7C_Ley_1581-critical)](./SECURITY.md)

> **Plataforma web/PWA y app Android (Google Play Store) para acompañar aspirantes a concursos de mérito CNSC/SIMO** con **Centro de Entrenamiento integrado** (`64` simulacros TRI/PJS con `3.260` ítems, `6` cursos interactivos, `9` convocatorias y `125` documentos normativos), seguridad Zero-Trust en Firebase, calificación 100 % en servidor, widgets ejecutivos (Bento Web + Android Home Screen Widget) y asistente híbrido con guardrails IA.

[Plan (`PLAN.md`)](./PLAN.md) • [Reglas (`AGENTS.md`)](./AGENTS.md) • [Diseño (`DESIGN.md`)](./DESIGN.md) • [Seguridad (`SECURITY.md`)](./SECURITY.md) • [Puesta en Marcha](./docs/PUESTA_EN_MARCHA.md) • [Guía Play Store](./android-widget-template/INTEGRACION_PLAY_STORE.md) • [Nodo Gemelo (`Neuro.md`)](../../Neuro.md)

---

## Tabla de Contenidos

- [Características Principales](#características-principales)
- [Estructura del Proyecto](#estructura-del-proyecto)
- [Ejecución Local y Verificación](#ejecución-local-y-verificación)
- [Despliegue en Firebase y Google Play Store](#despliegue-en-firebase-y-google-play-store)
- [Estado Real de Madurez](#estado-real-de-madurez)

---

## Características Principales

- **Centro de Entrenamiento CNSC (`#entrenamiento`, extraído de `Material Concursos`):**
  - **64 Simulacros Interactivos (`3.260` preguntas casuísticas TRI, Situacionales y PJS):** Competencias Básicas (`31`), Por Nivel (`3`), Comportamentales (`8`), Situacionales & PJS por Nivel (`6`) y Convocatorias (`16`: DIAN, SENA, Fiscalía, PGN, Docente 2026 y ESE). Separación **Zero-Trust**: `web/data/simulacros/` nunca contiene claves; `functions/data/simulacros-claves/` califica exclusivamente en servidor y devuelve diagnóstico por subtema + retroalimentación normativa post-envío.
  - **6 Cursos Interactivos Nativos:** Comprensión Lectora, Metodologías de Resolución de Ítems, Preparación Emocional (respiración guiada + anclaje 5-4-3-2-1), Taxonomía de Bloom (`87` verbos rectores + flashcards), Guía Maestra ESE HRCV 2025 y Plan Entrenador DIAN 21 Días.
  - **Biblioteca Normativa y por Convocatoria (`125` documentos · `9` convocatorias):** `112` PDFs (`38` leyes transversales + `73` de convocatorias + `1` alto rendimiento), `9` infografías SENA y `4` paquetes RAP ZIP servidos en local vía `/material-local/` (bloqueando `.html` con 403) y en la nube vía Firebase Cloud Storage (`storage.rules` Zero-Trust).
- **Seguridad de Cuentas y Zero-Trust:** Firebase Auth sin registro público, cierre de sesión atómico verificado tras F5, roles por Custom Claims (`root`, `admin`, `usuario`), `firestore.rules` (528 líneas) + `storage.rules` auditadas, borrado definitivo de cuenta exigido por Google Play y cumplimiento Ley 1581.
- **Widgets de Progreso (Web + Android):** 5 widgets interactivos tipo Bento en Mi Panel + envío directo de temas débiles del simulacro a Tareas + plantilla nativa Android (`TuAsesorWidgetProvider.java`).
- **Diseño Creativo, Serio e Innovador:** Identidad Azul Medianoche `#061126` + Dorado `#f0b94a`, arte editorial propio en `WebP` (`45 KB`, `fetchpriority="high"`), soporte claro/oscuro (`light-dark()`), pestañas accesibles (`role="tablist"`, `hidden="until-found"`, scroll horizontal con edge-fade), acordeones nativos `<details>` y tarjetas diferidas (`content-visibility: auto`).
- **Asistente Híbrido con Guardrails IA:** Capa 1 instantánea offline + Capa 2 Cloud Function `chatbotAsesor` con bloqueo de *Prompt Injection*, enmascaramiento de PII y escalamiento humano por WhatsApp.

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
│   ├── index.html · config.js · manifest.webmanifest · sw.js
│   ├── assets/                        # hero-editorial.webp, icon.svg, icon-192.png, icon-512.png
│   ├── data/                          # training-catalog.json · simulacros/ (64, SIN claves) · cursos/ (6)
│   ├── styles/main.css                # Sistema de diseño claro/oscuro, Bento Grid, Tabs, Acordeones, Simulador
│   └── src/                           # core/ (dom, guardrails, tabs), services/, widgets/, features/ (views, training, simulator, courses, chatbot, consent), app.js
├── android/ · android-widget-template/ # Proyecto Android Capacitor + Widget nativo + guía .aab Play Store
├── tests/                             # unit_and_stress.mjs · stress_http.py · e2e_verify.py
├── docs/ · agencia/                   # Bitácoras y guías de puesta en marcha
└── README.md · AGENTS.md · PLAN.md · DESIGN.md · SECURITY.md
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