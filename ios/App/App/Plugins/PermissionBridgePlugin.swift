import Foundation
import Capacitor
import CoreMotion
import UserNotifications
import UIKit

/**
 * Custom Capacitor plugin for permission management on iOS.
 * Handles motion, notification, and background permissions.
 */
@objc(PermissionBridgePlugin)
public class PermissionBridgePlugin: CAPPlugin, CAPBridgedPlugin {

    public let identifier = "PermissionBridgePlugin"
    public let jsName = "PermissionBridge"
    public let pluginMethods: [CAPPluginMethod] = [
        CAPPluginMethod(name: "checkPermissions", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "requestMotionPermission", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "requestBackgroundPermission", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "requestNotificationPermission", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "openAppSettings", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "shouldShowRationale", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "isFirstLaunch", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "markFirstLaunchComplete", returnType: CAPPluginReturnPromise)
    ]

    private let motionManager = CMMotionActivityManager()
    private let FIRST_LAUNCH_KEY = "compass_first_launch_complete"

    // MARK: - Check Permissions

    @objc func checkPermissions(_ call: CAPPluginCall) {
        let motionStatus = getMotionPermissionStatus()
        let notificationStatus = getNotificationPermissionStatus()

        call.resolve([
            "motionSensors": motionStatus,
            "backgroundUpdates": "granted", // iOS handles this via capabilities
            "notifications": notificationStatus
        ])
    }

    // MARK: - Request Motion Permission

    @objc func requestMotionPermission(_ call: CAPPluginCall) {
        // iOS CoreMotion doesn't require explicit permission for magnetometer/accelerometer/gyroscope
        // Only CMMotionActivityManager requires permission
        if CMMotionActivityManager.isActivityAvailable() {
            motionManager.queryActivityStarting(from: Date(), to: Date(), to: .main) { [weak self] _, error in
                let status: String
                if let error = error as NSError?, error.code == Int(CMErrorMotionActivityNotAuthorized.rawValue) {
                    status = "denied"
                } else {
                    status = "granted"
                }
                call.resolve(["status": status])
                self?.emitPermissionChanged()
            }
        } else {
            // Sensors are always available without permission on iOS
            call.resolve(["status": "granted"])
        }
    }

    // MARK: - Request Background Permission

    @objc func requestBackgroundPermission(_ call: CAPPluginCall) {
        // Background modes are configured in Info.plist, no runtime permission needed
        call.resolve(["status": "granted"])
    }

    // MARK: - Request Notification Permission

    @objc func requestNotificationPermission(_ call: CAPPluginCall) {
        UNUserNotificationCenter.current().requestAuthorization(options: [.alert, .badge, .sound]) { [weak self] granted, _ in
            DispatchQueue.main.async {
                let status = granted ? "granted" : "denied"
                call.resolve(["status": status])
                self?.emitPermissionChanged()
            }
        }
    }

    // MARK: - Open App Settings

    @objc func openAppSettings(_ call: CAPPluginCall) {
        DispatchQueue.main.async {
            if let settingsUrl = URL(string: UIApplication.openSettingsURLString) {
                UIApplication.shared.open(settingsUrl)
            }
        }
        call.resolve()
    }

    // MARK: - Show Rationale (iOS doesn't have this concept)

    @objc func shouldShowRationale(_ call: CAPPluginCall) {
        call.resolve(["shouldShow": false])
    }

    // MARK: - First Launch

    @objc func isFirstLaunch(_ call: CAPPluginCall) {
        let isComplete = UserDefaults.standard.bool(forKey: FIRST_LAUNCH_KEY)
        call.resolve(["isFirst": !isComplete])
    }

    @objc func markFirstLaunchComplete(_ call: CAPPluginCall) {
        UserDefaults.standard.set(true, forKey: FIRST_LAUNCH_KEY)
        call.resolve()
    }

    // MARK: - Private Helpers

    private func getMotionPermissionStatus() -> String {
        // CoreMotion sensors (magnetometer, accelerometer, gyro) don't require permission
        return "granted"
    }

    private func getNotificationPermissionStatus() -> String {
        var status = "prompt"
        let semaphore = DispatchSemaphore(value: 0)

        UNUserNotificationCenter.current().getNotificationSettings { settings in
            switch settings.authorizationStatus {
            case .authorized, .provisional:
                status = "granted"
            case .denied:
                status = "denied"
            case .notDetermined:
                status = "prompt"
            @unknown default:
                status = "prompt"
            }
            semaphore.signal()
        }

        _ = semaphore.wait(timeout: .now() + 1.0)
        return status
    }

    private func emitPermissionChanged() {
        let motionStatus = getMotionPermissionStatus()
        let notificationStatus = getNotificationPermissionStatus()

        notifyListeners("permissionStateChanged", data: [
            "motionSensors": motionStatus,
            "backgroundUpdates": "granted",
            "notifications": notificationStatus
        ])
    }
}
