package com.compasspro.app.widgets

import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.Service
import android.content.Context
import android.content.Intent
import android.hardware.Sensor
import android.hardware.SensorEvent
import android.hardware.SensorEventListener
import android.hardware.SensorManager
import android.os.Build
import android.os.Handler
import android.os.HandlerThread
import android.os.IBinder
import android.os.Looper
import androidx.core.app.NotificationCompat
import com.compasspro.app.R

/**
 * Background service that reads compass sensors natively and pushes
 * heading updates to the widget. Runs independently of the web layer
 * so the widget stays live even when the app is asleep.
 */
class WidgetSensorService : Service(), SensorEventListener {

    companion object {
        private const val NOTIFICATION_ID = 9001
        private const val CHANNEL_ID = "compass_widget_sensor"
        private const val UPDATE_INTERVAL_MS = 3000L // Push to widget every 3s

        fun start(context: Context) {
            val intent = Intent(context, WidgetSensorService::class.java)
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
                context.startForegroundService(intent)
            } else {
                context.startService(intent)
            }
        }

        fun stop(context: Context) {
            context.stopService(Intent(context, WidgetSensorService::class.java))
        }
    }

    private var sensorManager: SensorManager? = null
    private var magnetometer: Sensor? = null
    private var accelerometer: Sensor? = null

    private var sensorThread: HandlerThread? = null
    private var sensorHandler: Handler? = null
    private val mainHandler = Handler(Looper.getMainLooper())

    // Sensor data buffers
    private val gravity = FloatArray(3)
    private val geomagnetic = FloatArray(3)
    private val rotationMatrix = FloatArray(9)
    private val orientationAngles = FloatArray(3)

    private var hasMagData = false
    private var hasAccData = false
    private var lastWidgetPush = 0L

    override fun onBind(intent: Intent?): IBinder? = null

    override fun onCreate() {
        super.onCreate()

        createNotificationChannel()
        startForeground(NOTIFICATION_ID, buildNotification())

        sensorManager = getSystemService(Context.SENSOR_SERVICE) as SensorManager
        magnetometer = sensorManager?.getDefaultSensor(Sensor.TYPE_MAGNETIC_FIELD)
        accelerometer = sensorManager?.getDefaultSensor(Sensor.TYPE_ACCELEROMETER)

        sensorThread = HandlerThread("WidgetSensorThread").also { it.start() }
        sensorHandler = Handler(sensorThread!!.looper)

        registerSensors()
    }

    override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
        return START_STICKY
    }

    override fun onDestroy() {
        sensorManager?.unregisterListener(this)
        sensorThread?.quitSafely()
        sensorThread = null
        sensorHandler = null
        WidgetAnimator.getInstance().stop()
        super.onDestroy()
    }

    private fun registerSensors() {
        // Use SENSOR_DELAY_NORMAL to save battery — we only need updates every few seconds
        magnetometer?.let {
            sensorManager?.registerListener(this, it, SensorManager.SENSOR_DELAY_NORMAL, sensorHandler)
        }
        accelerometer?.let {
            sensorManager?.registerListener(this, it, SensorManager.SENSOR_DELAY_NORMAL, sensorHandler)
        }
    }

    override fun onSensorChanged(event: SensorEvent) {
        when (event.sensor.type) {
            Sensor.TYPE_MAGNETIC_FIELD -> {
                System.arraycopy(event.values, 0, geomagnetic, 0, 3)
                hasMagData = true
            }
            Sensor.TYPE_ACCELEROMETER -> {
                System.arraycopy(event.values, 0, gravity, 0, 3)
                hasAccData = true
            }
        }

        if (hasMagData && hasAccData) {
            val now = System.currentTimeMillis()
            if (now - lastWidgetPush >= UPDATE_INTERVAL_MS) {
                lastWidgetPush = now
                val heading = computeHeading()
                pushToWidget(heading, now)
            }
        }
    }

    override fun onAccuracyChanged(sensor: Sensor?, accuracy: Int) {
        // No-op for widget updates
    }

    private fun computeHeading(): Float {
        val success = SensorManager.getRotationMatrix(rotationMatrix, null, gravity, geomagnetic)
        if (!success) return 0f

        SensorManager.getOrientation(rotationMatrix, orientationAngles)
        var azimuth = Math.toDegrees(orientationAngles[0].toDouble()).toFloat()
        if (azimuth < 0) azimuth += 360f
        return azimuth
    }

    private fun getDirection(heading: Float): String {
        return when {
            heading >= 337.5 || heading < 22.5 -> "N"
            heading >= 22.5 && heading < 67.5 -> "NE"
            heading >= 67.5 && heading < 112.5 -> "E"
            heading >= 112.5 && heading < 157.5 -> "SE"
            heading >= 157.5 && heading < 202.5 -> "S"
            heading >= 202.5 && heading < 247.5 -> "SW"
            heading >= 247.5 && heading < 292.5 -> "W"
            heading >= 292.5 && heading < 337.5 -> "NW"
            else -> "N"
        }
    }

    private fun pushToWidget(heading: Float, timestamp: Long) {
        val dataManager = WidgetDataManager.getInstance(this)
        dataManager.saveWidgetData(
            heading = heading.toDouble(),
            direction = getDirection(heading),
            lastUpdated = timestamp,
            sensorAvailable = true,
            permissionsGranted = true
        )

        // Animate the widget on the main thread
        mainHandler.post {
            CompassWidgetProvider.updateWidgetAnimated(this@WidgetSensorService, heading)
        }
    }

    private fun createNotificationChannel() {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            val channel = NotificationChannel(
                CHANNEL_ID,
                "Compass Widget",
                NotificationManager.IMPORTANCE_LOW
            ).apply {
                description = "Keeps the compass widget updated in the background"
                setShowBadge(false)
            }
            val manager = getSystemService(NotificationManager::class.java)
            manager.createNotificationChannel(channel)
        }
    }

    private fun buildNotification(): Notification {
        return NotificationCompat.Builder(this, CHANNEL_ID)
            .setContentTitle("Compass Widget Active")
            .setContentText("Providing live compass data to widget")
            .setSmallIcon(android.R.drawable.ic_menu_compass)
            .setPriority(NotificationCompat.PRIORITY_LOW)
            .setOngoing(true)
            .setSilent(true)
            .build()
    }
}
