# DESIGN.md — Sistema de Diseño de Tú Asesor

**Identidad Visual:** Azul institucional profundo + dorado sobrio (confianza, rigor y mérito público).  
**Tipografía:** Encabezados `Fraunces` (serif editorial) · Cuerpo `Figtree, system-ui, sans-serif`.

---

## 1. Tokens de Color (Claro / Oscuro con `color-scheme: light dark`)

| Token | Modo Claro | Modo Oscuro | Uso |
|---|---|---|---|
| `--bg` | `#f3f6fb` | `#061126` | Fondo de página |
| `--card` | `#ffffff` | `#0d1d3b` | Tarjetas, tablas y contenedores |
| `--tx` | `#0a1a33` | `#eef3fb` | Texto principal |
| `--mu` | `#506078` | `#a9b8d2` | Texto secundario y notas |
| `--line` | `#ccd6e6` | `#243a62` | Bordes y separadores |
| `--acc` | `#8a5d0a` | `#f0b94a` | Acento y `accent-color` (contraste `>= 3:1`) |
| `--gold` | `#f0b94a` | `#f0b94a` | Botones primarios (con texto `#0a1a33`) |

## 2. Reglas de UX, Accesibilidad (WCAG) y Modern Web
- Declarar `<meta name="color-scheme" content="light dark">` en `<head>` y usar `light-dark()` con fallback `@media (prefers-color-scheme: dark)`.
- Formularios semánticos (`<form>`, `<label for>`, `:user-invalid`, botón submit deshabilitado durante peticiones async, `font-size: max(1rem, 1em)`, targets táctiles `>= 48px`).
- Sliders de perfil y encaje siempre acompañados de valor numérico visible (`<output>`).
- Tablas semánticas (`<caption>`, `<thead>`, `<th>`) con scroll por teclado y diseño apilado `@container (width < 600px)` en móvil.
- Consentimiento analítico en barra inferior compacta (`<15 %` viewport), nunca `window.confirm()`.
