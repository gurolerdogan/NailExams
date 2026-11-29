import 'dotenv/config';
import type { ExpoConfig } from 'expo/config';

const CAMERA_USAGE =
  'NailExams uses the camera so you can photograph your blurt page. Photos stay on your phone.';
const PHOTOS_USAGE =
  'NailExams lets you pick a photo of your blurt page. Photos stay on your phone.';

const PROD_BUNDLE_ID = 'com.gurolerdogan.nailexams';
const STAGING_BUNDLE_ID = 'com.gurolerdogan.nailexams.staging';

/**
 * Staging (eas.json `qa-simulator` profile) must talk to the separate `nailexams-staging`
 * Firebase project and never to production, and production must never point at staging.
 * Fails the build/config loudly instead of shipping a mixed-up binary.
 */
function assertFirebaseEnv(appEnv: string): void {
  const projectId = process.env.FIREBASE_PROJECT_ID ?? '';
  const values = [
    process.env.FIREBASE_API_KEY, process.env.FIREBASE_AUTH_DOMAIN, projectId,
    process.env.FIREBASE_STORAGE_BUCKET, process.env.FIREBASE_MESSAGING_SENDER_ID, process.env.FIREBASE_APP_ID,
  ];
  if (appEnv === 'staging') {
    if (values.some((v) => !v || v.startsWith('PASTE_'))) {
      throw new Error(
        'APP_ENV=staging but the FIREBASE_* values in eas.json (qa-simulator) are still placeholders. ' +
          'See org/qa/staging-setup.md.',
      );
    }
    if (!projectId.includes('staging')) {
      throw new Error(`APP_ENV=staging must use the staging Firebase project, got "${projectId}".`);
    }
  } else if (projectId.includes('staging')) {
    throw new Error(`APP_ENV=${appEnv} must not use the staging Firebase project "${projectId}".`);
  }
}

export default (): ExpoConfig => {
  const appEnv = process.env.APP_ENV ?? 'development';
  const isStaging = appEnv === 'staging';
  assertFirebaseEnv(appEnv);

  return {
    // Staging gets its own name and bundle id so it can sit next to the App Store app and
    // can never be uploaded over it (no App Store Connect record exists for the staging id).
    name: isStaging ? 'NailExams (QA)' : 'NailExams',
    slug: 'nailexams',
    scheme: isStaging ? 'nailexams-staging' : 'nailexams',
    version: '2.0.0',
    // App Store support & privacy URLs (GitHub Pages)
    // Enable: Repo Settings → Pages → Deploy from branch → main / docs
    // URL: https://gurolerdogan.github.io/NailExams/
    orientation: 'portrait',
    icon: './assets/icon.png',
    userInterfaceStyle: 'light',
    newArchEnabled: true,
    plugins: [
      'expo-web-browser',
      '@react-native-community/datetimepicker',
      ['@react-native-google-signin/google-signin', {
        iosUrlScheme: 'com.googleusercontent.apps.948483076530-npmq65i0lqnk6cah7trig8aainjgknmt',
      }],
      // Blurt photos ("Prove it", 2.0). Photos never leave the device. No microphone: stills only.
      ['expo-image-picker', {
        cameraPermission: CAMERA_USAGE,
        photosPermission: PHOTOS_USAGE,
        microphonePermission: false,
      }],
      ['expo-notifications', {
        icon: './assets/icon.png',
        color: '#0A0A0C',
        defaultChannel: 'default',
      }],
      // Google Sign-In → AppCheckCore (Swift) imports GoogleUtilities + RecaptchaInterop,
      // which don't define modules. Without modular headers `pod install` fails on EAS:
      // "The following Swift pods cannot yet be integrated as static libraries".
      ['expo-build-properties', {
        ios: {
          extraPods: [
            { name: 'GoogleUtilities', modular_headers: true },
            { name: 'RecaptchaInterop', modular_headers: true },
          ],
        },
      }],
    ],
    splash: {
      image: './assets/splash.png',
      resizeMode: 'cover',
      backgroundColor: '#0A0A0C',
    },
    ios: {
      bundleIdentifier: isStaging ? STAGING_BUNDLE_ID : PROD_BUNDLE_ID,
      // buildNumber is managed remotely by EAS (eas.json appVersionSource: "remote")
      supportsTablet: false,
      usesAppleSignIn: true,
      // Production plist; staging builds leave it out (it names the production project and
      // bundle id). Firebase JS reads extra.firebase below, not this file.
      googleServicesFile: isStaging ? undefined : './GoogleService-Info.plist',
      infoPlist: {
        NSCameraUsageDescription: CAMERA_USAGE,
        NSPhotoLibraryUsageDescription: PHOTOS_USAGE,
        CFBundleDisplayName: isStaging ? 'NailExams QA' : 'NailExams',
        // Only standard HTTPS/OS-provided crypto is used → exempt from export compliance
        ITSAppUsesNonExemptEncryption: false,
      },
    },
    android: {
      package: 'com.gurolerdogan.nailexams',
      versionCode: 7,
      googleServicesFile: './google-services.json',   // ← add this
      adaptiveIcon: {
        foregroundImage: './assets/adaptive-icon.png',
        backgroundColor: '#0A0A0C',
      },
      edgeToEdgeEnabled: true,
    },
    web: {
      favicon: './assets/favicon.png',
    },
    extra: {
      appEnv,
      eas: {
        projectId: 'fba1e4ba-2205-48fe-8740-18afb390b1c3', // ← paste your ID from expo.dev
      },
      firebase: {
        apiKey: process.env.FIREBASE_API_KEY,
        authDomain: process.env.FIREBASE_AUTH_DOMAIN,
        projectId: process.env.FIREBASE_PROJECT_ID,
        storageBucket: process.env.FIREBASE_STORAGE_BUCKET,
        messagingSenderId: process.env.FIREBASE_MESSAGING_SENDER_ID,
        appId: process.env.FIREBASE_APP_ID,
      },
      googleIosClientId:     process.env.GOOGLE_IOS_CLIENT_ID,
      googleWebClientId:     process.env.GOOGLE_WEB_CLIENT_ID,
    },
  };
};