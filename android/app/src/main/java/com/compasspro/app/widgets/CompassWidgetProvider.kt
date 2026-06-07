package com.compasspro.app.widgets

import android.appwidget.AppWidgetManager
import android.appwidget.AppWidgetProvider
import android.content.ComponentName
import android.content.Context
import android.content.Intent

/**
 * AppWidgetProvider for compass home screen widgets.
 * Delegates smooth animation to WidgetAnimator singleton.
 * Handles refresh actions and app launch intents.
 */
class CompassWidgetProvider : AppWidgetProvider() {

    companion object {
        const val ACTION_REFRESH = "com.compasspro.app.WIDGET_REFRESH"
        const val ACTION_OPEN_APP = "com.compasspro.app.WIDGET_OPEN_APP"

        /** Called by WidgetBridgePlugin when new heading data arrives */
        fun updateWidgetAnimated(context: Context, heading: Float) {
            val animator = WidgetAnimator.getInstance()
            animator.setTargetHeading(context, heading)
        }

        /** Static update for non-animated refresh (e.g. system onUpdate) */
        fun updateWidget(context: Context, appWidgetManager: AppWidgetManager, widgetId: Int) {
            val dataManager = WidgetDataManager.getInstance(context)
            val heading = dataManager.getHeading()
            val animator = WidgetAnimator.getInstance()
            animator.setTargetHeading(context, heading)
        }
    }

    override fun onUpdate(
        context: Context,
        appWidgetManager: AppWidgetManager,
        appWidgetIds: IntArray
    ) {
        // Ensure background sensor service is running
        ensureSensorServiceRunning(context)

        // Trigger animated update with current stored heading
        val dataManager = WidgetDataManager.getInstance(context)
        val heading = dataManager.getHeading()
        val animator = WidgetAnimator.getInstance()
        animator.setTargetHeading(context, heading)
    }

    override fun onReceive(context: Context, intent: Intent) {
        super.onReceive(context, intent)

        when (intent.action) {
            ACTION_REFRESH -> {
                // Ensure sensor service is running on refresh
                ensureSensorServiceRunning(context)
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
        // First widget placed - start background sensor service
        WidgetSensorService.start(context)
    }

    override fun onDisabled(context: Context) {
        // Last widget removed - stop sensor service and release resources
        WidgetSensorService.stop(context)
        WidgetAnimator.getInstance().release()
    }

    /** Ensure the sensor service is running whenever widgets are active */
    private fun ensureSensorServiceRunning(context: Context) {
        try {
            WidgetSensorService.start(context)
        } catch (e: Exception) {
            // Service may already be running or can't start in current state
        }
    }
}
