package app.xsplitter

import android.content.Context
import com.getcapacitor.JSObject
import com.getcapacitor.Plugin
import com.getcapacitor.PluginCall
import com.getcapacitor.PluginMethod
import com.getcapacitor.annotation.CapacitorPlugin

/** Bridge: web app pushes the widget text ("You owe ₹2,400") to the home-screen widget. */
@CapacitorPlugin(name = "XSplitterWidget")
class XSplitterWidgetPlugin : Plugin() {

    @PluginMethod
    fun update(call: PluginCall) {
        val title = call.getString("title", "XSplitter") ?: "XSplitter"
        val text = call.getString("text", "Open the app") ?: "Open the app"
        val prefs = context.getSharedPreferences(OweWidgetProvider.PREFS, Context.MODE_PRIVATE)
        prefs.edit().putString(OweWidgetProvider.KEY_TITLE, title).putString(OweWidgetProvider.KEY_TEXT, text).apply()
        OweWidgetProvider.updateAll(context)
        val ret = JSObject()
        ret.put("ok", true)
        call.resolve(ret)
    }
}
