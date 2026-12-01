package app.xsplitter

import android.app.PendingIntent
import android.appwidget.AppWidgetManager
import android.appwidget.AppWidgetProvider
import android.content.Context
import android.content.Intent
import android.content.SharedPreferences
import android.widget.RemoteViews

/** Home-screen widget: "You owe ₹X" / "All square". Text is pushed from the web app
 *  via XSplitterWidgetPlugin into SharedPreferences, then the widget re-renders. */
class OweWidgetProvider : AppWidgetProvider() {

    override fun onUpdate(context: Context, appWidgetManager: AppWidgetManager, appWidgetIds: IntArray) {
        for (id in appWidgetIds) render(context, appWidgetManager, id)
    }

    companion object {
        const val PREFS = "xsplitter_widget"
        const val KEY_TITLE = "title"
        const val KEY_TEXT = "text"

        fun render(context: Context, mgr: AppWidgetManager, id: Int) {
            val prefs: SharedPreferences = context.getSharedPreferences(PREFS, Context.MODE_PRIVATE)
            val title = prefs.getString(KEY_TITLE, "XSplitter") ?: "XSplitter"
            val text = prefs.getString(KEY_TEXT, "Open the app") ?: "Open the app"

            val views = RemoteViews(context.packageName, R.layout.owe_widget)
            views.setTextViewText(R.id.widget_title, title)
            views.setTextViewText(R.id.widget_text, text)

            val launch = context.packageManager.getLaunchIntentForPackage(context.packageName)
            val pi = PendingIntent.getActivity(
                context, 0, launch, PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
            )
            views.setOnClickPendingIntent(R.id.widget_root, pi)
            mgr.updateAppWidget(id, views)
        }

        fun updateAll(context: Context) {
            val mgr = AppWidgetManager.getInstance(context)
            val ids = mgr.getAppWidgetIds(
                android.content.ComponentName(context, OweWidgetProvider::class.java)
            )
            for (id in ids) render(context, mgr, id)
        }
    }
}
