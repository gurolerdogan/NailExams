/* Build 11: the walkthrough shows once, after onboarding, to everyone on this version (new key), and
 * never again after sign-out. The running-paper question waits until it is done. Real RootNavigator
 * and storage; screens and native modules are mocked. */
import React from 'react';
import { Alert, Text } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import TestRenderer, { act, type ReactTestRenderer } from 'react-test-renderer';

import RootNavigator, { WALKTHROUGH_KEY } from '../RootNavigator';
import { saveSubjects, setOnboardingDone } from '../../services/storage/nailexamsStorage';
import { saveRunningPaper } from '../../services/storage/runningPaperStorage';
import { setActiveUserId } from '../../services/storage/userScope';
import { MATHS } from '../../utils/__tests__/marksFixture';

jest.mock('@react-native-async-storage/async-storage', () =>
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  require('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);
jest.mock('expo-file-system/legacy', () => ({ documentDirectory: 'file:///docs/' }));
jest.mock('../navigationRef', () => ({
  navigationRef: {
    isReady: () => true,
    getCurrentRoute: () => ({ name: 'HomeMain' }),
    navigate: () => {},
  },
}));
jest.mock('../marksLauncher', () => ({ openLogMarks: () => {} }));
jest.mock('@react-navigation/native', () => {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const R = require('react');
  return {
    NavigationContainer: ({ onReady, children }: { onReady: () => void; children: unknown }) => {
      R.useEffect(onReady, []);
      return children;
    },
  };
});
jest.mock('react-native-safe-area-context', () => ({
  initialWindowMetrics: null,
  SafeAreaProvider: ({ children }: { children: unknown }) => children,
}));
/* eslint-disable @typescript-eslint/no-require-imports */
function mockScreen(label: string) {
  return () => require('react').createElement(require('react-native').Text, null, label);
}
jest.mock('../AuthNavigator', () => mockScreen('auth'));
jest.mock('../OnboardingNavigator', () => mockScreen('onboarding'));
jest.mock('../TabNavigator', () => mockScreen('tabs'));
jest.mock(
  '../../screens/WalkthroughScreen',
  () => (p: { onDone: () => void }) =>
    require('react').createElement(
      require('react-native').Text,
      { onPress: p.onDone },
      'walkthrough',
    ),
);
/* eslint-enable @typescript-eslint/no-require-imports */
jest.mock('@expo/vector-icons', () => ({ Ionicons: () => null }));
jest.mock('../../components/marks/MarksHost', () => () => null);
jest.mock('../../components/LoadingScreen', () => () => null);
let mockUid: string | null = 'u1';
let mockOnboarded = true;
jest.mock('../../context/AuthContext', () => ({
  useAuth: () => ({
    user: mockUid ? { uid: mockUid } : null,
    initializing: false,
    onboardingComplete: !!mockUid && mockOnboarded,
  }),
}));
jest.mock('../../services/logging/logEvent', () => ({ logEvent: async () => {} }));
jest.mock('expo-notifications', () => ({
  DEFAULT_ACTION_IDENTIFIER: 'default',
  SchedulableTriggerInputTypes: { DATE: 'date', DAILY: 'daily' },
  getPermissionsAsync: async () => ({ status: 'granted' }),
  getAllScheduledNotificationsAsync: async () => [],
  cancelScheduledNotificationAsync: async () => {},
  dismissNotificationAsync: async () => {},
  scheduleNotificationAsync: async () => {},
  getLastNotificationResponseAsync: async () => null,
  clearLastNotificationResponseAsync: async () => {},
  addNotificationResponseReceivedListener: () => ({ remove: () => {} }),
}));

let mounted: ReactTestRenderer | null = null;
const shown = () => mounted!.root.findAllByType(Text).map((t) => String(t.props.children));
const settle = () => act(async () => void (await new Promise((r) => setTimeout(r, 60))));
async function open() {
  await act(async () => {
    mounted = TestRenderer.create(<RootNavigator />);
  });
  await settle();
}
async function rerender() {
  await act(async () => mounted!.update(<RootNavigator />));
  await settle();
}
async function finishWalkthrough() {
  const t = mounted!.root.findAllByType(Text).find((n) => n.props.children === 'walkthrough')!;
  await act(async () => t.props.onPress());
  await settle();
}

let alert: jest.SpyInstance;
beforeEach(async () => {
  await AsyncStorage.clear();
  mockUid = 'u1';
  mockOnboarded = true;
  setActiveUserId('u1');
  await saveSubjects([MATHS]);
  await setOnboardingDone(true);
  alert = jest.spyOn(Alert, 'alert').mockImplementation(() => {});
});
afterEach(() => {
  act(() => mounted?.unmount());
  mounted = null;
  alert.mockRestore();
});

it('signed out or mid-onboarding: no walkthrough (it no longer comes before sign-in)', async () => {
  mockUid = null;
  await open();
  expect(shown()).toEqual(['auth']);
  mockUid = 'u1';
  mockOnboarded = false;
  await rerender();
  expect(shown()).toEqual(['onboarding']);
});

it('right after onboarding it shows over Ready, once; done is stored on the device', async () => {
  mockOnboarded = false;
  await open();
  mockOnboarded = true;
  await rerender();
  expect(shown()).toEqual(['tabs', 'walkthrough']);
  await finishWalkthrough();
  expect(shown()).toEqual(['tabs']);
  expect(await AsyncStorage.getItem(WALKTHROUGH_KEY)).toBe('true');

  act(() => mounted!.unmount());
  await open();
  expect(shown()).toEqual(['tabs']);
});

it('a build 9/10 phone (old key set, already onboarded) sees it once on build 11', async () => {
  await AsyncStorage.setItem('NE_WALKTHROUGH_DONE', 'true');
  await open();
  expect(shown()).toContain('walkthrough');
});

it('sign-out and back in does not show it again', async () => {
  await AsyncStorage.setItem(WALKTHROUGH_KEY, 'true');
  await open();
  mockUid = null;
  setActiveUserId(null);
  await rerender();
  expect(shown()).toEqual(['auth']);
  mockUid = 'u2';
  setActiveUserId('u2');
  await rerender();
  expect(shown()).not.toContain('walkthrough');
});

it('a paper left running is asked about only after the walkthrough', async () => {
  await saveRunningPaper({
    subjectId: MATHS.id,
    paperId: 'wma11',
    series: '2025-06',
    endsAt: Date.now() + 40 * 60_000,
  });
  await open();
  expect(shown()).toContain('walkthrough');
  expect(alert).not.toHaveBeenCalled();
  await finishWalkthrough();
  expect(alert).toHaveBeenCalledTimes(1);
});

it('the slides match Ready as it is now: progress to a %, the redo list on Ready', () => {
  const { SLIDES } = jest.requireActual('../../screens/WalkthroughScreen') as {
    SLIDES: { title: string; body: string }[];
  };
  const all = SLIDES.map((s) => `${s.title} ${s.body}`).join(' ');
  expect(all).toContain('like 8 more');
  expect(all).not.toMatch(/\d+\/20/);
  expect(all).toContain('redo list, right on the Nail it tab');
  // Next up is pointed at on the real button by ReadyTour.
  expect(all).not.toContain('Next up');
  expect(all).not.toMatch(/!|streak/i);
});
