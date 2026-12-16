# Bitácora de agencia DinamoDev — Tú Asesor

## Decisiones
| Fecha | Decisión | Motivo | Revisar |
|---|---|---|---|
| 15-dic-2026 | Supabase para acceso y datos (v1 prototipo) | Auth y permisos por fila | Histórico |
| 15-dic-2026 | Web primero, luego PWA | Un solo código | Evolucionado |
| 15-dic-2026 | **Pivote v2.0 a Firebase Unificado + Capacitor Android (Play Store)** | Publicación directa en Google Play Store, widgets nativos Android (`AppWidgetProvider`), App Check, Crashlytics, FCM, Firestore Rules Zero-Trust y cumplimiento de eliminación de cuentas Play Console | 22-dic-2026 |
| 15-dic-2026 | **Gobernanza `.md` viva y nodo `Neuro.md`** | Política DinamoDev + Antigravity `.agents/` y verificación Reality-Checker | Continuo |

## Seguimiento (cada 3 días)
| Fecha | Logrado | Bloqueos | Mejora acordada | Responsable |
|---|---|---|---|---|
| 15-dic | Demo y documentación inicial | Sin acceso al repo ni a nube | Pedir accesos al iniciar cada proyecto | D1N4 |
| 15-dic | Acceso GitHub resuelto, auditoría forense P0/P1, refactor v2.0 completo (Firebase + Functions + Widgets Bento + Widget Kotlin Android + Chatbot Híbrido + Playwright/Estrés) | Falta vincular `projectId` Firebase Console y cuenta Google Play Console para `.aab` | Ejecutar `/pre-deploy-check` y pruebas de estrés en cada entrega | DinamoDev (`Dev-UI`, `Backend-DB-Architect`, `QA-Supervisor`, `AI-Safety-Guardian`) |

## Mejora continua
- Lista de arranque: accesos Git/Firebase/Play Console, correos, contenido, política de privacidad Ley 1581, dominio.
- Definición de terminado (Reality-Checker): probado en desktop y móvil (`390×844`), `console.error == 0`, reglas Zero-Trust auditadas, pruebas de estrés verdes, `.md` actualizados.
- Indicadores: entregas a tiempo, 0 regresiones P0, latencia p95 `< 500 ms`, tasa de crash en Crashlytics `0 %`.

## Conexiones
| Herramienta | Uso | Estado |
|---|---|---|
| GitHub (`Dinamo-mrm/TuAsesor`) | Repositorio oficial | **Activo** (GCM autenticado) |
| Firebase (Hosting, Auth, Firestore, Functions, App Check, FCM, Crashlytics) | Backend unificado y entrega Play Store | **Arquitectura, reglas y Functions listos; falta `projectId` real** |
| Capacitor + Android Widget (`AppWidgetProvider`) | Empaquetado `.aab` Google Play Store + Widgets nativos | **Configuración y plantilla Kotlin/XML listas** |
| Google Analytics 4 / PostHog | Medición opcional con consentimiento | Barra no modal lista; falta ID |
| Google Calendar / Cal.diy | Agendamiento | Enlace Calendar activo; Cal.diy candidato Fase 2 (`Neuro.md`) |
| WhatsApp / OpenWA / Chatwoot | Atención y recordatorios | WhatsApp + Web Share activos; OpenWA/Chatwoot candidatos Fase 2 (`Neuro.md`) |
| Google ARTEMIS / Playwright | Pruebas automatizadas Web y Android | Playwright E2E + Estrés activos; ARTEMIS listo para emulador Android |

## Skills activas (`.agents/skills/`)
`frontend-architect`, `backend-api-builder`, `database-migrations`, `devops-cicd`, `sec-audit-pentest`, `ai-safety-guardrails`, `ux-ui-prototyper`, `ax-optimizer`, `qa-automated-testing`, `gemelo-neuro-learning`.
