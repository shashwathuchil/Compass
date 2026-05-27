/** Onboarding page - sequential permission request flow for first launch */
import { Component, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Router } from '@angular/router';
import {
  IonContent, IonButton, IonIcon
} from '@ionic/angular/standalone';
import { PermissionService } from '../../services/permission.service';
import { StateService } from '../../services/state.service';
import { PermissionStatus } from '../../models/compass.models';
import { addIcons } from 'ionicons';
import {
  compassOutline, notificationsOutline, batteryChargingOutline,
  shieldCheckmarkOutline, arrowForwardOutline, checkmarkCircleOutline
} from 'ionicons/icons';

interface OnboardingStep {
  id: string;
  title: string;
  description: string;
  icon: string;
  action: () => Promise<boolean>;
}

@Component({
  selector: 'app-onboarding',
  standalone: true,
  imports: [CommonModule, IonContent, IonButton, IonIcon],
  template: `
    <ion-content [fullscreen]="true" class="onboarding-content">
      <div class="onboarding-wrapper">
        <!-- Progress dots -->
        <div class="progress-dots">
          @for (step of steps; track step.id; let i = $index) {
            <div class="dot" [class.active]="i === currentStep()" [class.done]="i < currentStep()"></div>
          }
        </div>

        <!-- Current step content -->
        @if (currentStep() < steps.length) {
          <div class="step-content" [class.animating]="isAnimating()">
            <div class="step-icon-container">
              <ion-icon [name]="steps[currentStep()].icon" class="step-icon"></ion-icon>
            </div>
            <h2 class="step-title">{{ steps[currentStep()].title }}</h2>
            <p class="step-description">{{ steps[currentStep()].description }}</p>

            <div class="step-actions">
              <ion-button expand="block" class="grant-btn" (click)="grantPermission()" [disabled]="isProcessing()">
                {{ isProcessing() ? 'Processing...' : 'Enable Access' }}
              </ion-button>
              <ion-button expand="block" fill="clear" class="skip-btn" (click)="skipStep()">
                Skip for now
              </ion-button>
            </div>
          </div>
        } @else {
          <!-- All done -->
          <div class="done-content">
            <div class="done-icon-container">
              <ion-icon name="checkmark-circle-outline" class="done-icon"></ion-icon>
            </div>
            <h2 class="done-title">You're All Set</h2>
            <p class="done-description">Your compass is ready to use.</p>
            <ion-button expand="block" class="start-btn" (click)="complete()">
              <ion-icon name="arrow-forward-outline" slot="end"></ion-icon>
              Start Compass
            </ion-button>
          </div>
        }
      </div>
    </ion-content>
  `,
  styles: [`
    .onboarding-content {
      --background: #0a0a0f;
    }

    .onboarding-wrapper {
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      min-height: 100%;
      padding: 40px 24px;
    }

    .progress-dots {
      display: flex;
      gap: 8px;
      margin-bottom: 48px;
    }

    .dot {
      width: 8px;
      height: 8px;
      border-radius: 50%;
      background: rgba(255, 255, 255, 0.2);
      transition: all 0.3s ease;
    }

    .dot.active {
      background: rgba(100, 200, 255, 0.9);
      box-shadow: 0 0 8px rgba(100, 200, 255, 0.4);
      transform: scale(1.3);
    }

    .dot.done {
      background: rgba(76, 217, 100, 0.8);
    }

    .step-content, .done-content {
      display: flex;
      flex-direction: column;
      align-items: center;
      text-align: center;
      max-width: 300px;
      animation: slideIn 0.3s ease;
    }

    .step-content.animating {
      animation: slideOut 0.2s ease;
    }

    @keyframes slideIn {
      from { opacity: 0; transform: translateX(20px); }
      to { opacity: 1; transform: translateX(0); }
    }

    @keyframes slideOut {
      from { opacity: 1; transform: translateX(0); }
      to { opacity: 0; transform: translateX(-20px); }
    }

    .step-icon-container, .done-icon-container {
      width: 96px;
      height: 96px;
      border-radius: 50%;
      display: flex;
      align-items: center;
      justify-content: center;
      background: rgba(100, 200, 255, 0.08);
      border: 2px solid rgba(100, 200, 255, 0.2);
      margin-bottom: 32px;
    }

    .step-icon {
      font-size: 42px;
      color: rgba(100, 200, 255, 0.9);
    }

    .done-icon-container {
      background: rgba(76, 217, 100, 0.08);
      border-color: rgba(76, 217, 100, 0.3);
    }

    .done-icon {
      font-size: 48px;
      color: #4cd964;
    }

    .step-title, .done-title {
      margin: 0 0 12px;
      font-size: 24px;
      font-weight: 600;
      color: #ffffff;
    }

    .step-description, .done-description {
      margin: 0 0 40px;
      font-size: 15px;
      line-height: 1.5;
      color: rgba(255, 255, 255, 0.6);
    }

    .step-actions {
      width: 100%;
    }

    .grant-btn {
      --background: rgba(100, 200, 255, 0.15);
      --color: rgba(100, 200, 255, 0.95);
      --border-radius: 12px;
      font-weight: 600;
      margin-bottom: 8px;
    }

    .skip-btn {
      --color: rgba(255, 255, 255, 0.4);
      font-size: 14px;
    }

    .start-btn {
      --background: rgba(76, 217, 100, 0.15);
      --color: #4cd964;
      --border-radius: 12px;
      font-weight: 600;
      width: 100%;
    }
  `]
})
export class OnboardingPage {
  private readonly permissions = inject(PermissionService);
  private readonly state = inject(StateService);
  private readonly router = inject(Router);

  readonly currentStep = signal(0);
  readonly isProcessing = signal(false);
  readonly isAnimating = signal(false);

  readonly steps: OnboardingStep[] = [
    {
      id: 'motion',
      title: 'Motion Sensors',
      description: 'The compass needs access to your device\'s motion sensors (magnetometer, accelerometer) to detect orientation and heading.',
      icon: 'compass-outline',
      action: () => this.permissions.requestMotionPermission()
    },
    {
      id: 'background',
      title: 'Background Updates',
      description: 'Allow background sensor updates to keep your home screen widget accurate even when the app is minimized.',
      icon: 'battery-charging-outline',
      action: () => this.permissions.requestBackgroundPermission()
    },
    {
      id: 'notifications',
      title: 'Notifications',
      description: 'Enable notifications to receive widget refresh alerts and compass accuracy updates.',
      icon: 'notifications-outline',
      action: () => this.permissions.requestNotificationPermission()
    }
  ];

  constructor() {
    addIcons({
      compassOutline, notificationsOutline, batteryChargingOutline,
      shieldCheckmarkOutline, arrowForwardOutline, checkmarkCircleOutline
    });
  }

  async grantPermission(): Promise<void> {
    this.isProcessing.set(true);
    const step = this.steps[this.currentStep()];
    await step.action();
    this.isProcessing.set(false);
    this.advanceStep();
  }

  skipStep(): void {
    this.advanceStep();
  }

  private advanceStep(): void {
    this.isAnimating.set(true);
    setTimeout(() => {
      this.currentStep.update(s => s + 1);
      this.isAnimating.set(false);
    }, 200);
  }

  async complete(): Promise<void> {
    await this.permissions.completeOnboarding();
    this.router.navigate(['/compass'], { replaceUrl: true });
  }
}
