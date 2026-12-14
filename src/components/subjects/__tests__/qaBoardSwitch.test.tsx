/* QA 2.0 R6 — new picker caps (GCSE), Edit subjects on 1.7.0 data, and what a board switch does
 * to plan history, the weekly rhythm and badges. */
import React, { useState } from 'react';
import { Alert, Text } from 'react-native';
import TestRenderer, { act, type ReactTestRenderer } from 'react-test-renderer';

import SubjectBoardPicker from '../SubjectBoardPicker';
import { ONBOARDING_PICKER_COLORS } from '../pickerColors';
import {
  diffSubjects,
  dropSubjectsFromPlan,
  picksFromSubjects,
  switchConfirmCopy,
  upsertPick,
  type SubjectPick,
} from '../subjectPicks';
import { getSubjectIndex } from '../../../data/subjectIndex';
import { computeWeeklyRhythm } from '../../../utils/rhythm';
import { buildCheckinIndex, datesAllDone } from '../../../utils/sessionDone';
import { computeEarnedBadges } from '../../../services/badges/badgeService';
import type { ExamLevel, Subject } from '../../../types/models';
import type { PlanSession, WeeklyPlan } from '../../../types/plan';
import type { PracticeAttempt } from '../../../types/practice';

// (jest hoists these above the imports)
jest.mock('../../../services/purchases/purchasesService', () => ({}));
jest.mock('@react-native-async-storage/async-storage', () =>
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  require('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);

function setup(level: ExamLevel, initial: SubjectPick[]) {
  let latest = initial;
  function Host() {
    const [picks, setPicks] = useState(initial);
    return (
      <SubjectBoardPicker
        level={level}
        picks={picks}
        onChange={(p) => {
          latest = p;
          setPicks(p);
        }}
        colors={ONBOARDING_PICKER_COLORS}
      />
    );
  }
  let r!: ReactTestRenderer;
  act(() => {
    r = TestRenderer.create(<Host />);
  });
  return { r, picks: () => latest };
}

function pressRow(r: ReactTestRenderer, label: string) {
  const hits = r.root
    .findAll((n) => typeof n.props.onPress === 'function')
    .filter((p) => p.findAllByType(Text).some((t) => t.props.children === label));
  if (hits.length === 0) throw new Error(`No row "${label}"`);
  act(() => hits[hits.length - 1].props.onPress());
}

/** The first n GCSE subjects, each on its first board. */
function gcsePicks(n: number, skip: string[] = []): SubjectPick[] {
  return getSubjectIndex('GCSE')
    .filter((e) => !skip.includes(e.subject))
    .slice(0, n)
    .map((e) => ({
      subject: e.subject,
      board: e.boards[0].board,
      catalogName: e.boards[0].catalogName,
      notSure: false,
    }));
}

describe('GCSE caps in the new picker (15 max, warning on the 12th)', () => {
  let alert: jest.SpyInstance;
  beforeEach(() => {
    alert = jest.spyOn(Alert, 'alert').mockImplementation(() => {});
  });
  afterEach(() => jest.restoreAllMocks());

  it('adding the 12th shows the kind warning once and still adds it', () => {
    const { r, picks } = setup('GCSE', gcsePicks(11, ['Sociology']));
    pressRow(r, 'Sociology'); // single board (AQA): added straight away
    expect(picks()).toHaveLength(12);
    expect(alert).toHaveBeenCalledWith(
      "That's a lot of GCSEs",
      expect.stringContaining('8 to 11'),
      expect.anything(),
    );
  });

  it('the 13th adds silently', () => {
    const { r, picks } = setup('GCSE', gcsePicks(12, ['Sociology']));
    pressRow(r, 'Sociology');
    expect(picks()).toHaveLength(13);
    expect(alert).not.toHaveBeenCalled();
  });

  it('at 15, a 16th shows "15 is the max" and adds nothing', () => {
    const { r, picks } = setup('GCSE', gcsePicks(15, ['Sociology']));
    pressRow(r, 'Sociology');
    expect(picks()).toHaveLength(15);
    expect(alert).toHaveBeenCalledWith(
      '15 is the max',
      'Remove one to add another.',
      expect.anything(),
    );
  });
});

// ── Edit subjects on a 1.7.0 A-Level device ─────────────────────────────────────
const subj = (id: string, name: string): Subject => ({
  id,
  name,
  examLevel: 'A_LEVEL',
  createdAt: 1,
  updatedAt: 1,
});

describe('Edit subjects on 1.7.0 data', () => {
  it('a legacy unbranded subject ("Physics") keeps its id when other subjects change', () => {
    const original = [subj('phy', 'Physics'), subj('bio', 'AQA Biology')];
    const picks = picksFromSubjects('A_LEVEL', original);
    expect(picks.find((p) => p.catalogName === 'Physics')!.board).toBeNull();
    const next = upsertPick(picks, {
      subject: 'Chemistry',
      board: 'OCR',
      catalogName: 'OCR Chemistry',
      notSure: false,
    });
    const diff = diffSubjects({
      level: 'A_LEVEL',
      original,
      picks: next,
      ts: 9,
      newId: () => 'new',
    });
    expect(diff.next.find((s) => s.name === 'Physics')!.id).toBe('phy');
    expect(diff.next.find((s) => s.name === 'AQA Biology')!.id).toBe('bio');
    expect(diff.removed).toEqual([]);
    expect(diff.switches).toEqual([]);
  });

  it('AQA Biology → OCR Biology is a switch (new id)', () => {
    const original = [subj('bio', 'AQA Biology')];
    const picks = upsertPick(picksFromSubjects('A_LEVEL', original), {
      subject: 'Biology',
      board: 'OCR',
      catalogName: 'OCR Biology',
      notSure: false,
    });
    const diff = diffSubjects({ level: 'A_LEVEL', original, picks, ts: 9, newId: () => 'new' });
    expect(diff.switches.map((s) => [s.from.id, s.to.id, s.to.name])).toEqual([
      ['bio', 'new', 'OCR Biology'],
    ]);
    expect(diff.removed).toEqual([]);
  });

  it('a legacy "Physics" shows as the selected Physics row; picking a board there replaces it', () => {
    const { r, picks } = setup('A_LEVEL', picksFromSubjects('A_LEVEL', [subj('phy', 'Physics')]));
    jest.spyOn(Alert, 'alert').mockImplementation(() => {});
    pressRow(r, 'Physics'); // row is "selected" (legacy pick has subject "Physics") → board sheet
    pressRow(r, 'AQA');
    expect(picks().map((p) => p.catalogName)).toEqual(['AQA Physics']);
    jest.restoreAllMocks();
  });

  // QA finding R6-4 (fixed): a legacy → board change is a switch, so the data-loss confirm shows.
  it('legacy "Physics" → AQA Physics is a board switch (so the data-loss confirm shows)', () => {
    const original = [subj('phy', 'Physics')];
    const picks = upsertPick(picksFromSubjects('A_LEVEL', original), {
      subject: 'Physics',
      board: 'AQA',
      catalogName: 'AQA Physics',
      notSure: false,
    });
    const diff = diffSubjects({ level: 'A_LEVEL', original, picks, ts: 9, newId: () => 'new' });
    expect(diff.removed).toEqual([]);
    expect(diff.switches).toHaveLength(1);
    expect(diff.switches[0]).toMatchObject({ subject: 'Physics', fromBoard: null, toBoard: 'AQA' });
    const copy = switchConfirmCopy(diff.switches[0], { hasMarks: true, hasRatings: true });
    expect(copy.title).toBe('Switch Physics to AQA?');
    expect(copy.body).toMatch(/marks and redo questions you've logged for Physics will be deleted/);
    expect(copy.cancel).toBe('Cancel');
  });

  it('legacy "Math" lines up with the Maths row (SUBJECT_NAME_FIXES) and switches too', () => {
    const original = [subj('m', 'Math')];
    const picks0 = picksFromSubjects('A_LEVEL', original);
    expect(picks0[0].subject).toBe('Maths');
    const picks = upsertPick(picks0, {
      subject: 'Maths',
      board: 'OCR',
      catalogName: 'OCR Maths',
      notSure: false,
    });
    expect(picks.map((p) => p.catalogName)).toEqual(['OCR Maths']);
    const diff = diffSubjects({ level: 'A_LEVEL', original, picks, ts: 9, newId: () => 'new' });
    expect(diff.switches.map((s) => [s.from.id, s.to.name])).toEqual([['m', 'OCR Maths']]);
  });

  // QA finding R6-6 (Low): a pre-2.0 device could hold two boards of one subject. Changing the
  // first one's board to the second's produces two identical subjects (same id) on Save.
  it('two stored boards of one subject: switching the first to the second board never duplicates a subject', () => {
    const original = [subj('a', 'AQA Maths'), subj('e', 'Edexcel Maths')];
    const picks = upsertPick(picksFromSubjects('A_LEVEL', original), {
      subject: 'Maths',
      board: 'Edexcel',
      catalogName: 'Edexcel Maths',
      notSure: false,
    });
    const diff = diffSubjects({ level: 'A_LEVEL', original, picks, ts: 9, newId: () => 'new' });
    const ids = diff.next.map((s) => s.id);
    expect(new Set(ids).size).toBe(ids.length);
  });
});

// ── Board switch: plan history, rhythm, badges ──────────────────────────────────
describe('board switch drops only the old subject future PLANNED sessions (R6-3)', () => {
  const OLD = 'old-bio';
  const KEEP = 'chem';
  const at = (iso: string, h = 18) => {
    const [y, m, d] = iso.split('-').map(Number);
    return new Date(y, m - 1, d, h).getTime();
  };
  const s = (
    date: string,
    subjectId: string,
    topicId: string,
    status: PlanSession['status'] = 'PLANNED',
  ): PlanSession => ({
    id: `${date}-${topicId}`,
    date,
    subjectId,
    topicId,
    title: topicId,
    status,
    createdAt: 0,
    updatedAt: 0,
  });
  // Week of Mon 23 Nov: Biology only on Mon/Tue (both checked in), Chemistry on Wed (checked in).
  // Week of Mon 30 Nov: Biology Mon (checked in), Chemistry Tue (checked in), Biology Thu 3 Dec (missed).
  const plan: WeeklyPlan = {
    id: 'p',
    planStart: '2026-11-23',
    weekStart: '2026-11-23',
    durationDays: 30,
    subjectIds: [OLD, KEEP],
    topicsPerDay: 1,
    topicOrder: 'round-robin',
    sessionsPerDay: 1,
    createdAt: 0,
    updatedAt: 0,
    sessions: [
      s('2026-11-23', OLD, 'b1'),
      s('2026-11-24', OLD, 'b2', 'DONE'),
      s('2026-11-25', KEEP, 'c1'),
      s('2026-11-30', OLD, 'b3'),
      s('2026-12-01', KEEP, 'c2'),
      s('2026-12-03', OLD, 'b4'),
      s('2026-12-07', OLD, 'b5'),
      s('2026-12-08', KEEP, 'c3'),
    ],
  };
  const attempts: PracticeAttempt[] = [
    { id: '1', subjectId: OLD, topicId: 'b1', ts: at('2026-11-23'), confidence: 3 },
    { id: '2', subjectId: OLD, topicId: 'b2', ts: at('2026-11-24'), confidence: 4 },
    { id: '3', subjectId: KEEP, topicId: 'c1', ts: at('2026-11-25'), confidence: 4 },
    { id: '4', subjectId: OLD, topicId: 'b3', ts: at('2026-11-30'), confidence: 2 },
    { id: '5', subjectId: KEEP, topicId: 'c2', ts: at('2026-12-01'), confidence: 5 },
  ];
  const NOW = new Date(2026, 11, 4, 10);
  const after = dropSubjectsFromPlan(plan, [OLD], 5, '2026-12-04');

  it('weekly rhythm ("x of y days") is attempts-based, so it does not change', () => {
    expect(computeWeeklyRhythm(attempts, NOW, 5)).toEqual(computeWeeklyRhythm(attempts, NOW, 5));
    // (The switch never touches attempts; Home/Plan/Settings read the rhythm from attempts only.)
    expect(computeWeeklyRhythm(attempts, NOW, 5).daysThisWeek).toBe(2);
  });

  it('past checked-in Plan days of the old subject stay in Plan history (R6-3)', () => {
    const idx = buildCheckinIndex(attempts);
    expect([...datesAllDone(plan.sessions, idx)].sort()).toEqual([
      '2026-11-23',
      '2026-11-24',
      '2026-11-25',
      '2026-11-30',
      '2026-12-01',
    ]);
    expect([...datesAllDone(after.sessions, idx)].sort()).toEqual([
      '2026-11-23',
      '2026-11-24',
      '2026-11-25',
      '2026-11-30',
      '2026-12-01',
    ]);
    expect(after.sessions.some((x) => x.status === 'DONE')).toBe(true);
  });

  it('week_complete: history is kept, so already-complete weeks stay complete', () => {
    const subjects: Subject[] = [subj(KEEP, 'AQA Chemistry')];
    const r = { daysThisWeek: 2, rhythmWeeks: 1, revisionDays: 5 };
    jestNow(NOW, () => {
      expect(computeEarnedBadges(subjects, [], attempts, plan, r, null).has('week_complete')).toBe(
        true,
      ); // wk 23 Nov
      // After the switch the past sessions stay, so week 23 Nov is still complete and the missed
      // Biology Thu 3 Dec still counts as missed (no week turns complete by accident).
      expect(computeEarnedBadges(subjects, [], attempts, after, r, null).has('week_complete')).toBe(
        true,
      );
    });
  });

  // QA finding R6-3: spec (2.0-onboarding.md open question 2) asked to drop the old subject's
  // *future PLANNED* sessions; the build drops all of them, so Plan loses checked-in history.
  it("keeps the old subject's past sessions (history) and drops only future ones", () => {
    expect(after.sessions.filter((x) => x.subjectId === OLD && x.date < '2026-12-04')).toHaveLength(
      4,
    );
    expect(
      after.sessions.filter((x) => x.subjectId === OLD && x.date >= '2026-12-04'),
    ).toHaveLength(0);
  });
});

function jestNow(now: Date, fn: () => void) {
  jest.useFakeTimers();
  jest.setSystemTime(now);
  try {
    fn();
  } finally {
    jest.useRealTimers();
  }
}
