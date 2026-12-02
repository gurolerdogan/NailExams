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
import { BACKOFF_REMINDER } from '../../../notifications/messages';
import type { PracticeAttempt } from '../../../types/practice';
import type { PlanSession, WeeklyPlan } from '../../../types/plan';

const d = (y: number, m: number, day: number, h = 12, min = 0) =>
  new Date(y, m - 1, day, h, min, 0, 0);
const isoOf = (x: Date) =>
  `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}-${String(x.getDate()).padStart(2, '0')}`;
const hm = (x: Date) => x.getHours() * 60 + x.getMinutes();

function input(over: Partial<ReminderInput> = {}): ReminderInput {
  return {
    now: d(2026, 12, 1, 10),
    attempts: [],
    plan: null,
    topicNames: new Map([['t1', 'Algebra: Quadratics']]),
    subjectNames: new Map([['s1', 'Maths']]),
    examDates: [],
    sentTimes: [],
    ...over,
  };
}

function attemptAt(ts: Date, topicId = 't1'): PracticeAttempt {
  return {
    id: `a-${ts.getTime()}-${topicId}`,
    subjectId: 's1',
    topicId,
    ts: ts.getTime(),
    confidence: 3,
  };
}

function session(date: string, topicId = 't1'): PlanSession {
  return {
    id: `p-${date}-${topicId}`,
    date,
    subjectId: 's1',
    topicId,
    title: 'Maths — Quadratics',
    status: 'PLANNED',
    createdAt: 0,
    updatedAt: 0,
  };
}

function plan(sessions: PlanSession[]): WeeklyPlan {
  const start = sessions[0].date;
  return {
    id: 'plan',
    planStart: start,
    weekStart: start,
    durationDays: 30,
    subjectIds: ['s1'],
    topicsPerDay: 1,
    topicOrder: 'round-robin',
    sessionsPerDay: 1,
    sessions,
    createdAt: 0,
    updatedAt: 0,
  };
}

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
    const slots = buildReminderSchedule(input({ now: d(2027, 3, 27, 9), attempts: history }));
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
    const slots = buildReminderSchedule(input({ now: d(2026, 10, 28, 9), attempts: history }));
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
    const slots = buildReminderSchedule(input({ topicNames: new Map(), subjectNames: new Map() }));
    expect(slots.length).toBeGreaterThan(0);
    for (const s of slots) expect(s.data).toEqual({ type: 'reminder' });
  });
});

describe('exam dates', () => {
  it('final exam is today: no reminder today or after (founder, batch 4)', () => {
    const exams = [{ subjectId: 's1', date: '2026-12-01' }];
    expect(buildReminderSchedule(input({ examDates: exams }))).toEqual([]);
    expect(buildWeeklySummary([], d(2026, 12, 1, 10), exams)).toBeNull();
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
      buildWeeklySummary([], d(2026, 12, 1, 10), [{ subjectId: 's1', date: '2026-12-06' }]),
    ).toBeNull();
    expect(
      buildWeeklySummary([], d(2026, 12, 1, 10), [{ subjectId: 's1', date: '2026-12-07' }]),
    ).not.toBeNull();
  });

  it('exam yesterday, nothing else: no reminders and no weekly summary', () => {
    const exams = [{ subjectId: 's1', date: '2026-11-30' }];
    expect(buildReminderSchedule(input({ examDates: exams }))).toEqual([]);
    expect(buildWeeklySummary([], d(2026, 12, 1, 10), exams)).toBeNull();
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

describe('plan edges', () => {
  it('no reminders on rest days: a Mon–Fri plan stays quiet at the weekend', () => {
    // Tue 1 Dec → Fri 11 Dec, weekdays only; student checking in daily so no back-off gaps.
    const weekdays = [
      '2026-12-01',
      '2026-12-02',
      '2026-12-03',
      '2026-12-04',
      '2026-12-07',
      '2026-12-08',
      '2026-12-09',
      '2026-12-10',
      '2026-12-11',
    ];
    const p = plan(weekdays.map((x) => session(x)));
    // Rebuild each morning after a check-in yesterday, collecting what would fire that day.
    const fired: string[] = [];
    for (let i = 0; i < 10; i++) {
      const now = d(2026, 12, 1 + i, 9);
      const yesterday = d(2026, 12, i, 18, 30);
      const slots = buildReminderSchedule(
        input({ now, plan: p, attempts: [attemptAt(yesterday)] }),
      );
      const today = slots.find((s) => isoOf(s.date) === isoOf(now));
      if (today) fired.push(isoOf(now));
    }
    expect(fired).not.toContain('2026-12-05');
    expect(fired).not.toContain('2026-12-06');
    expect(fired).toContain('2026-12-07');
  });

  it('every planned topic for today checked in → no reminder today', () => {
    const p = plan([session('2026-12-01', 't1'), session('2026-12-02', 't1')]);
    const slots = buildReminderSchedule(
      input({ plan: p, attempts: [attemptAt(d(2026, 12, 1, 9), 't1')] }),
    );
    expect(slots.map((s) => isoOf(s.date))).not.toContain('2026-12-01');
  });

  it('a plan whose sessions are all in the past falls back to generic copy', () => {
    const p = plan([session('2026-11-01'), session('2026-11-02')]);
    const slots = buildReminderSchedule(input({ plan: p }));
    expect(slots.length).toBeGreaterThan(0);
    for (const s of slots) expect(s.data).toEqual({ type: 'reminder' });
  });
});

describe("Children's Code copy on real generated slots", () => {
  const banned =
    /streak|don't break|falling behind|miss out|last chance|hurry|lose|losing|before it's too late|!/i;
  it('no loss-aversion, urgency or exclamation in any generated reminder or weekly summary', () => {
    const p = plan([session('2026-12-01'), session('2026-12-02'), session('2026-12-03')]);
    const all = [...buildReminderSchedule(input()), ...buildReminderSchedule(input({ plan: p }))];
    const weekly = [
      buildWeeklySummary([], d(2026, 12, 1, 10)),
      buildWeeklySummary([attemptAt(d(2026, 11, 30, 18))], d(2026, 12, 1, 10)),
    ];
    for (const m of [...all, ...weekly]) {
      expect(m).not.toBeNull();
      expect(`${m!.title} ${m!.body}`).not.toMatch(banned);
    }
  });
});
