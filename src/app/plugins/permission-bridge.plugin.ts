/** Custom Capacitor plugin bridge for permission management */
import { registerPlugin } from '@capacitor/core';
import type { PluginListenerHandle } from '@capacitor/core';
import type { PermissionState } from '../models/compass.models';

export interface PermissionBridgePlugin {
  /** Check all required permission states */
  checkPermissions(): Promise<PermissionState>;
  /** Request motion sensor permission */
  requestMotionPermission(): Promise<{ status: string }>;
  /** Request background update permission */
  requestBackgroundPermission(): Promise<{ status: string }>;
  /** Request notification permission */
  requestNotificationPermission(): Promise<{ status: string }>;
  /** Open app settings for manual permission grant */
  openAppSettings(): Promise<void>;
  /** Check if permission rationale should be shown (Android) */
  shouldShowRationale(options: { permission: string }): Promise<{ shouldShow: boolean }>;
  /** Check if this is first launch */
  isFirstLaunch(): Promise<{ isFirst: boolean }>;
  /** Mark first launch as complete */
  markFirstLaunchComplete(): Promise<void>;

  /** Event listeners */
  addListener(eventName: 'permissionStateChanged', listenerFunc: (state: PermissionState) => void): Promise<PluginListenerHandle>;

  removeAllListeners(): Promise<void>;
}

export const PermissionBridge = registerPlugin<PermissionBridgePlugin>('PermissionBridge');
