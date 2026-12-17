# Bitácora de agencia DinamoDev — Tú Asesor

## Decisiones
| Fecha | Decisión | Motivo | Revisar |
|---|---|---|---|
| 15-dic-2026 | Supabase para acceso y datos (v1 prototipo) | Auth y permisos por fila | Histórico |
| 15-dic-2026 | Web primero, luego PWA | Un solo código | Evolucionado |
| 15-dic-2026 | **Pivote v2.0 a Firebase Unificado + Capacitor Android (Play Store)** | Publicación directa en Google Play Store, widgets nativos Android (`AppWidgetProvider`), App Check, Crashlytics, FCM, Firestore Rules Zero-Trust y cumplimiento de eliminación de cuentas Play Console | 22-dic-2026 |
| 15-dic-2026 | **Gobernanza `.md` viva y nodo `Neuro.md`** | Política DinamoDev + Antigravity `.agents/` y verificación Reality-Checker | Continuo |
| 16-dic-2026 | **Ingesta Zero-Trust de `Material Concursos` (`195` archivos -> JSON + Storage)** | Separar `3.260` preguntas en cliente sin claves (`web/data/`) y claves exclusivas servidor (`functions/data/`), evitar bloat Git de `347 MB` y mantener CSP estricto sin `unsafe-inline` ni `innerHTML` | Continuo |
| 16-dic-2026 | **Bóveda Cifrada Zero-Knowledge (`AES-GCM-256 + PBKDF2`) para tabla de accesos del cliente** | Cumplir requerimiento comercial de control de sitios vinculados sin violar Zero-Trust/CISO/Ley 1581 (cero contraseñas en texto plano en cliente, Git ni Firestore) | Continuo |
| 17-dic-2026 | **Creación de `PRD.md` + `ARCHITECTURE.md`, consolidación canónica en `DESIGN.md`, SEO técnico (`robots.txt`/`sitemap.xml`/JSON-LD) e instalación de `SkillSpector v2.14.0`** | Evitar deriva con borradores externos (que omitían `#entrenamiento` y proponían `#2563eb`), elevar indexación orgánica CNSC/SIMO sin romper CSP y cerrar la brecha CISO de auditoría `--no-llm` (`12/12 SAFE`) | Continuo |

## Seguimiento (cada 3 días)
| Fecha | Logrado | Bloqueos | Mejora acordada | Responsable |
|---|---|---|---|---|
| 15-dic | Demo y documentación inicial | Sin acceso al repo ni a nube | Pedir accesos al iniciar cada proyecto | D1N4 |
| 15-dic | Acceso GitHub resuelto, auditoría forense P0/P1, refactor v2.0 completo (Firebase + Functions + Widgets Bento + Widget Kotlin Android + Chatbot Híbrido + Playwright/Estrés) | Falta vincular `projectId` Firebase Console y cuenta Google Play Console para `.aab` | Ejecutar `/pre-deploy-check` y pruebas de estrés en cada entrega | DinamoDev (`Dev-UI`, `Backend-DB-Architect`, `QA-Supervisor`, `AI-Safety-Guardian`) |
| 16-dic | **Despliegue EN VIVO en `studio-5397446431-138d8`:** Hosting (`https://studio-5397446431-138d8.web.app`, 100 archivos, 8/8 cabeceras CSP/HSTS/COOP/CORP), Firestore `(default)` (`us-central1`) + `firestore.rules` + índices (5/5 colecciones `403` sin auth), App Android (`1:816545528787:android:1dcab8993b5715a9b58d26`) + `google-services.json`, fix CSP CSSOM en `dom.js` + `index.html`, Playwright en producción `0` errores (`10_prod_live_hosting.png`) | Falta activar Auth Email/Password + plan Blaze para Cloud Functions v2 y Storage (`125` docs) + Android SDK local | Validar siempre contra la URL de Hosting real con CSP estricta (`style-src 'self'`) | DinamoDev (`DevOps-SRE-Engineer`, `Dev-UI`, `QA-Supervisor`, `Backend-DB-Architect`) |
| 17-dic | **Centro de Aprendizaje (`#aprendizaje`) + Chatbot Drive/Form/Spotify + `PRD.md`/`ARCHITECTURE.md` + SEO Técnico (`robots.txt`/`sitemap.xml`/JSON-LD) + `SkillSpector v2.14.0` (`12/12 SAFE`) + Deploy EN VIVO:** Desplegados `102` archivos en `https://studio-5397446431-138d8.web.app` y verificados en producción con Playwright (`console.error=0`, `pageerror=0`, `HTTP>=400=0`, HTTP 200 + CSP en `/`, `/robots.txt`, `/sitemap.xml`) + `11/11` unit + `500 req` estrés (`p95=60.81 ms`) | Pendiente activar Auth Email/Password + plan Blaze para Cloud Functions v2 y Storage (`125` docs) + Android SDK local | Preservar animaciones CSS compositor (`scroll()`/`view()`) y validar siempre cada borrador documental contra código vivo | DinamoDev (`Dev-UI`, `AI-Safety-Guardian`, `QA-Supervisor`, `AX-Architect`, `DevOps-SRE-Engineer`) |
| 17-dic | **Rediseño Editorial Premium v3.0 (8 Referentes) + Integración en Interfaz DinamoDev (`M6` + 7 Agentes) + Gemelo `Neuro.md` `v1.0.5`:** Aplicada estética ejecutiva de `Prosperum`/`FinAcc`/`WealthBridge`/`Strategix`/`Antix-R` (Hero Azul Medianoche + puente KPI flotante + tarjetas prestigio invertidas + `.btn-navy` + línea horizontal 4 etapas + testimonios editoriales + footer 4 columnas + SEO JSON-LD). Módulo `M6 TÚ ASESOR` y 7 agentes visibles en `DinamoDev/dashboard/index.html`, `centro.html`, `agency_state.json`, `agents_registry.json` y `8_TUASESOR_context.md`; `Neuro.md` `v1.0.5` sellado en 4 espejos SHA-256 (`0EFDA183...C320D77`). Verificado `11/11` unit + Playwright E2E `0` errores y `0` overflow | Pendiente `git commit/push` + `firebase deploy --only hosting` v3.0 + activar Auth/Blaze/Android SDK | Mantener sincronía automática entre M6 Tú Asesor, DinamoDev HUD y Gemelo `Neuro.md` | DinamoDev (`Dev-UI`, `AX-Architect`, `QA-Supervisor`, `Backend-DB-Architect`, `AI-Safety-Guardian`, `DevOps-SRE-Engineer`, `Vision-Agent`) |

## Mejora continua
- Lista de arranque: accesos Git/Firebase/Play Console, correos, contenido, política de privacidad Ley 1581, dominio.
- Definición de terminado (Reality-Checker): probado en desktop y móvil (`390×844`), `console.error == 0`, reglas Zero-Trust auditadas, pruebas de estrés verdes, `.md` actualizados.
- Indicadores: entregas a tiempo, 0 regresiones P0, latencia p95 `< 500 ms`, tasa de crash en Crashlytics `0 %`.

## Conexiones
| Herramienta | Uso | Estado |
|---|---|---|
| GitHub (`Dinamo-mrm/TuAsesor`) | Repositorio oficial | **Activo** (GCM autenticado) |
| Firebase (Hosting, Auth, Firestore, Functions, App Check, FCM, Crashlytics) | Backend unificado y entrega Play Store | **EN VIVO en `studio-5397446431-138d8` (Hosting + Firestore + Android Config); falta Blaze para Functions/Storage** |
| Capacitor + Android Widget (`AppWidgetProvider`) | Empaquetado `.aab` Google Play Store + Widgets nativos | **Proyecto `android/` v2.2.0 + `google-services.json` sincronizados; falta Android SDK** |
| Google Analytics 4 / PostHog | Medición opcional con consentimiento | **Activo (`G-EZBLSYYNF9`) bajo consentimiento Ley 1581** |
| Google Calendar / Cal.diy | Agendamiento | Enlace Calendar activo; Cal.diy candidato Fase 2 (`Neuro.md`) |
| WhatsApp / OpenWA / Chatwoot | Atención y recordatorios | WhatsApp + Web Share activos; OpenWA/Chatwoot candidatos Fase 2 (`Neuro.md`) |
| Google ARTEMIS / Playwright | Pruebas automatizadas Web y Android | Playwright E2E + Estrés activos; ARTEMIS listo para emulador Android |

## Skills activas (`.agents/skills/`)
`frontend-architect`, `backend-api-builder`, `database-migrations`, `devops-cicd`, `sec-audit-pentest`, `ai-safety-guardrails`, `ux-ui-prototyper`, `ax-optimizer`, `qa-automated-testing`, `gemelo-neuro-learning`.
