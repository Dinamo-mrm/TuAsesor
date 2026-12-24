# TuAsesorCM — Plataforma Ejecutiva para Concursos de Mérito (v4.5)

> [!NOTE]
> **v4.5 Observaciones del Cliente + Proyección Cursos 2027 (23-dic-2026):** Calificación y retroalimentación normativa ítem por ítem activa en producción Firebase Spark para los **64 simulacros** (tanto en perfil asesor como usuario autorizado), fusión de `Entrenamiento` y `Pruebas` en un único módulo **`Entrenamiento CNSC`**, **Tienda Oficial con los 2 paquetes principales**, **Pantalla Flotante Promocional de Proyección de Cursos 2027 (`17` programas · `1.050` horas certificables · `+10 pts HV`)** al ingreso y dentro de la cuenta, distinción clara de miembros reales vs. perfiles guía en Comunidad y `sw.js v21`.

> [!NOTE]
> **v4.4 Evaluación UI/UX y Refinamiento Moderno (23-dic-2026):** Nitidez total bajo el pliegue (`card-scroll-enter`), alineación perfecta con **CSS Subgrid** en las 12 tarjetas de simuladores de 7 minutos, navegación de escritorio sin duplicidades con buscador contextual centrado `#global-search-form`, tarjetas analíticas `.eval-context-tile` en `Evaluar (6D)`, contraste modo claro 3:1 (`in oklab`), soporte `forced-colors` y `sw.js` `v20` desplegados en Firebase Spark.

> [!NOTE]
> **v4.3 Panel de Evaluación del Asesorado (22-dic-2026):** **Panel de Evaluación del Asesorado v4.3 (Rúbrica CNSC 6D, Dictamen, Plan de Acción e Historial):** nuevo módulo `web/src/features/advisorEvaluator.js` integrado como pestaña dedicada `Evaluar (6D)` en `#panel` (con acceso directo desde el saludo del Dashboard Ejecutivo y desde cada tarjeta de usuario); incluye selector de asesorado con contexto en vivo (simulacros, madurez PDCA y última evaluación), rúbrica interactiva de 6 competencias CNSC ponderadas (`SIMO/VRM`, `Normativa`, `Juicio PJS`, `Tiempo`, `Constancia`, `Temple` en escala 1–5 con `<output>`), prellenado inteligente desde la analítica real, vista previa en vivo (anillo SVG `/100`, dictamen de viabilidad y barras horizontales SVG), fortalezas/brechas/plan de acción, exportación WhatsApp/PDF, sincronización opcional en `notaSeguimiento` e historial evolutivo con delta de puntaje; subcolección Zero-Trust `/perfiles/{uid}/evaluaciones_asesor/{evalId}` redactada y compilada por `firestore-rules-author` (escritura exclusiva `admin`/`root`, lectura propietario/admin, purga en `eliminarCuentaYDatos`), tarjeta oficial visible para el asesorado en `#informes` y en `<dialog id="user-report-dialog">`, y `sw.js` `v19`.

> [!NOTE]
> **v4.2 Dashboard-First (17-dic-2026):** **Dashboard-First v4.2 (Dashboard como página principal + pestañas optimizadas + navegación agrupada):** `#inicio` convertido en *Dashboard Principal* público (hero compacto con `hero-editorial.webp` LCP, 4 KPIs con sparklines SVG, 4 pestañas declarativas `Resumen y Simuladores` / `Proyector 3D CNSC` (montaje perezoso `<canvas 402×515>`) / `Tienda y Mercado Pago` / `Postulaciones y Recursos`); sesión iniciada redirige `/` e `#inicio` al Dashboard del rol (`#panel` root/admin, `#mio` aspirante; `#portada` conserva la vista pública); sidebar oscuro persistente ≥1024px con 3 grupos (`Principal`, `Crecimiento`, `Gestión`), íconos SVG, contadores y `aria-current="page"` con barra no cromática; barra inferior móvil de 5 accesos ≤1023px (reemplaza la tira de 12 píldoras); `#panel` consolidado de 7 a 5 pestañas (`Resumen`, `Usuarios y Control`, `Pagos y Contabilidad`, `Alertas y Agenda`, `Red y Bóveda`) justo bajo saludo + 4 KPIs; `#mio` con saludo + 4 KPIs (`Promedio CNSC`, `Racha`, `Postulaciones`, `Avance del Perfil`) + 3 pestañas; subrayado deslizante Anchor Positioning (`anchor-scope`, insets lógicos, `forced-colors`, fallback `@supports`); `#user-badge` clicable sin duplicado *Aspirante · Aspirante*; clave `noticias` duplicada eliminada de `VIEW_SEO`; `sw.js` `v18`.

[![Agencia](https://img.shields.io/badge/Desarrolla-DinamoDev-blue)](../../DinamoDev/README.md)
[![Backend](https://img.shields.io/badge/Backend-Firebase_Zero--Trust_%2B_Mercado_Pago-FFCA28?logo=firebase&logoColor=black)](./firebase.json)
[![Play Store](https://img.shields.io/badge/Android-Capacitor_%2B_Widgets-3DDC84?logo=android&logoColor=black)](./android-widget-template/INTEGRACION_PLAY_STORE.md)
[![Entrenamiento](https://img.shields.io/badge/Entrenamiento-64_Simulacros_%7C_3.260_%C3%8Dtems-10B981)](./web/data/training-catalog.json)
[![Calidad](https://img.shields.io/badge/Playwright_E2E_%2B_13%2F13_Unit-Verificado-brightgreen)](./tests/e2e_verify.py)
[![Seguridad](https://img.shields.io/badge/CISO-Zero--Trust_%7C_AES--256_%7C_Ley_1581-critical)](./SECURITY.md)

> **Plataforma web/PWA v4.0 y app Android (Google Play Store) para acompañar aspirantes a concursos de mérito CNSC/SIMO** con **App Shell Ejecutivo 180°** (sidebar oscuro persistente + mobile drawer `<dialog>` + gráficos estadísticos SVG nativos sin dependencias externas), **Proyector 3D de Embeddings (`<canvas width="402" height="515">`, PCA / t-SNE / UMAP + similitud coseno)** inspirado en TensorFlow Embedding Projector, **Tienda Oficial (`#tienda`) con integración Mercado Pago y Registros de Pago Zero-Trust (`/pagos`)**, **Dashboard Ejecutivo** (cantidad de clientes, evaluaciones analizadas + **informe individual imprimible/CSV por usuario**), **11 Simuladores Promocionales de 7 minutos en portada**, **Centro de Entrenamiento completo** (`64` simulacros TRI/PJS con `3.260` ítems Zero-Trust, `6` cursos interactivos, `9` convocatorias y `125` documentos), **Acompañamiento Integral Psicológico/Motriz + Agente Coach** y **[Podcast Hablemos de Mérito en Spotify](https://open.spotify.com/show/1GzCSkzDix1jmQth5ZzvKK)**.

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

- **Portada Inmersiva 180° + Proyector 3D de Embeddings (`#inicio`):** Hero Azul Medianoche + **Proyector 3D interactivo (`<canvas width="402" height="515">`)** con modos **PCA / t-SNE / UMAP**, órbita 3D táctil/ratón, zoom, búsqueda semántica, filtros por clúster, **K=6 vecinos más cercanos por similitud coseno** y botón de pausa WCAG; escaparate de Tienda con sparklines de demanda, recursos Drive (`@gmail.com`) / Formación `+10 pts HV` / Spotify, y **11 Simuladores Oficiales de 7 minutos** con filtro en vivo y comparativa *"Tu respuesta vs. Respuesta correcta"*.
- **Tienda Oficial (`#tienda`), Mercado Pago y Registros de Pago:** Catálogo de 6 servicios oficiales en COP, carrito en memoria, modal de checkout Mercado Pago (`<dialog id="mp-checkout-dialog">`, flujo híbrido Cloud Functions `crearPreferenciaMercadoPago` + `webhookMercadoPago` HMAC / enlace directo `mpLink` en plan Spark) y tabla de **Registros de Pago** (`/pagos`) filtrable con exportación CSV segura.
- **Dashboard Ejecutivo (`#panel`) e Informes por Usuario (`#informes`):** Sidebar oscuro persistente + drawer móvil `<dialog>` + buscador global; 4 tarjetas KPI con sparklines SVG (Ingresos COP, **Cantidad de Clientes**, **Evaluaciones Analizadas**, Eficiencia Competitiva), gráfico de área multi-serie interactivo, anillo Donut de segmentos, **Proyector 3D en vivo de clientes y competencias**, barras doradas por eje CNSC, **informe individual imprimible/CSV por usuario** (`<dialog id="user-report-dialog">`) y 7 pestañas ejecutivas (Usuarios e Informes, Pagos y Mercado Pago, Alertas IA, Contabilidad COP, Red Neuronal SVG, Agenda `.ics` Google Calendar y Bóveda Cifrada Zero-Knowledge `PBKDF2 + AES-GCM-256`).
- **Acompañamiento Integral del Aspirante (`#mio`):** 5 Widgets Bento de altura equilibrada + **Agente Coach** de análisis y sugerencias + **Apoyo Psicológico** (check-in emocional y respiración cuadrada 4-4-4-4 con pausa WCAG) + **Apoyo Motriz** (pausas activas ergonómicas de 3 minutos) + sincronización con Widget Android (`TuAsesorWidgetProvider.java`).
- **Centro de Entrenamiento CNSC (`#entrenamiento`, extraído de `Material Concursos`):**
  - **64 Simulacros Interactivos (`3.260` preguntas casuísticas TRI, Situacionales y PJS):** Separación **Zero-Trust** cliente/servidor (`web/data/simulacros/` sin claves vs. `functions/data/simulacros-claves/` exclusivo servidor) con diagnóstico por subtema y retroalimentación normativa post-envío.
  - **6 Cursos Interactivos Nativos:** Comprensión Lectora, Metodologías de Ítems, Preparación Emocional, Taxonomía de Bloom (`87` verbos + flashcards), Guía Maestra ESE HRCV 2025 y Plan Entrenador DIAN 21 Días.
  - **Biblioteca Normativa (`125` documentos · `9` convocatorias):** Servidos en local vía `/material-local/` (bloqueando `.html` con 403) y en la nube vía Firebase Cloud Storage (`storage.rules` Zero-Trust).
- **Control de Usuario, Mensualidades y Mejora Continua PDCA (`#panel` e `#informes`):** Matriz de interruptores accesibles (`<input type="checkbox" switch>`) para activar/desactivar por usuario el **control de pagos/mensualidades** (plan, monto COP, corte y estado), **evaluaciones en servidor**, **Tienda MP**, **Mini Red Social** y **alertas de hábito**, junto con un **Análisis Previo de Mejora Continua (PDCA)** (línea base vs. evolución, madurez `/100`, brechas prioritarias y nota del asesor) reflejado en el informe individual imprimible/CSV.
- **Noticias Enfocadas en Postulaciones Compatibles (`#noticias`), Hábitos estilo Duolingo (`#habitos`) y Mini Red Social (`#red-social`):** Radar que cruza el perfil del aspirante contra convocatorias CNSC activas y notifica en la campana popover (`#notif-popover`); programador diario de rachas/XP, mensajes motivacionales, recordatorio del pódcast Spotify (*Hablemos de Mérito*), toasts accesibles (`popover="manual"`) y exportación `.ics` recurrente (`RRULE`); y **Mini Red Social Zero-PII** basada en psicología positiva (afinidades por meta/ciudad, efecto Zeigarnik *"Círculo de Estudio X/5"*, botones `+ Agregar` / `Ver perfil` / `Ánimo` / `Retar 7 min`, muro de logros y tabla de constancia semanal).
- **Seguridad Zero-Trust y Asistente Híbrido IA:** Firebase Auth sin registro público, cierre de sesión atómico verificado tras F5, `firestore.rules` (18 colecciones/subcolecciones Zero-Trust incluyendo `/pagos`, `/habitos`, `/comunidad_perfiles`, `/comunidad_conexiones` y `/comunidad_publicaciones`), borrado definitivo de cuenta exigido por Google Play y chatbot con defensa anti-Prompt Injection y enmascaramiento de PII.

## Estructura del Proyecto

```text
TuAsesor/
├── firebase.json · firestore.rules · storage.rules · firestore.indexes.json · capacitor.config.json
├── scripts/
│   ├── build_training_catalog.mjs     # Ingesta determinista Material Concursos -> JSON Zero-Trust
│   ├── dev_server.mjs                 # Servidor local web/ + /material-local/ (solo lectura, sin .html)
│   └── upload_material_storage.mjs    # Carga idempotente de los 125 documentos a Firebase Storage
├── functions/                         # Cloud Functions v2 (calificarPrueba, chatbotAsesor, eliminarCuentaYDatos, gestionarUsuarioAdmin, crearPreferenciaMercadoPago, webhookMercadoPago)
│   ├── src/guardrails.js              # Prompt Injection, PII scrubbing, RBAC, Rate-Limit, Scoring detallado, Validación Mercado Pago
│   └── data/simulacros-claves/        # 64 archivos de claves y retroalimentación (EXCLUSIVO SERVIDOR)
├── web/                               # PWA modular ES Modules (cero build pesado, cero inline JS, cero innerHTML)
│   ├── index.html · config.js · manifest.webmanifest · sw.js · robots.txt · sitemap.xml
│   ├── assets/                        # hero-editorial.webp, icon.svg, icon-192.png, icon-512.png
│   ├── data/                          # training-catalog.json · promo-simulators.json · simulacros/ (64, SIN claves) · cursos/ (6)
│   ├── styles/main.css                # Sistema de diseño claro/oscuro v4.0, App Shell Sidebar/Drawer, Proyector 3D, Charts SVG, Tienda MP
│   └── src/                           # core/ (dom, guardrails, tabs, charts, formA11y, cryptoVault), services/, widgets/, features/ (embeddingProjector, storePayments, adminCenter, views, promoSimulator, training, simulator, courses, wellnessCoach, chatbot, consent), app.js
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

- **Visual / Frontend v4.1 / Control de Usuario PDCA / Postulaciones por Perfil / Hábitos Duolingo / Mini Red Social / Proyector 3D / Tienda MP / Pruebas Locales:** **100 %** (verificado con `13/13` pruebas unitarias/Zero-Trust, `500 req` estrés `p95 = 73.97 ms`, Playwright E2E `0` errores de consola, `0` errores HTTP, `0` fugas de claves, `0` PII y capturas auditadas visualmente con EyeRight).
- **Activación en Nube (`studio-5397446431-138d8`) / Play Console:** **80 % EN VIVO en plan Spark (Gratuito)** *(Hosting HTTPS + Auth 3 cuentas RBAC + Firestore Zero-Trust activos; pendiente desplegar v4.0 en Hosting/Rules cuando el usuario apruebe, activar Blaze para Cloud Functions v2 —incluyendo `MERCADOPAGO_ACCESS_TOKEN` en Checkout Pro live— + Cloud Storage, y compilar `.aab` firmado para Closed Testing de 14 días en Google Play).*

## Novedades — Perfil del Aspirante Opt-In y Análisis de HV (2026-12-22)
- Control granular por consentimiento (Ley 1581 de 2012) en `#perfil` para **Simuladores completos**, **Gráficos del perfil** y **Análisis de Hoja de Vida (HV)** persistido en Firestore.
- Módulo nativo de diagnóstico **VRM / Valoración de Antecedentes** (`web/src/features/hvAnalyzer.js`) con generación automática de **Plan de Acción en 3 Fases (12 semanas · Modelo de las 4 Zonas 40/30/20/10 + Pomodoro 50/10 min)** y enlace directo a recursos oficiales TuAsesorCM.
