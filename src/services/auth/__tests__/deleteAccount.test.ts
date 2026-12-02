/* QA 2.0 Stage 2 bug 1: delete account must finish, fail loudly, or time out —
 * and local data is wiped only after Firebase confirms the deletion. */
import AsyncStorage from '@react-native-async-storage/async-storage';
import { setActiveUserId } from '../../storage/userScope';
import { loadSubjects, saveSubjects } from '../../storage/nailexamsStorage';
import {
  DELETE_ACCOUNT_TIMEOUT_MS,
  DELETE_TIMEOUT_CODE,
  deleteAccount,
  deleteAccountErrorMessage,
} from '../authService';

jest.mock('@react-native-async-storage/async-storage', () =>
  jest.requireActual('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);

const mockDeleteUser = jest.fn<Promise<void>, []>();
jest.mock('firebase/auth', () => ({
  deleteUser: () => mockDeleteUser(),
}));
jest.mock('../../../firebase/config', () => ({
  getFirebaseAuth: () => ({ currentUser: { uid: 'u1' } }),
}));
const mockCancelAll = jest.fn(async () => {});
jest.mock('expo-notifications', () => ({
  cancelAllScheduledNotificationsAsync: () => mockCancelAll(),
}));
jest.mock('expo-constants', () => ({ __esModule: true, default: { appOwnership: null } }));
jest.mock('expo-apple-authentication', () => ({}));

const subject = {
  id: 's1',
  name: 'AQA Maths',
  examLevel: 'GCSE' as const,
  createdAt: 1,
  updatedAt: 1,
};

async function userKeys() {
  return (await AsyncStorage.getAllKeys()).filter((k) => k.endsWith('_u1'));
}

beforeEach(async () => {
  await AsyncStorage.clear();
  setActiveUserId('u1');
  await saveSubjects([subject]);
  mockDeleteUser.mockReset();
  mockCancelAll.mockClear();
});

afterEach(() => {
  jest.useRealTimers();
});

describe('deleteAccount', () => {
  it('success: Firebase deletes, then the local data and reminders are wiped', async () => {
    mockDeleteUser.mockImplementation(async () => {
      setActiveUserId(null);
    });
    await deleteAccount();
    expect(mockDeleteUser).toHaveBeenCalledTimes(1);
    expect(await userKeys()).toEqual([]);
    expect(mockCancelAll).toHaveBeenCalled();
  });

  it('auth/requires-recent-login: throws with that code, keeps the data, shows the sign-in-again message', async () => {
    mockDeleteUser.mockRejectedValue(
      Object.assign(new Error('stale'), { code: 'auth/requires-recent-login' }),
    );
    const err = await deleteAccount().catch((e) => e);
    expect(err.code).toBe('auth/requires-recent-login');
    expect(await loadSubjects()).toEqual([subject]);
    expect(mockCancelAll).not.toHaveBeenCalled();
    expect(deleteAccountErrorMessage(err)).toBe(
      'For security, please sign out and sign back in, then try again.',
    );
  });

  it('timeout: Firebase never answers → rejects after ~20 s with the connection message, nothing wiped', async () => {
    jest.useFakeTimers();
    mockDeleteUser.mockImplementation(() => new Promise<void>(() => {}));
    const p = deleteAccount().catch((e) => e);
    jest.advanceTimersByTime(DELETE_ACCOUNT_TIMEOUT_MS - 1);
    await Promise.resolve();
    jest.advanceTimersByTime(1);
    const err = await p;
    expect(err.code).toBe(DELETE_TIMEOUT_CODE);
    expect(DELETE_ACCOUNT_TIMEOUT_MS).toBe(20_000);
    expect(deleteAccountErrorMessage(err)).toBe(
      'Could not delete account. Check your connection and try again.',
    );
    jest.useRealTimers();
    expect(await loadSubjects()).toEqual([subject]);
    expect(mockCancelAll).not.toHaveBeenCalled();
  });

  it('timeout, then Firebase finishes late: the account is gone, so the local wipe runs then', async () => {
    let finish!: () => void;
    mockDeleteUser.mockImplementation(
      () =>
        new Promise<void>((r) => {
          finish = r;
        }),
    );
    const err = await deleteAccount(5).catch((e) => e);
    expect(err.code).toBe(DELETE_TIMEOUT_CODE);
    expect(await userKeys()).not.toEqual([]);
    setActiveUserId(null);
    finish();
    await new Promise((r) => setTimeout(r, 20));
    expect(await userKeys()).toEqual([]);
    expect(mockCancelAll).toHaveBeenCalled();
  });

  it('timeout, then Firebase fails late: data stays, no unhandled rejection', async () => {
    let fail!: (e: unknown) => void;
    mockDeleteUser.mockImplementation(
      () =>
        new Promise<void>((_, rej) => {
          fail = rej;
        }),
    );
    const err = await deleteAccount(5).catch((e) => e);
    expect(err.code).toBe(DELETE_TIMEOUT_CODE);
    fail(Object.assign(new Error('net'), { code: 'auth/network-request-failed' }));
    await new Promise((r) => setTimeout(r, 20));
    expect(await loadSubjects()).toEqual([subject]);
  });

  it('other errors get the generic retry message', () => {
    expect(deleteAccountErrorMessage(new Error('boom'))).toBe(
      'Could not delete account. Please try again.',
    );
    expect(deleteAccountErrorMessage({ code: 'auth/network-request-failed' })).toBe(
      'Could not delete account. Check your connection and try again.',
    );
  });
});
