package co.dinamodev.tuasesor.widget

import android.app.PendingIntent
import android.appwidget.AppWidgetManager
import android.appwidget.AppWidgetProvider
import android.content.Context
import android.content.Intent
import android.net.Uri
import android.widget.RemoteViews

/**
 * Widget nativo de pantalla de inicio para Google Play Store (Capacitor Android).
 * Lee el resumen sincronizado desde CapacitorStorage (SharedPreferences) sin almacenar PII sensible:
 *  - ta_widget_cita: Próxima asesoría / simulacro
 *  - ta_widget_progreso: Progreso de preparación y promedio CNSC
 */
class TuAsesorWidgetProvider : AppWidgetProvider() {

    override fun onUpdate(
        context: Context,
        appWidgetManager: AppWidgetManager,
        appWidgetIds: IntArray
    ) {
        val prefs = context.getSharedPreferences("CapacitorStorage", Context.MODE_PRIVATE)
        val proximaCita = prefs.getString("ta_widget_cita", "Sin citas próximas") ?: "Sin citas próximas"
        val progreso = prefs.getString("ta_widget_progreso", "Abre la app para ver tu avance") ?: ""

        for (appWidgetId in appWidgetIds) {
            val views = RemoteViews(context.packageName, R.layout.widget_tuasesor)
            views.setTextViewText(R.id.widget_cita_value, proximaCita)
            views.setTextViewText(R.id.widget_progreso_value, progreso)

            val openIntent = context.packageManager.getLaunchIntentForPackage(context.packageName)
                ?: Intent(Intent.ACTION_VIEW, Uri.parse("https://tuasesor.web.app/#mio"))
            openIntent.flags = Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_CLEAR_TOP

            val pendingIntent = PendingIntent.getActivity(
                context,
                appWidgetId,
                openIntent,
                PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
            )
            views.setOnClickPendingIntent(R.id.widget_root, pendingIntent)

            appWidgetManager.updateAppWidget(appWidgetId, views)
        }
    }
}
