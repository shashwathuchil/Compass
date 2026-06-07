package com.compasspro.app.widgets

import android.app.PendingIntent
import android.appwidget.AppWidgetManager
import android.appwidget.AppWidgetProvider
import android.content.ComponentName
import android.content.Context
import android.content.Intent
import android.widget.RemoteViews
import com.compasspro.app.R

/**
 * AppWidgetProvider for compass home screen widgets.
 * Supports small, medium, and large widget sizes.
 * Handles refresh actions and app launch intents.
 */
class CompassWidgetProvider : AppWidgetProvider() {

    companion object {
        const val ACTION_REFRESH = "com.compasspro.app.WIDGET_REFRESH"
        const val ACTION_OPEN_APP = "com.compasspro.app.WIDGET_OPEN_APP"

        /** Static method to update a single widget */
        fun updateWidget(context: Context, appWidgetManager: AppWidgetManager, widgetId: Int) {
            val dataManager = WidgetDataManager.getInstance(context)
            val views = buildRemoteViews(context, dataManager)
            appWidgetManager.updateAppWidget(widgetId, views)
        }

        /** Build RemoteViews with current compass data */
        private fun buildRemoteViews(context: Context, dataManager: WidgetDataManager): RemoteViews {
            val views = RemoteViews(context.packageName, R.layout.widget_medium)

            // Set heading data
            val heading = dataManager.getHeading()
            val direction = dataManager.getDirection()
            val lastUpdated = dataManager.getFormattedLastUpdated()
            val sensorAvailable = dataManager.isSensorAvailable()
            val permissionsGranted = dataManager.isPermissionsGranted()

            views.setTextViewText(R.id.widget_heading, "${heading.toInt()}°")
            views.setTextViewText(R.id.widget_direction, direction)
            views.setTextViewText(R.id.widget_last_updated, lastUpdated)

            // Show/hide sensor status
            if (!sensorAvailable || !permissionsGranted) {
                views.setTextViewText(R.id.widget_status, "Sensor unavailable")
            } else {
                views.setTextViewText(R.id.widget_status, "")
            }

            // Refresh button intent
            val refreshIntent = Intent(context, CompassWidgetProvider::class.java).apply {
                action = ACTION_REFRESH
            }
            val refreshPending = PendingIntent.getBroadcast(
                context, 0, refreshIntent,
                PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
            )
            views.setOnClickPendingIntent(R.id.widget_refresh_btn, refreshPending)

            // Open app intent
            val openIntent = context.packageManager.getLaunchIntentForPackage(context.packageName)
            if (openIntent != null) {
                val openPending = PendingIntent.getActivity(
                    context, 0, openIntent,
                    PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
                )
                views.setOnClickPendingIntent(R.id.widget_open_btn, openPending)
                views.setOnClickPendingIntent(R.id.widget_container, openPending)
            }

            return views
        }
    }

    override fun onUpdate(
        context: Context,
        appWidgetManager: AppWidgetManager,
        appWidgetIds: IntArray
    ) {
        val dataManager = WidgetDataManager.getInstance(context)
        for (widgetId in appWidgetIds) {
            val views = buildRemoteViews(context, dataManager)
            appWidgetManager.updateAppWidget(widgetId, views)
        }
    }

    override fun onReceive(context: Context, intent: Intent) {
        super.onReceive(context, intent)

        when (intent.action) {
            ACTION_REFRESH -> {
                // Refresh all widgets with current data
                val appWidgetManager = AppWidgetManager.getInstance(context)
                val widgetProvider = ComponentName(context, CompassWidgetProvider::class.java)
                val widgetIds = appWidgetManager.getAppWidgetIds(widgetProvider)
                onUpdate(context, appWidgetManager, widgetIds)
            }
            ACTION_OPEN_APP -> {
                val launchIntent = context.packageManager.getLaunchIntentForPackage(context.packageName)
                launchIntent?.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
                if (launchIntent != null) {
                    context.startActivity(launchIntent)
                }
            }
        }
    }

    override fun onEnabled(context: Context) {
        // First widget placed - nothing extra needed
    }

    override fun onDisabled(context: Context) {
        // Last widget removed - cleanup if needed
    }
}
