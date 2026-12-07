import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'app.tinct.reader',
  appName: 'Tinct',
  // Native bridge calls carry sign-in state; never write payloads to logcat.
  loggingBehavior: 'none',
  webDir: 'dist',
  server: {
    // In production, load from bundled assets (file://)
    // For dev, uncomment the url line and point to your dev server:
    // url: 'http://192.168.1.X:3001',
    androidScheme: 'https',
  },
  // No android.allowMixedContent: audio, covers and books all load over HTTPS
  // (audio through tinct.app/api/audio-file, see src/utils/audioUrl.ts), so the
  // WebView keeps its default of blocking http subresources on the https page.
  plugins: {
    App: {
      // Handle back button on Android
    },
    Browser: {
      // Used for OAuth redirects
    },
  },
};

export default config;
