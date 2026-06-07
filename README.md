# Compass - Production-Grade Orientation Utility

A premium real-time compass and orientation app built with **Ionic Angular + Capacitor**, featuring custom native plugins, home screen widgets, and Android-first architecture.

## Architecture

```
src/app/
├── models/          # TypeScript interfaces & enums
├── plugins/         # Custom Capacitor plugin bridge definitions
├── services/        # Business logic layer
│   ├── state.service.ts       # Angular Signals state management
│   ├── sensor.service.ts      # Sensor lifecycle & streaming
│   ├── compass.service.ts     # Orchestration service
│   ├── permission.service.ts  # Permission flows
│   └── widget.service.ts      # Widget sync & management
├── components/      # Reusable UI components
│   ├── compass-dial/          # Rotating compass face
│   ├── compass-info/          # Status & accuracy panel
│   └── error-overlay/         # Error recovery UI
├── pages/
│   ├── compass/               # Main compass screen
│   └── onboarding/            # First-launch permission flow
└── app.component.ts           # Root with init logic

android/app/src/main/java/com/compass/app/
├── MainActivity.kt            # Plugin registration
├── plugins/
│   ├── CompassSensorPlugin.kt    # Sensor hardware access
│   ├── PermissionBridgePlugin.kt # Permission management
│   └── WidgetBridgePlugin.kt     # Widget operations
└── widgets/
    ├── CompassWidgetProvider.kt   # AppWidgetProvider
    └── WidgetDataManager.kt       # SharedPreferences bridge

ios/App/App/Plugins/
├── CompassSensorPlugin.swift      # CoreMotion + CoreLocation
├── PermissionBridgePlugin.swift   # iOS permission handling
└── WidgetBridgePlugin.swift       # WidgetKit integration

ios/CompassWidget/
└── CompassWidget.swift            # WidgetKit extension
```

## Tech Stack

| Layer | Technology |
|-------|-----------|
| UI Framework | Ionic Angular 8 (Standalone Components) |
| State | Angular Signals |
| Native Bridge | Capacitor 8 |
| Android Native | Kotlin |
| iOS Native | Swift + WidgetKit |
| Styling | SCSS + CSS Variables + Glassmorphism |
| Animations | Hardware-accelerated CSS transforms |

## Prerequisites

- Node.js 20+
- Angular CLI 20+
- Ionic CLI 7+
- Android Studio (Hedgehog+) with SDK 34
- Xcode 15+ (for iOS)
- Java 17+

## Setup & Build

### 1. Install dependencies

```bash
npm install
```

### 2. Build the web app

```bash
ionic build --prod
```

### 3. Add Android platform

```bash
npx cap add android
npx cap sync android
```

### 4. Add iOS platform

```bash
npx cap add ios
npx cap sync ios
```

### 5. Open in Android Studio

```bash
npx cap open android
```

### 6. Open in Xcode

```bash
npx cap open ios
```

## Android Build Notes

After `cap sync`, ensure the following in Android Studio:

1. **Plugin Registration**: `MainActivity.kt` registers all 3 custom plugins
2. **AndroidManifest.xml**: Includes sensor permissions and widget receiver
3. **Widget Provider**: Registered in manifest with proper intent filters
4. **Min SDK**: 26 (Android 8.0) for widget pinning support
5. **Target SDK**: 34

### Key Android Permissions

```xml
<uses-permission android:name="android.permission.HIGH_SAMPLING_RATE_SENSORS" />
<uses-permission android:name="android.permission.POST_NOTIFICATIONS" />
<uses-permission android:name="android.permission.FOREGROUND_SERVICE" />
```

## iOS Build Notes

1. **Info.plist**: Includes `NSMotionUsageDescription` and background modes
2. **App Groups**: Configure `group.com.compasspro.app.widget` for widget data sharing
3. **Widget Extension**: Add CompassWidget target in Xcode
4. **Capabilities**: Enable Background Modes (Location, Processing)

## Custom Native Plugins

All sensor access is handled through **manually-built Capacitor plugins** — no third-party npm sensor plugins are used.

### CompassSensor Plugin
- Real-time magnetometer, accelerometer, gyroscope streams
- Computed heading via rotation matrix fusion
- Accuracy monitoring with calibration events
- Configurable update intervals
- Dedicated sensor thread (Android)

### PermissionBridge Plugin
- Platform-appropriate permission detection
- Sequential permission request flow
- First-launch detection with SharedPreferences/UserDefaults
- App settings deep-link

### WidgetBridge Plugin
- Widget pin request (Android 8.0+ `requestPinAppWidget`)
- SharedPreferences-based widget data sync
- Widget refresh broadcast
- WidgetKit timeline reload (iOS)

## Widget System

### Android Widgets
- **Small** (2×2): Heading + direction
- **Medium** (3×3): Heading + direction + refresh/open buttons + timestamp
- **Large** (4×4): Full compass info + sensor status + controls

### iOS Widgets
- SystemSmall, SystemMedium, SystemLarge via WidgetKit
- Shared data via App Groups UserDefaults
- Timeline-based refresh every 30 minutes

## Performance Targets

- 60fps compass animation via `will-change: transform`
- 20Hz sensor updates in foreground, 1Hz in background
- Debounced event emissions (16ms threshold)
- Dedicated sensor thread prevents UI jank
- Proper listener cleanup prevents memory leaks

## Project Scripts

```bash
npm start          # Dev server
ionic build        # Production build
npx cap sync      # Sync web assets to native
npx cap open android   # Open Android Studio
npx cap open ios       # Open Xcode
```

## License

Private / Proprietary
