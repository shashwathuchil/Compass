/** Sensor service - manages native sensor streams with lifecycle safety */
import { Injectable, inject, NgZone } from '@angular/core';
import { CompassSensor } from '../plugins/compass-sensor.plugin';
import { StateService } from './state.service';
import {
  SensorData,
  CompassHeading,
  OrientationData,
  SensorAccuracy,
  CompassError,
  CompassErrorCode
} from '../models/compass.models';
import type { PluginListenerHandle } from '@capacitor/core';

const DEFAULT_INTERVAL = 50; // 20Hz for smooth 60fps animation
const BACKGROUND_INTERVAL = 1000; // 1Hz in background for battery
const DEBOUNCE_THRESHOLD = 16; // ~60fps debounce

@Injectable({ providedIn: 'root' })
export class SensorService {
  private readonly state = inject(StateService);
  private readonly zone = inject(NgZone);

  private listeners: PluginListenerHandle[] = [];
  private lastUpdateTime = 0;
  private isRunning = false;

  /** Initialize sensor availability check */
  async initialize(): Promise<void> {
    try {
      const availability = await CompassSensor.checkSensorAvailability();
      this.state.sensorAvailability.set(availability);
    } catch (error) {
      this.state.sensorAvailability.set({
        magnetometer: false,
        accelerometer: false,
        gyroscope: false
      });
      this.setError(CompassErrorCode.SENSOR_UNAVAILABLE, 'Unable to detect sensors');
    }
  }

  /** Start all sensor streams */
  async startSensors(): Promise<void> {
    if (this.isRunning) return;

    try {
      this.state.error.set(null);
      const interval = this.state.isInForeground() ? DEFAULT_INTERVAL : BACKGROUND_INTERVAL;

      // Register listeners before starting sensors
      await this.registerListeners();

      // Start orientation (composite heading from magnetometer + accelerometer)
      await CompassSensor.startOrientation({
        interval,
        useTrueNorth: this.state.isTrueNorthMode()
      });

      // Start magnetometer for raw data
      await CompassSensor.startMagnetometer({ interval });

      // Start accelerometer for tilt compensation
      await CompassSensor.startAccelerometer({ interval });

      this.isRunning = true;
      this.state.isActive.set(true);
    } catch (error) {
      this.setError(CompassErrorCode.SENSOR_UNAVAILABLE, 'Failed to start sensors');
    }
  }

  /** Stop all sensor streams */
  async stopSensors(): Promise<void> {
    if (!this.isRunning) return;

    try {
      await CompassSensor.stopOrientation();
      await CompassSensor.stopMagnetometer();
      await CompassSensor.stopAccelerometer();
      await CompassSensor.stopGyroscope();
    } catch {
      // Ignore stop errors
    }

    this.isRunning = false;
    this.state.isActive.set(false);
  }

  /** Restart sensors - useful for refresh actions */
  async restart(): Promise<void> {
    await this.stopSensors();
    await this.removeListeners();
    // Short delay to let hardware settle
    await new Promise(resolve => setTimeout(resolve, 100));
    await this.startSensors();
  }

  /** Switch update frequency based on foreground/background state */
  async setForegroundMode(isForeground: boolean): Promise<void> {
    this.state.isInForeground.set(isForeground);
    if (this.isRunning) {
      await this.restart();
    }
  }

  /** Enable background sensor updates */
  async enableBackground(): Promise<void> {
    try {
      await CompassSensor.enableBackgroundUpdates();
    } catch {
      this.setError(CompassErrorCode.BACKGROUND_FAILURE, 'Background updates unavailable');
    }
  }

  /** Disable background sensor updates */
  async disableBackground(): Promise<void> {
    try {
      await CompassSensor.disableBackgroundUpdates();
    } catch {
      // Non-critical
    }
  }

  /** Trigger sensor calibration */
  async calibrate(): Promise<void> {
    try {
      await CompassSensor.triggerCalibration();
    } catch {
      this.setError(CompassErrorCode.CALIBRATION_REQUIRED, 'Calibration failed');
    }
  }

  /** Register native event listeners */
  private async registerListeners(): Promise<void> {
    const headingListener = await CompassSensor.addListener('headingUpdate', (data: CompassHeading) => {
      this.zone.run(() => this.onHeadingUpdate(data));
    });
    this.listeners.push(headingListener);

    const orientationListener = await CompassSensor.addListener('orientationUpdate', (data: OrientationData) => {
      this.zone.run(() => this.onOrientationUpdate(data));
    });
    this.listeners.push(orientationListener);

    const accuracyListener = await CompassSensor.addListener('accuracyChanged', (data: { accuracy: number }) => {
      this.zone.run(() => this.onAccuracyChanged(data.accuracy));
    });
    this.listeners.push(accuracyListener);

    const calibrationListener = await CompassSensor.addListener('calibrationRequired', () => {
      this.zone.run(() => {
        this.state.calibration.update(c => ({
          ...c,
          isCalibrated: false,
          message: 'Calibration required - move device in figure-8 pattern'
        }));
      });
    });
    this.listeners.push(calibrationListener);
  }

  /** Handle heading update with debouncing */
  private onHeadingUpdate(data: CompassHeading): void {
    const now = Date.now();
    if (now - this.lastUpdateTime < DEBOUNCE_THRESHOLD) return;
    this.lastUpdateTime = now;
    this.state.heading.set(data);
  }

  /** Handle orientation update */
  private onOrientationUpdate(data: OrientationData): void {
    this.state.orientation.set(data);
  }

  /** Handle accuracy change */
  private onAccuracyChanged(accuracy: number): void {
    const accuracyEnum = accuracy as SensorAccuracy;
    const messages: Record<SensorAccuracy, string> = {
      [SensorAccuracy.UNRELIABLE]: 'Sensor unreliable - calibration needed',
      [SensorAccuracy.LOW]: 'Low accuracy - try calibrating',
      [SensorAccuracy.MEDIUM]: 'Medium accuracy',
      [SensorAccuracy.HIGH]: 'High accuracy'
    };
    this.state.calibration.set({
      isCalibrated: accuracy >= SensorAccuracy.MEDIUM,
      accuracy: accuracyEnum,
      message: messages[accuracyEnum] || 'Unknown accuracy'
    });
  }

  /** Remove all listeners */
  private async removeListeners(): Promise<void> {
    for (const listener of this.listeners) {
      await listener.remove();
    }
    this.listeners = [];
  }

  /** Set error state */
  private setError(code: CompassErrorCode, message: string): void {
    const error: CompassError = {
      code,
      message,
      recoverable: code !== CompassErrorCode.SENSOR_UNAVAILABLE
    };
    this.state.error.set(error);
  }

  /** Full cleanup */
  async destroy(): Promise<void> {
    await this.stopSensors();
    await this.removeListeners();
    await CompassSensor.removeAllListeners();
  }
}
