/* QA build 11: Next up on Ready must start every Today item exactly as the main button of its card
 * on Today does: same event, same sheet or timer, same params. Only the log's entry point differs
 * ('ready' instead of 'today'), which is analytics only. The card's wiring is copied from
 * PlanScreen.tsx (first button rendered: Redo it → Start timer → Done, log it). */
import {
  logTodayItem,
  openTodayRedo,
  startTodayItem,
  startTodayTimer,
  todayMainAction,
} from '../startTodayItem';
import { nextUpTime, nextUpTitle, todayItemText } from '../../../constants/todayCopy';
import { logEvent } from '../../../services/logging/logEvent';
import { openLogMarks, openRedoList } from '../../../navigation/marksLauncher';
import { paperRowFor, type MarksModel } from '../../../utils/marksReadiness';
import type { TodayItem } from '../../../types/today';
import { CHAIN, Q6, model as fixtureModel } from '../../../utils/__tests__/marksFixture';

jest.mock('../../../services/logging/logEvent', () => ({ logEvent: jest.fn(async () => {}) }));
jest.mock('../../../navigation/marksLauncher', () => ({
  openLogMarks: jest.fn(),
  openRedoList: jest.fn(),
}));

const base = { subjectId: 'maths', paperId: 'wma13' };
const ITEMS: TodayItem[] = [
  { ...base, id: 'redo', type: 'redo', minutes: 10, redoItemId: Q6.id },
  { ...base, id: 'drill', type: 'drill', minutes: 20, topicId: CHAIN },
  { ...base, id: 'timed', type: 'timed', minutes: 90, series: '2024-06' },
  { ...base, id: 'fl-whole', type: 'find_level', minutes: 90, series: '2023-06', half: false },
  {
    ...base,
    id: 'fl-half',
    type: 'find_level',
    minutes: 45,
    series: '2023-06',
    half: true,
    upToQuestion: 5,
  },
  { ...base, id: 'fl-half-nq', type: 'find_level', minutes: 45, half: true },
  { ...base, id: 'timing', type: 'timing', minutes: 20, series: '2024-01' },
];

let m: MarksModel;
beforeEach(() => {
  jest.clearAllMocks();
  m = fixtureModel({ redoItems: [Q6] });
});

/** Everything one tap did: events, sheets, navigation. The log's entry point is set aside. */
function record(tap: (nav: { navigate: jest.Mock }) => void) {
  const nav = { navigate: jest.fn() };
  tap(nav);
  const out = {
    events: jest.mocked(logEvent).mock.calls,
    logs: jest
      .mocked(openLogMarks)
      .mock.calls.map(([p]) => ({ ...p, entryPoint: undefined }) as unknown),
    entryPoints: jest.mocked(openLogMarks).mock.calls.map(([p]) => p.entryPoint),
    redos: jest.mocked(openRedoList).mock.calls,
    nav: nav.navigate.mock.calls,
  };
  const copy = JSON.parse(JSON.stringify(out)) as typeof out;
  jest.clearAllMocks();
  return copy;
}

/** PlanScreen's card: the first button it renders for this item. */
function todayCardMain(item: TodayItem, model: MarksModel, nav: { navigate: jest.Mock }) {
  const isRedo = item.type === 'redo';
  const hasRedos =
    item.type === 'review' &&
    model.redoItems.some(
      (r) => r.status === 'open' && paperRowFor(model, r)?.key === paperRowFor(model, item)?.key,
    );
  const timer = item.type === 'timed' || item.type === 'timing';
  if (isRedo || hasRedos) openTodayRedo(item);
  else if (timer) startTodayTimer(item, nav);
  else if (item.type !== 'review') logTodayItem(item);
}

describe.each(ITEMS.map((i) => [i.id, i] as const))('Next up = Today card: %s', (_id, item) => {
  it('same event, same sheet or timer, same params', () => {
    const card = record((nav) => todayCardMain(item, m, nav));
    const next = record((nav) => startTodayItem(item, m, nav, 'ready'));
    expect(next.events).toEqual(card.events);
    expect(next.events).toEqual([['today_action_started', { type: item.type }]]);
    expect(next.logs).toEqual(card.logs);
    expect(next.redos).toEqual(card.redos);
    expect(next.nav).toEqual(card.nav);
    // Something really happened, and a log says where it was started.
    expect(next.logs.length + next.redos.length + next.nav.length).toBe(1);
    expect(card.entryPoints.every((e) => e === 'today')).toBe(true);
    expect(next.entryPoints.every((e) => e === 'ready')).toBe(true);
  });

  it('Next up has a title exactly when the card has text (never a button for a gone item)', () => {
    expect(nextUpTitle(item, m) == null).toBe(todayItemText(item, m) == null);
    // R4: the time is on Next up's small line, never at the end of a title that can be cut off.
    if (nextUpTitle(item, m)) expect(nextUpTitle(item, m)).not.toMatch(/\d+ min/);
    expect(nextUpTime(item)).toMatch(/^(about )?(\d+ min|\d+h( \d+m)?)$/);
  });
});

it('the timer gets the item paper, year and (for the last 3 questions) the minutes', () => {
  const timing = ITEMS.find((i) => i.type === 'timing')!;
  const timed = ITEMS.find((i) => i.type === 'timed')!;
  const t1 = record((nav) => startTodayItem(timing, m, nav, 'ready'));
  expect(t1.nav).toEqual([
    [
      'Practice',
      {
        screen: 'Session',
        initial: false,
        params: {
          mode: 'timed',
          subjectId: 'maths',
          paperId: 'wma13',
          series: '2024-01',
          minutes: 20,
          returnTo: 'Plan',
        },
      },
    ],
  ]);
  const t2 = record((nav) => startTodayItem(timed, m, nav, 'ready'));
  expect((t2.nav[0][1] as { params: Record<string, unknown> }).params).not.toHaveProperty(
    'minutes',
  );
});

it('a whole first go logs a whole paper; half of one and practice log quick, practice on its topic', () => {
  const kinds = ITEMS.filter((i) => i.type === 'find_level' || i.type === 'drill').map((i) => {
    const r = record((nav) => startTodayItem(i, m, nav, 'ready'));
    return [
      i.id,
      (r.logs[0] as { kind: string; topicId?: string }).kind,
      (r.logs[0] as { topicId?: string }).topicId,
    ];
  });
  expect(kinds).toEqual([
    ['drill', 'quick', CHAIN],
    ['fl-whole', 'paper', undefined],
    ['fl-half', 'quick', undefined],
    ['fl-half-nq', 'quick', undefined],
  ]);
});

it('review (day before an exam) is never Next up, and does nothing from there with no redos', () => {
  const review: TodayItem = { ...base, id: 'review', type: 'review', minutes: 0 };
  expect(nextUpTitle(review, m)).toBeNull();
  const none = fixtureModel({ redoItems: [] });
  expect(todayMainAction(review, none)).toBeNull();
  const r = record((nav) => expect(startTodayItem(review, none, nav, 'ready')).toBe(false));
  expect(r.events).toEqual([]);
  expect(r.logs.length + r.redos.length + r.nav.length).toBe(0);
  // With an open redo on that paper, both the card and Next up's action open the redo list.
  expect(todayMainAction(review, m)).toBe('redo');
});

it('a gone redo (removed since the list was made) gets no Next up title', () => {
  const gone: TodayItem = { ...base, id: 'gone', type: 'redo', minutes: 10, redoItemId: 'nope' };
  expect(nextUpTitle(gone, m)).toBeNull();
  expect(todayItemText(gone, m)).toBeNull();
});
