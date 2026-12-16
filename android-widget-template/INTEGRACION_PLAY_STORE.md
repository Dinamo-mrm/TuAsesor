# Integración Android, Widgets Nativos y Publicación en Google Play Store (Firebase + Capacitor)

## 1. Preparar Entorno Android (Capacitor)
```powershell
npm install
npx cap add android
npx cap sync android
```

## 2. Instalar el Widget Nativo de Pantalla de Inicio
1. Copiar `android-widget-template/TuAsesorWidgetProvider.kt` en `android/app/src/main/java/co/dinamodev/tuasesor/widget/`.
2. Copiar los archivos de `android-widget-template/res/` dentro de `android/app/src/main/res/`.
3. Añadir en `android/app/src/main/res/values/strings.xml`:
   ```xml
   <string name="widget_tuasesor_desc">Próxima cita y avance de preparación CNSC de Tú Asesor</string>
   ```
4. Registrar el receiver en `android/app/src/main/AndroidManifest.xml` dentro de `<application>`:
   ```xml
   <receiver
       android:name=".widget.TuAsesorWidgetProvider"
       android:exported="true">
       <intent-filter>
           <action android:name="android.appwidget.action.APPWIDGET_UPDATE" />
       </intent-filter>
       <meta-data
           android:name="android.appwidget.provider"
           android:resource="@xml/widget_tuasesor_info" />
   </receiver>
   ```
5. Colocar `google-services.json` (descargado desde Firebase Console para el paquete `co.dinamodev.tuasesor`, **excluido de Git**) en `android/app/google-services.json` para habilitar **Firebase Cloud Messaging (FCM)**, **Crashlytics** y **App Check (Play Integrity)**.

## 3. Generar App Bundle Firmado (`.aab`) para Google Play Store
```powershell
cd android
.\gradlew bundleRelease
```
Artefacto generado: `android/app/build/outputs/bundle/release/app-release.aab`.

## 4. Checklist Obligatorio de Google Play Console (Cero Rechazos)
- [ ] **Política de Privacidad pública:** URL `https://<tu-dominio>/#privacidad` (incluida en la app y en Play Console).
- [ ] **Eliminación de cuenta y datos:** Disponible dentro de **Perfil → Seguridad de la Cuenta** y mediante URL pública `https://<tu-dominio>/#eliminar-cuenta`.
- [ ] **Formulario Data Safety:** Declarar correo, perfil profesional y resultados de simulacro encriptados en tránsito (HTTPS/TLS), sin venta de datos a terceros.
- [ ] **Firebase App Distribution (Closed Testing):** Ejecutar prueba cerrada de 14 días con testers reales y monitoreo **Crashlytics** (0 crashes fatales) antes de pasar a Producción.
- [ ] **Pruebas Android:** Validar en dispositivo/emulador con ADB + **Google ARTEMIS** (`Neuro.md`).
