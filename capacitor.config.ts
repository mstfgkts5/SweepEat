import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.mustafagoktas.sweepeat',
  appName: 'Kaydırak',
  webDir: 'dist',
  server: {
    androidScheme: 'https'
  },
  plugins: {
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