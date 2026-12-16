# Bitácora del proyecto — Tú Asesor

| Fecha | Hecho | Estado |
|---|---|---|
| 15-dic-2026 | Demo inicial, plan y análisis forense | Hecho |
| 15-dic-2026 | Clonado de repositorio oficial `Dinamo-mrm/TuAsesor` y línea base en Git (Commit 1) | Hecho |
| 15-dic-2026 | Evolución arquitectónica v2.0 aprobada por D1N4 (Gemelo `D1N4-Twin` + `Neuro.md`): Firebase Hosting/Auth/Firestore Zero-Trust + Cloud Functions v2 + PWA + Capacitor Android + Widgets + Chatbot Híbrido | Construido y probado en local |
| 15-dic-2026 | Reglas `firestore.rules` auditadas Red-Team (5/5), `firebase.json` (CSP/HSTS), `functions/` (`252` deps + runtime import PASS + `seed_firestore.mjs`), arte editorial WebP y suite `tests/` (Unit + Estrés + Playwright E2E 0 errores) | Verificado y publicado en GitHub (`main`) |
| 15-dic-2026 | Proyecto nativo Android Capacitor (`android/`) generado, `allowBackup=false`, `TuAsesorWidgetProvider.java` + XML + íconos `mdpi`–`xxxhdpi` sincronizados (`npx cap sync android`) | Listo para Android Studio / `.aab` |
| Pendiente | Autenticar Firebase CLI, vincular o crear `projectId` en `.firebaserc` y `web/config.js`, desplegar (`firebase deploy`) y correr `seed_firestore.mjs` | Requiere decisión de `projectId` Firebase |
| Pendiente | Compilar `.aab` firmado (Android SDK/Gradle), 14 días Closed Testing en Firebase App Distribution + Google ARTEMIS y publicar en Google Play Store | Fase de publicación |

## Separación Honesta de Avance (Regla Reality-Checker)
- **Avance Visual / Frontend / Widgets / Proyecto Android / Pruebas Locales:** **98 %**
- **Avance Productivo en Nube Firebase / Google Play Console:** **65 %**
