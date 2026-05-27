/** High-level compass orchestration service - coordinates sensors, permissions, widgets */
import { Injectable, inject } from '@angular/core';
import { StateService } from './state.service';
import { SensorService } from './sensor.service';
import { PermissionService } from './permission.service';
import { WidgetService } from './widget.service';
import { PermissionStatus, CompassErrorCode } from '../models/compass.models';
import { App } from '@capacitor/app';
import { Haptics, ImpactStyle } from '@capacitor/haptics';

@Injectable({ providedIn: 'root' })
export class CompassService {
  private readonly state = inject(StateService);
  private readonly sensors = inject(SensorService);
  private readonly permissions = inject(PermissionService);
  private readonly widgets = inject(WidgetService);

  private lastHapticDirection = '';
  private appStateListener: any = null;

  /** Full application initialization */
  async initialize(): Promise<void> {
    // Initialize permissions first
    await this.permissions.initialize();

    // Check if first launch
    const isFirst = await this.permissions.isFirstLaunch();
    this.state.onboardingComplete.set(!isFirst);

    // Initialize sensors (availability check)
    await this.sensors.initialize();

    // Initialize widget service
    await this.widgets.initialize();

    // Set up widget refresh callback
    this.widgets.onRefreshRequested = () => this.refresh();

    // Listen for app state changes
    this.appStateListener = await App.addListener('appStateChange', ({ isActive }) => {
      this.handleAppStateChange(isActive);
    });

    // Auto-start if permissions are granted
    if (this.state.allPermissionsGranted()) {
      await this.start();
    }
  }

  /** Start compass tracking */
  async start(): Promise<void> {
    const perms = this.state.permissions();
    if (perms.motionSensors !== PermissionStatus.GRANTED) {
      this.state.error.set({
        code: CompassErrorCode.PERMISSION_DENIED,
        message: 'Motion sensor permission required',
        recoverable: true
      });
      return;
    }

    await this.sensors.startSensors();
  }

  /** Stop compass tracking */
  async stop(): Promise<void> {
    await this.sensors.stopSensors();
  }

  /** Full refresh - reinitialize everything */
  async refresh(): Promise<void> {
    this.state.error.set(null);
    await this.permissions.checkAllPermissions();
    await this.sensors.restart();
    await this.widgets.syncData();
  }

  /** Toggle true north mode */
  toggleTrueNorth(): void {
    this.state.isTrueNorthMode.update(v => !v);
    // Restart sensors to apply new mode
    if (this.state.isActive()) {
      this.sensors.restart();
    }
  }

  /** Trigger haptic on cardinal direction change */
  async checkDirectionHaptic(): Promise<void> {
    const direction = this.state.cardinalDirection();
    if (direction !== this.lastHapticDirection) {
      this.lastHapticDirection = direction;
      try {
        await Haptics.impact({ style: ImpactStyle.Light });
      } catch {
        // Haptics may not be available
      }
    }
  }

  /** Handle app coming to foreground/background */
  private async handleAppStateChange(isActive: boolean): Promise<void> {
    this.state.isInForeground.set(isActive);
    if (isActive) {
      // Returning to foreground - restart at full frequency
      await this.sensors.setForegroundMode(true);
      await this.permissions.checkAllPermissions();
      await this.widgets.syncData();
    } else {
      // Going to background - reduce frequency
      await this.sensors.setForegroundMode(false);
    }
  }

  /** Cleanup all resources */
  async destroy(): Promise<void> {
    await this.sensors.destroy();
    await this.widgets.destroy();
    await this.permissions.destroy();
    if (this.appStateListener) {
      await this.appStateListener.remove();
    }
    this.state.reset();
  }
}
