/** Error overlay component - displays recoverable error states with actions */
import { Component, inject, output } from '@angular/core';
import { CommonModule } from '@angular/common';
import { IonButton, IonIcon } from '@ionic/angular/standalone';
import { StateService } from '../../services/state.service';
import { CompassErrorCode } from '../../models/compass.models';
import { addIcons } from 'ionicons';
import { alertCircleOutline, refreshOutline, settingsOutline } from 'ionicons/icons';

@Component({
  selector: 'app-error-overlay',
  standalone: true,
  imports: [CommonModule, IonButton, IonIcon],
  template: `
    @if (error()) {
      <div class="error-overlay" [class.critical]="!error()!.recoverable">
        <div class="error-card">
          <ion-icon name="alert-circle-outline" class="error-icon"></ion-icon>
          <h3 class="error-title">{{ errorTitle() }}</h3>
          <p class="error-message">{{ error()!.message }}</p>
          <div class="error-actions">
            @if (error()!.recoverable) {
              <ion-button fill="outline" size="small" (click)="retry.emit()">
                <ion-icon name="refresh-outline" slot="start"></ion-icon>
                Retry
              </ion-button>
            }
            @if (error()!.code === permissionDenied) {
              <ion-button fill="outline" size="small" (click)="openSettings.emit()">
                <ion-icon name="settings-outline" slot="start"></ion-icon>
                Settings
              </ion-button>
            }
          </div>
        </div>
      </div>
    }
  `,
  styles: [`
    .error-overlay {
      position: absolute;
      inset: 0;
      display: flex;
      align-items: center;
      justify-content: center;
      background: rgba(0, 0, 0, 0.7);
      backdrop-filter: blur(8px);
      z-index: 100;
      animation: fadeIn 0.2s ease;
    }

    @keyframes fadeIn {
      from { opacity: 0; }
      to { opacity: 1; }
    }

    .error-card {
      display: flex;
      flex-direction: column;
      align-items: center;
      padding: 32px 24px;
      border-radius: 16px;
      background: rgba(255, 255, 255, 0.05);
      border: 1px solid rgba(255, 59, 48, 0.3);
      max-width: 280px;
      text-align: center;
    }

    .critical .error-card {
      border-color: rgba(255, 59, 48, 0.6);
    }

    .error-icon {
      font-size: 48px;
      color: #ff3b30;
      margin-bottom: 16px;
    }

    .error-title {
      margin: 0 0 8px;
      font-size: 18px;
      font-weight: 600;
      color: #ffffff;
    }

    .error-message {
      margin: 0 0 20px;
      font-size: 14px;
      color: rgba(255, 255, 255, 0.6);
      line-height: 1.4;
    }

    .error-actions {
      display: flex;
      gap: 8px;
    }

    ion-button {
      --border-color: rgba(255, 255, 255, 0.3);
      --color: rgba(255, 255, 255, 0.9);
      --border-radius: 8px;
    }
  `]
})
export class ErrorOverlayComponent {
  private readonly state = inject(StateService);

  readonly error = this.state.error;
  readonly permissionDenied = CompassErrorCode.PERMISSION_DENIED;

  readonly retry = output<void>();
  readonly openSettings = output<void>();

  readonly errorTitle = () => {
    const err = this.error();
    if (!err) return '';
    switch (err.code) {
      case CompassErrorCode.SENSOR_UNAVAILABLE: return 'Sensor Unavailable';
      case CompassErrorCode.PERMISSION_DENIED: return 'Permission Required';
      case CompassErrorCode.SENSOR_TIMEOUT: return 'Sensor Timeout';
      case CompassErrorCode.CALIBRATION_REQUIRED: return 'Calibration Needed';
      default: return 'Error';
    }
  };

  constructor() {
    addIcons({ alertCircleOutline, refreshOutline, settingsOutline });
  }
}
