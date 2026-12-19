import 'dotenv/config';
import fs from 'fs';
import path from 'path';
import type { ExpoConfig } from 'expo/config';

const CAMERA_USAGE =
  'NailExams uses the camera so you can photograph your blurt page. Photos stay on your phone.';
const PHOTOS_USAGE =
  'NailExams lets you pick a photo of your blurt page. Photos stay on your phone.';

const PROD_BUNDLE_ID = 'com.gurolerdogan.nailexams';
const STAGING_BUNDLE_ID = 'com.gurolerdogan.nailexams.staging';

/** Production Firebase identifiers, read from the committed production plist (the source of
 * truth for the App Store build). Empty if the file can't be read. */
function productionFirebaseIds(): { apiKey?: string; senderId?: string; appId?: string } {
  try {
    const plist = fs.readFileSync(path.join(__dirname, 'GoogleService-Info.plist'), 'utf8');
    const get = (key: string) =>
      plist.match(new RegExp(`<key>${key}</key>\\s*<string>([^<]*)</string>`))?.[1];
    return { apiKey: get('API_KEY'), senderId: get('GCM_SENDER_ID'), appId: get('GOOGLE_APP_ID') };
  } catch {
    return {};
  }
}

/**
 * Staging (eas.json `qa-simulator` profile) must talk to the separate `nailexams-staging`
 * Firebase project and never to production, and production must never point at staging.
 * Firebase Auth routes by apiKey, not projectId, so every value is checked against the
 * projectId, and staging also rejects the production apiKey / sender id / appId.
 * Fails the build/config loudly instead of shipping a mixed-up binary.
 */
type FirebaseEnv = {
  apiKey: string;
  authDomain: string;
  projectId: string;
  storageBucket: string;
  senderId: string;
  appId: string;
};

/**
 * Staging reads its own STAGING_FIREBASE_* names. The EAS server environments (development /
 * preview / production) hold production FIREBASE_* secrets, which would collide with staging
 * values of the same name on the build server. No EAS environment defines STAGING_FIREBASE_*.
 */
function firebaseEnv(appEnv: string): FirebaseEnv {
  const p = appEnv === 'staging' ? 'STAGING_FIREBASE_' : 'FIREBASE_';
  const v = (k: string) => process.env[p + k] ?? '';
  return {
    apiKey: v('API_KEY'),
    authDomain: v('AUTH_DOMAIN'),
    projectId: v('PROJECT_ID'),
    storageBucket: v('STORAGE_BUCKET'),
    senderId: v('MESSAGING_SENDER_ID'),
    appId: v('APP_ID'),
  };
}

function assertFirebaseEnv(appEnv: string, env: FirebaseEnv): void {
  const values = Object.values(env);
  const { projectId } = env;
  if (appEnv === 'staging') {
    if (values.some((v) => !v || v.startsWith('PASTE_'))) {
      throw new Error(
        'APP_ENV=staging but the STAGING_FIREBASE_* values in eas.json (qa-simulator) are missing or placeholders. ' +
          'See org/qa/staging-setup.md.',
      );
    }
    if (!projectId.includes('staging')) {
      throw new Error(`APP_ENV=staging must use the staging Firebase project, got "${projectId}".`);
    }
    const prod = productionFirebaseIds();
    if (
      (prod.apiKey && env.apiKey === prod.apiKey) ||
      (prod.senderId && env.senderId === prod.senderId) ||
      (prod.appId && env.appId === prod.appId)
    ) {
      throw new Error(
        'APP_ENV=staging is using the production Firebase apiKey / sender id / appId.',
      );
    }
  } else if (values.some((v) => v.includes('staging'))) {
    throw new Error(`APP_ENV=${appEnv} must not use the staging Firebase project "${projectId}".`);
  }

  // Every value must belong to the same project. Production values may be EAS server vars that
  // aren't visible when the config is resolved locally, so only check once all six are present.
  if (values.every((v) => v)) {
    const mismatch: string[] = [];
    if (env.authDomain !== `${projectId}.firebaseapp.com`) mismatch.push('FIREBASE_AUTH_DOMAIN');
    if (!env.storageBucket.startsWith(`${projectId}.`)) mismatch.push('FIREBASE_STORAGE_BUCKET');
    if (!env.appId.includes(`:${env.senderId}:`)) mismatch.push('FIREBASE_APP_ID');
    if (mismatch.length) {
      throw new Error(
        `Firebase values don't match project "${projectId}": ${mismatch.join(', ')}.`,
      );
    }
  }
}

const FONT_FILES = [
  { path: './assets/fonts/Figtree-Regular.ttf', weight: 400 },
  { path: './assets/fonts/Figtree-Medium.ttf', weight: 500 },
  { path: './assets/fonts/Figtree-SemiBold.ttf', weight: 600 },
  { path: './assets/fonts/Figtree-Bold.ttf', weight: 700 },
  { path: './assets/fonts/Figtree-ExtraBold.ttf', weight: 800 },
];

export default (): ExpoConfig => {
  const appEnv = process.env.APP_ENV ?? 'development';
  const isStaging = appEnv === 'staging';
  const fb = firebaseEnv(appEnv);
  assertFirebaseEnv(appEnv, fb);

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
      // Figtree (SIL Open Font License, assets/fonts/OFL.txt). Built in, so no loading step.
      [
        'expo-font',
        {
          ios: { fonts: FONT_FILES.map((f) => f.path) },
          android: { fonts: [{ fontFamily: 'Figtree', fontDefinitions: FONT_FILES }] },
        },
      ],
      'expo-web-browser',
      '@react-native-community/datetimepicker',
      [
        '@react-native-google-signin/google-signin',
        {
          iosUrlScheme: 'com.googleusercontent.apps.948483076530-npmq65i0lqnk6cah7trig8aainjgknmt',
        },
      ],
      // Blurt photos ("Prove it", 2.0). Photos never leave the device. No microphone: stills only.
      [
        'expo-image-picker',
        {
          cameraPermission: CAMERA_USAGE,
          photosPermission: PHOTOS_USAGE,
          microphonePermission: false,
        },
      ],
      [
        'expo-notifications',
        {
          icon: './assets/icon.png',
          color: '#0A0A0C',
          defaultChannel: 'default',
        },
      ],
      // Google Sign-In → AppCheckCore (Swift) imports GoogleUtilities + RecaptchaInterop,
      // which don't define modules. Without modular headers `pod install` fails on EAS:
      // "The following Swift pods cannot yet be integrated as static libraries".
      [
        'expo-build-properties',
        {
          ios: {
            extraPods: [
              { name: 'GoogleUtilities', modular_headers: true },
              { name: 'RecaptchaInterop', modular_headers: true },
            ],
          },
        },
      ],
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
      googleServicesFile: './google-services.json', // ← add this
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
        apiKey: fb.apiKey || undefined,
        authDomain: fb.authDomain || undefined,
        projectId: fb.projectId || undefined,
        storageBucket: fb.storageBucket || undefined,
        messagingSenderId: fb.senderId || undefined,
        appId: fb.appId || undefined,
      },
      googleIosClientId: process.env.GOOGLE_IOS_CLIENT_ID,
      googleWebClientId: process.env.GOOGLE_WEB_CLIENT_ID,
    },
  };
};
