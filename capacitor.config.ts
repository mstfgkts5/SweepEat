import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.mustafagoktas.sweepeat',
  appName: 'Kaydırak',
  webDir: 'dist',
  server: {
    androidScheme: 'https'
  },
  plugins: {
    // Status bar and navigation bar space comes from MainActivity (padding around the
    // WebView), so SystemBars must not add its own (December 2026).
    SystemBars: {
      insetsHandling: 'disable'
    },
    // Google sign-in, and Sign in with Apple on iPhone; the other providers are left out.
    SocialLogin: {
      providers: {
        google: true,
        facebook: false,
        apple: true,
        twitter: false
      },
      logLevel: 1
    }
  }
};

export default config;