package com.compasspro.app

import android.os.Bundle
import com.getcapacitor.BridgeActivity
import com.compasspro.app.plugins.CompassSensorPlugin
import com.compasspro.app.plugins.PermissionBridgePlugin
import com.compasspro.app.plugins.WidgetBridgePlugin

/**
 * Main Activity - registers custom Capacitor plugins.
 */
class MainActivity : BridgeActivity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        // Register custom plugins before super.onCreate
        registerPlugin(CompassSensorPlugin::class.java)
        registerPlugin(PermissionBridgePlugin::class.java)
        registerPlugin(WidgetBridgePlugin::class.java)

        super.onCreate(savedInstanceState)
    }
}
