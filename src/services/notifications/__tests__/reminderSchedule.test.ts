import {
  BACKOFF_AFTER,
  DEFAULT_MINUTES,
  buildReminderSchedule,
  buildWeeklySummary,
  examsAreOver,
  ignoredSinceLastActivity,
  learnUsualMinutes,
  nextWeeklySummaryDate,
  type ReminderInput,
} from '../reminderSchedule';
import { BACKOFF_REMINDER, WEEKLY_FRESH_START } from '../../../notifications/messages';
import type { Activity } from '../activity';
import type { MarkEntry, RedoItem } from '../../../types/marks';

// Calendar used throughout: Sun 29 Nov 2026, Mon 30 Nov, Tue 1 Dec … Sun 6 Dec. No DST in Dec.
const at = (m: number, d: number, h = 12, min = 0) => new Date(2026, m - 1, d, h, min, 0, 0);
const iso = (m: number, d: number) =>
  `2026-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;

/** Something the student did: a log, a redo, a blurt or a rating. */
const attempt = (ts: Date): Activity => ({ ts: ts.getTime() });

const DRILL = 'practice on Quadratics (Maths)';
const named = (...days: [number, number][]) =>
  new Map(days.map(([m, d]) => [iso(m, d), DRILL] as const));

function input(over: Partial<ReminderInput> = {}): ReminderInput {
  return {
    now: at(12, 1, 10),
    activity: [],
    examDates: [],
    sentTimes: [],
    ...over,
  };
}

const hm = (d: Date) => d.getHours() * 60 + d.getMinutes();
const dayOf = (d: Date) => `${d.getMonth() + 1}/${d.getDate()}`;

// Check-ins at a given time, but well before "now" so back-off isn't involved.
function usualAt(h: number, min: number, days = [20, 21, 22, 23]): Activity[] {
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
    const slots = buildReminderSchedule(input({ activity: usualAt(19, 40) }));
    expect(slots.every((s) => hm(s.date) === 19 * 60 + 30)).toBe(true);
  });

  it('caps a late learner at 21:30', () => {
    const slots = buildReminderSchedule(input({ activity: usualAt(23, 50) }));
    expect(slots.length).toBeGreaterThan(0);
    expect(slots.every((s) => hm(s.date) === 21 * 60 + 30)).toBe(true);
  });

  it("skips today once today's time has passed", () => {
    const slots = buildReminderSchedule(input({ now: at(12, 1, 18, 30) }));
    expect(dayOf(slots[0].date)).toBe('12/2');
    expect(slots.some((s) => dayOf(s.date) === '12/1')).toBe(false);
  });

  it('skips today when the student already checked in today', () => {
    const slots = buildReminderSchedule(input({ activity: [attempt(at(12, 1, 8))] }));
    expect(dayOf(slots[0].date)).toBe('12/2');
  });

  describe('naming what is on Today', () => {
    it("puts that day's list in the title, and generic copy on days with nothing to name", () => {
      const slots = buildReminderSchedule(
        input({ summaries: new Map([[iso(12, 1), '1 redo + practice on Moments (Maths)']]) }),
      );
      expect(slots[0].title).toBe('Tonight: 1 redo + practice on Moments (Maths)');
      expect(slots[1].title).toBe('NailExams');
    });

    it('carries no topic: a tap must not open a session from the old plan', () => {
      for (const s of buildReminderSchedule(input({ summaries: named([12, 1], [12, 2]) })))
        expect(s.data).toEqual({ type: 'reminder' });
    });

    it('says "Today" instead of "Tonight" for a morning learner', () => {
      const slots = buildReminderSchedule(
        input({ now: at(12, 1, 6), activity: usualAt(7, 40), summaries: named([12, 1]) }),
      );
      expect(slots[0].title).toBe(`Today: ${DRILL}`);
    });

    it('stays quiet on days that are not study days', () => {
      // Tue, Thu and Sat only.
      const slots = buildReminderSchedule(input({ studyDays: [1, 3, 5] }));
      expect(slots.map((s) => dayOf(s.date))).toEqual(['12/1', '12/3', '12/5', '12/8', '12/10']);
    });
  });

  describe('back-off', () => {
    it(`drops to every other day after ${BACKOFF_AFTER} ignored reminders, saying so once`, () => {
      const lastCheckin = attempt(at(11, 28, 18, 30));
      const sentTimes = [at(11, 29, 18).getTime(), at(11, 30, 18).getTime()];
      const slots = buildReminderSchedule(input({ activity: [lastCheckin], sentTimes }));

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
        input({ activity: [attempt(at(11, 30, 19))], sentTimes }),
      );
      // Back to daily for the first two, exactly like a fresh start.
      expect(slots.map((s) => dayOf(s.date)).slice(0, 3)).toEqual(['12/1', '12/2', '12/4']);
      expect(slots[0].backoff).toBe(false);
    });

    it('keeps what is on Today in the title of the back-off reminder', () => {
      const sentTimes = [at(11, 29, 18).getTime(), at(11, 30, 18).getTime()];
      const slots = buildReminderSchedule(input({ sentTimes, summaries: named([12, 2]) }));
      expect(slots[0].title).toBe(`Tonight: ${DRILL}`);
      expect(slots[0].body).toBe(BACKOFF_REMINDER.body);
    });

    it('counts only delivered reminders since the last check-in', () => {
      const now = at(12, 1, 10);
      const sent = [at(11, 28, 18).getTime(), at(11, 30, 18).getTime(), at(12, 2, 18).getTime()];
      expect(ignoredSinceLastActivity(sent, [attempt(at(11, 29, 9))], now)).toBe(1);
      expect(ignoredSinceLastActivity(sent, [], now)).toBe(2);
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
      ...buildReminderSchedule(input({ summaries: named([12, 1], [12, 2], [12, 4]) })),
      ...buildReminderSchedule(
        input({ sentTimes: [at(11, 29, 18).getTime(), at(11, 30, 18).getTime()] }),
      ),
    ];
    for (const s of all) {
      expect(`${s.title} ${s.body}`).not.toMatch(shame);
    }
  });
});

describe('weekly summary', () => {
  it('lands on the coming Sunday at 8pm', () => {
    expect(nextWeeklySummaryDate(at(12, 1, 10))).toEqual(at(12, 6, 20));
    expect(nextWeeklySummaryDate(at(11, 29, 19))).toEqual(at(11, 29, 20));
    expect(nextWeeklySummaryDate(at(11, 29, 21))).toEqual(at(12, 6, 20));
  });

  const entry = (ts: Date, earned: number, available = earned + 5): MarkEntry => ({
    id: `e${ts.getTime()}`,
    subjectId: 's1',
    paperId: 'all',
    kind: 'quick',
    source: 'past_paper',
    earned,
    available,
    topicTags: [],
    lostQuestions: [],
    ts: ts.getTime(),
    createdAt: ts.getTime(),
    updatedAt: ts.getTime(),
  });
  const redo = (tries: RedoItem['tries'], status: RedoItem['status'] = 'open'): RedoItem => ({
    id: 'r1',
    entryId: 'e1',
    subjectId: 's1',
    paperId: 'all',
    topicIds: [],
    label: 'Q1',
    outOf: 5,
    lostAtLog: 3,
    reason: 'didnt_know',
    step: 1,
    dueDate: iso(12, 8),
    status,
    tries,
    createdAt: at(11, 20).getTime(),
    updatedAt: at(11, 20).getTime(),
  });
  const summary = (entries: MarkEntry[], redoItems: RedoItem[] = [], now = at(12, 1, 10)) =>
    buildWeeklySummary({ entries, redoItems }, now)!;

  it('a zero week gets a kind fresh-start message, never "0 marks"', () => {
    const s = summary([]);
    expect(WEEKLY_FRESH_START.map((m) => m.body)).toContain(s.body);
    expect(s.title).toBe('New week, fresh start');
    expect(`${s.title} ${s.body}`).not.toMatch(/\b0\b|momentum|streak/i);
  });

  it('counts the marks banked that week and never shows a score', () => {
    const s = summary([entry(at(11, 30, 18), 30, 75), entry(at(12, 1, 9), 4, 9)]);
    expect(s.data).toEqual({ type: 'weekly' });
    expect(s.body).toMatch(/^34 marks banked/);
    expect(`${s.title} ${s.body}`).not.toMatch(/%|75|84|lost|streak/i);
  });

  it('says one mark, not "1 marks"', () => {
    expect(summary([entry(at(12, 1, 9), 1)]).body).toMatch(/^1 mark banked/);
  });

  it('mentions marks won back through redos', () => {
    // Cleared this week: all 3 dropped marks came back.
    const cleared = redo([{ ts: at(12, 1, 9).getTime(), got: 5 }], 'cleared');
    const s = summary([entry(at(12, 1, 9), 10)], [cleared]);
    expect(s.body).toMatch(/won back/i);
    expect(s.body).toMatch(/\b3\b/);
  });

  it('a week of redos only still gets a summary', () => {
    const s = summary([], [redo([{ ts: at(12, 1, 9).getTime(), got: 4 }])]);
    expect(s.body).toMatch(/^1 question redone/);
  });

  it('only counts the week the summary lands in', () => {
    // Sunday 9pm: the summary is for next week, so this week's marks don't count.
    const s = summary([entry(at(11, 29, 18), 40)], [], at(11, 29, 21));
    expect(s.title).toBe('New week, fresh start');
  });

  it('sends nothing after the last exam', () => {
    expect(
      buildWeeklySummary({ entries: [], redoItems: [] }, at(12, 1, 10), [
        { subjectId: 's1', date: iso(12, 4) },
      ]),
    ).toBeNull();
  });
});
