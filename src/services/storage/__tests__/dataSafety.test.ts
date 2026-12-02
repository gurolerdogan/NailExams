/* QA 1.8.0 — priority 1, no data loss: upgrade from 1.7.0, logout/login, account deletion.
 * Uses the real storage wrappers over the AsyncStorage jest mock. */
import AsyncStorage from '@react-native-async-storage/async-storage';
import { STORAGE_KEYS } from '../keys';
import { setActiveUserId } from '../userScope';
import {
  loadSubjects,
  loadTopics,
  migrateToUserScope,
  saveSubjects,
  saveTopics,
  wipeAllForUser,
} from '../nailexamsStorage';
import { loadAttempts, appendAttempt, onAttemptSaved } from '../practiceStorage';
import { loadNotifSettings, loadReminderState, saveReminderState } from '../notificationStorage';
import { deleteAccount } from '../../auth/authService';

jest.mock('@react-native-async-storage/async-storage', () =>
  jest.requireActual('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);

const mockDeleteUser = jest.fn(async () => {
  // Real Firebase fires onAuthStateChanged(null) during deleteUser, which clears the scope.
  setActiveUserId(null);
});
const mockCurrentUser: { current: { uid: string } | null } = { current: { uid: 'u1' } };
jest.mock('firebase/auth', () => ({
  deleteUser: () => mockDeleteUser(),
}));
jest.mock('../../../firebase/config', () => ({
  getFirebaseAuth: () => ({ currentUser: mockCurrentUser.current }),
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
const topic = {
  id: 't1',
  subjectId: 's1',
  name: 'Algebra: Quadratics',
  confidence: 3 as const,
  createdAt: 1,
  updatedAt: 1,
};

beforeEach(async () => {
  await AsyncStorage.clear();
  setActiveUserId(null);
  mockCurrentUser.current = { uid: 'u1' };
  mockDeleteUser.mockClear();
  mockCancelAll.mockClear();
});

describe('upgrade from 1.7.0', () => {
  it('1.7 notification settings (no mainEnabled) load with the main reminder ON and extras kept', async () => {
    setActiveUserId('u1');
    await AsyncStorage.setItem(
      `${STORAGE_KEYS.notifSettingsV1}_u1`,
      JSON.stringify({ extraEnabled: true, extraHour: 7, extraMinute: 30 }),
    );
    expect(await loadNotifSettings()).toEqual({
      mainEnabled: true,
      extraEnabled: true,
      extraHour: 7,
      extraMinute: 30,
    });
  });

  it('no reminder state yet (first 1.8 launch) → empty, no crash', async () => {
    setActiveUserId('u1');
    expect(await loadReminderState()).toEqual({
      sent: [],
      pending: [],
      extraSent: [],
      extraPending: [],
    });
  });

  it('reminder state keeps only the last 30 sent times', async () => {
    setActiveUserId('u1');
    await saveReminderState({
      sent: Array.from({ length: 50 }, (_, i) => 50 - i),
      pending: [99],
      extraSent: [],
      extraPending: [],
    });
    const s = await loadReminderState();
    expect(s.sent).toHaveLength(30);
    expect(s.sent[0]).toBe(21);
    expect(s.pending).toEqual([99]);
  });

  it('pre-scoping data is migrated to the signed-in user, untouched', async () => {
    await saveSubjects([subject]); // unscoped (no active user) = very old install
    await saveTopics([topic]);
    await AsyncStorage.setItem(STORAGE_KEYS.profileV1, JSON.stringify({ examLevel: 'GCSE' }));
    await migrateToUserScope('u1');
    setActiveUserId('u1');
    expect(await loadSubjects()).toEqual([subject]);
    expect(await loadTopics()).toEqual([topic]);
  });
});

describe('logout / login', () => {
  it("a student's data survives logout and comes back on login; another account can't see it", async () => {
    setActiveUserId('u1');
    await saveSubjects([subject]);
    await appendAttempt({ id: 'a1', subjectId: 's1', topicId: 't1', ts: 1, confidence: 4 });

    setActiveUserId(null); // logout
    setActiveUserId('u2'); // someone else signs in
    expect(await loadSubjects()).toEqual([]);
    expect(await loadAttempts()).toEqual([]);

    setActiveUserId('u1'); // original student back
    expect(await loadSubjects()).toEqual([subject]);
    expect(await loadAttempts()).toHaveLength(1);
  });

  it('a failing check-in listener never breaks saving the check-in', async () => {
    setActiveUserId('u1');
    const off = onAttemptSaved(() => {
      throw new Error('boom');
    });
    await expect(
      appendAttempt({ id: 'a1', subjectId: 's1', topicId: 't1', ts: 1, confidence: 2 }),
    ).resolves.toBeUndefined();
    off();
    expect(await loadAttempts()).toHaveLength(1);
  });
});

describe('account deletion', () => {
  async function seedUser(uid: string) {
    for (const key of Object.values(STORAGE_KEYS)) {
      await AsyncStorage.setItem(`${key}_${uid}`, JSON.stringify(`${uid}-data`));
    }
  }

  it('wipeAllForUser removes every key for that uid (incl. NE_REMINDER_STATE_V1) and leaves other accounts', async () => {
    await seedUser('u1');
    await seedUser('u2');
    await wipeAllForUser('u1');
    const left = await AsyncStorage.getAllKeys();
    expect(left.filter((k) => k.endsWith('_u1'))).toEqual([]);
    expect(left).toContain(`${STORAGE_KEYS.reminderStateV1}_u2`);
    expect(left.filter((k) => k.endsWith('_u2'))).toHaveLength(Object.keys(STORAGE_KEYS).length);
  });

  it('deleteAccount wipes the deleted uid even though sign-out clears the scope mid-flow, and cancels reminders', async () => {
    setActiveUserId('u1');
    await seedUser('u1');
    await deleteAccount();
    expect(mockDeleteUser).toHaveBeenCalled();
    const left = await AsyncStorage.getAllKeys();
    expect(left.filter((k) => k.endsWith('_u1'))).toEqual([]);
    expect(mockCancelAll).toHaveBeenCalled();
  });

  it('device-level keys outside STORAGE_KEYS (walkthrough, theme) are not user data and stay', async () => {
    await AsyncStorage.setItem('NE_WALKTHROUGH_DONE', 'true');
    await seedUser('u1');
    await wipeAllForUser('u1');
    expect(await AsyncStorage.getItem('NE_WALKTHROUGH_DONE')).toBe('true');
  });
});
