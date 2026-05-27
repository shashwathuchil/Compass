/** Core compass data models and interfaces */

export interface CompassHeading {
  magneticHeading: number;
  trueHeading: number;
  accuracy: number;
  timestamp: number;
}

export interface SensorData {
  x: number;
  y: number;
  z: number;
  timestamp: number;
}

export interface OrientationData {
  alpha: number; // Z-axis rotation (0-360)
  beta: number;  // X-axis rotation (-180 to 180)
  gamma: number; // Y-axis rotation (-90 to 90)
  timestamp: number;
}

export interface CalibrationState {
  isCalibrated: boolean;
  accuracy: SensorAccuracy;
  message: string;
}

export enum SensorAccuracy {
  UNRELIABLE = 0,
  LOW = 1,
  MEDIUM = 2,
  HIGH = 3
}

export enum CardinalDirection {
  N = 'N',
  NE = 'NE',
  E = 'E',
  SE = 'SE',
  S = 'S',
  SW = 'SW',
  W = 'W',
  NW = 'NW'
}

export interface PermissionState {
  motionSensors: PermissionStatus;
  backgroundUpdates: PermissionStatus;
  notifications: PermissionStatus;
}

export enum PermissionStatus {
  GRANTED = 'granted',
  DENIED = 'denied',
  PROMPT = 'prompt',
  UNAVAILABLE = 'unavailable'
}

export interface WidgetData {
  heading: number;
  direction: CardinalDirection;
  lastUpdated: number;
  sensorAvailable: boolean;
  permissionsGranted: boolean;
}

export enum WidgetSize {
  SMALL = 'small',
  MEDIUM = 'medium',
  LARGE = 'large'
}

export interface WidgetState {
  exists: boolean;
  size: WidgetSize;
  lastSynced: number;
}

export interface SensorAvailability {
  magnetometer: boolean;
  accelerometer: boolean;
  gyroscope: boolean;
}

export interface CompassState {
  heading: CompassHeading | null;
  orientation: OrientationData | null;
  calibration: CalibrationState;
  sensorAvailability: SensorAvailability;
  isActive: boolean;
  isTrueNorthMode: boolean;
  error: CompassError | null;
}

export interface CompassError {
  code: CompassErrorCode;
  message: string;
  recoverable: boolean;
}

export enum CompassErrorCode {
  SENSOR_UNAVAILABLE = 'SENSOR_UNAVAILABLE',
  PERMISSION_DENIED = 'PERMISSION_DENIED',
  SENSOR_TIMEOUT = 'SENSOR_TIMEOUT',
  BACKGROUND_FAILURE = 'BACKGROUND_FAILURE',
  WIDGET_SYNC_FAILURE = 'WIDGET_SYNC_FAILURE',
  CALIBRATION_REQUIRED = 'CALIBRATION_REQUIRED',
  UNKNOWN = 'UNKNOWN'
}
