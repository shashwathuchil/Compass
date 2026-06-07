import Foundation
import Capacitor
import WidgetKit
import UIKit

/**
 * Custom Capacitor plugin for widget management on iOS.
 * Syncs data to WidgetKit and handles widget timeline refresh.
 */
@objc(WidgetBridgePlugin)
public class WidgetBridgePlugin: CAPPlugin, CAPBridgedPlugin {

    public let identifier = "WidgetBridgePlugin"
    public let jsName = "WidgetBridge"
    public let pluginMethods: [CAPPluginMethod] = [
        CAPPluginMethod(name: "syncWidgetData", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "requestWidgetPin", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "isWidgetActive", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "refreshAllWidgets", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "updateWidget", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "showWidgetGuidance", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "getWidgetInfo", returnType: CAPPluginReturnPromise)
    ]

    private let WIDGET_DATA_SUITE = "group.com.compasspro.app.widget"

    // MARK: - Sync Widget Data

    @objc func syncWidgetData(_ call: CAPPluginCall) {
        let heading = call.getDouble("heading") ?? 0.0
        let direction = call.getString("direction") ?? "N"
        let lastUpdated = call.getDouble("lastUpdated") ?? Date().timeIntervalSince1970 * 1000
        let sensorAvailable = call.getBool("sensorAvailable") ?? false
        let permissionsGranted = call.getBool("permissionsGranted") ?? false

        // Store in shared UserDefaults for widget extension access
        if let defaults = UserDefaults(suiteName: WIDGET_DATA_SUITE) {
            defaults.set(heading, forKey: "heading")
            defaults.set(direction, forKey: "direction")
            defaults.set(lastUpdated, forKey: "lastUpdated")
            defaults.set(sensorAvailable, forKey: "sensorAvailable")
            defaults.set(permissionsGranted, forKey: "permissionsGranted")
        }

        // Trigger widget timeline reload
        if #available(iOS 14.0, *) {
            WidgetCenter.shared.reloadAllTimelines()
        }

        call.resolve()
    }

    // MARK: - Widget Pin (iOS doesn't support programmatic pinning)

    @objc func requestWidgetPin(_ call: CAPPluginCall) {
        // iOS doesn't support programmatic widget pinning
        // Show guidance instead
        call.resolve(["success": false])
    }

    // MARK: - Widget Status

    @objc func isWidgetActive(_ call: CAPPluginCall) {
        if #available(iOS 14.0, *) {
            WidgetCenter.shared.getCurrentConfigurations { result in
                switch result {
                case .success(let widgets):
                    call.resolve([
                        "active": !widgets.isEmpty,
                        "count": widgets.count
                    ])
                case .failure:
                    call.resolve([
                        "active": false,
                        "count": 0
                    ])
                }
            }
        } else {
            call.resolve(["active": false, "count": 0])
        }
    }

    // MARK: - Refresh Widgets

    @objc func refreshAllWidgets(_ call: CAPPluginCall) {
        if #available(iOS 14.0, *) {
            WidgetCenter.shared.reloadAllTimelines()
        }
        call.resolve()
    }

    @objc func updateWidget(_ call: CAPPluginCall) {
        // iOS uses timeline-based updates, just reload
        if #available(iOS 14.0, *) {
            WidgetCenter.shared.reloadAllTimelines()
        }
        call.resolve()
    }

    // MARK: - Widget Guidance (iOS-specific)

    @objc func showWidgetGuidance(_ call: CAPPluginCall) {
        DispatchQueue.main.async {
            let alert = UIAlertController(
                title: "Add Widget",
                message: "To add the Compass widget:\n\n1. Long-press on your Home Screen\n2. Tap the '+' button in the top-left\n3. Search for 'Compass'\n4. Choose your preferred widget size\n5. Tap 'Add Widget'",
                preferredStyle: .alert
            )
            alert.addAction(UIAlertAction(title: "Got it", style: .default))
            self.bridge?.viewController?.present(alert, animated: true)
        }
        call.resolve()
    }

    // MARK: - Widget Info

    @objc func getWidgetInfo(_ call: CAPPluginCall) {
        let supported: Bool
        if #available(iOS 14.0, *) {
            supported = true
        } else {
            supported = false
        }

        call.resolve([
            "supported": supported,
            "maxWidgets": 10
        ])
    }
}
