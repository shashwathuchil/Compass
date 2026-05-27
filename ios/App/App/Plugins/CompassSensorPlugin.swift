import Foundation
import Capacitor
import CoreMotion
import CoreLocation

/**
 * Custom Capacitor plugin for compass sensor access on iOS.
 * Uses CoreMotion and CoreLocation for magnetometer, accelerometer, gyroscope, and heading.
 */
@objc(CompassSensorPlugin)
public class CompassSensorPlugin: CAPPlugin, CAPBridgedPlugin, CLLocationManagerDelegate {

    public let identifier = "CompassSensorPlugin"
    public let jsName = "CompassSensor"
    public let pluginMethods: [CAPPluginMethod] = [
        CAPPluginMethod(name: "startMagnetometer", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "stopMagnetometer", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "startAccelerometer", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "stopAccelerometer", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "startGyroscope", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "stopGyroscope", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "startOrientation", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "stopOrientation", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "getHeading", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "checkSensorAvailability", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "getSensorAccuracy", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "enableBackgroundUpdates", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "disableBackgroundUpdates", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "triggerCalibration", returnType: CAPPluginReturnPromise)
    ]

    private let motionManager = CMMotionManager()
    private var locationManager: CLLocationManager?
    private var updateInterval: TimeInterval = 0.05 // 20Hz default
    private var lastHeading: CLHeading?
    private var currentAccuracy: Int = 0
    private var useTrueNorth = false

    override public func load() {
        locationManager = CLLocationManager()
        locationManager?.delegate = self
    }

    // MARK: - Magnetometer

    @objc func startMagnetometer(_ call: CAPPluginCall) {
        guard motionManager.isMagnetometerAvailable else {
            call.reject("Magnetometer not available")
            return
        }

        let interval = Double(call.getInt("interval") ?? 50) / 1000.0
        motionManager.magnetometerUpdateInterval = interval

        motionManager.startMagnetometerUpdates(to: .main) { [weak self] data, error in
            guard let data = data, error == nil else { return }
            let result: [String: Any] = [
                "x": data.magneticField.x,
                "y": data.magneticField.y,
                "z": data.magneticField.z,
                "timestamp": Date().timeIntervalSince1970 * 1000
            ]
            self?.notifyListeners("magnetometerUpdate", data: result)
        }

        call.resolve()
    }

    @objc func stopMagnetometer(_ call: CAPPluginCall) {
        motionManager.stopMagnetometerUpdates()
        call.resolve()
    }

    // MARK: - Accelerometer

    @objc func startAccelerometer(_ call: CAPPluginCall) {
        guard motionManager.isAccelerometerAvailable else {
            call.reject("Accelerometer not available")
            return
        }

        let interval = Double(call.getInt("interval") ?? 50) / 1000.0
        motionManager.accelerometerUpdateInterval = interval

        motionManager.startAccelerometerUpdates(to: .main) { [weak self] data, error in
            guard let data = data, error == nil else { return }
            let result: [String: Any] = [
                "x": data.acceleration.x,
                "y": data.acceleration.y,
                "z": data.acceleration.z,
                "timestamp": Date().timeIntervalSince1970 * 1000
            ]
            self?.notifyListeners("accelerometerUpdate", data: result)
        }

        call.resolve()
    }

    @objc func stopAccelerometer(_ call: CAPPluginCall) {
        motionManager.stopAccelerometerUpdates()
        call.resolve()
    }

    // MARK: - Gyroscope

    @objc func startGyroscope(_ call: CAPPluginCall) {
        guard motionManager.isGyroAvailable else {
            call.reject("Gyroscope not available")
            return
        }

        let interval = Double(call.getInt("interval") ?? 50) / 1000.0
        motionManager.gyroUpdateInterval = interval

        motionManager.startGyroUpdates(to: .main) { [weak self] data, error in
            guard let data = data, error == nil else { return }
            let result: [String: Any] = [
                "x": data.rotationRate.x,
                "y": data.rotationRate.y,
                "z": data.rotationRate.z,
                "timestamp": Date().timeIntervalSince1970 * 1000
            ]
            self?.notifyListeners("gyroscopeUpdate", data: result)
        }

        call.resolve()
    }

    @objc func stopGyroscope(_ call: CAPPluginCall) {
        motionManager.stopGyroUpdates()
        call.resolve()
    }

    // MARK: - Orientation (Composite heading)

    @objc func startOrientation(_ call: CAPPluginCall) {
        useTrueNorth = call.getBool("useTrueNorth") ?? false

        // Use CoreLocation for heading
        if CLLocationManager.headingAvailable() {
            locationManager?.startUpdatingHeading()
        }

        // Also start device motion for orientation angles
        let interval = Double(call.getInt("interval") ?? 50) / 1000.0
        motionManager.deviceMotionUpdateInterval = interval

        if motionManager.isDeviceMotionAvailable {
            let frame: CMAttitudeReferenceFrame = useTrueNorth ?
                .xTrueNorthZVertical : .xMagneticNorthZVertical

            motionManager.startDeviceMotionUpdates(using: frame, to: .main) { [weak self] motion, error in
                guard let motion = motion, error == nil else { return }
                let attitude = motion.attitude
                let result: [String: Any] = [
                    "alpha": attitude.yaw * 180.0 / .pi,
                    "beta": attitude.pitch * 180.0 / .pi,
                    "gamma": attitude.roll * 180.0 / .pi,
                    "timestamp": Date().timeIntervalSince1970 * 1000
                ]
                self?.notifyListeners("orientationUpdate", data: result)
            }
        }

        call.resolve()
    }

    @objc func stopOrientation(_ call: CAPPluginCall) {
        locationManager?.stopUpdatingHeading()
        motionManager.stopDeviceMotionUpdates()
        call.resolve()
    }

    // MARK: - Heading

    @objc func getHeading(_ call: CAPPluginCall) {
        guard let heading = lastHeading else {
            call.resolve([
                "magneticHeading": 0,
                "trueHeading": 0,
                "accuracy": 0,
                "timestamp": Date().timeIntervalSince1970 * 1000
            ])
            return
        }

        call.resolve([
            "magneticHeading": heading.magneticHeading,
            "trueHeading": heading.trueHeading >= 0 ? heading.trueHeading : heading.magneticHeading,
            "accuracy": heading.headingAccuracy,
            "timestamp": Date().timeIntervalSince1970 * 1000
        ])
    }

    // MARK: - Sensor Availability

    @objc func checkSensorAvailability(_ call: CAPPluginCall) {
        call.resolve([
            "magnetometer": motionManager.isMagnetometerAvailable,
            "accelerometer": motionManager.isAccelerometerAvailable,
            "gyroscope": motionManager.isGyroAvailable
        ])
    }

    @objc func getSensorAccuracy(_ call: CAPPluginCall) {
        call.resolve(["accuracy": currentAccuracy])
    }

    @objc func enableBackgroundUpdates(_ call: CAPPluginCall) {
        locationManager?.allowsBackgroundLocationUpdates = true
        call.resolve()
    }

    @objc func disableBackgroundUpdates(_ call: CAPPluginCall) {
        locationManager?.allowsBackgroundLocationUpdates = false
        call.resolve()
    }

    @objc func triggerCalibration(_ call: CAPPluginCall) {
        notifyListeners("calibrationRequired", data: [:])
        call.resolve()
    }

    // MARK: - CLLocationManagerDelegate

    public func locationManager(_ manager: CLLocationManager, didUpdateHeading newHeading: CLHeading) {
        lastHeading = newHeading

        // Map iOS accuracy to 0-3 scale
        let accuracy: Int
        if newHeading.headingAccuracy < 0 {
            accuracy = 0 // Unreliable
        } else if newHeading.headingAccuracy > 25 {
            accuracy = 1 // Low
        } else if newHeading.headingAccuracy > 10 {
            accuracy = 2 // Medium
        } else {
            accuracy = 3 // High
        }

        if accuracy != currentAccuracy {
            currentAccuracy = accuracy
            notifyListeners("accuracyChanged", data: ["accuracy": accuracy])
        }

        let headingData: [String: Any] = [
            "magneticHeading": newHeading.magneticHeading,
            "trueHeading": newHeading.trueHeading >= 0 ? newHeading.trueHeading : newHeading.magneticHeading,
            "accuracy": accuracy,
            "timestamp": Date().timeIntervalSince1970 * 1000
        ]
        notifyListeners("headingUpdate", data: headingData)
    }

    public func locationManagerShouldDisplayHeadingCalibration(_ manager: CLLocationManager) -> Bool {
        notifyListeners("calibrationRequired", data: [:])
        return true
    }

    deinit {
        motionManager.stopMagnetometerUpdates()
        motionManager.stopAccelerometerUpdates()
        motionManager.stopGyroUpdates()
        motionManager.stopDeviceMotionUpdates()
        locationManager?.stopUpdatingHeading()
    }
}
