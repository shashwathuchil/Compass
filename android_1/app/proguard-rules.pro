# Compass App ProGuard Rules

# Keep Capacitor plugin classes
-keep class com.compass.app.plugins.** { *; }
-keep class com.compass.app.widgets.** { *; }

# Keep Capacitor framework
-keep class com.getcapacitor.** { *; }
-dontwarn com.getcapacitor.**

# Keep Android widget classes
-keep class android.appwidget.** { *; }
