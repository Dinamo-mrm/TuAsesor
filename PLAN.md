# PLAN.md — Hoja de Ruta Viva de Tú Asesor

**Última actualización:** `2026-12-15`  
**Estado Reality-Checker:** `NEEDS WORK` *(Avance Visual Demo: ~75 % | Avance Productivo Backend: ~12 %)*

---

## Fase 1 — Línea Base en Git (Commit 1)
- [ ] Copiar los 8 archivos originales desde `C:\Users\DServer\Downloads\TuAsesor` al repositorio + crear `.gitignore`.
- [ ] Registrar commit base limpio sin alterar los archivos originales.

## Fase 2 — Endurecimiento Supabase y Calificación Server-Side (Commit 2)
- [ ] Crear `supabase/migrations/002_hardening_y_modelo.sql` (políticas `to authenticated`, `revoke execute` en `mi_rol()`, trigger protector de `rol`/`puede_pruebas`, tabla `tareas`, columnas de perfil extendido, checks e índices).
- [ ] Generar `supabase/sql_editor_completo.sql` y `supabase/seed.sql` listos para Dashboard.
- [ ] Implementar Edge Function `supabase/functions/calificar-prueba/index.ts`.
- [ ] Acción manual de `D1N4`: activar `disable_signup = true` y ejecutar el SQL en Supabase (`biwzhbzbvittzuixkrzf.supabase.co`).

## Fase 3 — Refactor Frontend Modular y Persistencia Real (Commit 3)
- [ ] Eliminar modo demo sin contraseña, PII quemada y `<meta name="claude:search">`.
- [ ] Corregir **bug P0 de cierre de sesión** (`await sb.auth.signOut()`).
- [ ] Modularizar `web/` en `styles.css`, `config.js` y `js/` (`app.js`, `supabase.js`, `auth.js`, `api.js`, `views.js`, `consent.js`) + actualizar `@supabase/supabase-js@2.120.1` con SRI.
- [ ] Migrar `perfiles`, `tareas`, `preguntas`, `resultados`, `citas` y panel `admin` de `localStorage` a Supabase real.
- [ ] Reemplazar `window.confirm()` de GA4 por barra de consentimiento no modal persistida y agregar `vercel.json` + `web/_headers` + `manifest.webmanifest`.

## Fase 4 — Verificación E2E y Evolución `Neuro.md` (Commit 4)
- [ ] Crear y ejecutar `tests/e2e_verify.py` (Playwright headless desktop + móvil, claro + oscuro, `console.error == 0`).
- [ ] Validar en vivo contra Supabase post-migración (`disable_signup: true` y RLS `anon` vacío).
- [ ] Evaluar integraciones de `Neuro.md` para Fase 2 comercial: **Cal.diy** (agenda), **Chatwoot + OpenWA** (atención WhatsApp), **PostHog** (analítica privacy-first), **OpenSEO**.
