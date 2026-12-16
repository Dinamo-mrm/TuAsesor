# Tú Asesor — Plataforma de Apoyo para Concursos de Mérito

[![Agencia](https://img.shields.io/badge/Desarrolla-DinamoDev-blue)](../../DinamoDev/README.md)
[![Stack](https://img.shields.io/badge/Stack-HTML%20%7C%20ES_Modules%20%7C%20Supabase-brightgreen)](./PLAN.md)
[![Estado Visual](https://img.shields.io/badge/Prototipo_Demo-75%25-yellow)](./PLAN.md)
[![Backend Real](https://img.shields.io/badge/Productivo_Backend-12%25-orange)](./PLAN.md)
[![Seguridad](https://img.shields.io/badge/RLS-Supabase_Zero--Trust-critical)](./SECURITY.md)

> **Plataforma web ligera para acompañar aspirantes a concursos de mérito (CNSC / SIMO)** desde la verificación de perfil y simulacros de prueba hasta el agendamiento de asesorías y seguimiento por informes.

[Plan de Implementación (`PLAN.md`)](./PLAN.md) • [Reglas de Agentes (`AGENTS.md`)](./AGENTS.md) • [Sistema de Diseño (`DESIGN.md`)](./DESIGN.md) • [Seguridad (`SECURITY.md`)](./SECURITY.md) • [Nodo Gemelo (`Neuro.md`)](../../Neuro.md)

---

## Tabla de Contenidos

- [Características Principales](#características-principales)
- [Arquitectura Objetivo](#arquitectura-objetivo)
- [Requisitos y Puesta en Marcha](#requisitos-y-puesta-en-marcha)
- [Roadmap de Madurez](#roadmap-de-madurez)
- [Licencia y Gobernanza](#licencia-y-gobernanza)

---

## Características Principales

- **Autenticación por Roles (Supabase Auth + RLS):** Perfiles diferenciados (`root`, `admin`, `usuario`) con control de acceso por fila.
- **Portal de Pruebas CNSC:** Banco de preguntas desacoplado de claves de respuesta, diseñado para calificación server-side mediante Supabase Edge Function.
- **Panel Personal, Perfil y Encaje:** Seguimiento de tareas, autoevaluación y simulador de encaje por nivel de estudios, experiencia y actitud.
- **Agenda e Informes:** Programación de sesiones (asesoría, simulacro, revisión SIMO), integración con Google Calendar y exportación CSV protegida contra *formula injection*.
- **Web Primero, luego PWA:** Código estático modular sin build pesado, optimizado para Vercel o Cloudflare Pages.

> [!IMPORTANT]
> **Estado Real Medido (2026-12-15):** El repositorio remoto (`Dinamo-mrm/TuAsesor`) está inicializado y pendiente de recibir la migración auditada desde `Downloads/TuAsesor`, la aplicación del SQL endurecido en Supabase (`biwzhbzbvittzuixkrzf.supabase.co`), el cierre del registro público (`disable_signup = true`) y las correcciones P0 del frontend.

## Arquitectura Objetivo

```text
TuAsesor/
├── README.md · AGENTS.md · PLAN.md · DESIGN.md · SECURITY.md
├── web/                        # Sitio estático ES Modules + styles.css + manifest PWA
├── supabase/
│   ├── migrations/             # 001_inicial.sql + 002_hardening_y_modelo.sql
│   └── functions/              # calificar-prueba/ (Edge Function calificación segura)
├── docs/                       # Bitácora del proyecto y guía de puesta en marcha
├── agencia/                    # Bitácora operativa de DinamoDev
└── tests/                      # Suite Headless Playwright E2E
```

## Requisitos y Puesta en Marcha

1. Ejecutar la migración SQL endurecida en **Supabase → SQL Editor** y activar **Disable signups** en **Authentication**.
2. Crear las cuentas iniciales (`root`, `admin`, `usuario`) desde el Dashboard de Supabase.
3. Servir `web/` localmente para desarrollo o publicar en Vercel / Cloudflare Pages:
   ```powershell
   python -m http.server 8080 -d web
   ```
4. Validar con pruebas Headless Playwright (`console.error == 0`, móvil y escritorio).

## Roadmap de Madurez

- [x] Clonado del repositorio oficial `Dinamo-mrm/TuAsesor` y auditoría forense completa.
- [x] Gobernanza `.md` raíz (`README`, `AGENTS`, `PLAN`, `DESIGN`, `SECURITY`).
- [ ] Fase 1: Commit base de los 8 archivos desde `Downloads/TuAsesor` + `.gitignore`.
- [ ] Fase 2: Migración SQL endurecida (`002_hardening_y_modelo.sql`) + Edge Function `calificar-prueba`.
- [ ] Fase 3: Refactor modular ES Modules, fix P0 logout, eliminación de modo demo/PII y persistencia real en Supabase.
- [ ] Fase 4: Suite Playwright E2E verde + evaluación de `Cal.diy`, `Chatwoot`, `OpenWA` y `PostHog` (`Neuro.md`).

## Licencia y Gobernanza

Propiedad del proyecto **Tú Asesor** · Desarrollado bajo estándares **DinamoDev** (ver [AGENTS.md](./AGENTS.md) y [Neuro.md](../../Neuro.md)).