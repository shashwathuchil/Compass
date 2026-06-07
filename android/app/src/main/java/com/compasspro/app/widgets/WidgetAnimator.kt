package com.compasspro.app.widgets

import android.appwidget.AppWidgetManager
import android.content.ComponentName
import android.content.Context
import android.graphics.Bitmap
import android.graphics.Canvas
import android.graphics.Matrix
import android.os.Handler
import android.os.Looper
import android.widget.RemoteViews
import androidx.core.content.ContextCompat
import com.compasspro.app.R

/**
 * Smooth compass widget animator.
 * Interpolates between heading values at ~30fps using a Handler,
 * pushing rotated compass rose bitmaps to the widget RemoteViews.
 * Automatically stops when the needle reaches its target to save battery.
 */
class WidgetAnimator private constructor() {

    companion object {
        @Volatile
        private var instance: WidgetAnimator? = null

        fun getInstance(): WidgetAnimator {
            return instance ?: synchronized(this) {
                instance ?: WidgetAnimator().also { instance = it }
            }
        }

        private const val FRAME_INTERVAL_MS = 33L  // ~30fps
        private const val LERP_FACTOR = 0.15f       // Smooth easing factor
        private const val SNAP_THRESHOLD = 0.5f      // Stop animating below this delta
        private const val BITMAP_SIZE = 400
    }

    private val handler = Handler(Looper.getMainLooper())
    private var isAnimating = false

    // Current smoothed rotation (accumulated, not clamped to 0-360)
    private var currentRotation = 0f
    // Target rotation (accumulated, handles wrap-around)
    private var targetRotation = 0f
    // Last raw heading received (0-360)
    private var lastRawHeading = 0f
    private var initialized = false

    // Cached base bitmap (unrotated compass rose)
    private var baseBitmap: Bitmap? = null

    private val animationRunnable = object : Runnable {
        override fun run() {
            if (!isAnimating) return

            val delta = targetRotation - currentRotation
            if (Math.abs(delta) < SNAP_THRESHOLD) {
                // Close enough — snap and stop
                currentRotation = targetRotation
                pushFrame()
                isAnimating = false
                return
            }

            // Lerp toward target
            currentRotation += delta * LERP_FACTOR
            pushFrame()

            // Schedule next frame
            handler.postDelayed(this, FRAME_INTERVAL_MS)
        }
    }

    private var contextRef: Context? = null

    /**
     * Set new target heading. The animator will smoothly rotate toward it.
     * Also updates text fields (heading degrees, direction, status).
     */
    fun setTargetHeading(context: Context, heading: Float) {
        contextRef = context.applicationContext

        if (!initialized) {
            currentRotation = -heading
            targetRotation = -heading
            lastRawHeading = heading
            initialized = true
            ensureBaseBitmap(context)
            pushFrame()
            return
        }

        // Calculate shortest-path delta handling 0/360 wrap
        var delta = heading - lastRawHeading
        if (delta > 180f) delta -= 360f
        if (delta < -180f) delta += 360f

        targetRotation += -delta
        lastRawHeading = heading

        ensureBaseBitmap(context)
        startAnimation()
    }

    /** Force stop animation and release resources */
    fun stop() {
        isAnimating = false
        handler.removeCallbacks(animationRunnable)
    }

    /** Release cached bitmap */
    fun release() {
        stop()
        baseBitmap?.recycle()
        baseBitmap = null
        initialized = false
        contextRef = null
    }

    private fun ensureBaseBitmap(context: Context) {
        if (baseBitmap == null || baseBitmap!!.isRecycled) {
            val drawable = ContextCompat.getDrawable(context, R.drawable.compass_rose)!!
            baseBitmap = Bitmap.createBitmap(BITMAP_SIZE, BITMAP_SIZE, Bitmap.Config.ARGB_8888)
            val canvas = Canvas(baseBitmap!!)
            drawable.setBounds(0, 0, BITMAP_SIZE, BITMAP_SIZE)
            drawable.draw(canvas)
        }
    }

    private fun startAnimation() {
        if (isAnimating) return
        isAnimating = true
        handler.post(animationRunnable)
    }

    private fun pushFrame() {
        val context = contextRef ?: return
        val base = baseBitmap ?: return

        try {
            // Rotate base bitmap
            val matrix = Matrix().apply {
                postRotate(currentRotation, BITMAP_SIZE / 2f, BITMAP_SIZE / 2f)
            }
            val rotated = Bitmap.createBitmap(base, 0, 0, BITMAP_SIZE, BITMAP_SIZE, matrix, true)

            // Build full widget views with current data
            val dataManager = WidgetDataManager.getInstance(context)
            val views = buildWidgetViews(context, dataManager, rotated)

            // Push to all widgets
            val appWidgetManager = AppWidgetManager.getInstance(context)
            val widgetProvider = ComponentName(context, CompassWidgetProvider::class.java)
            val widgetIds = appWidgetManager.getAppWidgetIds(widgetProvider)

            for (widgetId in widgetIds) {
                appWidgetManager.updateAppWidget(widgetId, views)
            }

            // Recycle the rotated copy (not the base!)
            if (rotated !== base) {
                rotated.recycle()
            }
        } catch (e: Exception) {
            // Non-critical: widget update failed
        }
    }

    /**
     * Build the full widget RemoteViews with rotated compass bitmap and all data fields.
     */
    private fun buildWidgetViews(
        context: Context,
        dataManager: WidgetDataManager,
        compassBitmap: Bitmap
    ): RemoteViews {
        val views = RemoteViews(context.packageName, R.layout.widget_medium)

        val heading = dataManager.getHeading()
        val direction = dataManager.getDirection()
        val lastUpdated = dataManager.getFormattedLastUpdated()
        val sensorAvailable = dataManager.isSensorAvailable()
        val permissionsGranted = dataManager.isPermissionsGranted()

        // Center overlay
        views.setTextViewText(R.id.widget_heading, "${heading.toInt()}°")
        views.setTextViewText(R.id.widget_direction, direction)

        // Top bar — shows which direction the phone is facing
        views.setTextViewText(R.id.widget_direction_full, "Facing ${getFullDirectionName(direction)}")

        // Bottom bar
        views.setTextViewText(R.id.widget_last_updated, "Updated: $lastUpdated")

        // Status indicator
        if (!sensorAvailable || !permissionsGranted) {
            views.setTextViewText(R.id.widget_status, "● Offline")
            views.setTextColor(R.id.widget_status, 0xFFFF4444.toInt())
        } else {
            views.setTextViewText(R.id.widget_status, "● Live")
            views.setTextColor(R.id.widget_status, 0xFF4CD964.toInt())
        }

        // Rotated compass rose
        views.setImageViewBitmap(R.id.widget_compass_rose, compassBitmap)

        // Intents
        val refreshIntent = android.content.Intent(context, CompassWidgetProvider::class.java).apply {
            action = CompassWidgetProvider.ACTION_REFRESH
        }
        val refreshPending = android.app.PendingIntent.getBroadcast(
            context, 0, refreshIntent,
            android.app.PendingIntent.FLAG_UPDATE_CURRENT or android.app.PendingIntent.FLAG_IMMUTABLE
        )
        views.setOnClickPendingIntent(R.id.widget_refresh_btn, refreshPending)

        val openIntent = context.packageManager.getLaunchIntentForPackage(context.packageName)
        if (openIntent != null) {
            val openPending = android.app.PendingIntent.getActivity(
                context, 0, openIntent,
                android.app.PendingIntent.FLAG_UPDATE_CURRENT or android.app.PendingIntent.FLAG_IMMUTABLE
            )
            views.setOnClickPendingIntent(R.id.widget_open_btn, openPending)
            views.setOnClickPendingIntent(R.id.widget_container, openPending)
        }

        return views
    }

    private fun getFullDirectionName(direction: String): String {
        return when (direction.uppercase()) {
            "N" -> "North"
            "NE" -> "Northeast"
            "E" -> "East"
            "SE" -> "Southeast"
            "S" -> "South"
            "SW" -> "Southwest"
            "W" -> "West"
            "NW" -> "Northwest"
            else -> direction
        }
    }
}
