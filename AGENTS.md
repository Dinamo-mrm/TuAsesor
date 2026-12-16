# AGENTS.md — Gobernanza Local de Tú Asesor (v2.0 Firebase + Play Store)

**Proyecto:** `Dinamo-mrm/TuAsesor`  
**Stack:** HTML5, CSS3 Moderno, ES Modules PWA, Firebase (Hosting, Auth, Firestore Zero-Trust, Cloud Functions v2, App Check, FCM, Crashlytics) y Capacitor Android (`AppWidgetProvider` para Google Play Store)  
**Ley Superior:** `C:\SecBrain\Neuro.md` (append-only) · `C:\SecBrain\AGENTS.md` · `C:\SecBrain\.agents\`

---

## 1. Equipo de Agentes Asignados y Profesiones

| Agente | Profesión Formal | Responsabilidad en Tú Asesor |
|---|---|---|
| `Dev-UI (Jarvis)` | Arquitecto Frontend Senior & Especialista UI | SPA modular `web/src/`, Widgets Bento, tema `light-dark()`, animaciones `prefers-reduced-motion`, PWA. |
| `Backend-DB-Architect` | Arquitecto Backend, APIs & Bases de Datos | Cloud Functions v2 (`functions/`), índices Firestore, migración de datos y plantilla Android Capacitor. |
| `QA-Supervisor (Ultron)` | CISO & Lead QA Reality-Checker | Auditoría `firestore.rules`, Playwright E2E (`console.error == 0`, `pageerror == 0`), estrés HTTP y SAST. |
| `AI-Safety-Guardian` | Ingeniero AI Safety & Guardrails | Defensa Prompt Injection y PII scrubbing en `chatbotAsesor`, Ley 1581 y auditoría `SkillSpector`. |
| `DevOps-SRE-Engineer` | Ingeniero DevOps, SRE & Observabilidad | `firebase.json` (CSP/HSTS), Firebase App Distribution, Crashlytics y build `.aab` Google Play Store. |
| `AX-Architect` | Arquitecto AX & Documentación Técnica | Actualización obligatoria de `.md` y sincronización en `Neuro.md`. |
| `Vision-Agent` | Ingeniero Automatización Móvil Android | Pruebas en Android (ADB / **Google ARTEMIS**) antes de pasar de Closed Testing a Producción en Play Store. |

## 2. Reglas Inmutables del Proyecto
1. **Nunca exponer credenciales privadas ni `serviceAccount`** en `web/` ni en Git (solo configuración pública de Firebase Web App).
2. **Cero modo demo sin contraseña, cero `innerHTML`, cero PII en `localStorage`.**
3. **Calificación y RBAC 100 % server-side:** `/claves` bloqueada al cliente; `/resultados` y cambios de rol únicamente vía Cloud Functions v2 + Custom Claims.
4. **Cierre de sesión atómico:** invocar siempre `await signOut()` antes de limpiar el estado local y validar tras F5.
5. **Cumplimiento Google Play:** mantener vigentes `/#privacidad`, `/#eliminar-cuenta` y `eliminarCuentaYDatos`.
6. **Política `.md` viva:** actualizar `PLAN.md`, `SECURITY.md`, `DESIGN.md`, `README.md`, `docs/BITACORA_PROYECTO.md` y `agencia/BITACORA_DINAMODEV.md` en cada entrega.
