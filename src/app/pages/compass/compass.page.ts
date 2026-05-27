/** Main compass page - orchestrates all compass UI and interactions */
import { Component, inject, OnInit, OnDestroy, computed } from '@angular/core';
import { CommonModule } from '@angular/common';
import {
  IonContent, IonHeader, IonToolbar, IonTitle,
  IonButton, IonIcon, IonFab, IonFabButton
} from '@ionic/angular/standalone';
import { CompassDialComponent } from '../../components/compass-dial/compass-dial.component';
import { CompassInfoComponent } from '../../components/compass-info/compass-info.component';
import { ErrorOverlayComponent } from '../../components/error-overlay/error-overlay.component';
import { CompassService } from '../../services/compass.service';
import { PermissionService } from '../../services/permission.service';
import { WidgetService } from '../../services/widget.service';
import { StateService } from '../../services/state.service';
import { WidgetSize } from '../../models/compass.models';
import { addIcons } from 'ionicons';
import {
  refreshOutline, navigateOutline, gridOutline,
  locationOutline, settingsOutline
} from 'ionicons/icons';

@Component({
  selector: 'app-compass',
  standalone: true,
  imports: [
    CommonModule,
    IonContent, IonHeader, IonToolbar, IonTitle,
    IonButton, IonIcon, IonFab, IonFabButton,
    CompassDialComponent,
    CompassInfoComponent,
    ErrorOverlayComponent
  ],
  template: `
    <ion-header class="ion-no-border">
      <ion-toolbar>
        <ion-title>Compass</ion-title>
        <ion-button slot="end" fill="clear" size="small" (click)="toggleTrueNorth()">
          <ion-icon [name]="isTrueNorth() ? 'location' : 'location-outline'" slot="icon-only"></ion-icon>
        </ion-button>
      </ion-toolbar>
    </ion-header>

    <ion-content [fullscreen]="true" class="compass-content">
      <div class="compass-wrapper">
        <!-- Error overlay -->
        <app-error-overlay
          (retry)="refresh()"
          (openSettings)="openSettings()">
        </app-error-overlay>

        <!-- Main compass dial -->
        <div class="compass-area">
          <app-compass-dial></app-compass-dial>
        </div>

        <!-- Info panel -->
        <app-compass-info></app-compass-info>

        <!-- Action buttons -->
        <div class="actions-row">
          <ion-button fill="clear" class="action-btn" (click)="refresh()">
            <ion-icon name="refresh-outline" slot="start"></ion-icon>
            Refresh
          </ion-button>
          <ion-button fill="clear" class="action-btn" (click)="addWidget()">
            <ion-icon name="grid-outline" slot="start"></ion-icon>
            Add Widget
          </ion-button>
        </div>

        <!-- Widget status -->
        @if (widgetActive) {
          <div class="widget-status">
            <span class="widget-dot"></span>
            <span>Widget active</span>
          </div>
        }
      </div>

      <!-- Refresh FAB -->
      <ion-fab vertical="bottom" horizontal="end" slot="fixed">
        <ion-fab-button size="small" (click)="refresh()">
          <ion-icon name="refresh-outline"></ion-icon>
        </ion-fab-button>
      </ion-fab>
    </ion-content>
  `,
  styles: [`
    ion-toolbar {
      --background: transparent;
      --border-width: 0;
    }

    ion-title {
      font-weight: 600;
      font-size: 18px;
      letter-spacing: 0.5px;
    }

    .compass-content {
      --background: #0a0a0f;
    }

    .compass-wrapper {
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      min-height: 100%;
      padding: 16px;
      position: relative;
    }

    .compass-area {
      flex: 1;
      display: flex;
      align-items: center;
      justify-content: center;
      width: 100%;
      max-height: 400px;
      padding: 20px 0;
    }

    .actions-row {
      display: flex;
      gap: 8px;
      margin-top: 16px;
    }

    .action-btn {
      --color: rgba(255, 255, 255, 0.7);
      font-size: 13px;
      --border-radius: 10px;
    }

    .action-btn ion-icon {
      font-size: 16px;
    }

    .widget-status {
      display: flex;
      align-items: center;
      gap: 6px;
      margin-top: 12px;
      font-size: 11px;
      color: rgba(76, 217, 100, 0.8);
    }

    .widget-dot {
      width: 6px;
      height: 6px;
      border-radius: 50%;
      background: #4cd964;
      animation: pulse 2s ease-in-out infinite;
    }

    @keyframes pulse {
      0%, 100% { opacity: 0.6; }
      50% { opacity: 1; }
    }

    ion-fab-button {
      --background: rgba(100, 200, 255, 0.15);
      --color: rgba(100, 200, 255, 0.9);
      --border-radius: 14px;
    }
  `]
})
export class CompassPage implements OnInit, OnDestroy {
  private readonly compass = inject(CompassService);
  private readonly permissions = inject(PermissionService);
  private readonly widgets = inject(WidgetService);
  private readonly state = inject(StateService);

  readonly isTrueNorth = this.state.isTrueNorthMode;
  widgetActive = false;

  constructor() {
    addIcons({ refreshOutline, navigateOutline, gridOutline, locationOutline, settingsOutline });
  }

  async ngOnInit(): Promise<void> {
    await this.compass.initialize();
    const widgetInfo = await this.widgets.isWidgetActive();
    this.widgetActive = widgetInfo.active;
  }

  async ngOnDestroy(): Promise<void> {
    await this.compass.destroy();
  }

  async refresh(): Promise<void> {
    await this.compass.refresh();
    const widgetInfo = await this.widgets.isWidgetActive();
    this.widgetActive = widgetInfo.active;
  }

  toggleTrueNorth(): void {
    this.compass.toggleTrueNorth();
  }

  async addWidget(): Promise<void> {
    const success = await this.widgets.requestPinWidget(WidgetSize.MEDIUM);
    if (success) {
      this.widgetActive = true;
    }
  }

  async openSettings(): Promise<void> {
    await this.permissions.openSettings();
  }
}
