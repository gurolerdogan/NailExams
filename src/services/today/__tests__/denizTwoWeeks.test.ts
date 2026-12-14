/* QA M7: Deniz's beta, day by day. Maths P1 only, exam Tue 12 Jan 2027, default settings (Mon–Fri,
 * 45 min), first log Tue 15 Dec 2026. Real Today, marks, redo and reminder code.
 * `it.failing` = open finding in org/qa/2.0-mark-bank-report.md. Flip to `it` once fixed. */
import AsyncStorage from '@react-native-async-storage/async-storage';

import { ensureToday, putOffTimed, type TodayView } from '../todayService';
import { addMarkEntry, recordRedoTry } from '../../marks/marksService';
import { loadRedoItems } from '../../storage/marksStorage';
import { loadTopics, saveProfile, saveSubjects } from '../../storage/nailexamsStorage';
import { preloadTopicsForSubjects } from '../../seed/preloadGcseTopics';
import { loadLogContext, startDraft } from '../../../components/marks/loadLogContext';
import { toEntryDraft } from '../../../components/marks/logDraft';
import { todayItemText } from '../../../constants/todayCopy';
import { getPapers } from '../../../data/paperMap';
import { redoList } from '../../../utils/marksReadiness';
import { addDays } from '../../../utils/studyDays';
import { MATHS } from '../../../utils/__tests__/marksFixture';
import type { TodayItem } from '../../../types/today';

jest.mock('@react-native-async-storage/async-storage', () =>
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  require('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);
jest.mock('expo-file-system/legacy', () => ({ documentDirectory: 'file:///docs/' }));
jest.mock('../../logging/logEvent', () => ({ logEvent: jest.fn(async () => {}) }));

const EXAM = '2027-01-12';
const at = (iso: string, hour: number) => {
  const [y, m, d] = iso.split('-').map(Number);
  jest.setSystemTime(new Date(y, m - 1, d, hour));
};

/** One open item, done and logged with the log sheet's own defaults. Loses 1 mark in 6. */
async function doItem(item: TodayItem) {
  if (item.type === 'review') return;
  if (item.type === 'redo') {
    const r = (await loadRedoItems()).find((x) => x.id === item.redoItemId)!;
    await recordRedoTry(r, r.outOf);
    return;
  }
  const ctx = await loadLogContext();
  const d = (await startDraft(
    ctx,
    {
      entryPoint: 'today',
      subjectId: item.subjectId,
      paperId: item.paperId,
      kind: item.type === 'timed' ? 'paper' : 'quick',
      ...(item.type === 'drill' ? { topicId: item.topicId } : {}),
      ...('series' in item && item.series ? { series: item.series } : {}),
    },
    Date.now(),
  ))!;
  const p1 = (await loadTopics()).filter((t) => t.name.startsWith('P1:'));
  if (item.type === 'timed') {
    await addMarkEntry({
      ...toEntryDraft({ ...d, got: '63', outOf: '75', timed: true })!,
      lostQuestions: [
        { id: 'a', q: '4', lost: 5, outOf: 8, topicId: p1[2].id, reason: 'didnt_know' },
        { id: 'b', q: '9', lost: 7, outOf: 10, topicId: p1[5].id, reason: 'careless' },
      ],
    });
    return;
  }
  const outOf = item.type === 'find_level' ? 38 : 18;
  const tags = d.tags.length > 0 ? d.tags : [{ topicId: p1[0].id }];
  await addMarkEntry(
    toEntryDraft({ ...d, got: String(outOf - Math.round(outOf / 6)), outOf: String(outOf), tags })!,
  );
}

type Day = { iso: string; view: TodayView; due: number };

async function run(
  act: (view: TodayView, iso: string) => Promise<void>,
  opts: { from?: string; to?: string } = {},
): Promise<Day[]> {
  const days: Day[] = [];
  for (let iso = opts.from ?? '2026-12-15'; iso <= (opts.to ?? EXAM); iso = addDays(iso, 1)) {
    at(iso, 17);
    const view = await ensureToday();
    days.push({ iso, view, due: redoList(view.model).due.length });
    await act(view, iso);
  }
  return days;
}

const everything = async (view: TodayView) => {
  for (const { item, done } of view.items) if (!done) await doItem(item);
};
const types = (d: Day) => d.view.items.map((i) => i.item.type);
const find = (d: Day | undefined, type: TodayItem['type']) =>
  d?.view.items.find((i) => i.item.type === type)?.item as { series?: string } | undefined;

beforeEach(async () => {
  jest.useFakeTimers({
    now: new Date(2026, 11, 15, 17),
    doNotFake: ['nextTick', 'setImmediate', 'queueMicrotask', 'setTimeout'],
  });
  await AsyncStorage.clear();
  await saveSubjects([MATHS]);
  await preloadTopicsForSubjects({ examLevel: 'A_LEVEL', subjects: [MATHS] });
  await saveProfile({
    examLevel: 'A_LEVEL',
    examDates: [{ subjectId: MATHS.id, paperId: 'wma11', date: EXAM }],
    hiddenPaperIds: getPapers(MATHS.name, 'A_LEVEL')
      .filter((p) => p.id !== 'wma11')
      .map((p) => `${MATHS.id}:${p.id}`),
    createdAt: 0,
    updatedAt: 0,
  });
});
afterEach(() => jest.useRealTimers());

it('a student who does every item: something to do each study day, P1 only, nothing impossible', async () => {
  const days = await run(everything);
  const study = days.filter((d) => d.view.plan.kind === 'study' && d.iso < EXAM);
  expect(study.length).toBeGreaterThan(15);
  for (const d of study) {
    expect([d.iso, types(d).length > 0]).toEqual([d.iso, true]);
    const ids = d.view.items.map((i) => i.item.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const { item } of d.view.items) {
      expect(item.paperId).toBe('wma11');
      const text = todayItemText(item, d.view.model)!;
      expect(`${text.title} ${text.body}`).not.toMatch(/undefined|null|NaN|P2|P3|M1/);
      // At least a year old, so its paper is really out there.
      if ('series' in item && item.series) expect(item.series <= '2026-01').toBe(true);
    }
  }
});

it('a whole paper already logged is never suggested again', async () => {
  const days = await run(everything);
  const timed = days.flatMap((d) => (find(d, 'timed')?.series ? [find(d, 'timed')!.series] : []));
  expect(timed.length).toBeGreaterThan(2);
  expect(new Set(timed).size).toBe(timed.length);
});

it('the night before is light and the exam itself ends the list', async () => {
  const days = await run(everything);
  const eve = days.find((d) => d.iso === addDays(EXAM, -1))!;
  expect(eve.view.plan.kind).toBe('light');
  expect(types(eve).filter((t) => t !== 'redo')).toEqual(['review']);
  expect(types(days.find((d) => d.iso === EXAM)!)).toEqual([]);
});

it('quiet days change nothing but the list: no backlog of drills, no extra items', async () => {
  const days = await run(async () => {});
  for (const d of days.filter((x) => x.view.plan.kind === 'study' && x.iso < EXAM)) {
    expect(types(d)).toEqual(['find_level']);
  }
});

// Finding 1
it.failing('a due redo is on the list even while a timed paper waits to be done', async () => {
  const days = await run(
    async (view) => {
      for (const { item, done } of view.items) {
        if (!done && item.type !== 'timed') await doItem(item);
      }
    },
    { to: '2026-12-31' },
  );
  const hidden = days.filter(
    (d) => d.view.plan.kind === 'study' && d.due > 0 && !types(d).includes('redo'),
  );
  expect(hidden.map((d) => d.iso)).toEqual([]);
});

// Finding 1
it.failing('"Not now" on the timed paper is not asked again the very next study day', async () => {
  const days = await run(
    async (view) => {
      const open = view.items.some((i) => i.item.type === 'timed' && !i.done);
      await everything(open ? await putOffTimed() : view);
    },
    { to: '2026-12-23' },
  );
  const asked = days.filter((d) => types(d).includes('timed')).map((d) => d.iso);
  expect(asked.some((iso) => asked.includes(addDays(iso, 1)))).toBe(false);
});

// Finding 2
it.failing(
  'the paper he did half of on day 1 is not offered as a timed paper on day 2',
  async () => {
    const days = await run(everything, { to: '2026-12-16' });
    const first = find(days[0], 'find_level')!.series;
    expect(first).toBeDefined();
    expect(find(days[1], 'timed')?.series).not.toBe(first);
  },
);

// Finding 3
it.failing('two redos on one day can be told apart by their text', async () => {
  const p1 = (await loadTopics()).filter((t) => t.name.startsWith('P1:'));
  at('2026-12-15', 17);
  for (const t of p1.slice(0, 2)) {
    await addMarkEntry({
      subjectId: MATHS.id,
      paperId: 'wma11',
      kind: 'quick',
      source: 'past_paper',
      series: '2025-06',
      earned: 12,
      available: 18,
      topicTags: [{ topicId: t.id, lost: 6, reason: 'didnt_know' }],
      lostQuestions: [],
    });
  }
  at('2026-12-17', 17);
  const view = await ensureToday();
  const { due } = redoList(view.model);
  const text = due.map((r) => {
    const t = todayItemText(
      {
        id: r.id,
        type: 'redo',
        subjectId: MATHS.id,
        paperId: 'wma11',
        redoItemId: r.id,
        minutes: 1,
      },
      view.model,
    )!;
    return `${t.title} ${t.body}`;
  });
  expect(text).toHaveLength(2);
  expect(text[0]).not.toBe(text[1]);
});
