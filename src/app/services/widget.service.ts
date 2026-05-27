/** Widget service - manages native home screen widget communication */
import { Injectable, inject, effect } from '@angular/core';
import { WidgetBridge } from '../plugins/widget-bridge.plugin';
import { StateService } from './state.service';
import { WidgetData, WidgetSize } from '../models/compass.models';
import type { PluginListenerHandle } from '@capacitor/core';

@Injectable({ providedIn: 'root' })
export class WidgetService {
  private readonly state = inject(StateService);
  private listeners: PluginListenerHandle[] = [];
  private syncInterval: ReturnType<typeof setInterval> | null = null;
  private lastSyncedData: string = '';

  /** Callback when widget requests refresh */
  onRefreshRequested: (() => void) | null = null;

  /** Initialize widget service and auto-sync */
  async initialize(): Promise<void> {
    await this.registerListeners();
    this.startAutoSync();
  }

  /** Sync current compass data to all widgets */
  async syncData(): Promise<void> {
    const data = this.state.widgetData();
    const serialized = JSON.stringify(data);

    // Skip if data hasn't changed
    if (serialized === this.lastSyncedData) return;

    try {
      await WidgetBridge.syncWidgetData(data);
      this.lastSyncedData = serialized;
    } catch {
      // Widget sync is non-critical, don't error the UI
    }
  }

  /** Request to pin widget to home screen */
  async requestPinWidget(size: WidgetSize): Promise<boolean> {
    try {
      const result = await WidgetBridge.requestWidgetPin({ size });
      return result.success;
    } catch {
      return false;
    }
  }

  /** Check if widget is currently active on home screen */
  async isWidgetActive(): Promise<{ active: boolean; count: number }> {
    try {
      return await WidgetBridge.isWidgetActive();
    } catch {
      return { active: false, count: 0 };
    }
  }

  /** Force refresh all widgets */
  async refreshAll(): Promise<void> {
    try {
      await WidgetBridge.refreshAllWidgets();
    } catch {
      // Non-critical
    }
  }

  /** Show iOS widget guidance */
  async showGuidance(): Promise<void> {
    try {
      await WidgetBridge.showWidgetGuidance();
    } catch {
      // Non-critical, iOS only
    }
  }

  /** Get widget support info */
  async getWidgetInfo(): Promise<{ supported: boolean; maxWidgets: number }> {
    try {
      return await WidgetBridge.getWidgetInfo();
    } catch {
      return { supported: false, maxWidgets: 0 };
    }
  }

  /** Start automatic periodic sync */
  private startAutoSync(): void {
    // Sync every 2 seconds when app is in foreground
    this.syncInterval = setInterval(() => {
      if (this.state.isInForeground() && this.state.isActive()) {
        this.syncData();
      }
    }, 2000);
  }

  /** Register native event listeners */
  private async registerListeners(): Promise<void> {
    const refreshListener = await WidgetBridge.addListener('widgetRefreshRequested', () => {
      if (this.onRefreshRequested) {
        this.onRefreshRequested();
      }
    });
    this.listeners.push(refreshListener);

    const interactionListener = await WidgetBridge.addListener('widgetInteraction', (data) => {
      if (data.action === 'open_app') {
        // App is already opening, just ensure sensors are active
        if (this.onRefreshRequested) {
          this.onRefreshRequested();
        }
      }
    });
    this.listeners.push(interactionListener);
  }

  /** Cleanup */
  async destroy(): Promise<void> {
    if (this.syncInterval) {
      clearInterval(this.syncInterval);
      this.syncInterval = null;
    }
    for (const listener of this.listeners) {
      await listener.remove();
    }
    this.listeners = [];
    await WidgetBridge.removeAllListeners();
  }
}
