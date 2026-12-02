import AsyncStorage from '@react-native-async-storage/async-storage';

import { buildCheckinPayload } from '../checkinEvent';
import { recordBlurt, checkinMethodFor } from '../blurtService';
import { logEvent } from '../../logging/logEvent';
import { setActiveUserId } from '../../storage/userScope';
import { capture } from '../../analytics/posthog';
import { resolveFlag } from '../../analytics/featureFlags';

jest.mock('@react-native-async-storage/async-storage', () =>
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  require('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);
jest.mock('../../analytics/posthog', () => ({
  capture: jest.fn(),
  getPostHog: jest.fn(() => null),
}));
jest.mock('expo-file-system/legacy', () => ({
  documentDirectory: 'file:///docs/',
  getInfoAsync: jest.fn(async () => ({ exists: true })),
  makeDirectoryAsync: jest.fn(async () => {}),
  moveAsync: jest.fn(async () => {}),
  deleteAsync: jest.fn(async () => {}),
}));

const SECRET = 'mitochondria is the powerhouse SECRET-BLURT';
const ALLOWED = ['subjectId', 'topicId', 'confidence', 'noteLen', 'checkin_method', 'selfMark'];

beforeEach(async () => {
  (capture as jest.Mock).mockClear();
  await AsyncStorage.clear();
  setActiveUserId('uidA');
});

describe('analytics never carry blurt content', () => {
  it('buildCheckinPayload drops everything outside the allow-list', () => {
    const blurtLike = {
      id: 'b1',
      text: SECRET,
      photoFile: 'b1.jpg',
      tempPhotoUri: 'file:///cache/x.jpg',
      felt: 4,
      saved: 3,
    };
    const payload = buildCheckinPayload({
      ...blurtLike,
      subjectId: 's1',
      topicId: 't1',
      confidence: 3,
      noteLen: 0,
      method: 'photo',
      selfMark: 'some',
    });
    expect(Object.keys(payload).every((k) => ALLOWED.includes(k))).toBe(true);
    const json = JSON.stringify(payload);
    expect(json).not.toContain('SECRET');
    expect(json).not.toContain('.jpg');
    expect(json).not.toContain('file://');
    expect(payload).toMatchObject({ checkin_method: 'photo', selfMark: 'some' });
  });

  it('tap check-ins carry no selfMark', () => {
    const p = buildCheckinPayload({
      subjectId: 's',
      topicId: 't',
      confidence: 2,
      noteLen: 3,
      method: 'tap',
      selfMark: 'most',
    });
    expect(p.selfMark).toBeUndefined();
    expect(p.checkin_method).toBe('tap');
  });

  it('recording a blurt sends nothing to PostHog; the check-in event has no text', async () => {
    const blurt = await recordBlurt({
      topicId: 't1',
      subjectId: 's1',
      attemptId: 'a1',
      text: SECRET,
      tempPhotoUri: 'file:///cache/x.jpg',
      selfMark: 'not_much',
      felt: 4,
      saved: 2,
    });
    expect(capture).not.toHaveBeenCalled();
    expect(blurt.text).toBe(SECRET); // stored locally

    await logEvent(
      'practice_checkin_saved',
      buildCheckinPayload({
        ...blurt,
        confidence: blurt.saved,
        noteLen: 0,
        method: checkinMethodFor(blurt.text ?? '', 'x'),
      }),
    );
    const sent = JSON.stringify((capture as jest.Mock).mock.calls);
    expect(sent).not.toContain('SECRET');
    expect(sent).not.toContain('.jpg');
    // local log mirror (Logs screen) is clean too
    const logs = await AsyncStorage.getItem('NE_LOGS_V1_uidA');
    expect(logs).not.toContain('SECRET');
  });

  it('checkin method: photo > typed > tap', () => {
    expect(checkinMethodFor('x', 'file:///p.jpg')).toBe('photo');
    expect(checkinMethodFor('  hi ', null)).toBe('typed');
    expect(checkinMethodFor('   ', null)).toBe('tap');
  });
});

describe('blurt_enabled flag resolution (fail-open)', () => {
  it('defaults ON when flags are missing', () => {
    expect(resolveFlag(undefined, true)).toBe(true);
  });
  it('honours an explicit off', () => {
    expect(resolveFlag(false, true)).toBe(false);
    expect(resolveFlag('control', true)).toBe(false);
    expect(resolveFlag(true, true)).toBe(true);
  });
});
