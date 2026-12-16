# SECURITY.md — Política de Seguridad y Privacidad de Tú Asesor

**Infraestructura:** Supabase (`biwzhbzbvittzuixkrzf.supabase.co`) + Hosting Estático (Vercel / Cloudflare Pages)  
**Marco Legal:** Cumplimiento de protección de datos personales en Colombia (Ley 1581 de 2012).

---

## 1. Controles Críticos Obligatorios
1. **Registro Público Deshabilitado:** `disable_signup = true` en Supabase Auth (alta exclusiva por administración).
2. **Aislamiento RLS en Todas las Tablas:** Políticas estrictas `to authenticated` sobre `perfiles`, `tareas`, `preguntas`, `claves`, `resultados` y `citas`.
3. **Anti-Escalación de Privilegios:** Trigger `BEFORE UPDATE` en `perfiles` impidiendo que `usuario` o `admin` alteren `rol` o permisos no autorizados.
4. **Protección de Exámenes:** `claves` inaccesible para `usuario`; `resultados` sin política `INSERT` para clientes (solo inserción desde Edge Function verificada con `service_role`).
5. **Seguridad del Cliente Web:**
   - Cero `service_role`, cero PII hardcodeada y cero datos personales en `localStorage`.
   - Renderizado sin `innerHTML` (prevención XSS) y neutralización de *formula injection* en exportación CSV.
   - Cabeceras HTTP obligatorias: `Content-Security-Policy`, `Referrer-Policy: strict-origin-when-cross-origin`, `Permissions-Policy`, `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`.

## 2. Reporte de Vulnerabilidades
Reportar cualquier hallazgo inmediatamente a `D1N4` / equipo CISO de DinamoDev (`QA-Supervisor` + `AI-Safety-Guardian`), sin publicar detalles ni credenciales en issues públicos.
