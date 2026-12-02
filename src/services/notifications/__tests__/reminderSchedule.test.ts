import {
  BACKOFF_AFTER,
  DEFAULT_MINUTES,
  buildReminderSchedule,
  buildWeeklySummary,
  examsAreOver,
  ignoredSinceLastCheckin,
  learnUsualMinutes,
  nextWeeklySummaryDate,
  shortTopicName,
  type ReminderInput,
} from '../reminderSchedule';
import { BACKOFF_REMINDER, WEEKLY_FRESH_START } from '../../../notifications/messages';
import type { PracticeAttempt } from '../../../types/practice';
import type { PlanSession, WeeklyPlan } from '../../../types/plan';

// Calendar used throughout: Sun 29 Nov 2026, Mon 30 Nov, Tue 1 Dec … Sun 6 Dec. No DST in Dec.
const at = (m: number, d: number, h = 12, min = 0) => new Date(2026, m - 1, d, h, min, 0, 0);
const iso = (m: number, d: number) =>
  `2026-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;

let n = 0;
function attempt(
  ts: Date,
  confidence: PracticeAttempt['confidence'] = 3,
  topicId = 't1',
): PracticeAttempt {
  n++;
  return { id: `a${n}`, subjectId: 's1', topicId, ts: ts.getTime(), confidence };
}

function session(date: string, topicId = 't1', subjectId = 's1'): PlanSession {
  return {
    id: `p-${date}-${topicId}`,
    date,
    subjectId,
    topicId,
    title: 'Maths — Quadratics',
    status: 'PLANNED',
    createdAt: 0,
    updatedAt: 0,
  };
}

function plan(sessions: PlanSession[], planStart = sessions[0]?.date ?? iso(12, 1)): WeeklyPlan {
  return {
    id: 'plan',
    planStart,
    weekStart: planStart,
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

function input(over: Partial<ReminderInput> = {}): ReminderInput {
  return {
    now: at(12, 1, 10),
    attempts: [],
    plan: null,
    topicNames: new Map([
      ['t1', 'Algebra: Quadratics'],
      ['t2', 'Geometry: Circle theorems'],
    ]),
    subjectNames: new Map([['s1', 'Maths']]),
    examDates: [],
    sentTimes: [],
    ...over,
  };
}

const hm = (d: Date) => d.getHours() * 60 + d.getMinutes();
const dayOf = (d: Date) => `${d.getMonth() + 1}/${d.getDate()}`;

// Check-ins at a given time, but well before "now" so back-off isn't involved.
function usualAt(h: number, min: number, days = [20, 21, 22, 23]): PracticeAttempt[] {
  return days.map((d) => attempt(at(11, d, h, min)));
}

describe('learnUsualMinutes', () => {
  const now = at(12, 1, 10);

  it('defaults to 18:00 with fewer than 3 check-in days', () => {
    expect(learnUsualMinutes([], now)).toBe(DEFAULT_MINUTES);
    expect(learnUsualMinutes(usualAt(19, 0, [25, 26]), now)).toBe(DEFAULT_MINUTES);
  });

  it('uses the median first check-in of each day, rounded down to 15 min', () => {
    const attempts = [
      attempt(at(11, 26, 19, 10)),
      attempt(at(11, 27, 19, 40)),
      attempt(at(11, 27, 22, 0)), // later check-in the same day is ignored
      attempt(at(11, 28, 20, 5)),
    ];
    expect(learnUsualMinutes(attempts, now)).toBe(19 * 60 + 30);
  });

  it('never goes later than 21:30', () => {
    expect(learnUsualMinutes(usualAt(23, 15), now)).toBe(21 * 60 + 30);
  });

  it('never goes earlier than 07:00', () => {
    expect(learnUsualMinutes(usualAt(5, 30), now)).toBe(7 * 60);
  });

  it('ignores check-ins older than 28 days', () => {
    expect(learnUsualMinutes(usualAt(20, 0, [1, 2, 3, 4]), now)).toBe(DEFAULT_MINUTES);
  });
});

describe('buildReminderSchedule', () => {
  it('schedules one-shot reminders across the next 10 days at 18:00 by default, with generic copy', () => {
    const slots = buildReminderSchedule(input());
    expect(slots[0].date).toEqual(at(12, 1, 18, 0));
    expect(slots[1].date).toEqual(at(12, 2, 18, 0));
    expect(slots[slots.length - 1].date).toEqual(at(12, 10, 18, 0));
    for (const s of slots) {
      expect(s.data).toEqual({ type: 'reminder' });
      expect(s.title).toBe('NailExams');
    }
  });

  it('fires at the learned usual time', () => {
    const slots = buildReminderSchedule(input({ attempts: usualAt(19, 40) }));
    expect(slots.every((s) => hm(s.date) === 19 * 60 + 30)).toBe(true);
  });

  it('caps a late learner at 21:30', () => {
    const slots = buildReminderSchedule(input({ attempts: usualAt(23, 50) }));
    expect(slots.length).toBeGreaterThan(0);
    expect(slots.every((s) => hm(s.date) === 21 * 60 + 30)).toBe(true);
  });

  it("skips today once today's time has passed", () => {
    const slots = buildReminderSchedule(input({ now: at(12, 1, 18, 30) }));
    expect(dayOf(slots[0].date)).toBe('12/2');
    expect(slots.some((s) => dayOf(s.date) === '12/1')).toBe(false);
  });

  it('skips today when the student already checked in today', () => {
    const slots = buildReminderSchedule(input({ attempts: [attempt(at(12, 1, 8))] }));
    expect(dayOf(slots[0].date)).toBe('12/2');
  });

  describe('topic naming', () => {
    it("names that day's planned topic and subject, without the domain prefix", () => {
      const slots = buildReminderSchedule(
        input({ plan: plan([session(iso(12, 1)), session(iso(12, 2), 't2')]) }),
      );
      expect(slots[0].title).toBe('Tonight: Quadratics (Maths)');
      expect(slots[0].data).toEqual({ type: 'reminder', topicId: 't1', subjectId: 's1' });
      expect(slots[1].title).toBe('Tonight: Circle theorems (Maths)');
    });

    it('mentions other topics planned the same day', () => {
      const slots = buildReminderSchedule(
        input({ plan: plan([session(iso(12, 1)), session(iso(12, 1), 't2')]) }),
      );
      expect(slots[0].body).toMatch(/1 more planned too\.$/);
    });

    it('says "Today" instead of "Tonight" for a morning learner', () => {
      const slots = buildReminderSchedule(
        input({
          now: at(12, 1, 6),
          attempts: usualAt(7, 40),
          plan: plan([session(iso(12, 1))]),
        }),
      );
      expect(slots[0].title).toBe('Today: Quadratics (Maths)');
    });

    it('falls back to the session title when the topic no longer exists', () => {
      const slots = buildReminderSchedule(
        input({
          topicNames: new Map(),
          subjectNames: new Map(),
          plan: plan([session(iso(12, 1), 'gone')]),
        }),
      );
      expect(slots[0].title).toBe('Tonight: Quadratics (Maths)');
    });

    it('skips rest days inside the plan and uses generic copy after the plan ends', () => {
      const slots = buildReminderSchedule(
        input({ plan: plan([session(iso(12, 1)), session(iso(12, 3))]) }),
      );
      expect(slots.map((s) => dayOf(s.date)).slice(0, 2)).toEqual(['12/1', '12/3']);
      expect(slots[1].title).toBe('Tonight: Quadratics (Maths)');
      // 5 Dec is after the plan's last session: generic copy, no topic.
      expect(dayOf(slots[2].date)).toBe('12/5');
      expect(slots[2].data).toEqual({ type: 'reminder' });
      expect(slots[2].title).toBe('NailExams');
    });

    it('ignores sessions already marked DONE', () => {
      const done = { ...session(iso(12, 1)), status: 'DONE' as const };
      const slots = buildReminderSchedule(input({ plan: plan([done, session(iso(12, 1), 't2')]) }));
      expect(slots[0].title).toBe('Tonight: Circle theorems (Maths)');
    });
  });

  describe('back-off', () => {
    it(`drops to every other day after ${BACKOFF_AFTER} ignored reminders, saying so once`, () => {
      const lastCheckin = attempt(at(11, 28, 18, 30));
      const sentTimes = [at(11, 29, 18).getTime(), at(11, 30, 18).getTime()];
      const slots = buildReminderSchedule(input({ attempts: [lastCheckin], sentTimes }));

      expect(slots.map((s) => dayOf(s.date))).toEqual(['12/2', '12/4', '12/6', '12/8', '12/10']);
      expect(slots[0].backoff).toBe(true);
      expect(slots[0].body).toBe(BACKOFF_REMINDER.body);
      expect(slots.slice(1).every((s) => !s.backoff)).toBe(true);
    });

    it('simulates back-off forward for a student who stops opening the app', () => {
      // Nothing delivered yet: 2 daily reminders, then every other day, then silence
      // when the 10-day window runs out.
      const slots = buildReminderSchedule(input());
      expect(slots.map((s) => dayOf(s.date))).toEqual([
        '12/1',
        '12/2',
        '12/4',
        '12/6',
        '12/8',
        '12/10',
      ]);
      expect(slots.map((s) => s.backoff)).toEqual([false, false, true, false, false, false]);
      expect(slots[2].body).toBe(BACKOFF_REMINDER.body);
    });

    it('rebuilding the same day does not change the schedule', () => {
      const first = buildReminderSchedule(input());
      const again = buildReminderSchedule(input({ now: at(12, 1, 11) }));
      expect(again.map((s) => s.date.getTime())).toEqual(first.map((s) => s.date.getTime()));
    });

    it('a check-in after the reminders resets the back-off', () => {
      const sentTimes = [at(11, 29, 18).getTime(), at(11, 30, 18).getTime()];
      const slots = buildReminderSchedule(
        input({ attempts: [attempt(at(11, 30, 19))], sentTimes }),
      );
      // Back to daily for the first two, exactly like a fresh start.
      expect(slots.map((s) => dayOf(s.date)).slice(0, 3)).toEqual(['12/1', '12/2', '12/4']);
      expect(slots[0].backoff).toBe(false);
    });

    it('keeps the planned topic in the title of the back-off reminder', () => {
      const sentTimes = [at(11, 29, 18).getTime(), at(11, 30, 18).getTime()];
      const slots = buildReminderSchedule(
        input({ sentTimes, plan: plan([session(iso(12, 2))], iso(11, 25)) }),
      );
      expect(slots[0].title).toBe('Tonight: Quadratics (Maths)');
      expect(slots[0].body).toBe(BACKOFF_REMINDER.body);
    });

    it('counts only delivered reminders since the last check-in', () => {
      const now = at(12, 1, 10);
      const sent = [at(11, 28, 18).getTime(), at(11, 30, 18).getTime(), at(12, 2, 18).getTime()];
      expect(ignoredSinceLastCheckin(sent, [attempt(at(11, 29, 9))], now)).toBe(1);
      expect(ignoredSinceLastCheckin(sent, [], now)).toBe(2);
    });
  });

  describe('exam dates', () => {
    it('last reminder is the evening before the last exam (none on exam day)', () => {
      const slots = buildReminderSchedule(
        input({
          examDates: [
            { subjectId: 's1', date: iso(12, 3) },
            { subjectId: 's2', date: iso(12, 4) },
          ],
        }),
      );
      expect(slots.map((s) => dayOf(s.date))).toEqual(['12/1', '12/2']);
      expect(slots.every((s) => s.date < at(12, 4, 0, 0))).toBe(true);
    });

    it('schedules nothing once every exam is over', () => {
      const examDates = [{ subjectId: 's1', date: iso(11, 30) }];
      expect(examsAreOver(examDates, at(12, 1))).toBe(true);
      expect(buildReminderSchedule(input({ examDates }))).toEqual([]);
    });

    it('keeps going with no exam dates set', () => {
      expect(examsAreOver(undefined, at(12, 1))).toBe(false);
      expect(buildReminderSchedule(input({ examDates: undefined }))).not.toHaveLength(0);
    });
  });

  it('never uses streak, shame or loss-aversion copy', () => {
    const shame = /streak|behind|don'?t break|miss(ed|ing)?|lose|falling|hurry|last chance/i;
    const all = [
      ...buildReminderSchedule(input()),
      ...buildReminderSchedule(
        input({ plan: plan([session(iso(12, 1)), session(iso(12, 1), 't2')]) }),
      ),
      ...buildReminderSchedule(
        input({ sentTimes: [at(11, 29, 18).getTime(), at(11, 30, 18).getTime()] }),
      ),
    ];
    for (const s of all) {
      expect(`${s.title} ${s.body}`).not.toMatch(shame);
    }
  });
});

describe('shortTopicName', () => {
  it('strips a "Domain: " prefix only', () => {
    expect(shortTopicName('Algebra: Quadratics')).toBe('Quadratics');
    expect(shortTopicName('Quadratics')).toBe('Quadratics');
  });
});

describe('weekly summary', () => {
  it('lands on the coming Sunday at 8pm', () => {
    expect(nextWeeklySummaryDate(at(12, 1, 10))).toEqual(at(12, 6, 20));
    expect(nextWeeklySummaryDate(at(11, 29, 19))).toEqual(at(11, 29, 20));
    expect(nextWeeklySummaryDate(at(11, 29, 21))).toEqual(at(12, 6, 20));
  });

  it('a zero week gets a kind fresh-start message, never "0 check-ins"', () => {
    const s = buildWeeklySummary([], at(12, 1, 10));
    expect(s).not.toBeNull();
    expect(WEEKLY_FRESH_START.map((m) => m.body)).toContain(s!.body);
    expect(s!.title).toBe('New week, fresh start');
    expect(`${s!.title} ${s!.body}`).not.toMatch(/\b0\b|momentum|streak/i);
  });

  it('counts check-ins and topics for a non-zero week', () => {
    const attempts = [
      attempt(at(11, 30, 18), 2, 't1'),
      attempt(at(12, 1, 9), 3, 't1'),
      attempt(at(12, 1, 9), 3, 't2'),
    ];
    const s = buildWeeklySummary(attempts, at(12, 1, 10))!;
    expect(s.data).toEqual({ type: 'weekly' });
    expect(s.body).toMatch(/^3 check-ins/);
    expect(`${s.title} ${s.body}`).not.toMatch(/momentum|streak/i);
  });

  it('leads with topics that turned green, with correct plurals', () => {
    const attempts = [attempt(at(11, 20), 2, 't1'), attempt(at(12, 1, 9), 5, 't1')];
    const s = buildWeeklySummary(attempts, at(12, 1, 10))!;
    expect(s.body).toMatch(/1 topic (turned|went) green/);
    expect(s.body).not.toMatch(/\b1 (topics|check-ins)\b/);
  });

  it('only counts the week the summary lands in', () => {
    // Sunday 9pm: the summary is for next week, so this week's check-ins don't count.
    const s = buildWeeklySummary([attempt(at(11, 29, 18), 4)], at(11, 29, 21))!;
    expect(s.title).toBe('New week, fresh start');
  });

  it('sends nothing after the last exam', () => {
    expect(
      buildWeeklySummary([], at(12, 1, 10), [{ subjectId: 's1', date: iso(12, 4) }]),
    ).toBeNull();
  });
});
