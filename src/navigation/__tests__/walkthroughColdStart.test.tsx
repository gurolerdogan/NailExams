/* QA build 11: the walkthrough now comes after onboarding, over the tabs, on the first start of
 * build 11 (build 9/10 phones too). A cold start from a notification tap, or with a paper still
 * running, must lose nothing: the tap and the resume question wait until the walkthrough is done,
 * then happen exactly as before. Real RootNavigator, question, storage and alarm code. */
import React from 'react';
import { Alert, Text } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import TestRenderer, { act, type ReactTestRenderer } from 'react-test-renderer';

import RootNavigator, { WALKTHROUGH_KEY } from '../RootNavigator';
import { saveSubjects, setOnboardingDone } from '../../services/storage/nailexamsStorage';
import { loadRunningPaper, saveRunningPaper } from '../../services/storage/runningPaperStorage';
import { setActiveUserId } from '../../services/storage/userScope';
import { MATHS } from '../../utils/__tests__/marksFixture';

jest.mock('@expo/vector-icons', () => ({ Ionicons: () => null }));
jest.mock('@react-native-async-storage/async-storage', () =>
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  require('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);
jest.mock('expo-file-system/legacy', () => ({ documentDirectory: 'file:///docs/' }));
const mockNavigate = jest.fn();
jest.mock('../navigationRef', () => ({
  navigationRef: {
    isReady: () => true,
    getCurrentRoute: () => ({ name: 'HomeMain' }),
    navigate: (...a: unknown[]) => mockNavigate(...a),
  },
}));
const mockOpenLog = jest.fn();
jest.mock('../marksLauncher', () => ({ openLogMarks: (p: unknown) => mockOpenLog(p) }));
jest.mock('@react-navigation/native', () => {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const R = require('react');
  return {
    NavigationContainer: ({ onReady }: { onReady: () => void }) => {
      R.useEffect(onReady, []);
      return null;
    },
  };
});
jest.mock('react-native-safe-area-context', () => ({
  initialWindowMetrics: null,
  SafeAreaProvider: ({ children }: { children: unknown }) => children,
}));
jest.mock('../AuthNavigator', () => () => null);
jest.mock('../OnboardingNavigator', () => () => null);
jest.mock('../TabNavigator', () => () => null);
jest.mock('../../components/marks/MarksHost', () => () => null);
jest.mock('../../components/LoadingScreen', () => () => null);
/* eslint-disable @typescript-eslint/no-require-imports */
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
let mockUid: string | null = 'u1';
jest.mock('../../context/AuthContext', () => ({
  useAuth: () => ({
    user: mockUid ? { uid: mockUid } : null,
    initializing: false,
    onboardingComplete: !!mockUid,
  }),
}));
jest.mock('../../services/logging/logEvent', () => ({ logEvent: async () => {} }));

let mockTap: unknown = null;
let mockTapDelay = 0;
const mockPending = new Map<string, unknown>();
jest.mock('expo-notifications', () => ({
  DEFAULT_ACTION_IDENTIFIER: 'default',
  SchedulableTriggerInputTypes: { DATE: 'date', DAILY: 'daily' },
  getPermissionsAsync: async () => ({ status: 'granted' }),
  getAllScheduledNotificationsAsync: async () =>
    [...mockPending.keys()].map((identifier) => ({ identifier })),
  cancelScheduledNotificationAsync: async (id: string) => void mockPending.delete(id),
  dismissNotificationAsync: async () => {},
  scheduleNotificationAsync: async (r: { identifier: string }) =>
    void mockPending.set(r.identifier, r),
  getLastNotificationResponseAsync: async () => {
    await new Promise((res) => setTimeout(res, mockTapDelay));
    return (
      mockTap && {
        actionIdentifier: 'default',
        notification: { date: 1, request: { identifier: 'n', content: { data: mockTap } } },
      }
    );
  },
  clearLastNotificationResponseAsync: async () => {},
  addNotificationResponseReceivedListener: () => ({ remove: () => {} }),
}));

const paper = { subjectId: MATHS.id, paperId: 'wma11', series: '2025-06' };
const MIN = 60_000;
let alert: jest.SpyInstance;
let mounted: ReactTestRenderer | null = null;

const settle = () => act(async () => void (await new Promise((r) => setTimeout(r, 60))));
async function open() {
  await act(async () => {
    mounted = TestRenderer.create(<RootNavigator />);
  });
  await settle();
}
async function signInAs(uid: string | null) {
  setActiveUserId(uid);
  mockUid = uid;
  await act(async () => mounted!.update(<RootNavigator />));
  await settle();
}

beforeEach(async () => {
  await AsyncStorage.clear();
  jest.clearAllMocks();
  mockPending.clear();
  mockTap = null;
  mockTapDelay = 0;
  mockUid = 'u1';
  setActiveUserId('u1');
  await AsyncStorage.setItem('NE_WALKTHROUGH_DONE', 'true'); // a build 9/10 phone
  await saveSubjects([MATHS]);
  await setOnboardingDone(true);
  alert = jest.spyOn(Alert, 'alert').mockImplementation(() => {});
});
afterEach(() => {
  act(() => mounted?.unmount());
  mounted = null;
});

const walkthroughUp = () =>
  mounted!.root.findAllByType(Text).some((t) => t.props.children === 'walkthrough');
async function finishWalkthrough() {
  const t = mounted!.root.findAllByType(Text).find((n) => n.props.children === 'walkthrough')!;
  await act(async () => t.props.onPress());
  await settle();
}

// The full suite runs in parallel; a cold start here can pass Jest's 5 s default.
jest.setTimeout(30_000);

it('cold start from time’s up on the first build 11 start: walkthrough, then that paper’s log, never asked', async () => {
  mockTap = { type: 'paper_end', ...paper };
  mockTapDelay = 30;
  await saveRunningPaper({ ...paper, endsAt: Date.now() - MIN });
  await open();
  expect(walkthroughUp()).toBe(true);
  expect(mockOpenLog).not.toHaveBeenCalled();
  expect(alert).not.toHaveBeenCalled();
  expect(await loadRunningPaper()).not.toBeNull(); // nothing thrown away while the intro is up
  await finishWalkthrough();
  expect(walkthroughUp()).toBe(false);
  expect(mockOpenLog).toHaveBeenCalledTimes(1);
  expect(mockOpenLog).toHaveBeenCalledWith(
    expect.objectContaining({ subjectId: MATHS.id, paperId: 'wma11', kind: 'paper' }),
  );
  expect(alert).not.toHaveBeenCalled();
  expect(await loadRunningPaper()).toBeNull();
  expect(await AsyncStorage.getItem(WALKTHROUGH_KEY)).toBe('true');
});

it('cold start from a reminder with a paper still running: walkthrough, then Ready, then asked once', async () => {
  mockTap = { type: 'reminder' };
  mockPending.set('ne-paper-end', {});
  await saveRunningPaper({ ...paper, endsAt: Date.now() + 40 * MIN });
  await open();
  expect(walkthroughUp()).toBe(true);
  expect(mockNavigate).not.toHaveBeenCalled();
  expect(alert).not.toHaveBeenCalled();
  await finishWalkthrough();
  expect(mockNavigate).toHaveBeenCalledWith('Home', { screen: 'HomeMain', params: undefined });
  expect(alert).toHaveBeenCalledTimes(1);
  expect(alert.mock.calls[0][0]).toBe('Maths P1 is still running');
  expect(mockPending.has('ne-paper-end')).toBe(true); // the alert still rings
});

it('the walkthrough is never shown twice in one start, and a second start asks nothing new', async () => {
  await saveRunningPaper({ ...paper, endsAt: Date.now() + 40 * MIN });
  await open();
  await finishWalkthrough();
  expect(alert).toHaveBeenCalledTimes(1);
  act(() => mounted!.unmount());
  alert.mockClear();
  await open();
  expect(walkthroughUp()).toBe(false);
  expect(alert).toHaveBeenCalledTimes(1); // asked once per app start, as in build 10
});

it('signed out on the first build 11 start: no walkthrough, no question, the alert is cancelled', async () => {
  await saveRunningPaper({ ...paper, endsAt: Date.now() + 40 * MIN });
  mockPending.set('ne-paper-end', {});
  setActiveUserId(null);
  mockUid = null;
  await open();
  expect(walkthroughUp()).toBe(false);
  expect(alert).not.toHaveBeenCalled();
  expect(mockPending.has('ne-paper-end')).toBe(false);
  // Another account signs in: the walkthrough (device, once) but never u1's paper.
  await signInAs('u2');
  expect(walkthroughUp()).toBe(true);
  await finishWalkthrough();
  expect(alert).not.toHaveBeenCalled();
  expect(mockOpenLog).not.toHaveBeenCalled();
});
