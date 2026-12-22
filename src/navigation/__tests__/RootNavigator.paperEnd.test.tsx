/* Tapping "Time's up": back to the timed paper while it's open, else its log, else Ready. */
import React from 'react';
import TestRenderer, { act, type ReactTestRenderer } from 'react-test-renderer';

import RootNavigator from '../RootNavigator';

const mockNavigate = jest.fn();
let mockRoute = 'HomeMain';
jest.mock('@expo/vector-icons', () => ({ Ionicons: () => null }));
jest.mock('../navigationRef', () => ({
  navigationRef: {
    isReady: () => true,
    getCurrentRoute: () => ({ name: mockRoute }),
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
jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: async () => 'true',
}));
jest.mock('../AuthNavigator', () => () => null);
jest.mock('../OnboardingNavigator', () => () => null);
jest.mock('../TabNavigator', () => () => null);
jest.mock('../../components/marks/MarksHost', () => () => null);
jest.mock('../../components/LoadingScreen', () => () => null);
jest.mock('../../screens/WalkthroughScreen', () => () => null);
jest.mock('../../context/AuthContext', () => ({
  useAuth: () => ({ user: { uid: 'u1' }, initializing: false, onboardingComplete: true }),
}));
let mockSubjects: { id: string }[] = [];
jest.mock('../../services/storage/nailexamsStorage', () => ({
  loadTopics: async () => [],
  loadSubjects: async () => mockSubjects,
}));
jest.mock('../../services/logging/logEvent', () => ({ logEvent: async () => {} }));
jest.mock('../../services/notifications/notificationService', () => ({
  rescheduleAll: async () => {},
  cancelAllReminders: async () => {},
}));
let mockData: unknown;
jest.mock('expo-notifications', () => ({
  DEFAULT_ACTION_IDENTIFIER: 'default',
  getLastNotificationResponseAsync: async () => ({
    actionIdentifier: 'default',
    notification: { date: 1, request: { identifier: 'ne-paper-end', content: { data: mockData } } },
  }),
  clearLastNotificationResponseAsync: async () => {},
  addNotificationResponseReceivedListener: () => ({ remove: () => {} }),
}));

const paper = { subjectId: 's1', paperId: '7357-1', series: '2024-06' };
async function tap(data: object) {
  mockData = { type: 'paper_end', ...data };
  let r!: ReactTestRenderer;
  await act(async () => {
    r = TestRenderer.create(<RootNavigator />);
  });
  await act(async () => {
    await new Promise((res) => setImmediate(res));
  });
  act(() => r.unmount());
}
beforeEach(() => {
  mockNavigate.mockClear();
  mockOpenLog.mockClear();
  mockRoute = 'HomeMain';
  mockSubjects = [{ id: 's1' }];
});

it('timer screen still open → stays there', async () => {
  mockRoute = 'Session';
  await tap(paper);
  expect(mockOpenLog).not.toHaveBeenCalled();
  expect(mockNavigate).not.toHaveBeenCalled();
});

it('screen gone (the app was closed) → opens the log for that paper', async () => {
  await tap(paper);
  expect(mockOpenLog).toHaveBeenCalledWith({
    ...paper,
    entryPoint: 'today',
    kind: 'paper',
    timed: true,
  });
});

it('last questions only → logged as questions', async () => {
  await tap({ ...paper, minutes: 25 });
  expect(mockOpenLog).toHaveBeenCalledWith({ ...paper, entryPoint: 'today', kind: 'quick' });
});

it('subject removed since → Ready', async () => {
  mockSubjects = [];
  await tap(paper);
  expect(mockOpenLog).not.toHaveBeenCalled();
  expect(mockNavigate).toHaveBeenCalledWith('Home', { screen: 'HomeMain' });
});
