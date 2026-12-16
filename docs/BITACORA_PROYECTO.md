# Bitácora del proyecto — Tú Asesor

| Fecha | Hecho | Estado |
|---|---|---|
| 15-dic-2026 | Demo inicial, plan y análisis forense | Hecho |
| 15-dic-2026 | Clonado de repositorio oficial `Dinamo-mrm/TuAsesor` y línea base en Git (Commit 1) | Hecho |
| 15-dic-2026 | Evolución arquitectónica v2.0 aprobada por D1N4 (Gemelo `D1N4-Twin` + `Neuro.md`): Firebase Hosting/Auth/Firestore Zero-Trust + Cloud Functions v2 + PWA + Capacitor Android + Widgets + Chatbot Híbrido | Construido y probado en local |
| 15-dic-2026 | Reglas `firestore.rules` auditadas Red-Team (5/5), `firebase.json` (CSP/HSTS), `functions/` (`252` deps + runtime import PASS + `seed_firestore.mjs`), arte editorial WebP y suite `tests/` (Unit + Estrés + Playwright E2E 0 errores) | Verificado y publicado en GitHub (`main`) |
| 15-dic-2026 | Proyecto nativo Android Capacitor (`android/`) generado, `allowBackup=false`, `TuAsesorWidgetProvider.java` + XML + íconos `mdpi`–`xxxhdpi` sincronizados (`npx cap sync android`) | Listo para Android Studio / `.aab` |
| 16-dic-2026 | Integración Zero-Trust v2.1 de `Material Concursos` (`195` archivos): Centro de Entrenamiento `#entrenamiento` (`64` simulacros / `3.260` preguntas TRI-PJS con 0 claves en cliente, `6` cursos interactivos nativos, `9` convocatorias, `125` docs), **Modo Entrenador 21 Días** en chatbot cliente+servidor, endurecimiento `storage.rules` (MIME anclado + `delete` separado), `firebase.json` (`object-src 'none'`, `base-uri 'none'`, COOP/CORP), `sw.js` v4, Android `v2.1.0` (`versionCode 3`) y suites `9/9` unit + `500 req` estrés (`p95=53.89 ms`) + Playwright E2E (`0` errores, `7` capturas verificadas visualmente) | Verificado, sincronizado a Android y publicado en GitHub (`main`) |
| Pendiente | Desbloquear acceso IAM/CLI a `studio-5397446431-138d8` (o activar Firebase en `tuasesor-dinamodev`), escribir `.firebaserc` y `web/config.js`, ejecutar `firebase deploy`, `seed_firestore.mjs` y `npm run training:upload` | Requiere permiso de cuenta Google dueña del proyecto Firebase |
| Pendiente | Instalar Android SDK, compilar `.aab` firmado (`.\gradlew bundleRelease`), 14 días Closed Testing en Firebase App Distribution + Google ARTEMIS y publicar en Google Play Store | Fase de publicación |

## Separación Honesta de Avance (Regla Reality-Checker)
- **Avance Visual / Frontend / Centro de Entrenamiento / Modo Entrenador 21 Días / Widgets / Proyecto Android / Pruebas Locales:** **100 % verificado**
- **Avance Productivo en Nube Firebase / Google Play Console:** **0 % desplegado en nube** (código/reglas/scripts 100 % listos; bloqueado únicamente por acceso IAM/CLI a `studio-5397446431-138d8` y Android SDK local)
