/** Compass dial component - the rotating compass face with cardinal markers */
import { Component, inject, computed, effect, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { StateService } from '../../services/state.service';

@Component({
  selector: 'app-compass-dial',
  standalone: true,
  imports: [CommonModule],
  template: `
    <div class="compass-dial-container">
      <!-- Outer glow ring -->
      <div class="glow-ring" [class.active]="isActive()" [class.calibrating]="!isCalibrated()"></div>

      <!-- Compass rose / dial -->
      <div class="compass-dial" [style.transform]="dialRotation()">
        <!-- Degree marks -->
        @for (mark of degreeMarks; track mark.degree) {
          <div class="degree-mark" [class.major]="mark.isMajor" [class.cardinal]="mark.isCardinal"
               [style.transform]="'rotate(' + mark.degree + 'deg)'">
            <div class="mark-line"></div>
            @if (mark.isCardinal) {
              <span class="cardinal-label">{{ mark.label }}</span>
            }
            @if (mark.isMajor && !mark.isCardinal) {
              <span class="degree-label">{{ mark.degree }}</span>
            }
          </div>
        }
      </div>

      <!-- Center fixed needle indicator (points North on the rotating dial) -->
      <div class="center-indicator">
        <div class="needle-pointer"></div>
      </div>

      <!-- Center info display -->
      <div class="center-display">
        <span class="heading-degrees">{{ displayDegrees() }}°</span>
        <span class="heading-direction">{{ direction() }}</span>
      </div>
    </div>
  `,
  styles: [`
    :host {
      display: block;
      width: 100%;
      aspect-ratio: 1;
      max-width: 340px;
      margin: 0 auto;
    }

    .compass-dial-container {
      position: relative;
      width: 100%;
      height: 100%;
      display: flex;
      align-items: center;
      justify-content: center;
    }

    .glow-ring {
      position: absolute;
      width: 102%;
      height: 102%;
      border-radius: 50%;
      border: 2px solid rgba(100, 200, 255, 0.2);
      transition: all 0.3s ease;
      box-shadow: 0 0 20px rgba(100, 200, 255, 0.1),
                  inset 0 0 20px rgba(100, 200, 255, 0.05);
    }

    .glow-ring.active {
      border-color: rgba(100, 200, 255, 0.5);
      box-shadow: 0 0 30px rgba(100, 200, 255, 0.3),
                  inset 0 0 30px rgba(100, 200, 255, 0.1);
      animation: pulse-glow 2s ease-in-out infinite;
    }

    .glow-ring.calibrating {
      border-color: rgba(255, 180, 50, 0.5);
      box-shadow: 0 0 30px rgba(255, 180, 50, 0.3),
                  inset 0 0 30px rgba(255, 180, 50, 0.1);
      animation: pulse-warn 1s ease-in-out infinite;
    }

    @keyframes pulse-glow {
      0%, 100% { opacity: 0.8; }
      50% { opacity: 1; }
    }

    @keyframes pulse-warn {
      0%, 100% { opacity: 0.6; }
      50% { opacity: 1; }
    }

    .compass-dial {
      position: absolute;
      width: 90%;
      height: 90%;
      border-radius: 50%;
      will-change: transform;
      transition: transform 0.1s cubic-bezier(0.4, 0, 0.2, 1);
    }

    .degree-mark {
      position: absolute;
      top: 0;
      left: 50%;
      width: 2px;
      height: 50%;
      transform-origin: bottom center;
      display: flex;
      flex-direction: column;
      align-items: center;
    }

    .mark-line {
      width: 1px;
      height: 8px;
      background: rgba(255, 255, 255, 0.3);
      border-radius: 1px;
    }

    .degree-mark.major .mark-line {
      width: 2px;
      height: 14px;
      background: rgba(255, 255, 255, 0.6);
    }

    .degree-mark.cardinal .mark-line {
      width: 3px;
      height: 18px;
      background: rgba(100, 200, 255, 0.9);
    }

    .cardinal-label {
      margin-top: 4px;
      font-size: 14px;
      font-weight: 700;
      color: rgba(100, 200, 255, 0.95);
      text-shadow: 0 0 8px rgba(100, 200, 255, 0.5);
    }

    .degree-label {
      margin-top: 2px;
      font-size: 10px;
      font-weight: 500;
      color: rgba(255, 255, 255, 0.5);
    }

    .center-indicator {
      position: absolute;
      top: 2%;
      left: 50%;
      transform: translateX(-50%);
      z-index: 10;
    }

    .needle-pointer {
      width: 0;
      height: 0;
      border-left: 8px solid transparent;
      border-right: 8px solid transparent;
      border-top: 16px solid #ff4444;
      filter: drop-shadow(0 0 6px rgba(255, 68, 68, 0.6));
    }

    .center-display {
      position: absolute;
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      z-index: 5;
    }

    .heading-degrees {
      font-size: 42px;
      font-weight: 300;
      color: #ffffff;
      letter-spacing: -1px;
      font-variant-numeric: tabular-nums;
    }

    .heading-direction {
      font-size: 16px;
      font-weight: 600;
      color: rgba(100, 200, 255, 0.9);
      letter-spacing: 2px;
      margin-top: 2px;
    }
  `]
})
export class CompassDialComponent {
  private readonly state = inject(StateService);

  /** Generate degree marks for the dial */
  readonly degreeMarks = this.generateMarks();

  readonly isActive = this.state.isActive;
  readonly isCalibrated = computed(() => this.state.calibration().isCalibrated);
  readonly direction = this.state.cardinalDirection;
  readonly displayDegrees = computed(() => Math.round(this.state.currentDegrees()));

  /** Track accumulated rotation to avoid 360° spin at 0° boundary */
  private accumulatedRotation = signal(0);
  private previousHeading = 0;
  private initialized = false;

  /** Dial rotation - rotates opposite to heading so north points to indicator */
  readonly dialRotation = computed(() => `rotate(${this.accumulatedRotation()}deg)`);

  constructor() {
    // Update accumulated rotation when heading changes
    effect(() => {
      const currentHeading = this.state.currentDegrees();

      if (!this.initialized) {
        // First reading: jump directly, no animation
        this.initialized = true;
        this.previousHeading = currentHeading;
        this.accumulatedRotation.set(-currentHeading);
        return;
      }

      let delta = currentHeading - this.previousHeading;

      // Handle wrap-around at 0°/360° boundary (shortest path)
      if (delta > 180) {
        delta -= 360;
      } else if (delta < -180) {
        delta += 360;
      }

      // Negate: dial rotates opposite to heading change
      this.accumulatedRotation.update(r => r - delta);
      this.previousHeading = currentHeading;
    }, { allowSignalWrites: true });
  }

  private generateMarks(): Array<{ degree: number; isMajor: boolean; isCardinal: boolean; label: string }> {
    const marks = [];
    for (let i = 0; i < 360; i += 5) {
      const isCardinal = i % 90 === 0;
      const isMajor = i % 30 === 0;
      let label = '';
      if (i === 0) label = 'N';
      else if (i === 90) label = 'E';
      else if (i === 180) label = 'S';
      else if (i === 270) label = 'W';
      marks.push({ degree: i, isMajor, isCardinal, label });
    }
    return marks;
  }
}
