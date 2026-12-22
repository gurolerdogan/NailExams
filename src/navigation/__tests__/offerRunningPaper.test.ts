/* App start after iOS closed the app mid-paper: carry on, log it, or let it go. */
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Alert } from 'react-native';

import { saveSubjects } from '../../services/storage/nailexamsStorage';
import { loadRunningPaper, saveRunningPaper } from '../../services/storage/runningPaperStorage';
import { setActiveUserId } from '../../services/storage/userScope';
import { offerRunningPaper } from '../offerRunningPaper';

jest.mock('@react-native-async-storage/async-storage', () =>
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  require('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);
jest.mock('expo-file-system/legacy', () => ({ documentDirectory: 'file:///docs/' }));
const mockCancel = jest.fn(async () => {});
jest.mock('../../services/notifications/paperAlarm', () => ({
  cancelPaperAlarm: () => mockCancel(),
}));
const mockNavigate = jest.fn();
jest.mock('../navigationRef', () => ({
  navigationRef: { navigate: (...a: unknown[]) => mockNavigate(...a) },
}));
const mockOpenLog = jest.fn();
jest.mock('../marksLauncher', () => ({ openLogMarks: (p: unknown) => mockOpenLog(p) }));

const MIN = 60_000;
const paper = { subjectId: 's1', paperId: 'wma11', series: '2025-06' };
let alert: jest.SpyInstance;

beforeEach(async () => {
  await AsyncStorage.clear();
  jest.clearAllMocks();
  setActiveUserId('u1');
  alert = jest.spyOn(Alert, 'alert').mockImplementation(() => {});
  await saveSubjects([
    {
      id: 's1',
      name: 'Edexcel International Maths',
      examLevel: 'A_LEVEL',
      createdAt: 0,
      updatedAt: 0,
    },
  ]);
});
const choose = async (text: string) => {
  const buttons = alert.mock.calls[0][2] as { text: string; onPress: () => void }[];
  buttons.find((b) => b.text === text)!.onPress();
  await new Promise((r) => setImmediate(r));
};

it('nothing running, or it ended more than a day ago → no question', async () => {
  await offerRunningPaper();
  await saveRunningPaper({ ...paper, endsAt: Date.now() - 25 * 60 * MIN });
  await offerRunningPaper();
  expect(alert).not.toHaveBeenCalled();
});

it('still running → carry on with the same end, or stop for good', async () => {
  const endsAt = Date.now() + 41.5 * MIN;
  await saveRunningPaper({ ...paper, endsAt });
  await offerRunningPaper();
  expect(alert.mock.calls[0].slice(0, 2)).toEqual([
    'Maths P1 is still running',
    'About 42 min left. Carry on?',
  ]);
  await choose('Carry on');
  expect(mockNavigate).toHaveBeenCalledWith('Practice', {
    screen: 'Session',
    initial: false,
    params: { mode: 'timed', ...paper, endsAt, returnTo: 'Plan' },
  });
  await choose("Stop, don't log it");
  expect(await loadRunningPaper()).toBeNull();
  expect(mockCancel).toHaveBeenCalled();
});

it('paused → keeps the time it had, however long the app was closed', async () => {
  const now = Date.now();
  await saveRunningPaper({ ...paper, endsAt: now - 60 * MIN, pausedLeft: 42 * 60 });
  await offerRunningPaper();
  expect(alert.mock.calls[0].slice(0, 2)).toEqual([
    'Maths P1 is paused',
    'About 42 min left. Carry on?',
  ]);
  await choose('Carry on');
  const { params } = mockNavigate.mock.calls[0][1] as { params: { endsAt: number } };
  expect(params).not.toHaveProperty('pausedLeft');
  expect(Math.round((params.endsAt - now) / MIN)).toBe(42);
});

it('time ran out meanwhile → log it', async () => {
  await saveRunningPaper({ ...paper, endsAt: Date.now() - 5 * MIN });
  await offerRunningPaper();
  expect(alert.mock.calls[0][0]).toBe("Maths P1: time's up");
  await choose('Log it');
  expect(mockOpenLog).toHaveBeenCalledWith({
    ...paper,
    entryPoint: 'today',
    kind: 'paper',
    timed: true,
  });
  expect(await loadRunningPaper()).toBeNull();
});

it("another account never sees it, and a removed subject's paper is dropped", async () => {
  await saveRunningPaper({ ...paper, endsAt: Date.now() + MIN });
  setActiveUserId('u2');
  await offerRunningPaper();
  setActiveUserId('u1');
  await saveSubjects([]);
  await offerRunningPaper();
  expect(alert).not.toHaveBeenCalled();
  expect(await loadRunningPaper()).toBeNull();
});
