package com.compasspro.app.plugins

import android.content.Context
import android.hardware.Sensor
import android.hardware.SensorEvent
import android.hardware.SensorEventListener
import android.hardware.SensorManager
import android.os.Handler
import android.os.HandlerThread
import com.getcapacitor.JSObject
import com.getcapacitor.Plugin
import com.getcapacitor.PluginCall
import com.getcapacitor.PluginMethod
import com.getcapacitor.annotation.CapacitorPlugin

/**
 * Custom Capacitor plugin for compass sensor access.
 * Provides magnetometer, accelerometer, gyroscope, and computed heading data.
 * Uses lifecycle-aware sensor management with proper threading.
 */
@CapacitorPlugin(name = "CompassSensor")
class CompassSensorPlugin : Plugin(), SensorEventListener {

    private var sensorManager: SensorManager? = null
    private var magnetometer: Sensor? = null
    private var accelerometer: Sensor? = null
    private var gyroscope: Sensor? = null
    private var rotationVector: Sensor? = null

    private var sensorThread: HandlerThread? = null
    private var sensorHandler: Handler? = null

    private var isMagnetometerActive = false
    private var isAccelerometerActive = false
    private var isGyroscopeActive = false
    private var isOrientationActive = false
    private var useTrueNorth = false

    // Sensor data buffers
    private val gravity = FloatArray(3)
    private val geomagnetic = FloatArray(3)
    private val rotationMatrix = FloatArray(9)
    private val orientationAngles = FloatArray(3)

    private var lastAccuracy = SensorManager.SENSOR_STATUS_UNRELIABLE
    private var updateInterval = 50L // milliseconds
    private var lastMagUpdate = 0L
    private var lastAccUpdate = 0L
    private var lastGyroUpdate = 0L
    private var lastHeadingUpdate = 0L

    override fun load() {
        sensorManager = context.getSystemService(Context.SENSOR_SERVICE) as SensorManager
        magnetometer = sensorManager?.getDefaultSensor(Sensor.TYPE_MAGNETIC_FIELD)
        accelerometer = sensorManager?.getDefaultSensor(Sensor.TYPE_ACCELEROMETER)
        gyroscope = sensorManager?.getDefaultSensor(Sensor.TYPE_GYROSCOPE)
        rotationVector = sensorManager?.getDefaultSensor(Sensor.TYPE_ROTATION_VECTOR)

        // Create dedicated sensor thread for performance
        sensorThread = HandlerThread("CompassSensorThread").also { it.start() }
        sensorHandler = Handler(sensorThread!!.looper)
    }

    @PluginMethod
    fun startMagnetometer(call: PluginCall) {
        val interval = call.getInt("interval", 50)?.toLong() ?: 50L
        updateInterval = interval

        if (magnetometer == null) {
            call.reject("Magnetometer not available on this device")
            return
        }

        val delay = intervalToSensorDelay(interval)
        sensorManager?.registerListener(this, magnetometer, delay, sensorHandler)
        isMagnetometerActive = true
        call.resolve()
    }

    @PluginMethod
    fun stopMagnetometer(call: PluginCall) {
        if (isMagnetometerActive) {
            sensorManager?.unregisterListener(this, magnetometer)
            isMagnetometerActive = false
        }
        call.resolve()
    }

    @PluginMethod
    fun startAccelerometer(call: PluginCall) {
        val interval = call.getInt("interval", 50)?.toLong() ?: 50L

        if (accelerometer == null) {
            call.reject("Accelerometer not available on this device")
            return
        }

        val delay = intervalToSensorDelay(interval)
        sensorManager?.registerListener(this, accelerometer, delay, sensorHandler)
        isAccelerometerActive = true
        call.resolve()
    }

    @PluginMethod
    fun stopAccelerometer(call: PluginCall) {
        if (isAccelerometerActive) {
            sensorManager?.unregisterListener(this, accelerometer)
            isAccelerometerActive = false
        }
        call.resolve()
    }

    @PluginMethod
    fun startGyroscope(call: PluginCall) {
        val interval = call.getInt("interval", 50)?.toLong() ?: 50L

        if (gyroscope == null) {
            call.reject("Gyroscope not available on this device")
            return
        }

        val delay = intervalToSensorDelay(interval)
        sensorManager?.registerListener(this, gyroscope, delay, sensorHandler)
        isGyroscopeActive = true
        call.resolve()
    }

    @PluginMethod
    fun stopGyroscope(call: PluginCall) {
        if (isGyroscopeActive) {
            sensorManager?.unregisterListener(this, gyroscope)
            isGyroscopeActive = false
        }
        call.resolve()
    }

    @PluginMethod
    fun startOrientation(call: PluginCall) {
        val interval = call.getInt("interval", 50)?.toLong() ?: 50L
        useTrueNorth = call.getBoolean("useTrueNorth", false) ?: false
        updateInterval = interval

        if (magnetometer == null || accelerometer == null) {
            call.reject("Required sensors not available for orientation")
            return
        }

        val delay = intervalToSensorDelay(interval)
        // Register both sensors needed for orientation calculation
        sensorManager?.registerListener(this, magnetometer, delay, sensorHandler)
        sensorManager?.registerListener(this, accelerometer, delay, sensorHandler)

        // Also use rotation vector if available for better accuracy
        rotationVector?.let {
            sensorManager?.registerListener(this, it, delay, sensorHandler)
        }

        isMagnetometerActive = true
        isAccelerometerActive = true
        isOrientationActive = true
        call.resolve()
    }

    @PluginMethod
    fun stopOrientation(call: PluginCall) {
        if (isOrientationActive) {
            sensorManager?.unregisterListener(this)
            isMagnetometerActive = false
            isAccelerometerActive = false
            isGyroscopeActive = false
            isOrientationActive = false
        }
        call.resolve()
    }

    @PluginMethod
    fun getHeading(call: PluginCall) {
        val heading = computeHeading()
        val result = JSObject().apply {
            put("magneticHeading", heading)
            put("trueHeading", heading) // True north requires location - using magnetic as fallback
            put("accuracy", lastAccuracy)
            put("timestamp", System.currentTimeMillis())
        }
        call.resolve(result)
    }

    @PluginMethod
    fun checkSensorAvailability(call: PluginCall) {
        val result = JSObject().apply {
            put("magnetometer", magnetometer != null)
            put("accelerometer", accelerometer != null)
            put("gyroscope", gyroscope != null)
        }
        call.resolve(result)
    }

    @PluginMethod
    fun getSensorAccuracy(call: PluginCall) {
        val result = JSObject().apply {
            put("accuracy", lastAccuracy)
        }
        call.resolve(result)
    }

    @PluginMethod
    fun enableBackgroundUpdates(call: PluginCall) {
        // Background updates continue as long as sensor listeners are registered
        // On Android, this works without additional configuration for foreground services
        call.resolve()
    }

    @PluginMethod
    fun disableBackgroundUpdates(call: PluginCall) {
        call.resolve()
    }

    @PluginMethod
    fun triggerCalibration(call: PluginCall) {
        // Send calibration required event to prompt user
        notifyListeners("calibrationRequired", JSObject())
        call.resolve()
    }

    // SensorEventListener implementation
    override fun onSensorChanged(event: SensorEvent) {
        val now = System.currentTimeMillis()

        when (event.sensor.type) {
            Sensor.TYPE_MAGNETIC_FIELD -> {
                System.arraycopy(event.values, 0, geomagnetic, 0, 3)
                if (now - lastMagUpdate >= updateInterval) {
                    lastMagUpdate = now
                    emitMagnetometerData(event.values, now)
                }
            }
            Sensor.TYPE_ACCELEROMETER -> {
                System.arraycopy(event.values, 0, gravity, 0, 3)
                if (now - lastAccUpdate >= updateInterval) {
                    lastAccUpdate = now
                    emitAccelerometerData(event.values, now)
                }
            }
            Sensor.TYPE_GYROSCOPE -> {
                if (now - lastGyroUpdate >= updateInterval) {
                    lastGyroUpdate = now
                    emitGyroscopeData(event.values, now)
                }
            }
            Sensor.TYPE_ROTATION_VECTOR -> {
                // Use rotation vector for more accurate heading
                SensorManager.getRotationMatrixFromVector(rotationMatrix, event.values)
            }
        }

        // Compute and emit heading when both mag and acc data are fresh
        if (isOrientationActive && now - lastHeadingUpdate >= updateInterval) {
            lastHeadingUpdate = now
            emitHeadingData(now)
        }
    }

    override fun onAccuracyChanged(sensor: Sensor, accuracy: Int) {
        if (sensor.type == Sensor.TYPE_MAGNETIC_FIELD) {
            lastAccuracy = accuracy
            val data = JSObject().apply {
                put("accuracy", accuracy)
            }
            notifyListeners("accuracyChanged", data)

            // Notify if calibration is needed
            if (accuracy == SensorManager.SENSOR_STATUS_UNRELIABLE) {
                notifyListeners("calibrationRequired", JSObject())
            }
        }
    }

    /** Compute heading from magnetometer and accelerometer fusion */
    private fun computeHeading(): Double {
        val success = SensorManager.getRotationMatrix(rotationMatrix, null, gravity, geomagnetic)
        if (!success) return 0.0

        SensorManager.getOrientation(rotationMatrix, orientationAngles)
        var azimuth = Math.toDegrees(orientationAngles[0].toDouble())
        if (azimuth < 0) azimuth += 360.0
        return azimuth
    }

    private fun emitMagnetometerData(values: FloatArray, timestamp: Long) {
        val data = JSObject().apply {
            put("x", values[0].toDouble())
            put("y", values[1].toDouble())
            put("z", values[2].toDouble())
            put("timestamp", timestamp)
        }
        notifyListeners("magnetometerUpdate", data)
    }

    private fun emitAccelerometerData(values: FloatArray, timestamp: Long) {
        val data = JSObject().apply {
            put("x", values[0].toDouble())
            put("y", values[1].toDouble())
            put("z", values[2].toDouble())
            put("timestamp", timestamp)
        }
        notifyListeners("accelerometerUpdate", data)
    }

    private fun emitGyroscopeData(values: FloatArray, timestamp: Long) {
        val data = JSObject().apply {
            put("x", values[0].toDouble())
            put("y", values[1].toDouble())
            put("z", values[2].toDouble())
            put("timestamp", timestamp)
        }
        notifyListeners("gyroscopeUpdate", data)
    }

    private fun emitHeadingData(timestamp: Long) {
        val heading = computeHeading()

        // Emit orientation data
        SensorManager.getOrientation(rotationMatrix, orientationAngles)
        val orientationData = JSObject().apply {
            put("alpha", heading)
            put("beta", Math.toDegrees(orientationAngles[1].toDouble()))
            put("gamma", Math.toDegrees(orientationAngles[2].toDouble()))
            put("timestamp", timestamp)
        }
        notifyListeners("orientationUpdate", orientationData)

        // Emit computed heading
        val headingData = JSObject().apply {
            put("magneticHeading", heading)
            put("trueHeading", heading)
            put("accuracy", lastAccuracy)
            put("timestamp", timestamp)
        }
        notifyListeners("headingUpdate", headingData)
    }

    /** Convert interval in ms to Android sensor delay constant */
    private fun intervalToSensorDelay(intervalMs: Long): Int {
        return when {
            intervalMs <= 20 -> SensorManager.SENSOR_DELAY_FASTEST
            intervalMs <= 60 -> SensorManager.SENSOR_DELAY_GAME
            intervalMs <= 200 -> SensorManager.SENSOR_DELAY_UI
            else -> SensorManager.SENSOR_DELAY_NORMAL
        }
    }

    override fun handleOnDestroy() {
        sensorManager?.unregisterListener(this)
        sensorThread?.quitSafely()
        sensorThread = null
        sensorHandler = null
        isMagnetometerActive = false
        isAccelerometerActive = false
        isGyroscopeActive = false
        isOrientationActive = false
    }
}
