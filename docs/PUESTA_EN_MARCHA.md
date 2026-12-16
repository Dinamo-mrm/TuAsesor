# Puesta en Marcha — Tú Asesor v2.0 (Firebase + Google Play Store)

## 1. Configuración de Firebase Console (Backend Zero-Trust)
1. Crear o seleccionar proyecto en **Firebase Console** y registrar una **Web App** (para Hosting) y una **Android App** (`co.dinamodev.tuasesor`, para Play Store).
2. Copiar `.firebaserc.example` → `.firebaserc` y colocar tu `projectId` real.
3. En **Authentication → Settings → User actions**: desactivar el registro público (*Disable user sign-ups*) y crear las cuentas iniciales (`root`, `admin`, `usuario`) desde **Users → Add user**.
4. Asignar Custom Claims de rol desde Admin SDK o CLI (`{ rol: "root" }`, `{ rol: "admin" }`) para que `firestore.rules` valide RBAC Zero-Trust.
5. Completar los valores públicos de tu Web App en `web/config.js` (`firebase.apiKey`, `authDomain`, `projectId`, `appId`, `messagingSenderId`). **Nunca colocar secretos ni `serviceAccount` en `web/`.**
6. Habilitar **Firebase App Check** (reCAPTCHA Enterprise/v3 en Web y Play Integrity en Android), **Crashlytics** y **Cloud Messaging (FCM)**.

## 2. Despliegue de Reglas, Índices, Storage, Cloud Functions y Hosting
```powershell
# Reconstruir catálogo si actualizaste Material Concursos/
npm run training:build

# Instalar dependencias de Cloud Functions y desplegar backend + reglas + web
cd functions
npm install
cd ..
npx -y firebase-tools@latest deploy --only firestore:rules,firestore:indexes,storage,functions,hosting

# Subir los 125 documentos (PDFs, infografías, ZIPs) a Firebase Cloud Storage protegido
npm run training:upload -- --project=<PROJECT_ID>
```
*(Opcional para Chatbot Capa 2 con OmniRoute/Gemini: configurar variables `OMNIROUTE_ENDPOINT`, `OMNIROUTE_API_KEY`, `OMNIROUTE_MODEL` y `ALLOWED_ORIGINS` en Firebase Secret Manager / Functions config).*

## 3. Empaquetado Android, Widgets Nativos y Google Play Store
Seguir la guía paso a paso en [android-widget-template/INTEGRACION_PLAY_STORE.md](../android-widget-template/INTEGRACION_PLAY_STORE.md):
- `npm install && npx cap sync android`
- Integrar `TuAsesorWidgetProvider.java` y layouts XML para el widget de pantalla de inicio.
- Generar `app-release.aab`, ejecutar Closed Testing de 14 días vía **Firebase App Distribution** + pruebas **Google ARTEMIS** y registrar las URLs públicas `/#privacidad` y `/#eliminar-cuenta` en Play Console.

## 4. Estado Real (Separación de Capas)
- **Código local, UI, Centro de Entrenamiento (64 simulacros + 6 cursos + 125 docs), Widgets, Guardrails, Reglas Firestore/Storage y Pruebas E2E/Estrés:** Construidos y verificados localmente (`Playwright 0 errores`, `8/8 Unit + Zero-Trust + 5,000 Rate-Limit Stress`, `500 req HTTP p95=66.82ms`).
- **Pendiente de activación productiva en nube:** Vincular `projectId` real en `.firebaserc` y `web/config.js`, desplegar con `firebase deploy`, ejecutar `npm run training:upload` y generar el `.aab` firmado para Google Play Console.
