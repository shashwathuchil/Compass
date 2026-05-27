/** Custom Capacitor plugin bridge for compass sensor access */
import { registerPlugin } from '@capacitor/core';
import type { PluginListenerHandle } from '@capacitor/core';
import type { SensorData, CompassHeading, OrientationData, SensorAvailability } from '../models/compass.models';

export interface CompassSensorPlugin {
  /** Start magnetometer sensor updates */
  startMagnetometer(options?: { interval?: number }): Promise<void>;
  /** Stop magnetometer sensor updates */
  stopMagnetometer(): Promise<void>;
  /** Start accelerometer sensor updates */
  startAccelerometer(options?: { interval?: number }): Promise<void>;
  /** Stop accelerometer sensor updates */
  stopAccelerometer(): Promise<void>;
  /** Start gyroscope sensor updates */
  startGyroscope(options?: { interval?: number }): Promise<void>;
  /** Stop gyroscope sensor updates */
  stopGyroscope(): Promise<void>;
  /** Start device orientation composite updates */
  startOrientation(options?: { interval?: number; useTrueNorth?: boolean }): Promise<void>;
  /** Stop device orientation updates */
  stopOrientation(): Promise<void>;
  /** Get computed compass heading */
  getHeading(): Promise<CompassHeading>;
  /** Check which sensors are available on the device */
  checkSensorAvailability(): Promise<SensorAvailability>;
  /** Get current sensor accuracy level */
  getSensorAccuracy(): Promise<{ accuracy: number }>;
  /** Enable background sensor updates */
  enableBackgroundUpdates(): Promise<void>;
  /** Disable background sensor updates */
  disableBackgroundUpdates(): Promise<void>;
  /** Force recalibration */
  triggerCalibration(): Promise<void>;

  /** Event listeners */
  addListener(eventName: 'magnetometerUpdate', listenerFunc: (data: SensorData) => void): Promise<PluginListenerHandle>;
  addListener(eventName: 'accelerometerUpdate', listenerFunc: (data: SensorData) => void): Promise<PluginListenerHandle>;
  addListener(eventName: 'gyroscopeUpdate', listenerFunc: (data: SensorData) => void): Promise<PluginListenerHandle>;
  addListener(eventName: 'orientationUpdate', listenerFunc: (data: OrientationData) => void): Promise<PluginListenerHandle>;
  addListener(eventName: 'headingUpdate', listenerFunc: (data: CompassHeading) => void): Promise<PluginListenerHandle>;
  addListener(eventName: 'accuracyChanged', listenerFunc: (data: { accuracy: number }) => void): Promise<PluginListenerHandle>;
  addListener(eventName: 'calibrationRequired', listenerFunc: () => void): Promise<PluginListenerHandle>;

  removeAllListeners(): Promise<void>;
}

export const CompassSensor = registerPlugin<CompassSensorPlugin>('CompassSensor');
