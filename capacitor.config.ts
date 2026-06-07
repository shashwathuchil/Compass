import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.compasspro.app',
  appName: 'Compass',
  webDir: 'www',
  android: {
    backgroundColor: '#0a0a0f',
    allowMixedContent: false,
    useLegacyBridge: false
  },
  ios: {
    backgroundColor: '#0a0a0f',
    contentInset: 'always'
  },
  plugins: {
    StatusBar: {
      style: 'DARK',
      backgroundColor: '#0a0a0f'
    },
    SplashScreen: {
      launchShowDuration: 2000,
      launchAutoHide: true,
      backgroundColor: '#0a0a0f',
      androidSplashResourceName: 'splash',
      androidScaleType: 'CENTER_CROP',
      showSpinner: false,
      androidSpinnerStyle: 'large',
      iosSpinnerStyle: 'large',
      spinnerColor: '#ffffff'
    }
  }
};

export default config;
