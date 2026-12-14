import {
  applyRedoTry,
  effectiveDueDate,
  isRedoDue,
  reconcileRedoItems,
  redoMinutes,
  redoProgress,
  redoSeeds,
  snoozeRedoItem,
  squeezedGap,
} from '../redo';
import type { RedoItem } from '../../types/marks';
import { addDays } from '../studyDays';
import { A, ALL_DAYS, at, B, CHAIN, entry, newId, Q6, redoFor, TODAY, TRIG } from './marksFixture';

const isoAt = (daysAgo: number) => addDays(TODAY, -daysAgo);

describe('what goes in (§3.1)', () => {
  it('one item per dropped question, none for "ran out of time"', () => {
    const items = redoFor(A);
    expect(items.map((i) => [i.label, i.outOf, i.lostAtLog, i.reason, i.dueDate])).toEqual([
      ['Q3', 8, 4, 'careless', isoAt(7)],
      ['Q6', 9, 7, 'didnt_know', isoAt(8)],
      ['Q10', 5, 2, 'misread', isoAt(7)],
    ]);
  });

  it('a quick log is one item for the marks dropped, with its worst reason and the topics that lost them', () => {
    expect(redoFor(B)).toMatchObject([
      { label: 'Q4–7', outOf: 8, lostAtLog: 8, reason: 'didnt_know', topicIds: [CHAIN, TRIG] },
    ]);
    const bare = redoSeeds(entry({ earned: 18, available: 26 }));
    expect(bare).toMatchObject([
      { label: '8 marks you dropped', outOf: 8, reason: 'unknown', topicIds: [] },
    ]);
    expect(redoSeeds(entry({ earned: 25, available: 26 }))[0].label).toBe('1 mark you dropped');
    expect(redoSeeds(entry({ questions: '4-7' }))[0].label).toBe('Q4-7');
    expect(redoSeeds(entry({ earned: 26, available: 26 }))).toEqual([]);
    const allTime = entry({ topicTags: [{ topicId: CHAIN, lost: 5, reason: 'time' }] });
    expect(redoSeeds(allTime)).toEqual([]);
    const full0 = entry({
      earned: 5,
      topicTags: [
        { topicId: CHAIN, lost: 0 },
        { topicId: TRIG, lost: 5 },
      ],
    });
    expect(redoSeeds(full0)[0].topicIds).toEqual([TRIG]);
  });
});

describe('spacing (§3.2)', () => {
  const full = (i: RedoItem, daysAgo: number) =>
    applyRedoTry(i, i.outOf, { examDate: null, now: at(daysAgo) });

  it("didn't know: 2 → 7 → 21, cleared after 3 full-mark redos", () => {
    const one = full(Q6, 8);
    expect(one.outcome).toEqual({ result: 'full', cleared: false, backInDays: 7 });
    const two = full(one.item, 1);
    expect(two.outcome).toMatchObject({ backInDays: 21 });
    expect(redoProgress(two.item)).toMatchObject({ step: 3, total: 3, retry: false });
    const three = full(two.item, 0);
    expect(three.item.status).toBe('cleared');
    expect(three.outcome).toEqual({ result: 'full', cleared: true, wonBack: 7 });
  });

  it('careless: 3 → 10, cleared after 2', () => {
    const q3 = redoFor(A)[0];
    const one = full(q3, 7);
    expect(one.outcome).toMatchObject({ backInDays: 10 });
    expect(full(one.item, 0).item.status).toBe('cleared');
  });

  it('dropped again → step 1, back in 2 days, shown as a retry', () => {
    const one = full(Q6, 8).item;
    const again = applyRedoTry(one, 5, { examDate: null, now: at(0) });
    expect(again.outcome).toEqual({ result: 'partial', cleared: false, backInDays: 2 });
    expect(again.item).toMatchObject({ step: 0, dueDate: addDays(TODAY, 2) });
    expect(redoProgress(again.item)).toMatchObject({ retry: true, tryNo: 3 });
  });

  it('squeezes to the exam', () => {
    const gap = (step: number, left: number) => squeezedGap(step, TODAY, addDays(TODAY, left));
    expect(gap(7, 30)).toBe(7);
    expect(gap(21, 20)).toBe(10); // floor(20 / 2)
    expect(gap(7, 7)).toBe(3);
    expect(gap(7, 8)).toBe(6); // before the exam, but not later than 2 days before
    expect(gap(2, 3)).toBe(1);
    expect([gap(2, 2), gap(7, 1), gap(7, 0)]).toEqual([0, 0, 0]);
    expect(gap(7, -3)).toBe(7); // exam already sat
    expect(squeezedGap(7, TODAY, null)).toBe(7);
  });

  it('never comes back on the day it was tried', () => {
    const out = applyRedoTry(Q6, 9, { examDate: addDays(TODAY, 2), now: at(0) });
    expect(out.outcome).toMatchObject({ backInDays: 1 });
    expect(isRedoDue({ ...out.item, dueDate: TODAY }, null, TODAY)).toBe(false);
  });

  it('an exam date added later pulls the item in', () => {
    const item = { ...Q6, dueDate: addDays(TODAY, 21) };
    expect(effectiveDueDate(item, addDays(TODAY, 10), TODAY)).toBe(addDays(TODAY, 8));
    expect(isRedoDue(item, addDays(TODAY, 2), TODAY)).toBe(true);
    expect(isRedoDue(item, null, TODAY)).toBe(false);
  });

  it('"Not now" → next study day, before the exam, and it stays away today', () => {
    const snooze = (studyDays: number[], examDate: string | null) =>
      snoozeRedoItem(Q6, { examDate, now: at(0), studyDays }).dueDate;
    expect(snooze(ALL_DAYS, null)).toBe(addDays(TODAY, 1));
    expect(snooze([2], null)).toBe('2026-12-16'); // Sunday → Wednesday
    for (const left of [1, 2, 3, 4, 5]) {
      const examDate = addDays(TODAY, left);
      const item = snoozeRedoItem(Q6, { examDate, now: at(0), studyDays: [2] });
      expect(isRedoDue(item, examDate, TODAY)).toBe(false);
    }
  });

  it('minutes: a known question by its marks, a quick log by the marks dropped (10 at least)', () => {
    const q = (outOf: number) => redoMinutes({ outOf, lostAtLog: 1, lostQuestionId: 'q' });
    expect([2, 9, 26].map(q)).toEqual([5, 14, 39]);
    const quick = redoSeeds(entry({ earned: 35, available: 38 }))[0];
    expect(redoMinutes(quick)).toBe(10); // not 57
    expect(redoMinutes({ outOf: 20, lostAtLog: 20 })).toBe(30);
  });

  it('a quick log: all the dropped marks back three times wins back exactly those', () => {
    let item = redoFor(entry({ earned: 35, available: 38 }))[0];
    const partial = applyRedoTry(item, 2, { examDate: null, now: at(20) });
    expect(partial.outcome.result).toBe('partial');
    item = partial.item;
    for (const day of [15, 8]) {
      item = applyRedoTry(item, 3, { examDate: null, now: at(day) }).item;
    }
    expect(applyRedoTry(item, 3, { examDate: null, now: at(0) }).outcome).toEqual({
      result: 'full',
      cleared: true,
      wonBack: 3,
    });
  });
});

describe('editing a log keeps its redo items consistent', () => {
  const opts = { examDate: null, now: at(0), newId };
  it('keeps progress, drops removed rows, adds new ones', () => {
    const items = redoFor(A);
    const q6 = applyRedoTry(items[1], 9, { examDate: null, now: at(5) }).item;
    const after = {
      ...A,
      lostQuestions: [
        { ...A.lostQuestions[1], lost: 5, reason: 'careless' as const },
        { id: 'new', q: '11', lost: 1 },
      ],
    };
    const out = reconcileRedoItems(A, after, [items[0], q6, items[2]], opts);
    expect(out.map((i) => i.label)).toEqual(['Q6', 'Q11']);
    expect(out[0]).toMatchObject({ id: q6.id, step: 1, lostAtLog: 5, reason: 'careless' });
    expect(out[0].tries).toHaveLength(1);
    expect(out[0].dueDate).toBe(q6.dueDate);
  });

  it('a new reason reschedules an untried item; edited to full marks → gone', () => {
    const [chunk] = redoFor(B);
    const careless = {
      ...B,
      topicTags: [{ topicId: CHAIN, lost: 8, reason: 'careless' as const }],
    };
    expect(reconcileRedoItems(B, careless, [chunk], opts)[0].dueDate).toBe(addDays(TODAY, 2));
    const fullMarks = { ...B, earned: 26, topicTags: [{ topicId: CHAIN, lost: 0 }] };
    expect(reconcileRedoItems(B, fullMarks, [chunk], opts)).toEqual([]);
  });

  it('cleared: more marks dropped → open again from the start; fewer or the same → stays', () => {
    const cleared: RedoItem = { ...redoFor(B)[0], status: 'cleared', step: 2 };
    const edit = (earned: number) => reconcileRedoItems(B, { ...B, earned }, [cleared], opts)[0];
    expect(edit(10)).toMatchObject({ id: cleared.id, status: 'open', step: 0, lostAtLog: 16 });
    expect(edit(18).status).toBe('cleared');
    expect(edit(20)).toMatchObject({ status: 'cleared', lostAtLog: 6 });
  });

  it('does not bring back an item that was pruned', () => {
    expect(reconcileRedoItems(B, { ...B, questions: 'Q5' }, [], opts)).toEqual([]);
  });
});
