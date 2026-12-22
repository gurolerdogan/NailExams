import type { MarkEntry, RedoItem } from '../../types/marks';
import { questionMarks } from '../../data/paperQuestions';
import { buildLedger, questionsOf, sittingKey, takenOver } from '../markLedger';
import { redoSeeds } from '../redo';
import { lifetimeMarks, paperDetail, reasonTotals } from '../marksReadiness';
import { at, entry, model, paperOf, redoFor, TOPICS } from './marksFixture';

const P1 = TOPICS.filter((t) => t.name.startsWith('P1:')).map((t) => t.id);
let n = 0;
const p1 = (over: Partial<MarkEntry>) =>
  entry({ id: `p${++n}`, paperId: 'wma11', series: '2025-10', ...over });
const some = (questions: string, earned: number, available: number, days = 0, over = {}) =>
  p1({ questions, earned, available, ts: at(days), ...over });
const whole = (earned: number, days = 0, over: Partial<MarkEntry> = {}) =>
  p1({ kind: 'paper', earned, available: 75, ts: at(days), ...over });
const ready = (entries: MarkEntry[], redoItems: RedoItem[] = []) => {
  const { percent, tried, earned, available } = paperOf(model({ entries, redoItems }), 'wma11');
  return { percent, tried, earned, available };
};
const cleared = (item: RedoItem, days: number): RedoItem => ({
  ...item,
  status: 'cleared',
  tries: [{ ts: at(days), got: item.outOf }],
});
const totals = (entries: MarkEntry[], redoItems: RedoItem[] = []) =>
  lifetimeMarks({ entries, redoItems });

describe('ready % follows how much of the paper is covered', () => {
  it('a few questions, one paper, two papers, three papers', () => {
    const five = ready([some('Q1–5', 26, 33)]);
    expect(five.tried).toBe(79);
    expect(five.percent).toBeGreaterThanOrEqual(14);
    expect(five.percent).toBeLessThanOrEqual(20);

    const one = ready([whole(52)]);
    expect(one.tried).toBe(69);
    expect(one.percent).toBeGreaterThanOrEqual(30);
    expect(one.percent).toBeLessThanOrEqual(36);

    const two = ready([whole(52), whole(53, 0, { series: '2025-06' })]);
    expect(two.percent).toBeGreaterThanOrEqual(58);
    const three = ready([
      whole(52),
      whole(53, 0, { series: '2025-06' }),
      whole(54, 0, { series: '2025-01' }),
    ]);
    expect(three.percent).toBeGreaterThan(two.percent!);
    expect(three.percent).toBeLessThanOrEqual(three.tried!);
  });

  it('a paper without question labels works the same way', () => {
    const one = ready([whole(52, 0, { paperId: 'wma13', series: '2025-06' })]);
    expect(one.percent).toBeNull(); // that's P3, not P1
    const p3 = paperOf(
      model({ entries: [whole(52, 0, { paperId: 'wma13', series: '2025-06' })] }),
      'wma13',
    );
    expect(p3).toMatchObject({ percent: 35, tried: 69 });
  });

  it('time alone never lowers it', () => {
    expect(ready([whole(52, 300)])).toEqual(ready([whole(52)]));
  });
});

describe('a question counts once', () => {
  it('the same paper again: nothing banked twice, the extra marks are won back', () => {
    const logs = [whole(52, 10), whole(68, 1)];
    expect(totals(logs)).toEqual({ banked: 52, wonBack: 16 });
    const r = ready(logs);
    expect(r).toMatchObject({ earned: 52, available: 75, tried: 80 }); // 52 + half of 16
    expect(r.percent).toBeLessThan(50);
    expect(paperDetail(model({ entries: logs }), 'maths:wma11')!.marksLogged).toBe(75);
  });

  it('worse the second time: the first go stands', () => {
    expect(totals([whole(52, 10), whole(40, 1)])).toEqual({ banked: 52, wonBack: 0 });
  });

  it('Q1–5 first, the whole paper later: Q6–10 are new, Q1–5 are a second go', () => {
    const lostQuestions = [
      { id: 'a', q: '2', lost: 2, outOf: 5 },
      { id: 'b', q: '6', lost: 5, outOf: 9 },
    ];
    const logs = [some('Q1–5', 26, 33, 10), whole(68, 1, { lostQuestions })];
    // Q1–5: 31 of 33 now, so 5 won back. Q6–10: 37 of 42.
    expect(totals(logs)).toEqual({ banked: 26 + 37, wonBack: 5 });
    expect(ready(logs)).toMatchObject({ available: 75, earned: 63 });
  });

  it('a redo and a second go never win the same marks twice', () => {
    const first = some('Q1–5', 26, 33, 10);
    const redo = cleared(redoFor(first)[0], 5);
    expect(totals([first], [redo])).toEqual({ banked: 26, wonBack: 7 });
    expect(totals([first, some('Q1–5', 33, 33, 1)], [redo])).toEqual({ banked: 26, wonBack: 7 });
    const later = cleared(redoFor(first)[0], 0);
    expect(totals([first, some('Q1–5', 30, 33, 1)], [later])).toEqual({ banked: 26, wonBack: 7 });
  });

  it('typed questions of a paper we do not have match by number', () => {
    const typed = (questions: string, earned: number, days: number) =>
      some(questions, earned, 20, days, { paperId: 'wma13', series: '2019-06' });
    expect(questionMarks('wma13', '2019-06')).toBeUndefined();
    expect(totals([typed('Q1-3', 12, 5), typed('1–3', 15, 1)])).toEqual({ banked: 12, wonBack: 3 });
    expect(totals([typed('Q1-3', 12, 5), typed('Q4', 15, 1)])).toEqual({ banked: 27, wonBack: 0 });
  });

  it('only the same printed paper can match', () => {
    const e = whole(52);
    expect(sittingKey(e)).toBe('maths/wma11/2025-10');
    expect(sittingKey({ ...e, source: 'specimen', series: undefined })).toBe(
      'maths/wma11/specimen',
    );
    for (const over of [
      { source: 'mock' as const, series: undefined },
      { series: undefined },
      { paperId: 'all' },
    ])
      expect(sittingKey({ ...e, ...over })).toBeNull();
    const mock = { source: 'mock' as const, series: undefined };
    expect(totals([whole(52, 5, mock), whole(60, 1, mock)])).toEqual({ banked: 112, wonBack: 0 });
    // "6b" is part of a question: not enough to call Q6 done.
    expect(questionsOf(some('6b', 3, 5))).toBeNull();
  });
});

describe('redo list after a second go', () => {
  const first = some('Q1–5', 26, 33, 10);
  const [item] = redoFor(first);
  it('the newer log takes over, and hands back when it is deleted', () => {
    const again = some('Q1–5', 30, 33, 1);
    expect([...takenOver([first, again], [item])]).toEqual([item.id]);
    expect(model({ entries: [first, again], redoItems: [item] }).redoItems[0].status).toBe(
      'removed',
    );
    expect(model({ entries: [first], redoItems: [item] }).redoItems[0].status).toBe('open');
  });

  it('not when it covers only some of them, or does not say what was dropped', () => {
    expect(takenOver([first, some('Q1–3', 10, 16, 1)], [item]).size).toBe(0);
    expect(takenOver([first, whole(60, 1)], [item]).size).toBe(0);
    expect(takenOver([first, whole(75, 1)], [item]).size).toBe(1);
  });
});

it('topics come from the question labels, and only as far as the student was sure', () => {
  const topic = (id: string, e: MarkEntry) => model({ entries: [e] }).topicScores.get(id)!;
  // Q7 is all radians (9 marks); Q8 is differentiation and integration (4 + 4).
  const e = (over: Partial<MarkEntry>) => some('Q7–8', 13, 17, 0, over);
  const placed = e({ topicTags: [{ topicId: P1[9], lost: 4 }] });
  expect(topic(P1[9], placed)).toMatchObject({ leak: 4, state: 'early' });
  expect(topic(P1[6], placed)).toMatchObject({ percent: 100, state: 'shown' });
  // Nothing tapped: we don't know which topic lost the marks, so no topic says anything.
  expect(topic(P1[6], e({})).state).toBe('none');
});

it('random logs: marks are never made up or lost', () => {
  let s = 7;
  const rnd = (k: number) => (s = (s * 48271) % 2147483647) % k;
  const all = ['2025-10', '2025-06', '2019-06'];
  for (let round = 0; round < 60; round++) {
    const paperId = rnd(2) ? 'wma11' : 'wma13';
    const logs: MarkEntry[] = [];
    for (let i = 0; i < 8; i++) {
      const series = all[rnd(3)];
      const worth = questionMarks(paperId, series) ?? Array.from({ length: 12 }, () => 6);
      const from = 1 + rnd(worth.length);
      const to = Math.min(worth.length, from + rnd(4));
      const isWhole = rnd(3) === 0;
      const available = isWhole
        ? 75
        : worth.slice(from - 1, to).reduce((a, b) => a + b, 0) + (rnd(5) === 0 ? 3 : 0);
      const earned = rnd(available + 1);
      const lost = available - earned;
      logs.push(
        p1({
          paperId,
          series,
          ts: at(rnd(40)),
          kind: isWhole ? 'paper' : 'quick',
          earned,
          available,
          ...(isWhole
            ? {
                lostQuestions: [
                  { id: `x${n}`, q: `${1 + rnd(11)}b`, lost: rnd(lost + 1), topicId: P1[rnd(10)] },
                ],
              }
            : {
                questions: `Q${from}–${to}`,
                topicTags: [{ topicId: P1[rnd(10)], lost: rnd(lost + 1) }],
              }),
        }),
      );
    }
    const items = logs.flatMap((e) => redoFor(e)).map((i) => (rnd(2) ? cleared(i, rnd(30)) : i));
    const { cells, gains } = buildLedger(logs, items);
    for (const c of cells) {
      expect(c.earned).toBeGreaterThanOrEqual(-1e-6);
      expect(c.won).toBeGreaterThanOrEqual(-1e-6);
      expect(c.earned + c.won).toBeLessThanOrEqual(c.available + 1e-6);
    }
    const seats = cells.reduce((a, c) => a + c.available, 0);
    const kept = cells.reduce((a, c) => a + c.earned + c.won, 0);
    const shown = gains.reduce((a, g) => a + g.banked + g.wonBack, 0);
    expect(Math.abs(shown - kept)).toBeLessThanOrEqual(gains.length / 2 + 1e-6); // rounding
    expect(kept).toBeLessThanOrEqual(seats + 1e-6);
    const row = paperOf(model({ entries: logs, redoItems: items }), paperId);
    if (row.percent != null) {
      expect(row.percent).toBeGreaterThanOrEqual(0);
      expect(row.percent).toBeLessThanOrEqual(100);
    }
  }
});

describe('some questions, with the ones that lost marks named (build 18)', () => {
  const Q = (q: string, lost: number, outOf: number, over = {}) => ({
    id: `r${q}`,
    q,
    lost,
    outOf,
    ...over,
  });

  it('a redo for each question, and one for the marks nobody placed', () => {
    const e = some('Q1–5', 26, 33, 0, { lostQuestions: [Q('3', 4, 5), Q('5', 2, 10)] });
    expect(redoSeeds(e).map((s) => [s.label, s.lostAtLog, s.outOf])).toEqual([
      ['Q3', 4, 5],
      ['Q5', 2, 10],
      ['1 other mark you dropped', 1, 1],
    ]);
  });

  it('marks lost to time are named, but are nothing to redo', () => {
    const e = some('Q1–5', 26, 33, 0, {
      lostQuestions: [Q('3', 7 - 2, 5, { reason: 'time' }), Q('5', 2, 10)],
    });
    expect(redoSeeds(e).map((s) => s.label)).toEqual(['Q5']);
    expect(reasonTotals([e])).toMatchObject({ time: 5, untagged: 2 });
  });

  it('only the topics of those questions go down', () => {
    // Q3 is trigonometry, worth 5; it lost all of them.
    const e = some('Q1–5', 28, 33, 0, { lostQuestions: [Q('3', 5, 5)] });
    const d = paperDetail(model({ entries: [e] }), 'maths:wma11')!;
    const lost = d.leaks.filter((l) => l.score.leak > 0).map((l) => [l.topic.name, l.score.leak]);
    expect(lost).toEqual([[expect.stringContaining('Trigonometry'), 5]]);
  });

  it('moves the % as much as the same marks without questions, and banks the same', () => {
    const plain = some('Q1–5', 26, 33);
    const named = some('Q1–5', 26, 33, 0, { lostQuestions: [Q('3', 5, 5), Q('4', 2, 7)] });
    expect(totals([named])).toEqual(totals([plain]));
    expect(ready([named])).toMatchObject({ tried: 79, earned: 26, available: 33 });
    expect(Math.abs(ready([named]).percent! - ready([plain]).percent!)).toBeLessThanOrEqual(3);
  });

  it('a cleared question and a second go do not win the same marks twice', () => {
    const e = some('Q1–5', 26, 33, 10, { lostQuestions: [Q('3', 5, 5), Q('4', 2, 7)] });
    const redos = redoFor(e);
    expect(redos).toHaveLength(2);
    const done = cleared(redos[0], 5);
    expect(totals([e], [done, redos[1]])).toEqual({ banked: 26, wonBack: 5 });
    expect(totals([e, some('Q1–5', 33, 33, 1)], [done, redos[1]])).toEqual({
      banked: 26,
      wonBack: 7,
    });
  });
});
