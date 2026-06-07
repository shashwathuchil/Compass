package com.compasspro.app.widgets

import android.content.Context
import android.content.SharedPreferences

/**
 * Manages shared widget data between the app and widget providers.
 * Uses SharedPreferences for cross-process data access.
 */
class WidgetDataManager(private val context: Context) {

    companion object {
        const val PREFS_NAME = "compass_widget_data"
        const val KEY_HEADING = "heading"
        const val KEY_DIRECTION = "direction"
        const val KEY_LAST_UPDATED = "last_updated"
        const val KEY_SENSOR_AVAILABLE = "sensor_available"
        const val KEY_PERMISSIONS_GRANTED = "permissions_granted"

        fun getInstance(context: Context): WidgetDataManager {
            return WidgetDataManager(context)
        }
    }

    private val prefs: SharedPreferences by lazy {
        context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
    }

    fun saveWidgetData(
        heading: Double,
        direction: String,
        lastUpdated: Long,
        sensorAvailable: Boolean,
        permissionsGranted: Boolean
    ) {
        prefs.edit().apply {
            putFloat(KEY_HEADING, heading.toFloat())
            putString(KEY_DIRECTION, direction)
            putLong(KEY_LAST_UPDATED, lastUpdated)
            putBoolean(KEY_SENSOR_AVAILABLE, sensorAvailable)
            putBoolean(KEY_PERMISSIONS_GRANTED, permissionsGranted)
            apply()
        }
    }

    fun getHeading(): Float = prefs.getFloat(KEY_HEADING, 0f)
    fun getDirection(): String = prefs.getString(KEY_DIRECTION, "N") ?: "N"
    fun getLastUpdated(): Long = prefs.getLong(KEY_LAST_UPDATED, 0L)
    fun isSensorAvailable(): Boolean = prefs.getBoolean(KEY_SENSOR_AVAILABLE, false)
    fun isPermissionsGranted(): Boolean = prefs.getBoolean(KEY_PERMISSIONS_GRANTED, false)

    /** Format last updated timestamp for display */
    fun getFormattedLastUpdated(): String {
        val lastUpdated = getLastUpdated()
        if (lastUpdated == 0L) return "Never"

        val diff = System.currentTimeMillis() - lastUpdated
        return when {
            diff < 60_000 -> "Just now"
            diff < 3_600_000 -> "${diff / 60_000}m ago"
            diff < 86_400_000 -> "${diff / 3_600_000}h ago"
            else -> "Outdated"
        }
    }
}
