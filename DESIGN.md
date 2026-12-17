# DESIGN.md — Sistema de Diseño Ejecutivo de Tú Asesor (v2.0)

**Identidad Visual:** Creativa, seria e institucional — Azul Medianoche `#061126` + Dorado luminoso `#f0b94a`, equilibrio entre rigor de concursos de mérito CNSC e innovación moderna.  
**Tipografía:** Encabezados `Fraunces` (serif editorial) · Interfaz `Figtree, system-ui, sans-serif`.  
**Activos Propios (`web/assets/`):** `hero-editorial.webp` (`1280×720`, 45 KB, `fetchpriority="high"`), `hero-editorial.jpg` (Open Graph), `icon.svg`, `app-icon.webp`, `icon-192.png`, `icon-512.png`.

---

## 1. Tokens de Color (`color-scheme: light dark` + `light-dark()`)

| Token | Modo Claro | Modo Oscuro | Uso |
|---|---|---|---|
| `--bg` | `#f3f6fb` | `#061126` | Fondo base con gradiente radial sutil |
| `--card` | `#ffffff` | `#0d1d3b` | Tarjetas, widgets Bento y diálogos |
| `--card-elev` | `#eef3fa` | `#13284f` | Superficies secundarias, badges y encabezados de tabla |
| `--tx` | `#0a1a33` | `#eef3fb` | Texto principal de alto contraste |
| `--mu` | `#475870` | `#a9b8d2` | Texto secundario y ayudas |
| `--line` | `#cbd6e6` | `#243a62` | Bordes y separadores |
| `--acc` | `#8a5d0a` | `#f0b94a` | Acento y `accent-color` (contraste `>= 3:1` garantizado) |
| `--gold` | `#f0b94a` | `#f0b94a` | Botones primarios (texto `#061126`) |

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

