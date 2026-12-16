# AGENTS.md — Gobernanza Local de Tú Asesor

**Proyecto:** `Dinamo-mrm/TuAsesor`  
**Stack:** HTML5, CSS3 Moderno, JavaScript ES Modules, Supabase Auth/PostgreSQL RLS/Edge Functions  
**Ley Superior:** `C:\SecBrain\Neuro.md` (append-only) · `C:\SecBrain\AGENTS.md` · `C:\SecBrain\.agents\`

---

## 1. Equipo de Agentes Asignados y Profesiones

| Agente | Profesión Formal | Responsabilidad en Tú Asesor |
|---|---|---|
| `Dev-UI (Jarvis)` | Arquitecto Frontend Senior & Especialista UI | SPA modular ES Modules, accesibilidad WCAG, tema claro/oscuro, PWA. |
| `Backend-DB-Architect` | Arquitecto Backend, APIs & Bases de Datos | Migraciones SQL, políticas RLS, triggers y Edge Function `calificar-prueba`. |
| `QA-Supervisor (Ultron)` | CISO & Lead QA Reality-Checker | Auditoría RLS/Auth, Playwright E2E (`console.error == 0`), cero secretos/PII. |
| `AI-Safety-Guardian` | Ingeniero AI Safety & Guardrails | Protección PII (Ley 1581), revisión de skills con `SkillSpector --no-llm`. |
| `AX-Architect` | Arquitecto AX & Documentación Técnica | Actualización obligatoria de `.md` y sincronización de aprendizajes en `Neuro.md`. |
| `Growth-SEO (Moni)` | Especialista Growth & SEO Técnico | Metadatos SEO, Open Graph, evaluación de `OpenSEO`, `PostHog`, `Cal.diy` y `OpenWA`. |

## 2. Reglas Inmutables del Proyecto
1. **Nunca exponer `service_role`** en `web/` ni en repositorios Git (solo `sb_publishable_...`).
2. **Cero modo demo sin contraseña y cero PII real quemada** en el código fuente público.
3. **Calificación estrictamente server-side:** las respuestas correctas residen únicamente en la tabla `claves` (bloqueada por RLS para estudiantes) y se evalúan en Edge Function.
4. **Cierre de sesión real:** toda acción de logout debe invocar `await sb.auth.signOut()` antes de limpiar el estado local y validarse recargando la página (F5).
5. **Política `.md` viva:** actualizar `PLAN.md`, `SECURITY.md`, `DESIGN.md`, `README.md` y `docs/BITACORA_PROYECTO.md` en cada entrega.
