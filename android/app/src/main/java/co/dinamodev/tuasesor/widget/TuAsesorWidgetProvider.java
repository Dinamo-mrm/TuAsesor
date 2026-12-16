package co.dinamodev.tuasesor.widget;

import android.app.PendingIntent;
import android.appwidget.AppWidgetManager;
import android.appwidget.AppWidgetProvider;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.net.Uri;
import android.widget.RemoteViews;
import co.dinamodev.tuasesor.R;

/**
 * Widget nativo de pantalla de inicio para Google Play Store (Capacitor Android).
 * Lee el resumen sin PII sincronizado por @capacitor/preferences en CapacitorStorage:
 *  - ta_widget_cita: Próxima asesoría / simulacro
 *  - ta_widget_progreso: Progreso del perfil, tareas y promedio CNSC
 */
public class TuAsesorWidgetProvider extends AppWidgetProvider {

    @Override
    public void onUpdate(Context context, AppWidgetManager appWidgetManager, int[] appWidgetIds) {
        SharedPreferences prefs = context.getSharedPreferences("CapacitorStorage", Context.MODE_PRIVATE);
        String proximaCita = prefs.getString("ta_widget_cita", "Sin citas próximas");
        String progreso = prefs.getString("ta_widget_progreso", "Abre la app para ver tu avance");

        for (int appWidgetId : appWidgetIds) {
            RemoteViews views = new RemoteViews(context.getPackageName(), R.layout.widget_tuasesor);
            views.setTextViewText(R.id.widget_cita_value, proximaCita);
            views.setTextViewText(R.id.widget_progreso_value, progreso);

            Intent openIntent = context.getPackageManager().getLaunchIntentForPackage(context.getPackageName());
            if (openIntent == null) {
                openIntent = new Intent(Intent.ACTION_VIEW, Uri.parse("co.dinamodev.tuasesor://mio"));
            }
            openIntent.setFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_CLEAR_TOP);

            PendingIntent pendingIntent = PendingIntent.getActivity(
                context,
                appWidgetId,
                openIntent,
                PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE
            );
            views.setOnClickPendingIntent(R.id.widget_root, pendingIntent);
            appWidgetManager.updateAppWidget(appWidgetId, views);
        }
    }
}
