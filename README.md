# Tú Asesor — Plataforma de Apoyo para Concursos de Mérito (v2.0)

[![Agencia](https://img.shields.io/badge/Desarrolla-DinamoDev-blue)](../../DinamoDev/README.md)
[![Backend](https://img.shields.io/badge/Backend-Firebase_Zero--Trust-FFCA28?logo=firebase&logoColor=black)](./firebase.json)
[![Play Store](https://img.shields.io/badge/Android-Capacitor_%2B_Widgets-3DDC84?logo=android&logoColor=black)](./android-widget-template/INTEGRACION_PLAY_STORE.md)
[![Calidad](https://img.shields.io/badge/Playwright_E2E_%2B_Estrés-Verificado-brightgreen)](./tests/e2e_verify.py)
[![Seguridad](https://img.shields.io/badge/CISO-Zero--Trust_%7C_Ley_1581-critical)](./SECURITY.md)

> **Plataforma web/PWA y app Android (Google Play Store) para acompañar aspirantes a concursos de mérito CNSC/SIMO** con seguridad Zero-Trust en Firebase, calificación 100 % en servidor, widgets ejecutivos (Bento Web + Android Home Screen Widget) y asistente híbrido con guardrails IA.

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

- **Seguridad de Cuentas y Zero-Trust:** Firebase Auth sin registro público, cierre de sesión atómico verificado tras F5, roles por Custom Claims (`root`, `admin`, `usuario`), `firestore.rules` auditadas (528 líneas), borrado definitivo de cuenta exigido por Google Play y cumplimiento Ley 1581.
- **Widgets de Progreso (Web + Android):** 5 widgets interactivos tipo Bento en Mi Panel + plantilla nativa Kotlin (`TuAsesorWidgetProvider.kt`) para pantalla de inicio Android.
- **Simulacros Evaluados en Servidor:** Preguntas servidas desde Firestore `/preguntas` y calificación exclusiva en Cloud Function `calificarPrueba` (`/claves` inaccesible para estudiantes) con rate-limiting transaccional.
- **Diseño Creativo, Serio e Innovador:** Identidad Azul Medianoche `#061126` + Dorado `#f0b94a`, arte editorial propio en `WebP` (`45 KB` con `fetchpriority="high"`), soporte claro/oscuro (`light-dark()`), animaciones compositor-only con `prefers-reduced-motion` y tablas responsivas `@container`.
- **Asistente Híbrido con Guardrails IA:** Capa 1 instantánea offline + Capa 2 Cloud Function `chatbotAsesor` con bloqueo de *Prompt Injection*, enmascaramiento de PII y escalamiento humano por WhatsApp.
- **Conexiones Sociales sin Rastreo:** Web Share API nativa + enlaces directos WhatsApp, Facebook, X y LinkedIn + Open Graph.

## Estructura del Proyecto

```text
TuAsesor/
├── firebase.json · firestore.rules · firestore.indexes.json · capacitor.config.json
├── functions/                  # Cloud Functions v2 (calificarPrueba, chatbotAsesor, eliminarCuentaYDatos, gestionarUsuarioAdmin)
│   └── src/guardrails.js       # Prompt Injection, PII scrubbing, RBAC, Rate-Limit, Scoring
├── web/                        # PWA modular ES Modules (cero build pesado, cero inline JS)
│   ├── index.html · config.js · manifest.webmanifest · sw.js
│   ├── assets/                 # hero-editorial.webp, icon.svg, icon-192.png, icon-512.png
│   ├── styles/main.css         # Sistema de diseño claro/oscuro, Bento Grid, @container tables
│   └── src/                    # core/, services/, widgets/, features/, app.js
├── android-widget-template/    # Widget nativo Kotlin + XML + guía .aab Google Play Store
├── tests/                      # unit_and_stress.mjs · stress_http.py · e2e_verify.py
├── docs/ · agencia/            # Bitácoras y guías de puesta en marcha
└── README.md · AGENTS.md · PLAN.md · DESIGN.md · SECURITY.md
```

## Ejecución Local y Verificación

```powershell
# Levantar sitio local
npm run dev

# Verificar sintaxis JS + suite unitaria, guardrails IA, RBAC y 5,000 req rate-limit
npm run check
node tests/unit_and_stress.mjs

# Estrés HTTP concurrente (500 req / 20 hilos) y E2E Playwright (desktop + móvil)
python tests/stress_http.py
python tests/e2e_verify.py
```

## Despliegue en Firebase y Google Play Store

Ver paso a paso en [docs/PUESTA_EN_MARCHA.md](./docs/PUESTA_EN_MARCHA.md) y [android-widget-template/INTEGRACION_PLAY_STORE.md](./android-widget-template/INTEGRACION_PLAY_STORE.md).

## Estado Real de Madurez

- **Visual / Frontend / Widgets / Reglas / Pruebas Locales:** **95 %** (verificado con 0 errores de consola, 0 errores HTTP, 0 PII).
- **Activación en Nube / Play Console:** **55 %** (pendiente vincular `projectId` real en `.firebaserc` y `web/config.js`, correr `firebase deploy` y generar `.aab` firmado para Closed Testing de 14 días).