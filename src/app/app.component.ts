import { Component, inject, OnInit } from '@angular/core';
import { IonApp, IonRouterOutlet } from '@ionic/angular/standalone';
import { Router } from '@angular/router';
import { StatusBar, Style } from '@capacitor/status-bar';
import { PermissionService } from './services/permission.service';

@Component({
  selector: 'app-root',
  templateUrl: 'app.component.html',
  imports: [IonApp, IonRouterOutlet],
})
export class AppComponent implements OnInit {
  private readonly router = inject(Router);
  private readonly permissions = inject(PermissionService);

  async ngOnInit(): Promise<void> {
    // Set status bar style for dark theme
    try {
      await StatusBar.setStyle({ style: Style.Dark });
      await StatusBar.setBackgroundColor({ color: '#0a0a0f' });
    } catch {
      // Status bar unavailable on web
    }

    // Check first launch and redirect to onboarding if needed
    const isFirst = await this.permissions.isFirstLaunch();
    if (isFirst) {
      this.router.navigate(['/onboarding'], { replaceUrl: true });
    }
  }
}
