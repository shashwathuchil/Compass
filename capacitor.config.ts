import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.compass.app',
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
    }
  }
};

export default config;
