import { countStudyDays, estimatePlanSessions } from '../planEstimate';

const SUN_29_NOV = new Date(2026, 10, 29);
const MON_FRI = [0, 1, 2, 3, 4];

describe('plan session estimate (QA 2.0 Stage 2 bug 5)', () => {
  it('30 days from Sunday 29 Nov, Mon–Fri, 1/day → 21 (what the plan generates), not 30', () => {
    expect(countStudyDays(SUN_29_NOV, 30, MON_FRI)).toBe(21);
    expect(estimatePlanSessions(SUN_29_NOV, 30, MON_FRI, 1, 88)).toBe(21);
  });

  it('scales by topics per day and is capped by the topics available', () => {
    expect(estimatePlanSessions(SUN_29_NOV, 30, MON_FRI, 2, 88)).toBe(42);
    expect(estimatePlanSessions(SUN_29_NOV, 30, MON_FRI, 3, 50)).toBe(50);
  });

  it('every day of the week → the full duration', () => {
    expect(countStudyDays(SUN_29_NOV, 60, [0, 1, 2, 3, 4, 5, 6])).toBe(60);
  });

  it('no study days → 0', () => {
    expect(estimatePlanSessions(SUN_29_NOV, 30, [], 2, 88)).toBe(0);
  });
});
