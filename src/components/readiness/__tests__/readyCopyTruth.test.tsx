/* QA build 11: is what Ready says true in every state? Real marks model (buildMarksModel) into the
 * real ReadinessPane: 0, some, 19 and 20+ marks, old logs, a deleted log, hidden units, a GCSE
 * "Whole subject" pane, and the one-time "62% = …" note per account. */
import React from 'react';
import { Text } from 'react-native';
import TestRenderer, { act, type ReactTestRenderer } from 'react-test-renderer';

import ReadinessPane from '../ReadinessPane';
import { defaultTheme } from '../../../themes/default';
import { buildMarksModel, type MarksModel, type PaperMarks } from '../../../utils/marksReadiness';
import { readyNote, readyNoteDone } from '../../../services/storage/readyNotesStorage';
import { setActiveUserId } from '../../../services/storage/userScope';
import { MATHS, TODAY, TOPICS, at, entry } from '../../../utils/__tests__/marksFixture';
import type { MarkEntry } from '../../../types/marks';
import type { Subject } from '../../../types/models';

jest.mock('@expo/vector-icons', () => ({ Ionicons: () => null }));
jest.mock('../../../context/ThemeContext', () => {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const { defaultTheme: theme } = require('../../../themes');
  return { useTheme: () => ({ theme }) };
});

jest.mock('@react-native-async-storage/async-storage', () =>
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  require('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);

const IAL = (entries: MarkEntry[], hidden: string[] = []): MarksModel =>
  buildMarksModel({
    subjects: [MATHS],
    topics: TOPICS,
    entries,
    redoItems: [],
    examDates: [],
    hiddenPaperIds: hidden,
    todayISO: TODAY,
  });
const p1 = (earned: number, available: number, over: Partial<MarkEntry> = {}) =>
  entry({
    id: `p1-${earned}-${available}-${over.ts ?? 0}`,
    paperId: 'wma11',
    earned,
    available,
    ...over,
  });

function pane(
  rows: PaperMarks[],
  subject: Subject = MATHS,
  note: PaperMarks | null = null,
): string[] {
  let r!: ReactTestRenderer;
  act(() => {
    r = TestRenderer.create(
      <ReadinessPane
        subject={subject}
        rows={rows}
        theme={defaultTheme}
        onPressBar={() => {}}
        onPressHeader={() => {}}
        percentNoteFor={note}
        onPercentNoteDone={() => {}}
      />,
    );
  });
  const out = r.root.findAllByType(Text).map((t) => {
    const c = t.props.children;
    return Array.isArray(c) ? c.join('') : String(c);
  });
  act(() => r.unmount());
  return out;
}
const rowsOf = (m: MarksModel) => m.papers.filter((p) => p.subjectId === MATHS.id);
const hints = (t: string[]) => t.filter((x) => x.includes('to see'));

describe('Deniz: IAL Maths, 6 units, logging P1', () => {
  it('0 marks: every unit says 20 more; one line asks for 20 marks of P1 (the first unit)', () => {
    const t = pane(rowsOf(IAL([])));
    expect(t.filter((x) => x === '20 more marks')).toHaveLength(6);
    expect(hints(t)).toEqual(['Log 20 marks of P1 questions to see how ready you are']);
  });

  it('some marks: the bar and the line count down from what was logged, whatever was scored', () => {
    for (const [earned, available] of [
      [0, 7],
      [7, 7],
      [3, 12],
    ]) {
      const t = pane(rowsOf(IAL([p1(earned, available)])));
      expect(t).toContain(`${20 - available} more marks`);
      expect(hints(t)).toEqual([`${20 - available} more marks of P1 to see your %`]);
      expect(t.some((x) => /^\d+%$/.test(x))).toBe(false);
    }
  });

  it('19 marks: "1 more" and "1 more mark" (singular); 20 marks: a %, and the line moves on', () => {
    const t19 = pane(rowsOf(IAL([p1(10, 12), p1(5, 7, { ts: at(1) })])));
    expect(t19).toContain('1 more mark');
    expect(hints(t19)).toEqual(['1 more mark of P1 to see your %']);

    const r20 = rowsOf(IAL([p1(10, 12), p1(5, 8, { ts: at(1) })]));
    const t20 = pane(r20);
    expect(r20[0].tried).toBe(75);
    expect(t20).toContain('10%'); // 15 of 20, over two papers' worth
    expect(t20).not.toContain('0 more marks');
    expect(hints(t20)).toEqual(['Log 20 marks of P2 questions to see its %']);
  });

  it('old logs: "N more" never grows back with age (only the % weighs recent work more)', () => {
    const fresh = rowsOf(IAL([p1(5, 12)]));
    const old = rowsOf(IAL([p1(5, 12, { ts: at(200) })]));
    expect(pane(old)).toContain('8 more marks');
    expect(old[0].marksToShow).toBe(fresh[0].marksToShow);
    const shown = rowsOf(IAL([p1(18, 20, { ts: at(200) }), p1(0, 10)]));
    expect(shown[0].state).toBe('shown');
    expect(shown[0].tried!).toBeLessThan(60); // the recent 0/10 counts far more than 18/20
  });

  it('a deleted log takes its marks back out: a % can go back to "N more"', () => {
    const a = p1(15, 20);
    const b = p1(2, 5, { ts: at(1) });
    expect(rowsOf(IAL([a, b]))[0].tried).toBe(68);
    const t = pane(rowsOf(IAL([b])));
    expect(t).toContain('15 more marks');
    expect(t.some((x) => /^\d+%$/.test(x))).toBe(false);
  });

  it('hidden units: not drawn, never named in the line; all hidden → no line at all', () => {
    const units = rowsOf(IAL([])).map((r) => r.paper.id);
    const t = pane(rowsOf(IAL([], ['maths:wma11', 'maths:wma12'])));
    expect(t.filter((x) => x === '20 more marks')).toHaveLength(4);
    expect(hints(t)).toEqual(['Log 20 marks of P3 questions to see how ready you are']);
    const none = pane(
      rowsOf(
        IAL(
          [],
          units.map((u) => `maths:${u}`),
        ),
      ),
    );
    expect(hints(none)).toEqual([]);
  });

  it('the line follows the unit closest to a %, not the first one', () => {
    const t = pane(
      rowsOf(IAL([p1(3, 5), entry({ id: 'm1', paperId: 'wme01', earned: 9, available: 16 })])),
    );
    expect(hints(t)).toEqual(['4 more marks of M1 to see your %']);
  });
});

describe('GCSE: one "Whole subject" bar', () => {
  const BIO: Subject = {
    id: 'bio',
    name: 'AQA Biology',
    examLevel: 'GCSE',
    createdAt: 0,
    updatedAt: 0,
  };
  const gcse = (entries: MarkEntry[]) =>
    buildMarksModel({
      subjects: [BIO],
      topics: [],
      entries,
      redoItems: [],
      examDates: [],
      hiddenPaperIds: [],
      todayISO: TODAY,
    }).papers;
  const bio = (earned: number, available: number) =>
    entry({ id: `b${available}`, subjectId: 'bio', paperId: 'all', earned, available });

  it('names the subject, not a paper code, in every state', () => {
    expect(hints(pane(gcse([]), BIO))).toEqual([
      'Log 20 marks of Biology questions to see how ready you are',
    ]);
    expect(hints(pane(gcse([bio(4, 9)]), BIO))).toEqual(['11 more marks to see your %']);
    // This student has no topics stored, so ready is simply how the marks went.
    const rows = gcse([bio(12, 20)]);
    expect(rows[0]).toMatchObject({ tried: 60, percent: 60 });
    const t = pane(rows, BIO, rows[0]);
    expect(t).toContain('60%');
    expect(t).toContain(
      "60% ready counts how much of Biology you've covered, and how well it went. It goes up as you log more.",
    );
  });
});

describe('the line about the %: once per account', () => {
  it('dismissed on one account, still shown once on another; back on the first, never again', async () => {
    setActiveUserId('u1');
    expect(await readyNote()).toBe('new');
    await readyNoteDone();
    expect(await readyNote()).toBe('done');
    setActiveUserId('u2');
    expect(await readyNote()).toBe('new');
    setActiveUserId('u1');
    expect(await readyNote()).toBe('done');
  });

  it('is drawn only next to a bar that really shows a %', () => {
    const early = rowsOf(IAL([p1(3, 5)]));
    expect(pane(early, MATHS, early[0]).some((x) => x.includes('% ready counts'))).toBe(false);
  });
});
