/* QA M7 re-check: app start after a force-quit during a timed paper, with the real RootNavigator,
 * real question, real storage and real alarm code. Only native modules and screens are mocked. */
import React from 'react';
import { Alert } from 'react-native';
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
jest.mock('../../screens/WalkthroughScreen', () => () => null);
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
  await AsyncStorage.setItem(WALKTHROUGH_KEY, 'true');
  await saveSubjects([MATHS]);
  await setOnboardingDone(true);
  alert = jest.spyOn(Alert, 'alert').mockImplementation(() => {});
});
afterEach(() => {
  act(() => mounted?.unmount());
  mounted = null;
});

it('opened from the icon mid-paper: asks once, and the time’s-up alert is still set', async () => {
  mockPending.set('ne-paper-end', {});
  await saveRunningPaper({ ...paper, endsAt: Date.now() + 40 * MIN });
  await open();
  expect(alert).toHaveBeenCalledTimes(1);
  expect(alert.mock.calls[0][0]).toBe('Maths P1 is still running');
  expect(mockPending.has('ne-paper-end')).toBe(true);
  expect(mockOpenLog).not.toHaveBeenCalled();
});

it('cold start from the time’s-up alert: the log opens, nothing is asked, even when iOS is slow', async () => {
  mockTap = { type: 'paper_end', ...paper };
  mockTapDelay = 30;
  await saveRunningPaper({ ...paper, endsAt: Date.now() - MIN });
  await open();
  expect(alert).not.toHaveBeenCalled();
  expect(mockOpenLog).toHaveBeenCalledTimes(1);
  expect(await loadRunningPaper()).toBeNull();
});

it('cold start from an ordinary reminder while a paper runs: Ready opens and the question is asked', async () => {
  mockTap = { type: 'reminder' };
  await saveRunningPaper({ ...paper, endsAt: Date.now() + 40 * MIN });
  await open();
  expect(mockNavigate).toHaveBeenCalledWith('Home', { screen: 'HomeMain', params: undefined });
  expect(alert).toHaveBeenCalledTimes(1);
});

it('signed out: no question, and the alert is cancelled; another account is never asked', async () => {
  await saveRunningPaper({ ...paper, endsAt: Date.now() + 40 * MIN });
  mockPending.set('ne-paper-end', {});
  setActiveUserId(null);
  mockUid = null;
  await open();
  expect(alert).not.toHaveBeenCalled();
  expect(mockPending.has('ne-paper-end')).toBe(false);
  await signInAs('u2');
  expect(alert).not.toHaveBeenCalled();
});

it('a time’s-up tap that waits for sign-in never opens a paper the new account does not have', async () => {
  mockTap = { type: 'paper_end', ...paper };
  setActiveUserId(null);
  mockUid = null;
  await open();
  await signInAs('u2');
  expect(mockOpenLog).not.toHaveBeenCalled();
});
