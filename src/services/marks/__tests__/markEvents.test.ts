import {
  availableBucket,
  buildMarksLogAbandoned,
  buildMarksLogged,
  buildMigrationCard,
  buildPastPaperLinkOpened,
  buildRedoResult,
  buildRedoSkipped,
  buildTodayActionStarted,
  durationBucket,
} from '../markEvents';
import type { MarkEntry } from '../../../types/marks';

const SECRET = 'SECRET';
const entry: MarkEntry = {
  id: `${SECRET}-id`,
  subjectId: `${SECRET}-subject`,
  paperId: `${SECRET}-paper`,
  kind: 'quick',
  source: 'past_paper',
  series: '2024-01',
  questions: `${SECRET} Q4`,
  earned: 1817,
  available: 2626,
  topicTags: [
    { topicId: `${SECRET}-topic`, lost: 777, reason: 'careless' },
    { topicId: `${SECRET}-topic2`, lost: 0 },
  ],
  lostQuestions: [],
  ts: 987654321,
  createdAt: 987654321,
  updatedAt: 987654321,
};

describe('mark bank analytics carry enums, counts and buckets only', () => {
  it('marks_logged has no question text, series, topics, ids or raw marks', () => {
    const p = buildMarksLogged({ entry, openedAt: 0, savedAt: 15_000, entryPoint: 'ready' });
    expect(p).toEqual({
      kind: 'quick',
      source: 'past_paper',
      has_series: true,
      has_questions: true,
      topics_tagged: 2,
      reasons_tagged: 1,
      available_bucket: '61+',
      pct_bucket: '60-79',
      timed: false,
      duration_bucket: '10-20s',
      entry_point: 'ready',
    });
    const json = JSON.stringify(p);
    for (const leak of [SECRET, '2024-01', '1817', '2626', '777', '987654321']) {
      expect(json).not.toContain(leak);
    }
  });

  it('counts whole-paper rows', () => {
    const paper: MarkEntry = {
      ...entry,
      kind: 'paper',
      timed: true,
      topicTags: [],
      lostQuestions: [
        { id: '1', q: SECRET, lost: 2, topicId: 'a', reason: 'time' },
        { id: '2', q: SECRET, lost: 2, topicId: 'a' },
      ],
    };
    const p = buildMarksLogged({ entry: paper, openedAt: 0, savedAt: 1, entryPoint: 'today' });
    expect(p).toMatchObject({ kind: 'paper', timed: true, topics_tagged: 1, reasons_tagged: 1 });
    expect(JSON.stringify(p)).not.toContain(SECRET);
  });

  it('text smuggled into any enum field or extra key is dropped', () => {
    const bad = {
      kind: SECRET,
      step: SECRET,
      reason: SECRET,
      result: SECRET,
      action: SECRET,
      type: SECRET,
      source: SECRET,
      entryPoint: SECRET,
      note: SECRET,
      item: { step: SECRET, reason: SECRET, label: SECRET },
      entry: { ...entry, kind: SECRET, source: SECRET, earned: SECRET, available: SECRET },
      openedAt: 0,
    } as never;
    const out = [
      buildMarksLogged(bad),
      buildMarksLogAbandoned(bad),
      buildRedoResult(bad),
      buildRedoSkipped(bad),
      buildTodayActionStarted(bad),
      buildPastPaperLinkOpened(bad),
      buildMigrationCard(bad),
    ];
    expect(JSON.stringify(out)).not.toContain(SECRET);
    expect(Object.keys(out[0])).toHaveLength(11);
    expect(out.slice(1).map((o) => Object.keys(o))).toEqual([
      ['step', 'kind'],
      ['result', 'step'], // no reason: the privacy page says those are never uploaded
      ['action'],
      ['type'],
      ['source'],
      ['action'],
    ]);
  });

  it('buckets', () => {
    expect([10, 11, 30, 31, 60, 61].map(availableBucket)).toEqual([
      '1-10',
      '11-30',
      '11-30',
      '31-60',
      '31-60',
      '61+',
    ]);
    expect([9, 10, 20, 40, 90].map((s) => durationBucket(s * 1000))).toEqual([
      '<10s',
      '10-20s',
      '20-40s',
      '40-90s',
      '90s+',
    ]);
    expect(buildRedoResult({ item: { step: 0 }, result: 'full' })).toEqual({
      result: 'full',
      step: 1,
    });
  });
});
