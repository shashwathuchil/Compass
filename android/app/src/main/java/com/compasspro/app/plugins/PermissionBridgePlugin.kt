package com.compasspro.app.plugins

import android.Manifest
import android.content.Intent
import android.content.SharedPreferences
import android.content.pm.PackageManager
import android.net.Uri
import android.os.Build
import android.provider.Settings
import androidx.core.app.ActivityCompat
import androidx.core.content.ContextCompat
import com.getcapacitor.JSObject
import com.getcapacitor.Plugin
import com.getcapacitor.PluginCall
import com.getcapacitor.PluginMethod
import com.getcapacitor.annotation.CapacitorPlugin
import com.getcapacitor.annotation.Permission
import com.getcapacitor.annotation.PermissionCallback

/**
 * Custom Capacitor plugin for permission management.
 * Handles motion sensors, background updates, and notification permissions.
 */
@CapacitorPlugin(
    name = "PermissionBridge",
    permissions = [
        Permission(
            strings = [Manifest.permission.HIGH_SAMPLING_RATE_SENSORS],
            alias = "motionSensors"
        ),
        Permission(
            strings = [Manifest.permission.POST_NOTIFICATIONS],
            alias = "notifications"
        )
    ]
)
class PermissionBridgePlugin : Plugin() {

    private val PREFS_NAME = "compass_app_prefs"
    private val KEY_FIRST_LAUNCH = "first_launch_complete"

    private val prefs: SharedPreferences by lazy {
        context.getSharedPreferences(PREFS_NAME, android.content.Context.MODE_PRIVATE)
    }

    @PluginMethod
    override fun checkPermissions(call: PluginCall) {
        val result = JSObject().apply {
            put("motionSensors", getMotionPermissionStatus())
            put("backgroundUpdates", "granted") // Android doesn't require explicit background sensor permission
            put("notifications", getNotificationPermissionStatus())
        }
        call.resolve(result)
    }

    @PluginMethod
    fun requestMotionPermission(call: PluginCall) {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
            // Android 12+ requires HIGH_SAMPLING_RATE_SENSORS
            requestPermissionForAlias("motionSensors", call, "motionPermissionCallback")
        } else {
            // Older versions don't need explicit permission for sensors
            val result = JSObject().apply {
                put("status", "granted")
            }
            call.resolve(result)
        }
    }

    @PermissionCallback
    private fun motionPermissionCallback(call: PluginCall) {
        val result = JSObject().apply {
            put("status", getMotionPermissionStatus())
        }
        call.resolve(result)
        emitPermissionStateChanged()
    }

    @PluginMethod
    fun requestBackgroundPermission(call: PluginCall) {
        // Android doesn't require separate background permission for sensors
        // (unlike iOS). Sensors continue in foreground services.
        val result = JSObject().apply {
            put("status", "granted")
        }
        call.resolve(result)
    }

    @PluginMethod
    fun requestNotificationPermission(call: PluginCall) {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
            requestPermissionForAlias("notifications", call, "notificationPermissionCallback")
        } else {
            val result = JSObject().apply {
                put("status", "granted")
            }
            call.resolve(result)
        }
    }

    @PermissionCallback
    private fun notificationPermissionCallback(call: PluginCall) {
        val result = JSObject().apply {
            put("status", getNotificationPermissionStatus())
        }
        call.resolve(result)
        emitPermissionStateChanged()
    }

    @PluginMethod
    fun openAppSettings(call: PluginCall) {
        val intent = Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS).apply {
            data = Uri.fromParts("package", context.packageName, null)
            addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
        }
        context.startActivity(intent)
        call.resolve()
    }

    @PluginMethod
    fun shouldShowRationale(call: PluginCall) {
        val permission = call.getString("permission") ?: ""
        val activity = activity ?: run {
            call.resolve(JSObject().apply { put("shouldShow", false) })
            return
        }

        val shouldShow = when (permission) {
            "motionSensors" -> {
                if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
                    ActivityCompat.shouldShowRequestPermissionRationale(
                        activity,
                        Manifest.permission.HIGH_SAMPLING_RATE_SENSORS
                    )
                } else false
            }
            "notifications" -> {
                if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
                    ActivityCompat.shouldShowRequestPermissionRationale(
                        activity,
                        Manifest.permission.POST_NOTIFICATIONS
                    )
                } else false
            }
            else -> false
        }

        val result = JSObject().apply {
            put("shouldShow", shouldShow)
        }
        call.resolve(result)
    }

    @PluginMethod
    fun isFirstLaunch(call: PluginCall) {
        val isComplete = prefs.getBoolean(KEY_FIRST_LAUNCH, false)
        val result = JSObject().apply {
            put("isFirst", !isComplete)
        }
        call.resolve(result)
    }

    @PluginMethod
    fun markFirstLaunchComplete(call: PluginCall) {
        prefs.edit().putBoolean(KEY_FIRST_LAUNCH, true).apply()
        call.resolve()
    }

    private fun getMotionPermissionStatus(): String {
        return if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
            when {
                ContextCompat.checkSelfPermission(
                    context,
                    Manifest.permission.HIGH_SAMPLING_RATE_SENSORS
                ) == PackageManager.PERMISSION_GRANTED -> "granted"
                else -> "prompt"
            }
        } else {
            "granted" // Pre-Android 12 doesn't need explicit sensor permission
        }
    }

    private fun getNotificationPermissionStatus(): String {
        return if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
            when {
                ContextCompat.checkSelfPermission(
                    context,
                    Manifest.permission.POST_NOTIFICATIONS
                ) == PackageManager.PERMISSION_GRANTED -> "granted"
                else -> "prompt"
            }
        } else {
            "granted" // Pre-Android 13 doesn't need explicit notification permission
        }
    }

    private fun emitPermissionStateChanged() {
        val state = JSObject().apply {
            put("motionSensors", getMotionPermissionStatus())
            put("backgroundUpdates", "granted")
            put("notifications", getNotificationPermissionStatus())
        }
        notifyListeners("permissionStateChanged", state)
    }
}
