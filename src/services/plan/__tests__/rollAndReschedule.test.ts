import { rollAndReschedule } from '../rollAndReschedule';

const order: string[] = [];
let mockRolled: unknown = { id: 'p' };
let mockRollFails = false;
jest.mock('../rollingPlan', () => ({
  ensureRolledPlan: jest.fn(async (opts: { force?: boolean }) => {
    await new Promise((r) => setTimeout(r, 5)); // a roll takes a moment: the rebuild must wait
    order.push(`roll${opts.force ? ':force' : ''}`);
    if (mockRollFails) throw new Error('disk');
    return mockRolled;
  }),
}));
jest.mock('../../notifications/notificationService', () => ({
  rescheduleAll: jest.fn(async () => {
    order.push('reschedule');
  }),
}));

beforeEach(() => {
  order.length = 0;
  mockRolled = { id: 'p' };
  mockRollFails = false;
});

it('rolls first, then rebuilds reminders (foreground)', async () => {
  await rollAndReschedule();
  expect(order).toEqual(['roll', 'reschedule']);
});

it('after a check-in: forced roll, then rebuild', async () => {
  await rollAndReschedule({ force: true });
  expect(order).toEqual(['roll:force', 'reschedule']);
});

it('Plan focus: rebuilds only if a roll happened', async () => {
  mockRolled = null;
  await rollAndReschedule({ onlyIfRolled: true });
  expect(order).toEqual(['roll']);
  mockRolled = { id: 'p' };
  await rollAndReschedule({ onlyIfRolled: true });
  expect(order).toEqual(['roll', 'roll', 'reschedule']);
});

it('a failed roll never blocks the reminder rebuild', async () => {
  mockRollFails = true;
  await rollAndReschedule();
  expect(order).toEqual(['roll', 'reschedule']);
});
