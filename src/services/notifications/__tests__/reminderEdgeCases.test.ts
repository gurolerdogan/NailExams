/* QA 1.8.0 — edge cases for the kind-rhythm schedule that the feature tests don't cover:
 * UK DST changes, exam-day boundaries, the "~6 reminders over 10 days" decision, rest days,
 * and Children's Code copy on every slot. Runs in Europe/London (jest.globalSetup.js). */
import {
  WINDOW_DAYS,
  buildReminderSchedule,
  buildWeeklySummary,
  nextWeeklySummaryDate,
  type ReminderInput,
} from '../reminderSchedule';
import {
  BACKOFF_REMINDER,
  EXTRA_REMINDERS,
  GENERIC_REMINDERS,
  PLANNED_REMINDERS,
  WEEKLY_FRESH_START,
  WEEKLY_SUMMARY,
  WEEKLY_SUMMARY_REDOS,
  WEEKLY_SUMMARY_WON_BACK,
} from '../../../notifications/messages';
import type { Activity } from '../activity';

const EVERY_WEEKLY = [
  ...WEEKLY_FRESH_START,
  ...WEEKLY_SUMMARY,
  ...WEEKLY_SUMMARY_REDOS,
  ...WEEKLY_SUMMARY_WON_BACK,
];
const NO_MARKS = { entries: [], redoItems: [] };

const d = (y: number, m: number, day: number, h = 12, min = 0) =>
  new Date(y, m - 1, day, h, min, 0, 0);
const isoOf = (x: Date) =>
  `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}-${String(x.getDate()).padStart(2, '0')}`;
const hm = (x: Date) => x.getHours() * 60 + x.getMinutes();

function input(over: Partial<ReminderInput> = {}): ReminderInput {
  return {
    now: d(2026, 12, 1, 10),
    activity: [],
    examDates: [],
    sentTimes: [],
    ...over,
  };
}

const attemptAt = (ts: Date): Activity => ({ ts: ts.getTime() });

describe('test environment', () => {
  it('runs in UK time with DST (guards the DST tests below)', () => {
    expect(d(2026, 7, 1).getTimezoneOffset()).toBe(-60); // BST
    expect(d(2026, 12, 1).getTimezoneOffset()).toBe(0); // GMT
  });
});

describe('DST', () => {
  const learnedAt = (h: number, min: number, days: Date[]) =>
    days.map((x) => {
      const t = new Date(x);
      t.setHours(h, min, 0, 0);
      return attemptAt(t);
    });

  it('autumn fall-back (Sun 25 Oct 2026): every reminder stays at 18:00 local, one per calendar day', () => {
    // No check-ins: 2 daily, then every other day, straddling the 25-hour day.
    const slots = buildReminderSchedule(input({ now: d(2026, 10, 22, 10) }));
    expect(slots.length).toBeGreaterThan(0);
    for (const s of slots) expect(hm(s.date)).toBe(18 * 60);
    const days = slots.map((s) => isoOf(s.date));
    expect(new Set(days).size).toBe(days.length);
    // Back-off cadence is computed on calendar days, so the 25-hour day doesn't shift it.
    expect(days).toEqual([
      '2026-10-22',
      '2026-10-23',
      '2026-10-25',
      '2026-10-27',
      '2026-10-29',
      '2026-10-31',
    ]);
  });

  it('spring forward (Sun 28 Mar 2027): reminders stay at the learned local time', () => {
    const history = learnedAt(19, 30, [
      d(2027, 3, 20),
      d(2027, 3, 21),
      d(2027, 3, 22),
      d(2027, 3, 23),
    ]);
    const slots = buildReminderSchedule(input({ now: d(2027, 3, 27, 9), activity: history }));
    expect(slots.length).toBeGreaterThan(0);
    for (const s of slots) expect(hm(s.date)).toBe(19 * 60 + 30);
    expect(slots.map((s) => isoOf(s.date))).toContain('2027-03-28');
  });

  it('learns the usual time in local hours across a DST change', () => {
    // Check-ins at 20:00 local on both sides of 25 Oct (BST then GMT).
    const history = learnedAt(20, 0, [
      d(2026, 10, 23),
      d(2026, 10, 24),
      d(2026, 10, 26),
      d(2026, 10, 27),
    ]);
    const slots = buildReminderSchedule(input({ now: d(2026, 10, 28, 9), activity: history }));
    for (const s of slots) expect(hm(s.date)).toBe(20 * 60);
  });

  it('weekly summary on the fall-back Sunday is still 20:00 local', () => {
    const s = nextWeeklySummaryDate(d(2026, 10, 22, 10));
    expect(isoOf(s)).toBe('2026-10-25');
    expect(hm(s)).toBe(20 * 60);
  });
});

describe('cadence (DECISIONS 2026-11-29: ~6 reminders over 10 days, then silence)', () => {
  it('a student who never opens the app again gets exactly 6, and the back-off line once', () => {
    const slots = buildReminderSchedule(input());
    expect(slots).toHaveLength(6);
    expect(slots.filter((s) => s.backoff)).toHaveLength(1);
    expect(slots.filter((s) => s.body === BACKOFF_REMINDER.body)).toHaveLength(1);
    const last = slots[slots.length - 1].date;
    expect((last.getTime() - d(2026, 12, 1, 0).getTime()) / 86_400_000).toBeLessThan(WINDOW_DAYS);
  });

  it('never schedules two main reminders on the same day, and none in the past', () => {
    const now = d(2026, 12, 1, 18, 30); // just after today's slot
    const slots = buildReminderSchedule(input({ now }));
    const days = slots.map((s) => isoOf(s.date));
    expect(new Set(days).size).toBe(days.length);
    for (const s of slots) expect(s.date.getTime()).toBeGreaterThan(now.getTime());
  });

  it('first day after sign-up with no data: generic copy, no topic data in the payload', () => {
    const slots = buildReminderSchedule(input());
    expect(slots.length).toBeGreaterThan(0);
    for (const s of slots) expect(s.data).toEqual({ type: 'reminder' });
  });
});

describe('exam dates', () => {
  it('final exam is today: no reminder today or after (founder, batch 4)', () => {
    const exams = [{ subjectId: 's1', date: '2026-12-01' }];
    expect(buildReminderSchedule(input({ examDates: exams }))).toEqual([]);
    expect(buildWeeklySummary(NO_MARKS, d(2026, 12, 1, 10), exams)).toBeNull();
  });

  it('final exam is tomorrow: tonight is the last reminder', () => {
    const slots = buildReminderSchedule(
      input({ examDates: [{ subjectId: 's1', date: '2026-12-02' }] }),
    );
    expect(slots.map((s) => isoOf(s.date))).toEqual(['2026-12-01']);
  });

  it('weekly summary is not sent on the day of the last exam (a Sunday)', () => {
    // Next Sunday after Tue 1 Dec is 6 Dec.
    expect(
      buildWeeklySummary(NO_MARKS, d(2026, 12, 1, 10), [{ subjectId: 's1', date: '2026-12-06' }]),
    ).toBeNull();
    expect(
      buildWeeklySummary(NO_MARKS, d(2026, 12, 1, 10), [{ subjectId: 's1', date: '2026-12-07' }]),
    ).not.toBeNull();
  });

  it('exam yesterday, nothing else: no reminders and no weekly summary', () => {
    const exams = [{ subjectId: 's1', date: '2026-11-30' }];
    expect(buildReminderSchedule(input({ examDates: exams }))).toEqual([]);
    expect(buildWeeklySummary(NO_MARKS, d(2026, 12, 1, 10), exams)).toBeNull();
  });

  it('one exam passed, another still ahead: reminders keep going until the later one', () => {
    const exams = [
      { subjectId: 's1', date: '2026-11-20' },
      { subjectId: 's2', date: '2026-12-03' },
    ];
    const days = buildReminderSchedule(input({ examDates: exams })).map((s) => isoOf(s.date));
    expect(days.length).toBeGreaterThan(0);
    expect(days.every((x) => x <= '2026-12-03')).toBe(true);
  });

  it('exam dates out of order are handled (latest wins)', () => {
    const exams = [
      { subjectId: 's2', date: '2027-06-20' },
      { subjectId: 's1', date: '2026-11-01' },
    ];
    expect(buildReminderSchedule(input({ examDates: exams })).length).toBeGreaterThan(0);
  });
});

describe('study days', () => {
  it('no reminders on rest days: Mon–Fri study days stay quiet at the weekend', () => {
    // Rebuild each morning after a check-in yesterday, collecting what would fire that day.
    const fired: string[] = [];
    for (let i = 0; i < 10; i++) {
      const now = d(2026, 12, 1 + i, 9);
      const yesterday = d(2026, 12, i, 18, 30);
      const slots = buildReminderSchedule(
        input({ now, studyDays: [0, 1, 2, 3, 4], activity: [attemptAt(yesterday)] }),
      );
      const today = slots.find((s) => isoOf(s.date) === isoOf(now));
      if (today) fired.push(isoOf(now));
    }
    expect(fired).not.toContain('2026-12-05');
    expect(fired).not.toContain('2026-12-06');
    expect(fired).toContain('2026-12-07');
  });

  it('anything done today (a log, a redo, a rating) → no reminder today', () => {
    const slots = buildReminderSchedule(input({ activity: [attemptAt(d(2026, 12, 1, 9))] }));
    expect(slots.map((s) => isoOf(s.date))).not.toContain('2026-12-01');
  });

  it('no study days picked → no reminders', () => {
    expect(buildReminderSchedule(input({ studyDays: [] }))).toEqual([]);
  });
});

describe("Children's Code copy on real generated slots", () => {
  const banned =
    /streak|don't break|falling behind|miss out|last chance|hurry|lose|losing|before it's too late|!/i;
  it('no loss-aversion, urgency or exclamation in any generated reminder or weekly summary', () => {
    const summaries = new Map(
      ['2026-12-01', '2026-12-02', '2026-12-04'].map((x) => [x, '2 redos (Maths)'] as const),
    );
    const all = [
      ...buildReminderSchedule(input()),
      ...buildReminderSchedule(input({ summaries })),
      ...EVERY_WEEKLY,
      ...GENERIC_REMINDERS,
      ...PLANNED_REMINDERS,
      ...EXTRA_REMINDERS,
    ];
    const weekly = [buildWeeklySummary(NO_MARKS, d(2026, 12, 1, 10))];
    for (const m of [...all, ...weekly]) {
      expect(m).not.toBeNull();
      expect(`${m!.title} ${m!.body}`).not.toMatch(banned);
    }
  });
});
