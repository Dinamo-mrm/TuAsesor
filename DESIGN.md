# DESIGN.md — Sistema de Diseño Ejecutivo de TuAsesorCM (v4.5 — Ventana Promocional Cursos 2027, Tienda 2 Paquetes y Navegación Unificada)

> [!NOTE]
> **v4.5 Pantalla Flotante Cursos 2027 y Simplificación Comercial (23-dic-2026):** Diálogo nativo `<dialog id="promo-2027-modal" closedby="any">` con cabecera Azul Medianoche + Dorado, flujo de 3 nodos (`17 Programas` · `1.050 Horas` · `Hasta +10 pts HV`), tabla responsiva sticky `@container (width < 560px)` y barra CTA fija; grilla `.store-grid.is-two-pack` de 2 paquetes oficiales; ítem único `'Entrenamiento CNSC'` en barra lateral sin truncamiento; y ocultamiento del disparador inferior duplicado cuando `.chatbot-shell[open]` está desplegado.

> [!NOTE]
> **v4.4 Auditoría Forense UI/UX y Refinamiento Visual (23-dic-2026):** (1) `card-scroll-enter` calibrado (`opacity: 0.92 → 1`, `entry 0% entry 15%`, excluyendo `.executive-closing`) para 100 % nitidez bajo el pliegue; (2) barra lateral de `256px` con etiqueta íntegra `'Inicio y Simuladores'`, ocultamiento de `.header-jump-nav` redundante en `>=1024px` y activación del buscador centrado `#global-search-form`; (3) **CSS Subgrid** (`grid-row: span 4; grid-template-rows: auto auto 1fr auto; grid-template-rows: subgrid;`) en `.promo-sim-item`/`.promo-sim-upsell` + `flex-wrap: balance` en filas de CTAs/chips; (4) tarjetas de contexto de 3 niveles `.eval-context-tile` con `tabular-nums` y sin huérfanos en `Evaluar (6D)`; (5) contraste reforzado en modo claro (`--mu-light: #42536b`, `--line-light: #b9c7dc`, mezclas `in oklab`), `text-wrap: pretty` selectivo y `@media (forced-colors: active)`.

> [!NOTE]
> **v4.3 Panel de Evaluación del Asesorado (22-dic-2026):** **Panel de Evaluación del Asesorado v4.3 (Rúbrica CNSC 6D, Dictamen, Plan de Acción e Historial):** nuevo módulo `web/src/features/advisorEvaluator.js` integrado como pestaña dedicada `Evaluar (6D)` en `#panel` (con acceso directo desde el saludo del Dashboard Ejecutivo y desde cada tarjeta de usuario); incluye selector de asesorado con contexto en vivo (simulacros, madurez PDCA y última evaluación), rúbrica interactiva de 6 competencias CNSC ponderadas (`SIMO/VRM`, `Normativa`, `Juicio PJS`, `Tiempo`, `Constancia`, `Temple` en escala 1–5 con `<output>`), prellenado inteligente desde la analítica real, vista previa en vivo (anillo SVG `/100`, dictamen de viabilidad y barras horizontales SVG), fortalezas/brechas/plan de acción, exportación WhatsApp/PDF, sincronización opcional en `notaSeguimiento` e historial evolutivo con delta de puntaje; subcolección Zero-Trust `/perfiles/{uid}/evaluaciones_asesor/{evalId}` redactada y compilada por `firestore-rules-author` (escritura exclusiva `admin`/`root`, lectura propietario/admin, purga en `eliminarCuentaYDatos`), tarjeta oficial visible para el asesorado en `#informes` y en `<dialog id="user-report-dialog">`, y `sw.js` `v19`.

> [!NOTE]
> **v4.2 Dashboard-First (17-dic-2026):** **Dashboard-First v4.2 (Dashboard como página principal + pestañas optimizadas + navegación agrupada):** `#inicio` convertido en *Dashboard Principal* público (hero compacto con `hero-editorial.webp` LCP, 4 KPIs con sparklines SVG, 4 pestañas declarativas `Resumen y Simuladores` / `Proyector 3D CNSC` (montaje perezoso `<canvas 402×515>`) / `Tienda y Mercado Pago` / `Postulaciones y Recursos`); sesión iniciada redirige `/` e `#inicio` al Dashboard del rol (`#panel` root/admin, `#mio` aspirante; `#portada` conserva la vista pública); sidebar oscuro persistente ≥1024px con 3 grupos (`Principal`, `Crecimiento`, `Gestión`), íconos SVG, contadores y `aria-current="page"` con barra no cromática; barra inferior móvil de 5 accesos ≤1023px (reemplaza la tira de 12 píldoras); `#panel` consolidado de 7 a 5 pestañas (`Resumen`, `Usuarios y Control`, `Pagos y Contabilidad`, `Alertas y Agenda`, `Red y Bóveda`) justo bajo saludo + 4 KPIs; `#mio` con saludo + 4 KPIs (`Promedio CNSC`, `Racha`, `Postulaciones`, `Avance del Perfil`) + 3 pestañas; subrayado deslizante Anchor Positioning (`anchor-scope`, insets lógicos, `forced-colors`, fallback `@supports`); `#user-badge` clicable sin duplicado *Aspirante · Aspirante*; clave `noticias` duplicada eliminada de `VIEW_SEO`; `sw.js` `v18`.

> [!IMPORTANT]
> **Fuente única de verdad de Diseño y UI (`DESIGN_SYSTEM` canónico).**  
> Todos los tokens, componentes y reglas de copy viven aquí para evitar contradicciones con `web/styles/main.css`. No crear un `DESIGN_SYSTEM.md` paralelo con paletas distintas.

**Identidad Visual y Tono de Marca:** Confiable, estratégico, serio e institucional — **Azul Medianoche `#061126` + Dorado luminoso `#f0b94a`**, equilibrio entre rigor de concursos de mérito CNSC e innovación moderna (evitar estética genérica o excesivamente técnica en la primera impresión).  
**Tipografía:** Encabezados `Fraunces` (serif editorial, pesos `600` y `700`) · Interfaz y cuerpo `Figtree, system-ui, sans-serif` (pesos `400`, `500`, `600` y `700`).  
**Activos Propios (`web/assets/`):** `hero-editorial.webp` (`1280×720`, 45 KB, `fetchpriority="high"`), `hero-editorial.jpg` (Open Graph), `icon.svg`, `app-icon.webp`, `icon-192.png`, `icon-512.png`.

---

## 1. Tokens de Color (`color-scheme: light dark` + `light-dark()` + `#theme-toggle`)

| Token | Modo Claro | Modo Oscuro | Uso Verificado en `web/styles/main.css` |
|---|---|---|---|
| `--bg` | `#f3f6fb` | `#061126` | Fondo base con gradiente radial sutil (`theme-color: #061126`) |
| `--card` | `#ffffff` | `#0d1d3b` | Tarjetas, widgets Bento y diálogos |
| `--card-elev` | `#eef3fa` | `#13284f` | Superficies secundarias, badges y encabezados de tabla |
| `--tx` | `#0a1a33` | `#eef3fb` | Texto principal de alto contraste |
| `--mu` | `#475870` | `#a9b8d2` | Texto secundario y ayudas |
| `--line` | `#cbd6e6` | `#243a62` | Bordes y separadores |
| `--acc` | `#8a5d0a` | `#f0b94a` | Acento, `accent-color`, `.featured-card`, `.catalog-link` (contraste `>= 3:1`) |
| `--gold` / `--gold-strong` | `#f0b94a` / `#d99d26` | `#f0b94a` / `#d99d26` | Botones primarios `.btn-primary-glow` (texto `#061126`), sombra hover y barra `#scroll-progress` |
| `--ok` | `#0f6f43` | `#3ee08f` | Estado en línea (`.pulse-dot`), verificación OPEC y tramo final de `#scroll-progress` |
| `--err` | `#b42318` | `#ff7a70` | Errores de validación y estados críticos |
| `--focus-ring` | `#2563eb` | `#2563eb` | **Exclusivamente anillo de foco accesible WCAG** (no usar como color primario de botones ni tarjetas) |
| `.btn-spotify` | `#1db954` | `#1db954` | CTA dedicado de cápsulas auditivas Spotify (texto `#052010`, hover `#17a349`) |

## 2. Widgets, Animaciones y Accesibilidad (WCAG)
- **Bento Grid (`.bento-grid`):** 12 columnas en escritorio y 1 columna en móvil (`<= 780px`) para los 5 widgets ejecutivos (Avance del Perfil, Próxima Cita, Simulacros CNSC, Plan de Estudio/Tareas, Mejor Encaje OPEC) + espejo en **Widget nativo Android** (`widget_tuasesor.xml`).
- **Movimiento Responsable:** Animaciones compositor-only (`opacity`, `translate`) habilitadas solo dentro de `@media (prefers-reduced-motion: no-preference)` y `document.startViewTransition` con captura limpia de transiciones concurrentes.
- **Formularios y Tablas:** `<label for>`, `:user-invalid`, `font-size: max(1rem, 1em)`, targets táctiles `>= 48px` (`52px` en `pointer: coarse`), sliders con `<output>`, y tablas semánticas `<caption>/<thead>/<th>` con apilado móvil `@container (width < 560px)`.
- **Cero Interrupciones Bloqueantes:** Consentimiento analítico en barra inferior compacta (`<15 %` viewport), nunca `window.confirm()`.

## 3. Patrones del Centro de Entrenamiento (`#entrenamiento`, v2.1)
- **Pestañas Accesibles (`.ta-tablist`):** Fila única desplazable horizontalmente (`scroll-snap-type: inline proximity`, `@property --fade-start/--fade-end` con `animation-timeline: scroll(self inline)` y fallback `IntersectionObserver`), navegación por teclado (`ArrowLeft`/`ArrowRight`/`Home`/`End`), indicador no dependiente solo de color (`[aria-selected="true"]::after` con `border-block-end: 3px solid var(--acc)`) y paneles inactivos con `hidden="until-found"` + `beforematch` usando contenedor interno `.ta-tabpanel-inner`.
- **Acordeones Nativos (`.ta-accordion`):** `<details>`/`<summary>` sin encabezados dentro de `<summary>`, marcador chevron rotatorio (`::before`), `details::details-content` con `interpolate-size: allow-keywords` y `contain: layout` animado solo bajo `prefers-reduced-motion: no-preference`.
- **Renderizado Diferido:** `.deferred-card` aplica `content-visibility: auto` y `contain-intrinsic-size: auto none auto 175px` exclusivamente a tarjetas debajo del pliegue inicial.
- **Motor de Simulacros y Cursos:** HUD sticky con cronómetro tabular (`font-variant-numeric: tabular-nums`), opciones táctiles `>= 52px`, botones alineados al borde inferior (`.sim-card`), y tarjetas interactivas de Bloom, Comprensión Lectora, Metodologías y Preparación Emocional respetando el mismo sistema de tokens claro/oscuro.

## 4. Patrones de Conversión, Bienestar Integral y Centro de Mando (v2.2)
- **Indicador de Scroll y Apariciones (`scroll-progress-indicator`, `scroll-entry-exit-effects`):** Barra superior nativa CSS `animation-timeline: scroll(root block)` con `transform: scaleX(0 -> 1)` (compositor-only) y entradas `[data-reveal]` vía `animation-timeline: view(block)` bajo `@media (prefers-reduced-motion: no-preference)` + `@supports`, con fallback ligero JS/IntersectionObserver.
- **Progress Ring Semántico (`progress-ring`):** Anillo circular basado en `<progress class="progress-ring">` + `conic-gradient` + `@property --value` + `background-clip: border-area` con fallback `@supports not` vía `mask-image`, `@media (forced-colors: active)` (`forced-color-adjust: none`), `aria-valuetext` y `MutationObserver` para navegadores sin `attr(value type(<number>))`. Usado en resultados de simulacro promocional (7 min), simulacros CNSC y bienestar integral.
- **Portada Orientada a Conversión y Comunidad:** Hero con métricas de confianza, tarjeta de verificación sobre arte WebP, **Simulacro Promocional de 7 minutos** en portada, rutas segmentadas (Jóvenes/Bachilleres Nivel Asistencial sin experiencia ej. CVC Cód. 4178, Universitarios y Actualización SIMO), módulo **Podcast Spotify (`Hablemos de Mérito`) + Redes**, testimonios y FAQ con acordeón nativo `<details class="ta-accordion">`.
- **Bienestar Integral y Red Neuronal Interactiva:** Panel de Agente Coach, respiración cuadrada 4-4-4-4 con botón Pausar/Detener (WCAG 2.2.2), checklist de pausas motrices (3 min) y grafo interactivo SVG tipo red neuronal (`.neural-svg`) con inspector lateral y control de pausa.

## 5. Componentes Clave de Portada y Directrices de Copywriting (Conversión)
- **Barra de progreso (`#scroll-progress` / `.scroll-progress`):** Fija arriba (`height: 3px`), degradado `linear-gradient(90deg, var(--gold-strong), var(--gold), var(--ok))`, impulsada por `animation-timeline: scroll(root block)` con `transform: scaleX()` (fallback JS con `{ passive: true }`).
- **Badges con pulso (`.badge-pill`, `.pulse-dot`):** Indicador en vivo (`var(--ok)`) con animación `@keyframes ta-pulse-ring` solo dentro de `@media (prefers-reduced-motion: no-preference)`.
- **Jerarquía de CTAs (`.btn`, `.btn-primary-glow`, `.btn-secondary`, `.btn-compact`, `.catalog-link`):**
  - El botón principal `.btn-primary-glow` eleva suavemente al *hover* (`translateY(-2px)` + sombra dorada `color-mix(in srgb, var(--gold) 60%, transparent)`).
  - Máximo 2 CTAs compitiendo en el Hero; el acceso al catálogo de servicios/tarifas va como enlace secundario (`.catalog-link`).
- **Tarjetas adaptables (`.services-showcase`, `.service-card`, `.featured-card`, `.pillar-card`, `.gmail-requirement`):**
  - Rejilla fluida `grid-template-columns: repeat(auto-fit, minmax(260px, 1fr))` sin desbordes móviles.
  - La tarjeta destacada (`.featured-card`) lleva `border: 1.5px solid var(--acc)`.
  - El bloque `.gmail-requirement` destaca visualmente la condición obligatoria de correo `@gmail.com` en el recurso Drive.
- **Regla EyeRight para `[data-reveal]`:** Usar `translate: 0 18px -> 0 0` y `scale: 0.99 -> 1` (sin `opacity < 0.8`) para garantizar 100 % de contraste legible en capturas y vistas completas.
- **Directrices de Copywriting en `#inicio`:**
  - Priorizar beneficios concretos para el aspirante (*"+10 pts potencial en HV"*, *"Evita inadmisiones en VRM"*, *"Margen de 0,5 a 4,5 puntos en listas de elegibles"*) por encima de jerga técnica de arquitectura (*Zero-Trust*, *Bento*, *CSP*).
  - Incluir advertencias explícitas junto a los CTAs externos (en especial el requisito obligatorio de `@gmail.com` para Google Drive).
  - Mantener intactos los **13 `data-view`** y los **39 IDs JS** documentados en [PRD.md](./PRD.md#4-módulos-vistas-data-view-y-contrato-de-ids-protegidos).

## 6. Sistema Editorial Premium, Desaturación y SEO Técnico (v3.0 — Síntesis de 8 Referentes)
- **Referentes Analizados por `Dev-UI · Jarvis` (`design-ui-designer` + `design-ux-architect` + `engineering-frontend-developer`):** `Prosperum`, `Rent H&U`, `ISK Contabilidade`, `Antix-R`, `WealthBridge Advisors`, `Lawfy`, `Strategix` y `FinAcc`.
- **Arquitectura de Portada en 7 Bloques de Alto Contraste Editorial:**
  1. **`.hero-stage` (`Prosperum` / `FinAcc` / `Antix-R`):** Escenario Azul Medianoche (`color-scheme: only dark;` con re-declaración explícita de `--tx`/`--mu`/`color`/`accent-color`), frase destacada en dorado (`.headline-accent`: *"por mérito"*), CTAs en fila única (oro + vidrio `.btn-hero-glass`), franja de garantías y **Puente Flotante de 4 KPIs (`.kpi-bridge`, `margin-top: -34px`)** sobre el borde del Hero.
  2. **`.surface-band` (Laboratorio Gratuito `#laboratorio`):** Pestañas declarativas HTML-first (`Simulacro 7 min` | `Calculadora OPEC`).
  3. **Centro de Aprendizaje (`#aprendizaje`) + Comunidad (`#comunidad`):** Tarjeta Prestigio invertida (`.card-prestige` estilo `WealthBridge` para `+10 pts HV`), botones `.btn-navy` (`Strategix`/`WealthBridge`), íconos SVG `aria-hidden="true"`, aviso `@gmail.com` y franja unificada de redes sin duplicación de Spotify.
  4. **Selector interactivo de Rutas por Etapa (`#publicos` + `.audience-spotlight`)** sobre 3 tarjetas de servicios con tarjeta central `.card-prestige`.
  5. **Split Editorial (`FinAcc`) + Línea de Tiempo Horizontal 4 Etapas (`Prosperum`):** Panel narrativo oscuro + cuadrícula 2×2 KPIs del Centro de Entrenamiento, seguido por `.ruta-horizontal` con círculos numerados y flechas conectoras (`1 → 2 → 3 → 4`).
  6. **Prueba Social Editorial (`FinAcc`/`Strategix`) + Acordeón FAQ Exclusivo:** Testimonios `<figure>` con comillas doradas `“`, 5 estrellas y monogramas (`AS`, `TP`) al lado de `<details name="faq-cnsc">`.
  7. **Cierre Ejecutivo `.executive-closing` + Footer Institucional Multi-Columna (`.site-footer` 4 columnas en `#050f22` estilo `Antix-R`/`Strategix`/`FinAcc`).**
- **SEO Técnico y Semántico:** `<link rel="canonical">`, `robots`, `<link rel="preload" as="image" fetchpriority="high">`, Open Graph / Twitter Card con URL absoluta WebP, `@graph` Schema.org JSON-LD (`EducationalOrganization`, `WebSite`, `ItemList`, `FAQPage`), `robots.txt`, `sitemap.xml` con `xmlns:image`, y sincronización dinámica de `<title>` y `meta[name="description"]` por vista SPA en `web/src/app.js`.

## 7. Giro 180° de Interfaz Ejecutiva, Proyector 3D y Tienda Mercado Pago (v4.0)
- **Referentes Analizados (4 Dashboards Adjuntos del Cliente):** `Quantro` (sidebar oscuro persistente + tarjeta KPI principal invertida + gráfico área con píldoras segmentadas + Donut + tablas con avatares y estados), `Luxury Store Admin` (topografía oscura con sparklines por producto y gráficos multi-serie), `ServiceFlow` (mapa interactivo inmersivo + alertas + anillo de eficiencia) y `Gold & Obsidian` (barras verticales doradas con degradado sobre obsidiana).
- **App Shell 180° (`web/index.html` + `web/styles/main.css` + `web/src/app.js`):**
  - **Escritorio autenticado (`>= 1024px`):** Sidebar izquierdo oscuro fijo (`248px`, `color-scheme: only dark`, gradiente `#061229 → #091834`, tarjeta promocional `Plan 360° · Mercado Pago`) + Topbar con buscador contextual (`#global-search-form`) y chip de rol (`#user-badge`).
  - **Móvil (`<= 1023px`):** `<dialog id="mobile-drawer" class="Drawer">` siguiendo `modern-web-guidance: navigation-drawer` (`showModal()`, scroll-snap 2 paradas, `100svh`, animación `scroll-timeline` con `@supports` + fallback JS, `IntersectionObserver` y gesto swipe-to-close sin bloquear la vista).
- **Motor Nativo de Gráficos Estadísticos SVG (`web/src/core/charts.js`):** Cero dependencias externas y 100 % CSP-safe (`style-src 'self'`): `createSparklineSvg`, `createAreaMultiChart` (multi-serie con tooltip `aria-live="polite"` y etiquetas X sin recorte), `createDonutChart` (anillo segmentado + leyenda porcentual) y `createBarChart` (barras doradas verticales y barras horizontales).
- **Proyector 3D de Embeddings (`web/src/features/embeddingProjector.js`):** Implementación nativa inspirada en [TensorFlow Embedding Projector](https://projector.tensorflow.org/) con `<canvas width="402" height="515" class="embedding-projector-canvas">` (dimensiones exactas sin `style=""` inline), 112+ vectores 12D del dominio CNSC + aspirantes reales, transiciones suaves entre **PCA**, **t-SNE** y **UMAP**, órbita 3D, zoom, búsqueda, filtros por clúster, cálculo real de **K=6 vecinos más cercanos por similitud coseno**, pausa WCAG 2.2.2 y respeto estricto de `prefers-reduced-motion`.
- **Tienda Oficial (`#tienda`), Mercado Pago e Informes por Usuario:** Botón `.btn-mp` (`#009ee3`, contraste AA), modal `<dialog id="mp-checkout-dialog">` y `<dialog id="user-report-dialog">` con `closedby="any"` + fallback de clic en backdrop (`modern-web-guidance: light-dismiss-a-dialog`), sincronización accesible de errores `:user-invalid` ↔ `aria-invalid` (`modern-web-guidance: accessible-error-announcement`) y estilos `@media print` limpios para impresión de reportes por usuario.

## 8. Patrones de Control de Usuario, Notificaciones, Hábitos Duolingo y Psicología Social (v4.1)
- **Interruptores Accesibles (`modern-web-guidance: switch`):** `<input type="checkbox" switch>` con `accent-color: var(--acc)`, `:focus-visible` (`outline: 3px solid var(--focus-ring); outline-offset: 4px;`) y mejora progresiva CSP-safe `enhanceAccessibleSwitches()` (`role="switch"` + `data-switch-fallback="1"` en Chrome/Edge/Firefox sin CDN externos).
- **Campana Popover Adaptativa (`modern-web-guidance: viewport-aware-dropdowns`):** `#notif-trigger` (`popovertarget="notif-popover"`, sin `role="menu"` ni `aria-haspopup`) + `#notif-popover` (`popover="auto"`) con `position-area: block-end span-inline-start` y `position-try-fallbacks` protegidos dentro de `@supports (position-area: block-end)` y fallback `@supports not` fijo en esquina superior derecha.
- **Notificaciones Toast Persistentes (`modern-web-guidance: persistent-toast-notifications`):** Contenedor permanente `#toast-region` (`role="region"`), toasts `popover="manual"` con cierre explícito `popovertargetaction="hide"`, supresión automática cuando hay `<dialog open>`, `ariaNotify()` con región `aria-live="polite"` preexistente, `transition-behavior: allow-discrete` independiente tras `transition`, pausa al recibir foco y apilado vertical sin solapamiento.
- **Psicología Positiva en Mini Red Social (`#red-social`):** Efecto Zeigarnik (`<progress class="social-goal-progress">` *"Tu Círculo de Estudio: X de 5"*), Similitud-Atracción (tarjetas ordenadas por `% afinidad`), Reciprocidad (`+ Agregar`, `Ánimo`, `Retar 7 min`), tabla de constancia amable y ficha pública opt-in cero PII (Ley 1581).




## Actualización UI — Panel Opt-In, Estados Bloqueados y Módulo HV (2026-12-22)
- Se incorporaron estilos en `web/styles/main.css` (`.optin-panel-card`, `.optin-locked-card`, `.perfil-rings-grid`, `.hv-analyzer-card`, `.hv-phases-grid`, `.hv-zones-grid`) usando la paleta oficial (`#061126`, `#2563eb`/`#3b82f6`, `#10b981`/`#34d399`), tipografías **Fraunces + Figtree** y respeto a `prefers-reduced-motion`.
- Se estandarizaron las etiquetas visibles de hábito y racha eliminando referencias a marcas externas.
