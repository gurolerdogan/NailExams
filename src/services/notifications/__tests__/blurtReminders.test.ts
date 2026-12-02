/* 2.0: planned reminders invite a blurt while blurting is on; tap copy when the kill switch is off. */
import { buildReminderSchedule, type ReminderInput } from '../reminderSchedule';
import { BLURT_PLANNED_REMINDERS, PLANNED_REMINDERS } from '../../../notifications/messages';
import type { PlanSession, WeeklyPlan } from '../../../types/plan';

const NOW = new Date(2026, 11, 1, 10, 0); // Tue 1 Dec 2026
const session = (date: string): PlanSession => ({
  id: `p-${date}`,
  date,
  subjectId: 's1',
  topicId: 't1',
  title: 'Maths — Quadratics',
  status: 'PLANNED',
  createdAt: 0,
  updatedAt: 0,
});
const plan = {
  id: 'p',
  weekStart: '2026-11-30',
  sessionsPerDay: 1,
  createdAt: 0,
  updatedAt: 0,
  sessions: ['2026-12-01', '2026-12-02'].map(session),
} as WeeklyPlan;

function input(over: Partial<ReminderInput> = {}): ReminderInput {
  return {
    now: NOW,
    attempts: [],
    plan,
    topicNames: new Map([['t1', 'Algebra: Quadratics']]),
    subjectNames: new Map([['s1', 'Maths']]),
    examDates: [],
    sentTimes: [],
    ...over,
  };
}
const bodiesOf = (pool: { body: string }[]) => pool.map((m) => m.body.replace('{more}', ''));

it('blurt on → planned reminders use blurt copy and still name the topic', () => {
  const [first] = buildReminderSchedule(input({ blurt: true }));
  expect(first.title).toBe('Tonight: Quadratics (Maths)');
  expect(bodiesOf(BLURT_PLANNED_REMINDERS)).toContain(first.body);
});

it('blurt off (kill switch) → the tap copy', () => {
  const [first] = buildReminderSchedule(input({ blurt: false }));
  expect(bodiesOf(PLANNED_REMINDERS)).toContain(first.body);
});

it('blurt copy follows BRAND_VOICE: short, no loss aversion, no urgency, no "!"', () => {
  const banned = /streak|don.t|lose|lost|miss|behind|hurry|last chance|before it.s too late|!/i;
  for (const m of BLURT_PLANNED_REMINDERS) {
    expect(`${m.title} ${m.body}`).not.toMatch(banned);
    expect(m.body.replace('{more}', '').length).toBeLessThanOrEqual(60);
  }
});
