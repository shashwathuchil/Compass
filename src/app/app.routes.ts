import { Routes } from '@angular/router';

export const routes: Routes = [
  {
    path: 'compass',
    loadComponent: () => import('./pages/compass/compass.page').then(m => m.CompassPage),
  },
  {
    path: 'onboarding',
    loadComponent: () => import('./pages/onboarding/onboarding.page').then(m => m.OnboardingPage),
  },
  {
    path: '',
    redirectTo: 'compass',
    pathMatch: 'full',
  },
];
