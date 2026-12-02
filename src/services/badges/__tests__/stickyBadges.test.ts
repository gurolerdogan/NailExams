/* QA 2.0: streak_3/7/30 earned (seen) on 1.x stay earned after the weekly-rhythm re-base. */
import AsyncStorage from '@react-native-async-storage/async-storage';

import { loadEarnedBadgeIds, checkForNewBadges } from '../badgeService';
import { setActiveUserId } from '../../storage/userScope';
import { STORAGE_KEYS } from '../../storage/keys';
import { BADGE_CATALOG } from '../../../types/badges';

jest.mock('@react-native-async-storage/async-storage', () =>
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  require('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);

beforeEach(async () => {
  await AsyncStorage.clear();
  setActiveUserId('u1');
  jest.useFakeTimers();
  jest.setSystemTime(new Date(2026, 11, 9, 12));
});
afterEach(() => jest.useRealTimers());

it('a 1.8 student who saw streak_3/7/30 keeps all three with no qualifying 2.0 history', async () => {
  await AsyncStorage.setItem(
    `${STORAGE_KEYS.badgesSeenV1}_u1`,
    JSON.stringify(['streak_3', 'streak_7', 'streak_30']),
  );
  // one check-in only: the re-based rules alone would award none of them
  await AsyncStorage.setItem(
    `NE_ATTEMPTS_V1_u1`,
    JSON.stringify([
      { id: 'a', subjectId: 's', topicId: 't', ts: Date.now() - 1000, confidence: 3 },
    ]),
  );
  const earned = await loadEarnedBadgeIds();
  expect(earned).toEqual(expect.arrayContaining(['streak_3', 'streak_7', 'streak_30']));
  expect(await checkForNewBadges()).not.toEqual(expect.arrayContaining(['streak_3']));
});

it('a brand-new student does not get them for free', async () => {
  const earned = await loadEarnedBadgeIds();
  expect(earned).not.toContain('streak_3');
  expect(earned).not.toContain('streak_7');
  expect(earned).not.toContain('streak_30');
});

it('no badge copy uses streak / in-a-row / loss language', () => {
  for (const b of BADGE_CATALOG) {
    if (!b.id.startsWith('streak_')) continue;
    expect(`${b.name} ${b.description}`).not.toMatch(
      /streak|in a row|every day|don.t|lose|miss|break/i,
    );
  }
});
