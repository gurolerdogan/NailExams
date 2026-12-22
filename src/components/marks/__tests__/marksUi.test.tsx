/* The logging and redo UI, driven as a student would: through the launcher, with real storage. */
import React from 'react';
import { AccessibilityInfo, Alert, StyleSheet, Text, TextInput } from 'react-native';
import TestRenderer, { act, type ReactTestRenderer } from 'react-test-renderer';
import AsyncStorage from '@react-native-async-storage/async-storage';

import MarksHost, { type MarksHostHandle } from '../MarksHost';
import { openLogMarks, openRedoList, type LogMarksParams } from '../../../navigation/marksLauncher';
import { readyTourState, setLogTour } from '../../../navigation/readyTour';
import { logEvent } from '../../../services/logging/logEvent';
import { addMarkEntry } from '../../../services/marks/marksService';
import { loadMarks, loadRedoItems, mutateMarks } from '../../../services/storage/marksStorage';
import { saveProfile, saveSubjects, saveTopics } from '../../../services/storage/nailexamsStorage';
import { loadPlanConfig, savePlanConfig } from '../../../services/storage/planStorage';
import { setActiveUserId } from '../../../services/storage/userScope';
import type { MarkEntry, RedoItem } from '../../../types/marks';
import type { Subject } from '../../../types/models';
import {
  A,
  ALL_DAYS,
  at,
  B,
  CHAIN,
  DATES,
  MATHS,
  MOMENTS,
  Q6,
  topicsOf,
  TOPICS,
  TRIG,
} from '../../../utils/__tests__/marksFixture';

jest.mock('@react-native-async-storage/async-storage', () =>
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  require('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);
jest.mock('expo-file-system/legacy', () => ({
  documentDirectory: 'file:///docs/',
  getInfoAsync: jest.fn(async () => ({ exists: false })),
  deleteAsync: jest.fn(async () => {}),
}));
jest.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => ({ top: 20, bottom: 0, left: 0, right: 0 }),
}));
jest.mock('../../../services/logging/logEvent', () => ({ logEvent: jest.fn(async () => {}) }));
jest.mock('@expo/vector-icons', () => ({ Ionicons: () => null }));
jest.mock('../../../context/ThemeContext', () => {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const { defaultTheme } = require('../../../themes');
  return { useTheme: () => ({ theme: defaultTheme }) };
});

let r: ReactTestRenderer;
let taps = 0;
const host = React.createRef<MarksHostHandle>();

const settle = () =>
  act(async () => {
    for (let i = 0; i < 30; i++) await new Promise((done) => setImmediate(done));
  });
const flat = (c: unknown): string =>
  Array.isArray(c) ? c.map(flat).join('') : typeof c === 'object' || c == null ? '' : String(c);
const texts = () => r.root.findAllByType(Text).map((t) => flat(t.props.children));
const onScreen = (label: string) =>
  r.root.findAll((n) => n.props.accessibilityLabel === label).length > 0;
const button = (label: string) => {
  const hits = r.root.findAll(
    (n) => typeof n.props.onPress === 'function' && n.props.accessibilityLabel === label,
  );
  if (hits.length === 0) throw new Error(`No "${label}". On screen: ${texts().join(' | ')}`);
  return hits[hits.length - 1];
};
const tap = (...labels: string[]) => {
  for (const l of labels) {
    taps++;
    act(() => button(l).props.onPress());
  }
};
/** A row of the "logged before" question, by its title. */
const choose = (title: string) => {
  const row = r.root.findAll(
    (n) =>
      typeof n.props.onPress === 'function' &&
      n.findAllByType(Text).some((t) => flat(t.props.children) === title),
  );
  act(() => row[row.length - 1].props.onPress());
};
const type = (text: string) =>
  act(() => r.root.findAllByType(TextInput)[0].props.onChangeText(text));
const open = async (params: Partial<LogMarksParams> = {}) => {
  act(() => openLogMarks({ entryPoint: 'ready', ...params }));
  await settle();
};
const events = (name: string) =>
  (logEvent as jest.Mock).mock.calls.filter((c) => c[0] === name).map((c) => c[1]);
const full = (id: string) => TOPICS.find((t) => t.id === id)!.name;
const CHAIN_CHIP = 'Chain, product and quotient rules';

async function seed(entries: MarkEntry[], redoItems: RedoItem[] = [], subjects = [MATHS]) {
  await saveSubjects(subjects);
  await saveTopics(subjects.flatMap(topicsOf));
  await saveProfile({ examLevel: 'A_LEVEL', examDates: DATES, createdAt: 0, updatedAt: 0 });
  await savePlanConfig({ ...(await loadPlanConfig()), studyDays: ALL_DAYS });
  await mutateMarks(() => ({ state: { entries, redoItems }, result: undefined }), at(0));
}

beforeEach(async () => {
  // Only the clock is fake: Sun 13 Dec 2026, noon.
  jest.useFakeTimers({
    now: at(0),
    doNotFake: [
      'setTimeout',
      'clearTimeout',
      'setInterval',
      'clearInterval',
      'setImmediate',
      'clearImmediate',
      'nextTick',
      'queueMicrotask',
      'requestAnimationFrame',
      'cancelAnimationFrame',
      'performance',
    ],
  });
  jest.spyOn(AccessibilityInfo, 'announceForAccessibility').mockImplementation(() => {});
  (logEvent as jest.Mock).mockClear();
  await AsyncStorage.clear();
  setActiveUserId('u');
  taps = 0;
  act(() => {
    r = TestRenderer.create(<MarksHost ref={host} />);
  });
});
afterEach(() => {
  act(() => r.unmount());
  jest.restoreAllMocks();
  jest.useRealTimers();
});

// The first render can pass Jest's 5 s default on a cold cache or a busy CPU.
jest.setTimeout(30_000);

describe('questions logged before', () => {
  const P1 = topicsOf(MATHS).filter((t) => t.name.startsWith('P1:'));
  const old: MarkEntry = {
    ...B,
    id: 'old',
    paperId: 'wma11',
    series: '2025-10',
    questions: 'Q1–5',
    earned: 26,
    available: 33,
    topicTags: [{ topicId: P1[8].id, lost: 4 }],
  };
  const start = (questions: string, kind: 'quick' | 'paper' = 'quick') =>
    open({ subjectId: 'maths', paperId: 'wma11', series: '2025-10', questions, kind });

  it('a second go banks nothing twice: only the extra marks, as won back', async () => {
    await seed([old]);
    await start('Q1–5');
    tap('3', '0', 'Next');
    expect(texts()).toEqual(
      expect.arrayContaining(['Did you do Q1–5 again?', 'Last time: Q1–5, 12 Dec, 26/33']),
    );
    choose('Yes, a second go');
    tap('Save · 30/33');
    await settle();
    expect(await loadMarks()).toHaveLength(2);
    expect(texts()[0]).toBe(
      'Won back 4 marks on Maths P1 Oct 2025. What you dropped is on your redo list.',
    );
  });

  it('fixing the old log keeps the score just typed, and adds nothing new', async () => {
    await seed([old]);
    await start('Q1–5');
    tap('2', '8', 'Next');
    expect(texts()).toContain('26/33 becomes 28/33.');
    choose("No, I'm fixing my old log");
    expect(texts()).toContain('What was it on?'); // it was split by topic, so it still is
    tap('Save · 28/33');
    await settle();
    expect(await loadMarks()).toMatchObject([
      { id: 'old', ts: old.ts, earned: 28, topicTags: [{ topicId: P1[8].id, lost: 4 }] },
    ]);
  });

  it('only part of the old log typed: says that opening it drops these marks', async () => {
    await seed([old]);
    await start('Q5–6');
    tap('1', '0', 'Next');
    expect(texts()).toEqual(
      expect.arrayContaining([
        'Did you do some of these again?',
        "Opens your old log. The marks you just typed won't be saved.",
      ]),
    );
    choose("No, I'm fixing my old log");
    expect(texts()).toContain('Edit log');
    expect(onScreen('Marks you got: 26')).toBe(true);
  });

  it('the same work, now as a whole paper: it takes the place of the first questions', async () => {
    await seed([old]);
    await start('', 'paper');
    tap('5', '2', 'Next');
    expect(texts()).toEqual(
      expect.arrayContaining(['Did you do some of these again?', 'This replaces your old log.']),
    );
    choose("No, I'm fixing my old log");
    tap('Save · 52/75');
    await settle();
    expect(await loadMarks()).toMatchObject([{ id: 'old', kind: 'paper', earned: 52 }]);
    expect(texts()).toEqual(['Log updated.']);
  });

  it('or straight to the redo list, but only once something is due there', async () => {
    const item = { ...Q6, entryId: 'old', paperId: 'wma11', lostQuestionId: undefined };
    await seed([old], [{ ...item, dueDate: '2026-12-15' }]);
    await start('Q2–3');
    tap('8', 'Next');
    expect(texts()).not.toContain('I only redid the ones I dropped');
    act(() => expect(host.current!.makeWay()).toBe(false));
    act(() => r.unmount());
    act(() => {
      r = TestRenderer.create(<MarksHost ref={host} />);
    });
    await seed([old], [{ ...item, dueDate: '2026-12-12' }]);
    await start('Q2–3');
    tap('8', 'Next');
    choose('I only redid the ones I dropped');
    await settle();
    expect(texts()).toContain('Redo list · Maths · P1');
    expect(await loadMarks()).toHaveLength(1);
  });

  it('new questions, another year and a school mock are never asked about', async () => {
    await seed([old]);
    await start('Q6–7');
    tap('1', '0', 'Next', 'Save · 10/18');
    await settle();
    expect(await loadMarks()).toHaveLength(2);
  });
});

describe('which questions lost marks (labelled papers, build 18)', () => {
  const start = (questions: string) =>
    open({ subjectId: 'maths', paperId: 'wma11', series: '2025-10', questions });

  it('asks for questions, fills in their topics, and makes a redo for each', async () => {
    await seed([]);
    await start('Q1–5');
    tap('2', '6', 'Next');
    expect(texts()).toEqual(
      expect.arrayContaining(['You dropped 7 marks', 'Which questions did you drop marks on?']),
    );
    tap('Question 3, 5 marks', 'Silly mistake');
    expect(texts()).toContain('2 left to place. Not sure? Just save.');
    tap('Question 4, 7 marks', 'One mark more on Q3'); // nothing left over: stays 4 and 3
    expect(texts()).toEqual(expect.arrayContaining(['−4', '−3']));
    expect(texts()).toContain('Q4: which topic? (optional)');
    tap("Q4: Didn't know how", 'Save · 26/33');
    await settle();
    const [saved] = await loadMarks();
    expect(saved.topicTags).toEqual([]);
    expect(saved.lostQuestions).toMatchObject([
      { q: '3', lost: 4, outOf: 5, reason: 'careless', topicId: expect.any(String) },
      { q: '4', lost: 3, outOf: 7, reason: 'didnt_know' },
    ]);
    expect((await loadRedoItems()).map((i) => [i.label, i.lostAtLog, i.outOf])).toEqual([
      ['Q3', 4, 5],
      ['Q4', 3, 7],
    ]);
    expect(texts()[0]).toBe(
      'Banked 26 marks on Maths P1 Oct 2025. The 7 you dropped are on your redo list.',
    );
    expect(events('marks_logged')[0]).toMatchObject({ kind: 'quick', reasons_tagged: 2 });
  });

  it('marks not put on a question still come back, on a card of their own', async () => {
    await seed([]);
    await start('Q1–5');
    tap('2', '6', 'Next', 'Question 3, 5 marks', 'Save · 26/33');
    await settle();
    expect((await loadRedoItems()).map((i) => [i.label, i.lostAtLog])).toEqual([
      ['Q3', 5],
      ['2 other marks you dropped', 2],
    ]);
  });

  it('can be skipped, and full marks never ask', async () => {
    await seed([]);
    await start('Q1–5');
    tap('2', '6', 'Next', 'Save · 26/33');
    await settle();
    expect((await loadRedoItems()).map((i) => i.label)).toEqual(['Q1–5']);
    await start('Q6–7');
    tap('All 18 marks');
    expect(onScreen('Add a topic')).toBe(false);
    tap('Save · full marks');
    await settle();
    expect(texts()[0]).toBe('Full marks. Banked 18 on Maths P1 Oct 2025.');
  });
});

describe('quick log', () => {
  it('from Ready with defaults: 9 taps in the sheet, topic and reason included', async () => {
    await seed([A, { ...B, createdAt: at(0) }]);
    await open();
    expect(texts()).toContain('Maths · P3 · Jun 2024');
    tap('1', '8', 'Next field', '2', '6', 'Next');
    expect(texts()).toContain('You dropped 8 marks');
    tap(full(CHAIN), 'Silly mistake', 'Save · 18/26');
    expect(taps).toBe(9);
    await settle();

    const saved = (await loadMarks())[2];
    expect(saved).toMatchObject({
      paperId: 'wma13',
      kind: 'quick',
      series: '2024-06',
      earned: 18,
      available: 26,
      topicTags: [{ topicId: CHAIN, lost: 8, reason: 'careless' }],
    });
    expect(await loadRedoItems()).toMatchObject([{ entryId: saved.id, outOf: 8, lostAtLog: 8 }]);
    expect(texts()).toEqual([
      'Banked 18 marks on Maths P3 Jun 2024. The 8 you dropped are on your redo list.',
      'Undo',
    ]);
    expect(events('marks_logged')).toEqual([
      expect.objectContaining({ kind: 'quick', topics_tagged: 1, entry_point: 'ready' }),
    ]);
    expect(events('marks_log_abandoned')).toEqual([]);

    tap('Undo');
    await settle();
    expect(await loadMarks()).toHaveLength(2);
    expect(await loadRedoItems()).toEqual([]);
    // Back in the sheet as it was, to put right and save again.
    expect(texts()).toContain('Maths · P3 · Jun 2024');
    expect(onScreen('Marks you got: 18')).toBe(true);
    expect(host.current!.makeWay()).toBe(false);
    tap('Marks you got: 18', '1', '9', 'Next', 'Save · 19/26');
    await settle();
    expect((await loadMarks())[2]).toMatchObject({
      earned: 19,
      topicTags: [{ topicId: CHAIN, lost: 7, reason: 'careless' }],
    });
  });

  it('ticking questions fills "out of": two ticks, the marks, save', async () => {
    await seed([A, { ...B, questions: 'Q1–2', createdAt: at(0) }]);
    await open();
    expect(r.root.findAllByType(TextInput)).toHaveLength(0); // nothing to type
    expect(texts()).toContain('Tap the questions you did (Q1–Q9)');
    tap('Question 4, 9 marks', 'Question 5, 10 marks');
    expect(texts()).toContain('2 of 9 questions · 19 marks');
    tap('1', '2');
    expect(onScreen('Next field')).toBe(false);
    tap('Next'); // straight to the topics: "out of" is known
    expect(texts()).toContain('You dropped 7 marks');
    tap('Save · 12/19');
    await settle();
    expect((await loadMarks())[2]).toMatchObject({
      questions: 'Q4–5',
      earned: 12,
      available: 19,
      series: '2024-06',
    });
    expect((await loadRedoItems())[0].label).toBe('Q4–5');
  });

  it('one button after the marks, and a double tap saves once', async () => {
    await seed([A, { ...B, createdAt: at(0) }]);
    await open();
    tap('1', '8', 'Next field', '2', '6');
    expect(onScreen('Save · 18/26')).toBe(false);
    tap('Next');
    act(() => {
      const save = button('Save · 18/26').props.onPress;
      save();
      save();
    });
    await settle();
    expect(await loadMarks()).toHaveLength(3);
  });

  it('full marks keep a preselected topic as a tag with nothing lost', async () => {
    await seed([A]);
    await open({ subjectId: 'maths', paperId: 'wme01', topicId: MOMENTS, entryPoint: 'today' });
    expect(onScreen('Remove topic Moments')).toBe(true);
    tap('1', '2', 'Next field', '1', '2', 'Save · full marks');
    await settle();
    expect((await loadMarks())[1].topicTags).toEqual([{ topicId: MOMENTS, lost: 0 }]);
    expect(await loadRedoItems()).toEqual([]);
    expect(texts()[0]).toBe('Full marks. Banked 12 on Maths M1 Oct 2025.');
  });

  it('full marks offer one optional topic', async () => {
    await seed([A, { ...B, createdAt: at(0) }]);
    await open();
    tap('9', 'Next field', '9', 'Add a topic', full(TRIG), 'Save · full marks');
    await settle();
    expect((await loadMarks())[2].topicTags).toEqual([{ topicId: TRIG, lost: 0 }]);
  });

  it('says what is wrong instead of saving, and recovers', async () => {
    await seed([A, { ...B, createdAt: at(0) }]);
    await open();
    tap('Next');
    expect(texts()).toContain('Put in what you got and what it was out of.');
    tap('1', '8', 'Next field', '2', 'Next');
    expect(texts()).toContain("That's more than 2.");
    tap('Delete', '0', 'Next');
    expect(texts()).toContain('Out of needs to be at least 1.');
    tap('3', '0', '0', 'Next');
    expect(texts()).toContain('Out of can be 200 at most.');
    expect(await loadMarks()).toHaveLength(2);
    tap('Delete', 'Next', 'Save · 18/30');
    await settle();
    expect(await loadMarks()).toHaveLength(3);
  });

  it('splits marks over two topics with steppers', async () => {
    await seed([A, { ...B, createdAt: at(0) }]);
    await open();
    tap('1', '8', 'Next field', '2', '6', 'Next', full(CHAIN), full(TRIG));
    const less = r.root.findAll((n) =>
      /^One mark less on (?!Chain)/.test(n.props.accessibilityLabel ?? ''),
    )[0].props.accessibilityLabel;
    tap(less);
    expect(texts()).toContain("1 mark not tagged. That's fine.");
    tap(`One mark more on ${CHAIN_CHIP}`);
    // Only the last topic tapped asks what went wrong; the other one is a tap away.
    expect(texts().filter((t) => /what went wrong\? \(optional\)$/i.test(t))).toHaveLength(1);
    tap('Save · 18/26');
    await settle();
    expect((await loadMarks())[2].topicTags).toEqual([
      { topicId: CHAIN, lost: 5 },
      { topicId: TRIG, lost: 3 },
    ]);
  });

  it('changes paper and series in the picker, and reports an abandoned log', async () => {
    await seed([A, { ...B, createdAt: at(0) }]);
    const alert = jest.spyOn(Alert, 'alert').mockImplementation(() => {});
    await open();
    const change = 'Maths · P3 · Jun 2024. Double tap to change the paper.';
    tap(change);
    expect(texts()).toContain('Which paper?');
    tap('Close'); // a tap outside: back to the log, not out of it
    expect(texts()).toContain('Maths · P3 · Jun 2024');
    tap(change, 'Back', change, 'Maths, Mechanics 1', 'Oct 2025');
    // Build 14: still on the years, with that year's paper and mark scheme. Only Done moves on.
    expect(texts()).toContain('Maths M1: which year?');
    expect(onScreen('Open the Oct 2025 paper ↗')).toBe(true);
    expect(onScreen('Mark scheme ↗')).toBe(true);
    expect(onScreen('Jan 2026')).toBe(false); // no paper to open for it
    tap('Other years', 'Jan 2026', 'Done');
    expect(texts()).toContain('Maths · M1 · Jan 2026');
    tap('5', 'Close');
    expect(host.current!.makeWay()).toBe(false); // never loses a half-typed log
    expect(alert.mock.calls[0][0]).toBe('Discard this log?');
    act(() => alert.mock.calls[0][2]![1].onPress!());
    expect(texts()).toEqual([]);
    expect(events('marks_log_abandoned')).toEqual([{ step: 'marks', kind: 'quick' }]);
    act(() => expect(host.current!.makeWay()).toBe(true));
  });

  it('starts in the picker when there is no paper to assume', async () => {
    await seed([]);
    await savePlanConfig({ ...(await loadPlanConfig()), studyDays: [0] }); // a rest day today
    await saveProfile({ examLevel: 'A_LEVEL', examDates: [], createdAt: 0, updatedAt: 0 });
    await open();
    expect(texts()).toContain('Which paper?');
    expect(onScreen('Back')).toBe(false); // nothing to go back to yet
    tap('Maths, Pure Mathematics 3');
    expect(texts()).toContain('Maths P3: which year?');
    expect(button('Oct 2025').props.accessibilityState.selected).toBe(true); // a year old
    tap('Other years');
    expect(onScreen('Jun 2026')).toBe(true); // newer ones can still be picked
  });

  it('with an exam date and nothing else to go on, starts on that paper', async () => {
    await seed([]);
    await savePlanConfig({ ...(await loadPlanConfig()), studyDays: [0] });
    await open();
    expect(texts()).toContain('Maths · P3 · Oct 2025');
  });

  it('no subjects: a button instead of a dead end', async () => {
    await seed([], [], []);
    await open();
    expect(texts()).toEqual(['Log marks', 'Add a subject to log your marks.', 'Add subjects']);
    tap('Add subjects');
    expect(texts()).toEqual([]);
  });

  it('edits a log in place, without a new log event', async () => {
    await seed([A, B]);
    await open({ entryId: 'B' });
    expect(texts()).toContain('Edit log');
    expect(onScreen('Log a whole paper. You did all of it.')).toBe(false);
    tap('2', '0', 'Next', 'Save · 20/26');
    await settle();
    const logs = await loadMarks();
    expect(logs).toHaveLength(2);
    expect(logs[1]).toMatchObject({ id: 'B', earned: 20, ts: B.ts, questions: 'Q4–7' });
    expect(events('marks_logged')).toEqual([]);
    expect(texts()).toEqual(['Log updated.']);
  });
});

describe('whole paper', () => {
  it('total, then dropped questions, makes redo items (not for "ran out of time")', async () => {
    await seed([B]);
    await open({ subjectId: 'maths', paperId: 'wma13', series: '2024-01', kind: 'paper' });
    expect(onScreen('Out of: 75')).toBe(true);
    tap('5', '2');
    expect(onScreen('Question 6')).toBe(false); // the total first
    tap('Next');
    expect(texts()).toEqual(
      expect.arrayContaining(['You dropped 23 marks', 'Which questions did you drop marks on?']),
    );
    expect(texts().join()).not.toContain('Timed?');
    expect(onScreen('Add another question, like 6b')).toBe(false); // we have all of them
    // Jan 2024, Q6 is worth 7: already filled in.
    tap('Question 6');
    expect(texts()).toContain('Q6 · 7 marks');
    expect(onScreen('8 marks dropped')).toBe(false); // it was worth 7
    tap('Done'); // nothing picked yet: says so, stays
    expect(texts()).toContain('Put in how many marks you dropped.');
    tap('7 marks dropped', full(CHAIN), "Didn't know how", 'Done');
    expect(texts()).toContain(`Q6 dropped 7 of 7 · ${CHAIN_CHIP} · Didn't know how`);
    expect(texts()).toContain('16 left to place. Not sure? Just save.');
    expect(onScreen('Question 6, added')).toBe(true);
    // Straight from one question to the next, without Done.
    tap('Question 9', '6 marks dropped', 'Ran out of time', 'Question 3', '2 marks dropped');
    tap('Question 9, added');
    expect(texts()).toContain('Q9 · 8 marks');
    tap('Done', 'Save · 52/75');
    await settle();

    const saved = (await loadMarks())[1];
    expect(saved).toMatchObject({
      kind: 'paper',
      series: '2024-01',
      earned: 52,
      available: 75,
      topicTags: [],
    });
    expect(saved.timed).toBeUndefined();
    expect(saved.lostQuestions.map((q) => [q.q, q.lost, q.outOf, q.reason])).toEqual([
      ['3', 2, 7, undefined],
      ['6', 7, 7, 'didnt_know'],
      ['9', 6, 8, 'time'],
    ]);
    expect((await loadRedoItems()).map((i) => i.label)).toEqual(['Q3', 'Q6']);
    expect(texts()[0]).toBe('Banked 52 marks on Maths P3 Jan 2024. 2 questions on your redo list.');
    expect(events('marks_logged')[0]).toMatchObject({ kind: 'paper', timed: false });
  });

  it('knows it was timed when it comes from our own timer', async () => {
    await seed([]);
    await open({ subjectId: 'maths', paperId: 'wma13', kind: 'paper', timed: true });
    tap('6', '0', 'Next', 'Save · 60/75');
    await settle();
    expect((await loadMarks())[0].timed).toBe(true);
  });

  it('a paper we do not have can still add "6b"', async () => {
    await seed([]);
    await open({ subjectId: 'maths', paperId: 'wma13', kind: 'paper', source: 'mock' });
    tap('6', '0', 'Next', 'Question 6', '4', 'Done', 'Add another question, like 6b');
    type('Q6');
    tap('Next');
    expect(texts()).toContain('Q6 is already on the list.');
    type('3b');
    tap('Next', '2', 'Done', 'Save · 60/75');
    await settle();
    expect((await loadRedoItems()).map((i) => i.label)).toEqual(['Q3b', 'Q6']);
  });

  it('the total alone is enough, and switching keeps what was typed', async () => {
    await seed([A, { ...B, createdAt: at(0) }]);
    await open();
    tap('6', '0', 'Log a whole paper. You did all of it.', 'Next');
    choose('Yes, a second go'); // Q4–7 of this paper are in B already
    tap('Save · 60/75');
    await settle();
    expect((await loadMarks())[2]).toMatchObject({ kind: 'paper', earned: 60, lostQuestions: [] });
  });

  it('keeps redo items when a question is edited, and drops a removed one', async () => {
    await seed([B]);
    const { id: _id, ts: _ts, createdAt: _c, updatedAt: _u, ...draft } = A;
    const { entry: log, redo } = await addMarkEntry(draft);
    expect(redo.map((i) => i.label)).toEqual(['Q3', 'Q6', 'Q10']);
    await open({ entryId: log.id });
    tap('Question 3, added', 'Remove', 'Question 6, added', '8', 'Done', 'Save · 52/75');
    await settle();
    const items = await loadRedoItems();
    expect(items.map((i) => [i.label, i.lostAtLog])).toEqual([
      ['Q6', 8],
      ['Q10', 2],
    ]);
    expect(items[0].id).toBe(redo[1].id);
  });
});

describe('"Whole subject" paper', () => {
  const HISTORY: Subject = { ...MATHS, id: 'history', name: 'AQA History' };

  it('logs with a searched topic', async () => {
    await seed([], [], [HISTORY]);
    const topics = topicsOf(HISTORY).filter((t) => !/^NEA/.test(t.name));
    const last = topics[topics.length - 1];
    expect(topics.length).toBeGreaterThan(15);
    await open({ subjectId: 'history' });
    expect(texts()).toContain('History · Jun 2025');
    tap('1', '0', 'Next field', '2', '0', 'Next');
    type(last.name.toUpperCase());
    tap(last.name, 'Save · 10/20');
    await settle();
    expect((await loadMarks())[0]).toMatchObject({
      paperId: 'all',
      topicTags: [{ topicId: last.id, lost: 10 }],
    });
  });

  it('takes a whole paper with no known total', async () => {
    await seed([], [], [HISTORY]);
    await open({ subjectId: 'history', paperId: 'all', kind: 'paper' });
    expect(onScreen('Out of: empty')).toBe(true);
    tap('6', '0', 'Next field', '8', '0', 'Next', 'Question 12', '4', 'Done', 'Save · 60/80');
    await settle();
    expect(await loadRedoItems()).toMatchObject([{ label: 'Q12', paperId: 'all', outOf: 4 }]);
  });
});

describe('redo list', () => {
  const title = 'Maths · P3 · Jan 2024 · Q6';
  const list = async (item: Partial<RedoItem> = {}) => {
    await seed([A], [{ ...Q6, dueDate: '2026-12-12', ...item }]);
    act(() => openRedoList());
    await settle();
  };

  it('full marks bring it back later, and a mistaken tap can be undone', async () => {
    await list();
    expect(texts()).toEqual(
      expect.arrayContaining([
        'Ready to redo: 1',
        title,
        "Dropped 7 of 9 · Didn't know how",
        expect.stringMatching(new RegExp(`^${CHAIN_CHIP} · logged \\w{3} \\d`)),
        'Redo 1 of 3',
      ]),
    );
    tap(`Got full marks: ${title}`);
    await settle();
    expect(texts()).toEqual(expect.arrayContaining(['Nice. Back in 7 days.', 'Coming up: 1']));
    expect(events('redo_result')).toEqual([{ result: 'full', step: 1 }]);
    tap('Undo');
    await settle();
    expect(await loadRedoItems()).toMatchObject([{ step: 0, tries: [], dueDate: '2026-12-12' }]);
    expect(texts()).toContain('Ready to redo: 1');
  });

  it('clears on the last step: won back', async () => {
    await list({ step: 2 });
    tap(`Got full marks: ${title}`);
    await settle();
    expect(await loadRedoItems()).toMatchObject([{ status: 'cleared' }]);
    expect(texts()).toEqual(
      expect.arrayContaining(['Won back 7 marks.', 'Won back: 7 marks', '+7']),
    );
  });

  it('partly done goes back to the start', async () => {
    await list({ step: 1 });
    tap(`Dropped some: ${title}`, '1', '0', 'Save');
    expect(texts()).toContain("That's more than 9.");
    tap('Delete', 'Delete', '5', 'Save · 5/9');
    await settle();
    expect(await loadRedoItems()).toMatchObject([
      { step: 0, status: 'open', dueDate: '2026-12-15', tries: [{ got: 5 }] },
    ]);
    expect(texts()).toEqual(
      expect.arrayContaining(["Logged. It'll come back in 2 days.", 'in 2 days']),
    );
    expect(events('redo_result')).toEqual([{ result: 'partial', step: 2 }]);
  });

  it('from a quick log: says what to redo, and asks only about the marks dropped', async () => {
    const { lostQuestionId: _q, ...rest } = Q6;
    const e = { ...A, id: 'quick', kind: 'quick' as const, earned: 35, available: 38 };
    const item = {
      ...rest,
      entryId: 'quick',
      label: '3 marks you dropped',
      outOf: 3,
      lostAtLog: 3,
    };
    await seed([e], [{ ...item, dueDate: '2026-12-12' }]);
    act(() => openRedoList());
    await settle();
    expect(texts()).toEqual(
      expect.arrayContaining([
        'Maths · P3 · Jan 2024 · 3 marks you dropped',
        "Dropped 3 marks · Didn't know how",
        'Redo only the questions you dropped these on.',
      ]),
    );
    tap('Dropped some: Maths · P3 · Jan 2024 · 3 marks you dropped');
    expect(texts()).toContain('How many of the 3 marks did you get back?');
    tap('4', 'Save');
    expect(texts()).toContain("You dropped 3 marks, so that's the most you can get back.");
    tap('Delete', '2', 'Save · 2/3');
    await settle();
    expect(await loadRedoItems()).toMatchObject([{ status: 'open', tries: [{ got: 2 }] }]);
  });

  it('not now', async () => {
    await list();
    tap(`Not now: ${title}`);
    await settle();
    expect(texts()).toEqual(expect.arrayContaining(['OK. Back tomorrow.', 'Coming up: 1']));
    expect(events('redo_skipped')).toEqual([{ action: 'not_now' }]);
  });

  it('remove, with undo', async () => {
    await list();
    tap(`Remove: ${title}`);
    await settle();
    expect(texts()).toContain(
      'Nothing to redo. Log some marks and the questions you drop show up here.',
    );
    expect(events('redo_skipped')).toEqual([{ action: 'remove' }]);
    tap('Undo');
    await settle();
    expect(texts()).toContain('Ready to redo: 1');
  });

  it('filters by paper, and gives way to a notification tap', async () => {
    await seed([A], [{ ...Q6, dueDate: '2026-12-12' }]);
    act(() => openRedoList({ subjectId: 'maths', paperId: 'wme01' }));
    await settle();
    expect(texts()).toContain('Redo list · Maths · M1');
    expect(texts()).not.toContain(title);
    act(() => expect(host.current!.makeWay()).toBe(true));
    expect(texts()).toEqual([]);
  });
});

it('goes through the main steps: log, topics, whole paper, redo list', async () => {
  await seed([A, { ...B, createdAt: at(0) }], [{ ...Q6, dueDate: '2026-12-12' }]);
  const alert = jest.spyOn(Alert, 'alert').mockImplementation(() => {});
  await open();
  tap('1', 'Next field', '9', 'Next', full(CHAIN), 'Back', 'Log a whole paper. You did all of it.');
  tap('Next');
  choose('Yes, a second go');
  expect(texts()).toContain('Which questions did you drop marks on?');
  tap('Close');
  act(() => alert.mock.calls[0][2]![1].onPress!());
  act(() => openRedoList());
  await settle();
  expect(texts()).toContain('Redo list');
  tap('Back');
  expect(texts()).toEqual([]);
});

describe("the tour's example sheet (build 14)", () => {
  it('shows a filled-in log on the real sheet, saves nothing and sends nothing', async () => {
    await seed([B]);
    act(() => setLogTour('logPaper'));
    await settle();
    expect(texts()).toEqual(expect.arrayContaining(['Log marks', 'You did all of it']));
    expect(texts().some((t) => /^3 of \d+ questions · \d+ marks$/.test(t))).toBe(true);
    act(() => setLogTour('logTopics'));
    expect(texts()).toEqual(
      expect.arrayContaining(['You dropped 4 marks', 'What went wrong? (optional)']),
    );
    act(() => expect(host.current!.makeWay()).toBe(true)); // a notification tap is never held up by it
    act(() => setLogTour(null));
    expect(texts()).toEqual([]);
    expect(await loadMarks()).toHaveLength(1);
    expect(logEvent).not.toHaveBeenCalled();
  });

  // iOS measures a natively animated view where it started, so the tour's sheet must not slide in.
  it('is in place at once, with no slide', async () => {
    const offset = () => {
      const surface = r.root.findAll((n) => n.props.testID === 'marks-surface')[0];
      const moved = surface.findAll((n) => StyleSheet.flatten(n.props.style)?.transform)[0];
      const y = StyleSheet.flatten(moved.props.style).transform[0].translateY;
      return typeof y === 'number' ? y : y.__getValue();
    };
    await seed([B]);
    act(() => setLogTour('logPaper'));
    expect(offset()).toBe(0);
    act(() => setLogTour(null));
  });

  it('works with nothing logged and no known questions, and gives way to a real sheet', async () => {
    await seed([], [], [{ ...MATHS, id: 'history', name: 'AQA History' }]);
    act(() => setLogTour('logGot'));
    await settle();
    expect(onScreen('Marks you got: 11')).toBe(true);
    expect(onScreen('Out of: 15')).toBe(true);
    await open();
    expect(readyTourState().sheetOpen).toBe(true);
    expect(onScreen('Marks you got: 11')).toBe(false);
    tap('Close');
    expect(readyTourState().sheetOpen).toBe(false);
    act(() => setLogTour(null));
  });
});
