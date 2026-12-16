# SECURITY.md — Política de Seguridad, Privacidad y Cumplimiento Google Play (Tú Asesor v2.0)

**Infraestructura:** Firebase (Hosting + Auth + Firestore Zero-Trust + Cloud Functions v2 + App Check + Crashlytics) + Capacitor Android (Google Play Store)  
**Marco Legal:** Ley 1581 de 2012 (Colombia) y Políticas de Seguridad de Datos y Eliminación de Cuentas de Google Play.

---

## 1. Controles Críticos Implementados
1. **Autenticación y Cierre de Sesión Real:**
   - Registro público deshabilitado en Firebase Auth (alta controlada por administración).
   - Cierre de sesión atómico (`await signOut()`) antes de limpiar estado local y `sessionStorage`, validado contra recarga F5 en Playwright.
   - Verificación de tokens revocados en servidor (`verifyIdToken(token, true)`).
   - Eliminación definitiva del modo demo sin contraseña; ante fallo de red o falta de configuración, el cliente bloquea el acceso de forma segura.
2. **Autorización Zero-Trust (`firestore.rules` + Cloud Functions):**
   - Roles (`root`, `admin`, `usuario`) derivados exclusivamente de Firebase Auth Custom Claims (`request.auth.token.rol`).
   - `/claves` bloqueada completamente para estudiantes; `/resultados` sin escritura desde cliente (solo `calificarPrueba` Cloud Function con Admin SDK).
   - `/rate_limits` y `/auditoria` bloqueadas al cliente (`allow read, write: if false`).
   - Protección anti-escalación verificada por matriz RBAC de 10 casos en `tests/unit_and_stress.mjs`.
3. **Límites, Estrés y Anti-Abuso:**
   - Rate-limiting transaccional por usuario en servidor (`10 envíos / 15 min` en pruebas; `25 mensajes / 10 min` en chatbot).
   - Validación estricta de tipos, longitudes y rangos en `firestore.rules` y `functions/src/guardrails.js`.
   - Preparado para **Firebase App Check** (Play Integrity en Android + reCAPTCHA en Web).
4. **AI Safety Guardrails (Chatbot Híbrido):**
   - Bloqueo determinista de *Prompt Injection* y extracción de claves (10 vectores validados).
   - Enmascaramiento automático de PII (correos, teléfonos, cédulas, JWTs, API keys) antes de logs o inferencia LLM.
5. **Seguridad del Cliente Web y Android:**
   - Cero `innerHTML`, cero JS inline, cero PII en `localStorage`, neutralización de *CSV Formula Injection*.
   - `firebase.json` con cabeceras `CSP`, `HSTS`, `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy` y `Permissions-Policy`.
   - Capacitor configurado con `androidScheme: "https"`, `cleartext: false`, `allowMixedContent: false`, `webContentsDebuggingEnabled: false`.
6. **Cumplimiento Google Play (Derecho al Olvido):**
   - Páginas públicas `/#privacidad` y `/#eliminar-cuenta` + diálogo nativo en Perfil conectado a `POST /api/cuenta/eliminar` (`eliminarCuentaYDatos`) para borrado atómico en Auth + Firestore.

## 2. Reporte de Vulnerabilidades
Notificar inmediatamente a `D1N4` / equipo CISO de DinamoDev (`QA-Supervisor` + `AI-Safety-Guardian`), sin publicar detalles ni secretos en repositorios públicos.
