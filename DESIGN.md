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
