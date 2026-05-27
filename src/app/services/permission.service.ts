/** Permission management service - handles all native permission flows */
import { Injectable, inject } from '@angular/core';
import { PermissionBridge } from '../plugins/permission-bridge.plugin';
import { StateService } from './state.service';
import { PermissionState, PermissionStatus } from '../models/compass.models';
import type { PluginListenerHandle } from '@capacitor/core';

@Injectable({ providedIn: 'root' })
export class PermissionService {
  private readonly state = inject(StateService);
  private permissionListener: PluginListenerHandle | null = null;

  /** Initialize permission monitoring */
  async initialize(): Promise<void> {
    await this.checkAllPermissions();
    this.permissionListener = await PermissionBridge.addListener(
      'permissionStateChanged',
      (newState: PermissionState) => {
        this.state.permissions.set(newState);
      }
    );
  }

  /** Check all required permission states */
  async checkAllPermissions(): Promise<PermissionState> {
    try {
      const state = await PermissionBridge.checkPermissions();
      this.state.permissions.set(state);
      return state;
    } catch (error) {
      const fallback: PermissionState = {
        motionSensors: PermissionStatus.UNAVAILABLE,
        backgroundUpdates: PermissionStatus.UNAVAILABLE,
        notifications: PermissionStatus.UNAVAILABLE
      };
      this.state.permissions.set(fallback);
      return fallback;
    }
  }

  /** Request motion sensor permission */
  async requestMotionPermission(): Promise<boolean> {
    try {
      const result = await PermissionBridge.requestMotionPermission();
      await this.checkAllPermissions();
      return result.status === 'granted';
    } catch {
      return false;
    }
  }

  /** Request background update permission */
  async requestBackgroundPermission(): Promise<boolean> {
    try {
      const result = await PermissionBridge.requestBackgroundPermission();
      await this.checkAllPermissions();
      return result.status === 'granted';
    } catch {
      return false;
    }
  }

  /** Request notification permission */
  async requestNotificationPermission(): Promise<boolean> {
    try {
      const result = await PermissionBridge.requestNotificationPermission();
      await this.checkAllPermissions();
      return result.status === 'granted';
    } catch {
      return false;
    }
  }

  /** Open native app settings */
  async openSettings(): Promise<void> {
    await PermissionBridge.openAppSettings();
  }

  /** Check if first launch */
  async isFirstLaunch(): Promise<boolean> {
    try {
      const result = await PermissionBridge.isFirstLaunch();
      return result.isFirst;
    } catch {
      return true;
    }
  }

  /** Mark onboarding complete */
  async completeOnboarding(): Promise<void> {
    try {
      await PermissionBridge.markFirstLaunchComplete();
      this.state.onboardingComplete.set(true);
    } catch {
      this.state.onboardingComplete.set(true);
    }
  }

  /** Check if rationale should be shown */
  async shouldShowRationale(permission: string): Promise<boolean> {
    try {
      const result = await PermissionBridge.shouldShowRationale({ permission });
      return result.shouldShow;
    } catch {
      return false;
    }
  }

  /** Cleanup listeners */
  async destroy(): Promise<void> {
    if (this.permissionListener) {
      await this.permissionListener.remove();
      this.permissionListener = null;
    }
  }
}
