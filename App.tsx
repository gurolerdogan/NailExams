import React, { useEffect } from 'react';
import { AppState } from 'react-native';
import Constants from 'expo-constants';
import * as Notifications from 'expo-notifications';

import { AuthProvider } from './src/context/AuthContext';
import { ThemeProvider } from './src/context/ThemeContext';
import { PlusProvider } from './src/context/PlusContext';
import RootNavigator from './src/navigation/RootNavigator';
import ErrorBoundary from './src/components/ErrorBoundary';
import { configureGoogleSignIn } from './src/services/auth/authService';
import {
  requestNotificationPermissions,
  rescheduleAll,
} from './src/services/notifications/notificationService';
import { rollAndReschedule } from './src/services/plan/rollAndReschedule';
import { onAttemptSaved } from './src/services/storage/practiceStorage';
import { capture, getPostHog } from './src/services/analytics/posthog';
import {
  isRevenueCatConfigured,
  configureRevenueCat,
} from './src/services/purchases/purchasesService';

// Show notifications when the app is in the foreground too
Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowAlert: true,
    shouldPlaySound: true,
    shouldSetBadge: false,
    shouldShowBanner: true,
    shouldShowList: true,
  }),
});

// Social auth requires native modules — not available in Expo Go.
export const SOCIAL_AUTH_ENABLED = Constants.appOwnership !== 'expo';

if (SOCIAL_AUTH_ENABLED) {
  const extra = (Constants.expoConfig?.extra as any) ?? {};
  if (extra.googleWebClientId) {
    configureGoogleSignIn(extra.googleWebClientId, extra.googleIosClientId);
  }
}

// Configure RevenueCat early (before any component mounts)
if (isRevenueCatConfigured()) {
  configureRevenueCat();
}

export default function App() {
  // Request permissions + schedule on first launch; track first app open
  useEffect(() => {
    capture('app_open');
    // Force flush so the cold-start event isn't lost before the client warms up
    void getPostHog()?.flush();

    // Scheduling is a no-op until a student is signed in (RootNavigator also triggers it then).
    void requestNotificationPermissions().then((granted) => {
      if (granted) void rescheduleAll();
    });
  }, []);

  // Kind-rhythm reminders are rolling one-shots: rebuild on every foreground resume,
  // on background (plan / exam-date / settings edits) and after every check-in.
  useEffect(() => {
    const sub = AppState.addEventListener('change', (state) => {
      if (state === 'active') {
        capture('app_open');
        // Roll the auto plan first (once a day), then rebuild reminders from the rolled plan.
        void rollAndReschedule();
      } else if (state === 'background') {
        void rescheduleAll();
      }
    });
    const unsubscribe = onAttemptSaved(() => {
      void rescheduleAll();
    });
    return () => {
      sub.remove();
      unsubscribe();
    };
  }, []);

  return (
    <ErrorBoundary>
      <ThemeProvider>
        <AuthProvider>
          <PlusProvider>
            <RootNavigator />
          </PlusProvider>
        </AuthProvider>
      </ThemeProvider>
    </ErrorBoundary>
  );
}
