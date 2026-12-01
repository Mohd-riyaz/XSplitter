import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'app.xsplitter',
  appName: 'XSplitter',
  webDir: 'public', // static shell; the real app loads from server.url (deployed origin)
  server: {
    // production app loads from the deployed origin; local dev uses http://localhost:3000
    androidScheme: 'https',
    url: process.env.CAPACITOR_SERVER_URL,
    cleartext: Boolean(process.env.CAPACITOR_SERVER_URL),
  },
  plugins: {
    SplashScreen: {
      launchShowDuration: 400,
      backgroundColor: '#0b0b0f',
      showSpinner: false,
    },
  },
};

export default config;
