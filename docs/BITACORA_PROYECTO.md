# Bitácora del proyecto — Tú Asesor

| Fecha | Hecho | Estado |
|---|---|---|
| 15-dic-2026 | Demo inicial, plan y análisis forense | Hecho |
| 15-dic-2026 | Clonado de repositorio oficial `Dinamo-mrm/TuAsesor` y línea base en Git (Commit 1) | Hecho |
| 15-dic-2026 | Evolución arquitectónica v2.0 aprobada por D1N4 (Gemelo `D1N4-Twin` + `Neuro.md`): Firebase Hosting/Auth/Firestore Zero-Trust + Cloud Functions v2 + PWA + Capacitor Android + Widgets + Chatbot Híbrido | Construido y probado en local |
| 15-dic-2026 | Reglas `firestore.rules` (autorizadas por `firestore-rules-author`), `firebase.json` (CSP/HSTS/Permissions-Policy), `functions/` (`calificarPrueba`, `chatbotAsesor`, `eliminarCuentaYDatos`, `gestionarUsuarioAdmin`), arte editorial Hero/Icono WebP y suite `tests/` (Unit + Estrés + Playwright E2E) | Verificado localmente |
| Pendiente | Vincular `projectId` Firebase real, ejecutar `firebase deploy`, crear cuentas y probar en vivo | Requiere credenciales Firebase Console |
| Pendiente | Generar `.aab` con Capacitor + Widget Android, 14 días Closed Testing vía Firebase App Distribution y publicar en Google Play Store | Fase de publicación |

## Separación Honesta de Avance (Regla Reality-Checker)
- **Avance Visual / Frontend + Widgets + Seguridad Local:** **95 %** (modular ES Modules, 0 `innerHTML`, 0 PII, imágenes WebP optimizadas, animaciones respetando `prefers-reduced-motion`, 5 widgets Bento, Playwright verde).
- **Avance Productivo en Nube / Play Store:** **55 %** (reglas Firestore, índices, Cloud Functions v2, plantilla widget Kotlin y checklist Play Console listos; pendiente `firebase deploy` al proyecto real y firma `.aab`).
