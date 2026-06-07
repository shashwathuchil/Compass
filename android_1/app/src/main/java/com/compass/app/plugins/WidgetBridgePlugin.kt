package com.compasspro.app.plugins

import android.appwidget.AppWidgetManager
import android.content.ComponentName
import android.content.Context
import android.content.Intent
import android.content.SharedPreferences
import android.os.Build
import com.compasspro.app.widgets.CompassWidgetProvider
import com.compasspro.app.widgets.WidgetDataManager
import com.getcapacitor.JSObject
import com.getcapacitor.Plugin
import com.getcapacitor.PluginCall
import com.getcapacitor.PluginMethod
import com.getcapacitor.annotation.CapacitorPlugin

/**
 * Custom Capacitor plugin for widget management.
 * Handles widget pinning, data sync, and refresh operations.
 */
@CapacitorPlugin(name = "WidgetBridge")
class WidgetBridgePlugin : Plugin() {

    private val dataManager: WidgetDataManager by lazy {
        WidgetDataManager(context)
    }

    @PluginMethod
    fun syncWidgetData(call: PluginCall) {
        val heading = call.getDouble("heading") ?: 0.0
        val direction = call.getString("direction") ?: "N"
        val lastUpdated = call.getLong("lastUpdated") ?: System.currentTimeMillis()
        val sensorAvailable = call.getBoolean("sensorAvailable") ?: false
        val permissionsGranted = call.getBoolean("permissionsGranted") ?: false

        // Store widget data in SharedPreferences for widget access
        dataManager.saveWidgetData(
            heading = heading,
            direction = direction,
            lastUpdated = lastUpdated,
            sensorAvailable = sensorAvailable,
            permissionsGranted = permissionsGranted
        )

        // Trigger widget update
        updateAllWidgets()

        call.resolve()
    }

    @PluginMethod
    fun requestWidgetPin(call: PluginCall) {
        val size = call.getString("size") ?: "medium"

        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            val appWidgetManager = AppWidgetManager.getInstance(context)

            if (appWidgetManager.isRequestPinAppWidgetSupported) {
                val widgetProvider = ComponentName(context, CompassWidgetProvider::class.java)
                val success = appWidgetManager.requestPinAppWidget(widgetProvider, null, null)

                val result = JSObject().apply {
                    put("success", success)
                }
                call.resolve(result)
            } else {
                val result = JSObject().apply {
                    put("success", false)
                }
                call.resolve(result)
            }
        } else {
            // Pre-Oreo doesn't support programmatic widget pinning
            val result = JSObject().apply {
                put("success", false)
            }
            call.resolve(result)
        }
    }

    @PluginMethod
    fun isWidgetActive(call: PluginCall) {
        val appWidgetManager = AppWidgetManager.getInstance(context)
        val widgetProvider = ComponentName(context, CompassWidgetProvider::class.java)
        val widgetIds = appWidgetManager.getAppWidgetIds(widgetProvider)

        val result = JSObject().apply {
            put("active", widgetIds.isNotEmpty())
            put("count", widgetIds.size)
        }
        call.resolve(result)
    }

    @PluginMethod
    fun refreshAllWidgets(call: PluginCall) {
        updateAllWidgets()
        call.resolve()
    }

    @PluginMethod
    fun updateWidget(call: PluginCall) {
        val widgetId = call.getInt("widgetId") ?: -1
        if (widgetId == -1) {
            call.reject("Invalid widget ID")
            return
        }

        val heading = call.getObject("data")?.getDouble("heading") ?: 0.0
        val direction = call.getObject("data")?.getString("direction") ?: "N"

        dataManager.saveWidgetData(
            heading = heading,
            direction = direction,
            lastUpdated = System.currentTimeMillis(),
            sensorAvailable = true,
            permissionsGranted = true
        )

        val appWidgetManager = AppWidgetManager.getInstance(context)
        CompassWidgetProvider.updateWidget(context, appWidgetManager, widgetId)

        call.resolve()
    }

    @PluginMethod
    fun showWidgetGuidance(call: PluginCall) {
        // iOS-only feature, no-op on Android
        call.resolve()
    }

    @PluginMethod
    fun getWidgetInfo(call: PluginCall) {
        val supported = Build.VERSION.SDK_INT >= Build.VERSION_CODES.O
        val result = JSObject().apply {
            put("supported", supported)
            put("maxWidgets", 10)
        }
        call.resolve(result)
    }

    /** Notify the web layer that a widget refresh was requested */
    fun notifyWidgetRefresh() {
        notifyListeners("widgetRefreshRequested", JSObject())
    }

    /** Notify of widget interaction */
    fun notifyWidgetInteraction(action: String) {
        val data = JSObject().apply {
            put("action", action)
        }
        notifyListeners("widgetInteraction", data)
    }

    private fun updateAllWidgets() {
        val appWidgetManager = AppWidgetManager.getInstance(context)
        val widgetProvider = ComponentName(context, CompassWidgetProvider::class.java)
        val widgetIds = appWidgetManager.getAppWidgetIds(widgetProvider)

        for (widgetId in widgetIds) {
            CompassWidgetProvider.updateWidget(context, appWidgetManager, widgetId)
        }
    }
}
