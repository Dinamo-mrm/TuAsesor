# PRD — TuAsesorCM (Plataforma Web SPA, PWA & Android v4.1)

> [!NOTE]
> **v4.3 Panel de Evaluación del Asesorado (22-dic-2026):** **Panel de Evaluación del Asesorado v4.3 (Rúbrica CNSC 6D, Dictamen, Plan de Acción e Historial):** nuevo módulo `web/src/features/advisorEvaluator.js` integrado como pestaña dedicada `Evaluar (6D)` en `#panel` (con acceso directo desde el saludo del Dashboard Ejecutivo y desde cada tarjeta de usuario); incluye selector de asesorado con contexto en vivo (simulacros, madurez PDCA y última evaluación), rúbrica interactiva de 6 competencias CNSC ponderadas (`SIMO/VRM`, `Normativa`, `Juicio PJS`, `Tiempo`, `Constancia`, `Temple` en escala 1–5 con `<output>`), prellenado inteligente desde la analítica real, vista previa en vivo (anillo SVG `/100`, dictamen de viabilidad y barras horizontales SVG), fortalezas/brechas/plan de acción, exportación WhatsApp/PDF, sincronización opcional en `notaSeguimiento` e historial evolutivo con delta de puntaje; subcolección Zero-Trust `/perfiles/{uid}/evaluaciones_asesor/{evalId}` redactada y compilada por `firestore-rules-author` (escritura exclusiva `admin`/`root`, lectura propietario/admin, purga en `eliminarCuentaYDatos`), tarjeta oficial visible para el asesorado en `#informes` y en `<dialog id="user-report-dialog">`, y `sw.js` `v19`.

> [!NOTE]
> **v4.2 Dashboard-First (17-dic-2026):** **Dashboard-First v4.2 (Dashboard como página principal + pestañas optimizadas + navegación agrupada):** `#inicio` convertido en *Dashboard Principal* público (hero compacto con `hero-editorial.webp` LCP, 4 KPIs con sparklines SVG, 4 pestañas declarativas `Resumen y Simuladores` / `Proyector 3D CNSC` (montaje perezoso `<canvas 402×515>`) / `Tienda y Mercado Pago` / `Postulaciones y Recursos`); sesión iniciada redirige `/` e `#inicio` al Dashboard del rol (`#panel` root/admin, `#mio` aspirante; `#portada` conserva la vista pública); sidebar oscuro persistente ≥1024px con 3 grupos (`Principal`, `Crecimiento`, `Gestión`), íconos SVG, contadores y `aria-current="page"` con barra no cromática; barra inferior móvil de 5 accesos ≤1023px (reemplaza la tira de 12 píldoras); `#panel` consolidado de 7 a 5 pestañas (`Resumen`, `Usuarios y Control`, `Pagos y Contabilidad`, `Alertas y Agenda`, `Red y Bóveda`) justo bajo saludo + 4 KPIs; `#mio` con saludo + 4 KPIs (`Promedio CNSC`, `Racha`, `Postulaciones`, `Avance del Perfil`) + 3 pestañas; subrayado deslizante Anchor Positioning (`anchor-scope`, insets lógicos, `forced-colors`, fallback `@supports`); `#user-badge` clicable sin duplicado *Aspirante · Aspirante*; clave `noticias` duplicada eliminada de `VIEW_SEO`; `sw.js` `v18`.

> [!IMPORTANT]
> **Fuente única de verdad de producto (verificada contra el código real v4.1).**  
> Este documento consolida la visión, enlaces oficiales, módulos, contrato de IDs de `web/src/app.js` y reglas no negociables. Se mantiene sincronizado con [AGENTS.md](./AGENTS.md), [PLAN.md](./PLAN.md), [DESIGN.md](./DESIGN.md), [SECURITY.md](./SECURITY.md) y [README.md](./README.md).

---

## 1. Visión General y Propuesta de Valor

**Tú Asesor** es una plataforma web SPA/PWA con aplicación y widget nativo Android (`co.dinamodev.tuasesor`, Google Play Store) diseñada para acompañar a aspirantes en concursos de mérito público (**CNSC / SIMO**) en Colombia.

**Objetivos medibles de producto:**
1. **Conversión estratégica:** transformar visitantes en aspirantes asesorados a través de un **Simulacro Promocional de 7 minutos** en portada, calculadora rápida OPEC, Centro de Aprendizaje (`#aprendizaje`) y enlace directo al Catálogo WhatsApp.
2. **Reducción de inadmisiones en VRM:** guiar la auditoría de documentos y carga SIMO para evitar descartes en Verificación de Requisitos Mínimos y potenciar la Valoración de Antecedentes (*+10 pts* potenciales en HV, donde *0,5 a 4,5 pts* suelen definir nombramiento directo).
3. **Preparación integral 360°:** centralizar el entrenamiento técnico (`64` simulacros / `3.260` ítems Zero-Trust, `6` cursos interactivos, `125` documentos normativos), el bienestar emocional/motriz + Agente Coach y el seguimiento ejecutivo administrativo.

**Segmentos objetivo prioritarios:**
- **Jóvenes y bachilleres sin experiencia:** acceso a empleos de Nivel Asistencial desde educación secundaria y `0` años de experiencia (ej. caso real *CVC Secretario Cód. 4178 Grado 11*).
- **Universitarios y recién egresados:** validación de prácticas, monitorías y selección estratégica de OPEC Técnica/Profesional.
- **Aspirantes con carga SIMO activa:** blindaje de certificaciones laborales/académicas para VRM y Valoración de Antecedentes.

---

## 2. Arquitectura y Stack Verificado

- **Frontend (`web/`):** HTML5 semántico (`web/index.html`), CSS3 moderno (`web/styles/main.css` con `light-dark()`, App Shell Sidebar oscuro + `<dialog class="Drawer">` móvil, CSS Scroll-Driven Animations y Bento Grid), gráficos estadísticos SVG nativos (`web/src/core/charts.js`), **Proyector 3D de Embeddings (`web/src/features/embeddingProjector.js`, `<canvas width="402" height="515">`)**, Tienda y Checkout Mercado Pago (`web/src/features/storePayments.js`), ES Modules vanilla (`web/src/app.js`), PWA (`web/manifest.webmanifest`, `web/sw.js` `v14`). Cero frameworks pesados, cero inline JS, cero `innerHTML`, CSP estricto (`style-src 'self'`).
- **Backend y Seguridad Zero-Trust:**
  - Proyecto Firebase `studio-5397446431-138d8` (*Hosting en vivo:* `https://studio-5397446431-138d8.web.app`).
  - Firebase Auth sin registro público + cierre de sesión atómico (`await api.logout()`).
  - Firestore Zero-Trust (`firestore.rules` sobre **14 colecciones**, incluyendo `/pagos/{pagoId}` + `firestore.indexes.json`) y Cloud Storage Zero-Trust (`storage.rules` para `/material-concursos/**`).
  - Cloud Functions v2 (`functions/index.js` + `functions/src/guardrails.js`): `calificarPrueba` (64 simulacros con claves exclusivas en `functions/data/simulacros-claves/`), `chatbotAsesor`, `eliminarCuentaYDatos`, `gestionarUsuarioAdmin`, `crearPreferenciaMercadoPago` y `webhookMercadoPago` (HMAC `x-signature`).
  - Entorno local de desarrollo (`scripts/dev_server.mjs`) con montaje seguro `/material-local/` (bloqueo `403` a `.html`) y 3 cuentas locales con hash `scrypt` en `.local-dev/` (ignorado por Git).
- **Móvil Android (`android/` + `android-widget-template/`):** Capacitor Android (`v2.2.0`) con `allowBackup="false"`, `google-services.json` y Widget nativo (`TuAsesorWidgetProvider.java`).
- **Cumplimiento Legal:** Ley 1581 de 2012 (Habeas Data), derechos ARCO, barra no modal de consentimiento analítico (`#consent-bar`, GA4 `G-EZBLSYYNF9` opt-in) y flujo público de eliminación de cuenta (`#privacidad`, `#eliminar-cuenta`) exigido por Google Play Console.

---

## 3. Ecosistema de Enlaces y Recursos Oficiales

| Recurso | URL Oficial | Regla / Nota de Producto |
| --- | --- | --- |
| **WhatsApp Asesoría Directa** | `https://wa.me/573176871395` | CTA principal de evaluación de perfil y acompañamiento 1:1. |
| **Catálogo Oficial WhatsApp** | `https://wa.me/c/573176871395` | Tarifas y portafolio de servicios (enlace secundario `.catalog-link` y header). |
| **Acción de Formación Certificable (Google Forms)** | `https://forms.gle/BqNCcMcSwnZzPkLMA` | Destacado en `#aprendizaje` — potencial de hasta **+10 puntos** en Valoración de Antecedentes / HV. |
| **Repositorio de Estudio (Google Drive)** | `https://drive.google.com/drive/folders/1zP4cDIKB9_a-hGzCkVzOCC0pR_m7Scss?usp=sharing` | **Advertencia obligatoria visible:** acceso restringido, solicitar únicamente desde cuenta `@gmail.com`. |
| **Pódcast y Cápsulas Auditivas (Spotify)** | `https://open.spotify.com/show/1GzCSkzDix1jmQth5ZzvKK` | *Hablemos de Mérito — Tu Asesor CM* para repaso auditivo continuo. |

---

## 4. Módulos, Vistas (`data-view`) y Contrato de IDs Protegidos

> [!CAUTION]
> **Contrato estricto con `web/src/app.js` y módulos `web/src/features/`:**  
> Prohibido eliminar o renombrar cualquiera de las **14 vistas `data-view`** o los **IDs críticos** listados abajo sin actualizar simultáneamente los módulos JS y la suite `tests/e2e_verify.py`.

### 4.1 Las 14 Vistas SPA (`section[data-view]`)

| # | Ruta / `id` | `data-view` | Acceso | Contenedor / Responsabilidad Real |
| --- | --- | --- | --- | --- |
| 1 | `#inicio` | `inicio` | Pública | Landing inmersiva 180° TuAsesorCM v4.0: Hero Azul Medianoche + **Proyector 3D de Embeddings (`#hero-embedding-canvas`, `402×515`, PCA/t-SNE/UMAP)** + puente 4 KPIs + portafolio 3 pasos + escaparate Tienda/Mercado Pago (`#landing-store-preview`) + recursos oficiales (Formación `+10 pts`, Drive `@gmail.com`, Spotify) + **11 Simuladores Oficiales de 7 min (`#promo-simulator-box`)** + cierre ejecutivo y footer 4 columnas. |
| 2 | `#tienda` | `tienda` | Pública / Autenticada | **Tienda Oficial, Checkout Mercado Pago y Registros de Pago (`#d-tienda`):** catálogo de 6 servicios en COP con filtros por categoría, carrito en memoria, modal `<dialog id="mp-checkout-dialog">` y tabla de **Registros de Pago** (`/pagos`) con exportación CSV segura. |
| 3 | `#login` | `login` | Pública | Autenticación segura Firebase Auth / local `scrypt` (`#login-box`), preservando destino pre-login. |
| 4 | `#mio` | `mio` | Protegida | Panel del aspirante (`#d-mio`): 5 Widgets Bento de altura equilibrada + sparkline + Agente Coach + Apoyo Psicológico (check-in y respiración 4-4-4-4 con pausa WCAG) + Apoyo Motriz (pausas 3 min). |
| 5 | `#perfil` | `perfil` | Protegida | Perfil profesional, seguridad de cuenta y flujo de eliminación definitiva (`#d-perfil`, `<dialog id="delete-account-dialog">` accesible con light-dismiss). |
| 6 | `#encaje` | `encaje` | Protegida | Simulador de encaje a perfiles reales CNSC (`#d-encaje`: Nivel Asistencial CVC Cód. 4178, Técnico/VRM, Profesional DIAN/ESE). |
| 7 | `#noticias` | `noticias` | Protegida | **Radar de Postulaciones Compatibles con tu Perfil (`#d-noticias`):** cruza escolaridad, experiencia, ciudad e intereses contra convocatorias CNSC, notifica en `#notif-popover` y permite añadir oportunidades al Plan de Estudio + publicador admin con criterios de elegibilidad. |
| 8 | `#habitos` | `habitos` | Protegida | **Hábitos, Racha y Alertas estilo Duolingo (`#d-habitos`):** racha diaria, XP de Mérito, horario/días, switches de canales (postulaciones, motivación, pódcast Spotify *Hablemos de Mérito*, mensualidad), toasts accesibles (`popover="manual"`) y exportación `.ics` recurrente (`RRULE`). |
| 9 | `#red-social` | `red-social` | Protegida | **Mini Red Social Zero-PII (`#d-red-social`):** Círculo de Estudio (efecto Zeigarnik X/5), afinidad por convocatoria/ciudad, modal `<dialog id="social-profile-dialog">`, `+ Agregar`, `Ánimo`, `Retar 7 min`, muro de logros y tabla de constancia semanal (opt-in Ley 1581). |
| 10 | `#entrenamiento` | `entrenamiento` | Protegida | **Centro de Entrenamiento CNSC (`#d-entrenamiento`):** `64` simulacros (`3.260` ítems Zero-Trust), `6` cursos interactivos nativos, `9` convocatorias y `125` documentos normativos. |
| 11 | `#pruebas` | `pruebas` | Protegida | Portal de pruebas evaluadas 100 % en servidor (`#quiz-box`). |
| 12 | `#agenda` | `agenda` | Protegida | Programación de actividades (`#agenda-form`, `#agenda-tipo`, `#agenda-cuando`, `#agenda-notas`, `#agenda-submit`, `#agenda-msg`, `#citas-list`). |
| 13 | `#informes` | `informes` | Protegida | **Informes, Evaluaciones Analizadas, Mejora Continua PDCA y Reporte por Usuario (`#rep-box`):** 4 tarjetas KPI con sparklines, gráfico de evolución, barras horizontales, ciclo PDCA, tarjeta individual imprimible y tabla semántica con CSV seguro. |
| 14 | `#panel` | `panel` | Solo `admin` / `root` | **Dashboard Ejecutivo y Centro de Mando (`#admin-box`):** suite estadística superior + **Control de Usuario** (switches de pagos/mensualidades, evaluaciones, tienda, comunidad, alertas + análisis previo PDCA y modal `<dialog id="user-report-dialog">`) + 7 pestañas. |
| 15 | `#privacidad` | `privacidad` | Pública | Política de Privacidad y Protección de Datos (Ley 1581 de 2012 + derechos ARCO). |
| 16 | `#eliminar-cuenta` | `eliminar-cuenta` | Pública | Procedimiento público de eliminación de cuenta y datos (requisito obligatorio Google Play Console). |

### 4.2 Otros IDs Protegidos en `web/index.html` (referenciados en `web/src/`)

- **App Shell, Navegación, Notificaciones y Tema:** `#scroll-progress`, `#drawer-open`, `#mobile-drawer`, `#drawer-close`, `#drawer-links`, `#global-search-form`, `#global-search-input`, `#user-badge`, `#notif-trigger`, `#notif-count`, `#notif-popover`, `#toast-region`, `#toast-live-announcer`, `#theme-toggle`, `#acceso`, `#app-sidebar`, `#nav`, `#login-modal`.
- **Landing, Proyector 3D y Tienda:** `#hero-projector-host`, `#hero-embedding-canvas`, `#landing-store-preview`, `#promo-simulator-box`, `#share-wa`, `#share-fb`, `#share-x`, `#share-li`, `#share-native`, `#share-msg`.
- **Asistente Virtual:** `#bot`, `#chat-log`, `#chat-chips`, `#chat-form`, `#chat-input`, `#chat-send`.
- **Consentimiento Ley 1581:** `#consent-bar`, `#consent-reject`, `#consent-accept`, `#footer-consent-btn`.

---

## 5. Asistente Virtual Híbrido (`#bot`)

- **Arquitectura en 2 capas:** Capa 1 determinista en cliente (`web/src/features/chatbot.js` + `web/src/core/guardrails.js`) y Capa 2 en servidor (`chatbotAsesor` + `functions/src/guardrails.js`) con defensa anti-Prompt Injection, filtrado de PII y enlaces CTA validados exclusivamente bajo `https://`.
- **Estructura accesible:** `<details id="bot" class="chatbot-shell">`, `#chat-log` (`role="log"`, `aria-live="polite"`), `#chat-chips` (`role="group"`), `#chat-form`, `#chat-input` y `#chat-send`.
- **Atajos rápidos (*chips*) activos en v4.0:**
  1. `Tienda y Mercado Pago` → dirige a la Tienda Oficial (`#tienda`) y explica el flujo de pagos seguros.
  2. `+10 pts HV (Formación)` → recomienda la Acción de Formación Certificable (`forms.gle`).
  3. `Material Drive (Gmail)` → comparte el Drive con advertencia obligatoria de acceso únicamente con `@gmail.com`.
  4. `Audios Spotify` → enlaza al pódcast *Hablemos de Mérito*.
  5. `Catálogo y Tarifas` → dirige al catálogo oficial de WhatsApp (`wa.me/c/573176871395`).
  6. `DIAN — Día 1` → activa el **Modo Entrenador 21 Días** con progresión paso a paso.
  7. `Revisión SIMO` → orienta sobre auditoría de requisitos mínimos (VRM) y carga de documentos.

---

## 6. Reglas No Negociables y Criterios de Aceptación

1. **Seguridad Zero-Trust y privacidad:** cero credenciales privadas o `serviceAccount` en cliente/Git; cero PII en `localStorage` (solo preferencia `ta-theme` y estado de consentimiento); cero `innerHTML`; CSP estricta (`style-src 'self'`, `script-src 'self'`, `object-src 'none'`).
2. **Calificación y RBAC 100 % server-side:** las respuestas correctas de los `64` simulacros jamás salen al cliente; los cambios de rol y resultados oficiales pasan únicamente por Cloud Functions v2 + Custom Claims.
3. **Cierre de sesión atómico:** `#acceso` invoca `await api.logout()` antes de redirigir a `#inicio` y se valida que la sesión no reviva tras recargar (`F5`).
4. **Accesibilidad y rendimiento:** `skip-link`, `aria-live="polite"`, `role="status"`, targets táctiles `>= 48 px` (`52 px` en `pointer: coarse`), `prefers-reduced-motion` respetado en todas las animaciones y `0` errores de consola/red en Playwright E2E.
5. **Copy orientado al aspirante en portada:** traducir arquitectura técnica a beneficios claros en `#inicio` (*"+10 pts potencial en HV"*, *"Evita inadmisiones en VRM"*, *"Solicita acceso Drive solo con @gmail.com"*) sin saturar la portada con jerga de infraestructura.
6. **Criterio Reality-Checker antes de cada entrega:** `npm run check`, `npm run test:unit` (`13/13 PASS`), `npm run test:stress`, `npm run test:e2e` (`0 console.error`, `0 pageerror`, `0 HTTP>=400`) y actualización de los `.md` raíz y bitácoras.
