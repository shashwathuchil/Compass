/** Compass info panel - displays calibration, accuracy, mode info */
import { Component, inject, computed } from '@angular/core';
import { CommonModule } from '@angular/common';
import { IonIcon, IonChip } from '@ionic/angular/standalone';
import { StateService } from '../../services/state.service';
import { SensorAccuracy } from '../../models/compass.models';
import { addIcons } from 'ionicons';
import { navigateOutline, speedometerOutline, locationOutline, refreshOutline } from 'ionicons/icons';

@Component({
  selector: 'app-compass-info',
  standalone: true,
  imports: [CommonModule, IonIcon, IonChip],
  template: `
    <div class="info-panel">
      <!-- Accuracy indicator -->
      <div class="info-row">
        <ion-chip [class]="accuracyClass()" class="info-chip">
          <ion-icon name="speedometer-outline"></ion-icon>
          <span>{{ accuracyLabel() }}</span>
        </ion-chip>

        <!-- Mode indicator -->
        <ion-chip class="info-chip mode-chip" [class.active]="isTrueNorth()">
          <ion-icon name="location-outline"></ion-icon>
          <span>{{ isTrueNorth() ? 'True North' : 'Magnetic' }}</span>
        </ion-chip>
      </div>

      <!-- Calibration message -->
      @if (!isCalibrated()) {
        <div class="calibration-banner">
          <ion-icon name="refresh-outline" class="spin-icon"></ion-icon>
          <span>{{ calibrationMessage() }}</span>
        </div>
      }

      <!-- Sensor status -->
      <div class="sensor-status">
        <span class="status-dot" [class.available]="hasMagnetometer()"></span>
        <span class="status-label">MAG</span>
        <span class="status-dot" [class.available]="hasAccelerometer()"></span>
        <span class="status-label">ACC</span>
        <span class="status-dot" [class.available]="hasGyroscope()"></span>
        <span class="status-label">GYR</span>
      </div>
    </div>
  `,
  styles: [`
    .info-panel {
      display: flex;
      flex-direction: column;
      align-items: center;
      gap: 8px;
      padding: 12px 16px;
    }

    .info-row {
      display: flex;
      gap: 8px;
      align-items: center;
    }

    .info-chip {
      --background: rgba(255, 255, 255, 0.06);
      --color: rgba(255, 255, 255, 0.7);
      font-size: 12px;
      height: 28px;
    }

    .info-chip ion-icon {
      font-size: 14px;
      margin-right: 4px;
    }

    .info-chip.accuracy-high {
      --background: rgba(76, 217, 100, 0.15);
      --color: #4cd964;
    }

    .info-chip.accuracy-medium {
      --background: rgba(255, 204, 0, 0.15);
      --color: #ffcc00;
    }

    .info-chip.accuracy-low {
      --background: rgba(255, 149, 0, 0.15);
      --color: #ff9500;
    }

    .info-chip.accuracy-unreliable {
      --background: rgba(255, 59, 48, 0.15);
      --color: #ff3b30;
    }

    .mode-chip.active {
      --background: rgba(100, 200, 255, 0.15);
      --color: #64c8ff;
    }

    .calibration-banner {
      display: flex;
      align-items: center;
      gap: 8px;
      padding: 8px 16px;
      border-radius: 8px;
      background: rgba(255, 180, 50, 0.1);
      border: 1px solid rgba(255, 180, 50, 0.3);
      font-size: 12px;
      color: rgba(255, 180, 50, 0.9);
    }

    .spin-icon {
      animation: spin 2s linear infinite;
    }

    @keyframes spin {
      from { transform: rotate(0deg); }
      to { transform: rotate(360deg); }
    }

    .sensor-status {
      display: flex;
      align-items: center;
      gap: 6px;
      padding: 4px 0;
    }

    .status-dot {
      width: 6px;
      height: 6px;
      border-radius: 50%;
      background: rgba(255, 59, 48, 0.6);
    }

    .status-dot.available {
      background: rgba(76, 217, 100, 0.8);
      box-shadow: 0 0 4px rgba(76, 217, 100, 0.4);
    }

    .status-label {
      font-size: 10px;
      font-weight: 600;
      color: rgba(255, 255, 255, 0.4);
      letter-spacing: 0.5px;
      margin-right: 4px;
    }
  `]
})
export class CompassInfoComponent {
  private readonly state = inject(StateService);

  readonly isTrueNorth = this.state.isTrueNorthMode;
  readonly isCalibrated = computed(() => this.state.calibration().isCalibrated);
  readonly calibrationMessage = computed(() => this.state.calibration().message);

  readonly hasMagnetometer = computed(() => this.state.sensorAvailability().magnetometer);
  readonly hasAccelerometer = computed(() => this.state.sensorAvailability().accelerometer);
  readonly hasGyroscope = computed(() => this.state.sensorAvailability().gyroscope);

  readonly accuracyLabel = computed(() => {
    const acc = this.state.calibration().accuracy;
    switch (acc) {
      case SensorAccuracy.HIGH: return 'High';
      case SensorAccuracy.MEDIUM: return 'Medium';
      case SensorAccuracy.LOW: return 'Low';
      default: return 'Unreliable';
    }
  });

  readonly accuracyClass = computed(() => {
    const acc = this.state.calibration().accuracy;
    switch (acc) {
      case SensorAccuracy.HIGH: return 'accuracy-high';
      case SensorAccuracy.MEDIUM: return 'accuracy-medium';
      case SensorAccuracy.LOW: return 'accuracy-low';
      default: return 'accuracy-unreliable';
    }
  });

  constructor() {
    addIcons({ navigateOutline, speedometerOutline, locationOutline, refreshOutline });
  }
}
