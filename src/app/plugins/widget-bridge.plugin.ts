/** Custom Capacitor plugin bridge for widget management */
import { registerPlugin } from '@capacitor/core';
import type { PluginListenerHandle } from '@capacitor/core';
import type { WidgetData, WidgetSize } from '../models/compass.models';

export interface WidgetBridgePlugin {
  /** Sync compass data to all active widgets */
  syncWidgetData(data: WidgetData): Promise<void>;
  /** Request widget pin to home screen (Android) */
  requestWidgetPin(options: { size: WidgetSize }): Promise<{ success: boolean }>;
  /** Check if widget is already on home screen */
  isWidgetActive(): Promise<{ active: boolean; count: number }>;
  /** Force refresh all widgets */
  refreshAllWidgets(): Promise<void>;
  /** Update specific widget by ID */
  updateWidget(options: { widgetId: number; data: WidgetData }): Promise<void>;
  /** Show iOS widget guidance (iOS only) */
  showWidgetGuidance(): Promise<void>;
  /** Get widget configuration info */
  getWidgetInfo(): Promise<{ supported: boolean; maxWidgets: number }>;

  /** Event listeners */
  addListener(eventName: 'widgetRefreshRequested', listenerFunc: () => void): Promise<PluginListenerHandle>;
  addListener(eventName: 'widgetPinResult', listenerFunc: (data: { success: boolean }) => void): Promise<PluginListenerHandle>;
  addListener(eventName: 'widgetInteraction', listenerFunc: (data: { action: string }) => void): Promise<PluginListenerHandle>;

  removeAllListeners(): Promise<void>;
}

export const WidgetBridge = registerPlugin<WidgetBridgePlugin>('WidgetBridge');
