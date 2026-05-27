/** Centralized reactive state management using Angular Signals */
import { Injectable, signal, computed } from '@angular/core';
import {
  CompassState,
  CompassHeading,
  OrientationData,
  CalibrationState,
  SensorAvailability,
  SensorAccuracy,
  CompassError,
  CardinalDirection,
  PermissionState,
  PermissionStatus,
  WidgetData
} from '../models/compass.models';

@Injectable({ providedIn: 'root' })
export class StateService {
  /** Compass heading signal */
  readonly heading = signal<CompassHeading | null>(null);

  /** Orientation data signal */
  readonly orientation = signal<OrientationData | null>(null);

  /** Calibration state signal */
  readonly calibration = signal<CalibrationState>({
    isCalibrated: false,
    accuracy: SensorAccuracy.UNRELIABLE,
    message: 'Awaiting sensor data'
  });

  /** Sensor availability signal */
  readonly sensorAvailability = signal<SensorAvailability>({
    magnetometer: false,
    accelerometer: false,
    gyroscope: false
  });

  /** Whether compass is actively tracking */
  readonly isActive = signal(false);

  /** True north mode toggle */
  readonly isTrueNorthMode = signal(false);

  /** Current error state */
  readonly error = signal<CompassError | null>(null);

  /** Permission state */
  readonly permissions = signal<PermissionState>({
    motionSensors: PermissionStatus.PROMPT,
    backgroundUpdates: PermissionStatus.PROMPT,
    notifications: PermissionStatus.PROMPT
  });

  /** Whether onboarding has been completed */
  readonly onboardingComplete = signal(false);

  /** App is in foreground */
  readonly isInForeground = signal(true);

  /** Computed: current magnetic heading in degrees */
  readonly currentDegrees = computed(() => {
    const h = this.heading();
    if (!h) return 0;
    return this.isTrueNorthMode() ? h.trueHeading : h.magneticHeading;
  });

  /** Computed: cardinal direction from heading */
  readonly cardinalDirection = computed<CardinalDirection>(() => {
    const degrees = this.currentDegrees();
    return this.degreesToCardinal(degrees);
  });

  /** Computed: all permissions granted */
  readonly allPermissionsGranted = computed(() => {
    const p = this.permissions();
    return p.motionSensors === PermissionStatus.GRANTED;
  });

  /** Computed: has any sensor available */
  readonly hasSensors = computed(() => {
    const s = this.sensorAvailability();
    return s.magnetometer || s.accelerometer;
  });

  /** Computed: widget sync data */
  readonly widgetData = computed<WidgetData>(() => {
    const h = this.heading();
    return {
      heading: h?.magneticHeading ?? 0,
      direction: this.cardinalDirection(),
      lastUpdated: h?.timestamp ?? Date.now(),
      sensorAvailable: this.hasSensors(),
      permissionsGranted: this.allPermissionsGranted()
    };
  });

  /** Computed: full compass state snapshot */
  readonly compassState = computed<CompassState>(() => ({
    heading: this.heading(),
    orientation: this.orientation(),
    calibration: this.calibration(),
    sensorAvailability: this.sensorAvailability(),
    isActive: this.isActive(),
    isTrueNorthMode: this.isTrueNorthMode(),
    error: this.error()
  }));

  /** Convert degrees to cardinal direction */
  private degreesToCardinal(degrees: number): CardinalDirection {
    const normalized = ((degrees % 360) + 360) % 360;
    if (normalized >= 337.5 || normalized < 22.5) return CardinalDirection.N;
    if (normalized >= 22.5 && normalized < 67.5) return CardinalDirection.NE;
    if (normalized >= 67.5 && normalized < 112.5) return CardinalDirection.E;
    if (normalized >= 112.5 && normalized < 157.5) return CardinalDirection.SE;
    if (normalized >= 157.5 && normalized < 202.5) return CardinalDirection.S;
    if (normalized >= 202.5 && normalized < 247.5) return CardinalDirection.SW;
    if (normalized >= 247.5 && normalized < 292.5) return CardinalDirection.W;
    return CardinalDirection.NW;
  }

  /** Reset all state */
  reset(): void {
    this.heading.set(null);
    this.orientation.set(null);
    this.isActive.set(false);
    this.error.set(null);
    this.calibration.set({
      isCalibrated: false,
      accuracy: SensorAccuracy.UNRELIABLE,
      message: 'Awaiting sensor data'
    });
  }
}
