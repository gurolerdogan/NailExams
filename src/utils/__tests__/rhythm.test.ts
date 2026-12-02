import { computeWeeklyRhythm, rhythmLabel, rhythmPopupCopy, RHYTHM_DAYS } from '../rhythm';
import { computeEarnedBadges } from '../../services/badges/badgeService';
import { BADGE_BY_ID } from '../../types/badges';
import type { PracticeAttempt } from '../../types/practice';

jest.mock('@react-native-async-storage/async-storage', () => ({}));

// Thu 10 Dec 2026, 15:00 (Europe/London). Week = Mon 7 – Sun 13 Dec.
const NOW = new Date(2026, 11, 10, 15, 0);
const at = (m: number, d: number, h = 18) => new Date(2026, m - 1, d, h, 0).getTime();
let n = 0;
const a = (ts: number, topicId = 't1'): PracticeAttempt => ({
  id: `a${n++}`,
  subjectId: 's1',
  topicId,
  ts,
  confidence: 3,
});

describe('computeWeeklyRhythm', () => {
  it('counts distinct check-in days this Mon–Sun week, not check-ins', () => {
    const r = computeWeeklyRhythm(
      [a(at(12, 7)), a(at(12, 7, 20), 't2'), a(at(12, 9)), a(at(12, 6))],
      NOW,
      5,
    );
    expect(r.daysThisWeek).toBe(2); // Sun 6 Dec belongs to last week
    expect(r.target).toBe(5);
    expect(rhythmLabel(r)).toBe('2 of 5 days');
  });

  it('a missed day never lowers anything (no loss aversion)', () => {
    const before = computeWeeklyRhythm(
      [a(at(12, 1)), a(at(12, 2)), a(at(12, 3))],
      new Date(2026, 11, 3, 21),
      5,
    );
    const after = computeWeeklyRhythm([a(at(12, 1)), a(at(12, 2)), a(at(12, 3))], NOW, 5); // a week later, nothing new
    expect(after.rhythmWeeks).toBe(before.rhythmWeeks);
    expect(after.revisionDays).toBe(before.revisionDays);
  });

  it('rhythm weeks need min(3, study days) check-in days, and need not be consecutive', () => {
    const attempts = [
      a(at(11, 2)),
      a(at(11, 3)),
      a(at(11, 4)), // week of 2 Nov: 3 days
      a(at(11, 16)),
      a(at(11, 17)), // week of 16 Nov: 2 days
      a(at(12, 7)),
      a(at(12, 8)),
      a(at(12, 9)), // this week: 3 days
    ];
    expect(computeWeeklyRhythm(attempts, NOW, 5).rhythmWeeks).toBe(2);
    expect(computeWeeklyRhythm(attempts, NOW, 2).rhythmWeeks).toBe(3); // 2-day plan: 2 days is a rhythm
    expect(RHYTHM_DAYS).toBe(3);
  });

  it('defaults and clamps the target', () => {
    expect(computeWeeklyRhythm([], NOW, 0).target).toBe(5);
    expect(computeWeeklyRhythm([], NOW, 9).target).toBe(7);
    expect(computeWeeklyRhythm([], NOW).daysThisWeek).toBe(0);
  });

  it('ignores attempts after now', () => {
    expect(computeWeeklyRhythm([a(at(12, 11))], NOW, 5).daysThisWeek).toBe(0);
  });
});

describe('rhythm popup copy (Children’s Code: no streak, no loss aversion, no "!")', () => {
  const banned = /streak|don.t|lose|lost|break|miss|tomorrow|keep it going|!/i;
  it.each([
    [1, 5],
    [2, 5],
    [5, 5],
    [6, 5],
    [1, 1],
  ])('%i of %i days', (days, target) => {
    const c = rhythmPopupCopy(days, target);
    expect(`${c.title} ${c.body}`).not.toMatch(banned);
  });
  it('one meaning for "rhythm": the popup calls 3 days a rhythm week, the same as the badge', () => {
    expect(rhythmPopupCopy(3, 5, 3).body).toBe('That’s a rhythm week. Anything more is a bonus.');
    expect(rhythmPopupCopy(3, 5).body).toContain('rhythm week'); // default rhythmDays = min(3, target)
    expect(rhythmPopupCopy(5, 5, 3).body).toBe('Every planned day done. Anything more is a bonus.');
    expect(rhythmPopupCopy(5, 5, 3).body).not.toContain('rhythm');
  });
  it('never sounds like a to-do list below the target (W3)', () => {
    expect(rhythmPopupCopy(2, 5, 3).body).toBe('Nice and steady.');
    expect(rhythmPopupCopy(4, 5, 3).body).toBe('Nice and steady.');
  });
});

describe('re-based streak badges', () => {
  const rhythm = (rhythmWeeks: number, revisionDays: number) => ({
    daysThisWeek: 0,
    rhythmWeeks,
    revisionDays,
  });
  const earned = (r: ReturnType<typeof rhythm>) => computeEarnedBadges([], [], [], null, r, null);

  it('streak_3 = one week with a rhythm; streak_7 = 4 weeks; streak_30 = 30 different days', () => {
    expect(earned(rhythm(0, 2)).has('streak_3')).toBe(false);
    expect(earned(rhythm(1, 3)).has('streak_3')).toBe(true);
    expect(earned(rhythm(3, 20)).has('streak_7')).toBe(false);
    expect(earned(rhythm(4, 20)).has('streak_7')).toBe(true);
    expect(earned(rhythm(4, 29)).has('streak_30')).toBe(false);
    expect(earned(rhythm(4, 30)).has('streak_30')).toBe(true);
  });

  it('badge copy says nothing about days in a row', () => {
    for (const id of ['streak_3', 'streak_7', 'streak_30'] as const) {
      const b = BADGE_BY_ID.get(id)!;
      expect(`${b.name} ${b.description}`).not.toMatch(/streak|in a row|every day/i);
    }
  });
});
