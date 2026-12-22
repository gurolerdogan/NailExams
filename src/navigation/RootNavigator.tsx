import React, { useCallback, useEffect, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { NavigationContainer } from '@react-navigation/native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Notifications from 'expo-notifications';
import { initialWindowMetrics, SafeAreaProvider } from 'react-native-safe-area-context';

import AuthNavigator from './AuthNavigator';
import OnboardingNavigator from './OnboardingNavigator';
import TabNavigator from './TabNavigator';
import { openLogMarks } from './marksLauncher';
import { navigationRef } from './navigationRef';
import { offerRunningPaper } from './offerRunningPaper';
import { useAuth } from '../context/AuthContext';
import LoadingScreen from '../components/LoadingScreen';
import MarksHost, { type MarksHostHandle } from '../components/marks/MarksHost';
import ReadyTour from '../components/readiness/ReadyTour';
import WalkthroughScreen from '../screens/WalkthroughScreen';
import { loadSubjects, loadTopics } from '../services/storage/nailexamsStorage';
import { clearRunningPaper } from '../services/storage/runningPaperStorage';
import { logEvent } from '../services/logging/logEvent';
import { cancelAllReminders, rescheduleAll } from '../services/notifications/notificationService';
import { resolveTapTarget, tapType } from '../services/notifications/notificationTap';

// Stored outside STORAGE_KEYS so wipeAll() and sign-out never clear it: the walkthrough is a
// one-time device experience, not user data. Build 11 shows it after onboarding, once, to everyone
// on this version (a new key, so build 9/10 phones see it too). The old 'NE_WALKTHROUGH_DONE'
// (before sign-in, up to build 10) is no longer read.
export const WALKTHROUGH_KEY = 'NE_WALKTHROUGH_V2_DONE';

export default function RootNavigator() {
  const { user, initializing, onboardingComplete } = useAuth();

  const [walkthroughChecked, setWalkthroughChecked] = useState(false);
  const [walkthroughDone, setWalkthroughDone] = useState(false);
  const [navReady, setNavReady] = useState(false);
  const [tapNonce, setTapNonce] = useState(0);
  const pendingTap = useRef<unknown>(null);
  const handledTaps = useRef(new Set<string>());
  const marksHost = useRef<MarksHostHandle>(null);
  /** The tap that started the app, if any, is known. */
  const [launchTapRead, setLaunchTapRead] = useState(false);
  const paperOffered = useRef(false);

  const tabsMounted = !!user && onboardingComplete;
  /** Over the tabs, once onboarded. Taps and the running-paper question wait until it is done. */
  const showWalkthrough = tabsMounted && walkthroughChecked && !walkthroughDone;
  const introCleared = walkthroughChecked && walkthroughDone;

  useEffect(() => {
    AsyncStorage.getItem(WALKTHROUGH_KEY).then((val) => {
      setWalkthroughDone(val === 'true');
      setWalkthroughChecked(true);
    });
  }, []);

  // Reminders belong to a signed-in, onboarded student: build them once that's true,
  // clear them on sign-out and whenever a signed-in user isn't onboarded (Reset onboarding,
  // or a sign-up left mid-onboarding). canSchedule() also refuses until onboarding is done.
  useEffect(() => {
    if (initializing) return;
    if (tabsMounted) void rescheduleAll();
    else void cancelAllReminders();
  }, [initializing, tabsMounted]);

  // ── Notification taps (cold start + while running) ─────────────────────────
  const onResponse = useCallback((r: Notifications.NotificationResponse) => {
    if (r.actionIdentifier !== Notifications.DEFAULT_ACTION_IDENTIFIER) return;
    const key = `${r.notification.request.identifier}:${r.notification.date}`;
    if (handledTaps.current.has(key)) return;
    handledTaps.current.add(key);
    const data = r.notification.request.content.data;
    // Approved event (DECISIONS batch 2): type only, never topic or content.
    void logEvent('notification_opened', { type: tapType(data) });
    // "Time's up" opens that paper's log itself: don't ask about it as well.
    if (data?.type === 'paper_end') paperOffered.current = true;
    pendingTap.current = data ?? {};
    setTapNonce((n) => n + 1);
  }, []);

  useEffect(() => {
    void Notifications.getLastNotificationResponseAsync()
      .then((r) => {
        if (r) onResponse(r);
        return Notifications.clearLastNotificationResponseAsync();
      })
      .catch(() => {})
      .finally(() => setLaunchTapRead(true));
    const sub = Notifications.addNotificationResponseReceivedListener(onResponse);
    return () => sub.remove();
  }, [onResponse]);

  useEffect(() => {
    if (!navReady || !tabsMounted || !introCleared || pendingTap.current === null) return;
    const data = pendingTap.current;
    pendingTap.current = null;
    void (async () => {
      const [topics, subjects] = await Promise.all([loadTopics(), loadSubjects()]);
      const target = resolveTapTarget(data, new Set(topics.map((t) => t.id)));
      if (!navigationRef.isReady()) return;
      // Never yank a student out of a running session. ("Time's up" lands here too while its timer
      // is still open: that screen has caught up with the clock and says the paper is done.)
      if (navigationRef.getCurrentRoute()?.name === 'Session') return;
      // …or out of a half-typed log.
      if (marksHost.current?.makeWay() === false) return;
      if (target.kind === 'paperEnd') {
        const { minutes, ...paper } = target.paper;
        void clearRunningPaper();
        if (subjects.some((s) => s.id === paper.subjectId)) {
          openLogMarks({
            ...paper,
            entryPoint: 'today',
            ...(minutes ? { kind: 'quick' } : { kind: 'paper', timed: true }),
          });
        } else navigationRef.navigate('Home', { screen: 'HomeMain' });
      } else if (target.kind === 'session') {
        navigationRef.navigate('Practice', {
          screen: 'Session',
          initial: false,
          params: { topicId: target.topicId, subjectId: target.subjectId, returnTo: 'Home' },
        });
      } else {
        navigationRef.navigate('Home', {
          screen: 'HomeMain',
          params: target.kind === 'weeklyCard' ? { weeklyCard: Date.now() } : undefined,
        });
      }
    })();
  }, [navReady, tabsMounted, introCleared, tapNonce]);

  // Once per app start: a timed paper was running when the app was closed.
  useEffect(() => {
    if (!navReady || !tabsMounted || !launchTapRead || !introCleared) return;
    if (paperOffered.current) return;
    paperOffered.current = true;
    void offerRunningPaper();
  }, [navReady, tabsMounted, launchTapRead, introCleared]);

  const handleWalkthroughDone = async () => {
    await AsyncStorage.setItem(WALKTHROUGH_KEY, 'true');
    setWalkthroughDone(true);
  };

  if (initializing || !walkthroughChecked) {
    return <LoadingScreen title="Starting NailExams…" />;
  }

  return (
    <SafeAreaProvider initialMetrics={initialWindowMetrics}>
      <NavigationContainer ref={navigationRef} onReady={() => setNavReady(true)}>
        {!user ? (
          <AuthNavigator />
        ) : !onboardingComplete ? (
          <OnboardingNavigator />
        ) : (
          <TabNavigator />
        )}
      </NavigationContainer>
      {/* Log marks + redo list, drawn over the tabs. Opened through marksLauncher. */}
      {tabsMounted && <MarksHost key={user?.uid} ref={marksHost} />}
      {/* Ready's one-time tour. Over the example log sheet it opens; a real sheet puts it away. */}
      {tabsMounted && introCleared && <ReadyTour />}
      {showWalkthrough && (
        <View style={StyleSheet.absoluteFill} accessibilityViewIsModal>
          <WalkthroughScreen onDone={handleWalkthroughDone} />
        </View>
      )}
    </SafeAreaProvider>
  );
}
