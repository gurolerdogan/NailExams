/* QA M7 re-check: what the redo rate in org/specs/2.0-beta/deniz-test.md can reach. Maths P1 only,
 * Day 1 = Fri 18 Dec, Day 14 = Thu 31 Dec 2026, exam Fri 8 or Tue 12 Jan 2027, 15 random
 * students each.
 * Set REDO_RATE_OUT to a file to write the table. */
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as fs from 'fs';

import { ensureToday } from '../todayService';
import { addMarkEntry, recordRedoTry } from '../../marks/marksService';
import { loadRedoItems } from '../../storage/marksStorage';
import { loadTopics, saveProfile, saveSubjects } from '../../storage/nailexamsStorage';
import { savePlanConfig } from '../../storage/planStorage';
import { preloadTopicsForSubjects } from '../../seed/preloadGcseTopics';
import { getPapers } from '../../../data/paperMap';
import { redoList } from '../../../utils/marksReadiness';
import { addDays } from '../../../utils/studyDays';
import { MATHS } from '../../../utils/__tests__/marksFixture';
import type { LostReason } from '../../../types/marks';
import type { MinutesPerDay } from '../../../types/today';

jest.mock('@react-native-async-storage/async-storage', () =>
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  require('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);
jest.mock('expo-file-system/legacy', () => ({ documentDirectory: 'file:///docs/' }));
jest.mock('../../logging/logEvent', () => ({ logEvent: jest.fn(async () => {}) }));

const DAY1 = '2026-12-18';
const DAY14 = '2026-12-31';
const WEEKDAYS = [0, 1, 2, 3, 4];
const DAILY = [0, 1, 2, 3, 4, 5, 6];

type Student = {
  name: string;
  minutes: MinutesPerDay;
  studyDays: number[];
  /** Chance of doing each kind of item, and of opening the app on a study day. */
  timed: number;
  redo: number;
  other: number;
  shows: number;
  /** Logs one extra set of 16 marks on each study day, outside Today. */
  extra?: boolean;
};
const base: Student = {
  name: 'does everything, 45 min Mon-Fri',
  minutes: 45,
  studyDays: WEEKDAYS,
  timed: 1,
  redo: 1,
  other: 1,
  shows: 1,
};
const STUDENTS: Student[] = [
  base,
  { ...base, name: 'does everything, 45 min daily', studyDays: DAILY },
  { ...base, name: 'does everything, 60 min Mon-Fri', minutes: 60 },
  { ...base, name: 'does everything, 60 min daily', minutes: 60, studyDays: DAILY },
  { ...base, name: 'skips timed papers, 45 min Mon-Fri', timed: 0 },
  { ...base, name: 'skips timed papers, 45 min daily', timed: 0, studyDays: DAILY },
  { ...base, name: 'skips half the days, 45 min Mon-Fri', shows: 0.5 },
  { ...base, name: 'skips half the days, 45 min daily', shows: 0.5, studyDays: DAILY },
  { ...base, name: 'everything plus own questions, 45 min daily', extra: true, studyDays: DAILY },
  { ...base, name: 'everything plus own questions, 45 min Mon-Fri', extra: true },
  { ...base, name: 'half the redos, rest done, 45 min daily', redo: 0.5, studyDays: DAILY },
  { ...base, name: 'one redo in ten, rest done, 45 min daily', redo: 0.1, studyDays: DAILY },
];

type Result = {
  done: number;
  ready: number;
  rate: number;
  logs: number;
};

async function twoWeeks(s: Student, seed: number, exam: string): Promise<Result> {
  let x = seed * 7919 + 13;
  const rnd = () => (x = (x * 48271) % 2147483647) / 2147483647;
  const at = (iso: string) => {
    const [y, m, d] = iso.split('-').map(Number);
    jest.setSystemTime(new Date(y, m - 1, d, 17));
  };
  at(DAY1);
  await AsyncStorage.clear();
  await saveSubjects([MATHS]);
  await preloadTopicsForSubjects({ examLevel: 'A_LEVEL', subjects: [MATHS] });
  await saveProfile({
    examLevel: 'A_LEVEL',
    examDates: [{ subjectId: MATHS.id, paperId: 'wma11', date: exam }],
    hiddenPaperIds: getPapers(MATHS.name, 'A_LEVEL')
      .filter((p) => p.id !== 'wma11')
      .map((p) => `${MATHS.id}:${p.id}`),
    createdAt: 0,
    updatedAt: 0,
  });
  await savePlanConfig({
    durationDays: 30,
    subjectIds: [],
    topicsPerDay: 2,
    topicOrder: 'round-robin',
    studyDays: s.studyDays,
    minutesPerDay: s.minutes,
  });
  const p1 = (await loadTopics()).filter((t) => t.name.startsWith('P1:'));
  const reason = (): LostReason =>
    (['didnt_know', 'careless', 'time'] as const)[Math.floor(rnd() * 3)];
  let done = 0;
  let logs = 0;
  for (let iso = DAY1; iso <= DAY14; iso = addDays(iso, 1)) {
    at(iso);
    const { items, plan } = await ensureToday();
    if (plan.kind === 'rest' || (iso !== DAY1 && rnd() >= s.shows)) continue;
    for (const { item } of items) {
      if (item.type === 'review') continue;
      const chance = item.type === 'redo' ? s.redo : item.type === 'timed' ? s.timed : s.other;
      if (iso !== DAY1 && rnd() >= chance) continue;
      if (item.type === 'redo') {
        const r = (await loadRedoItems()).find((i) => i.id === item.redoItemId)!;
        await recordRedoTry(r, rnd() < 0.75 ? r.outOf : r.outOf - 1);
        done++;
        continue;
      }
      const series = 'series' in item && item.series ? { series: item.series } : {};
      const common = {
        subjectId: MATHS.id,
        paperId: 'wma11',
        source: 'past_paper' as const,
        ...series,
      };
      logs++;
      if (item.type === 'timed') {
        const rows = [3, 5, 8, 10].map((q) => ({
          id: `${iso}-${q}`,
          q: String(q),
          lost: 2 + Math.floor(rnd() * 4),
          outOf: 8,
          topicId: p1[Math.floor(rnd() * p1.length)].id,
          reason: reason(),
        }));
        const lost = rows.reduce((n, r) => n + r.lost, 0);
        await addMarkEntry({
          ...common,
          kind: 'paper',
          earned: 75 - lost,
          available: 75,
          timed: true,
          topicTags: [],
          lostQuestions: rows,
        });
      } else {
        const available = item.type === 'find_level' ? 38 : 16;
        const lost = 1 + Math.floor(rnd() * 5);
        const topicId = item.type === 'drill' ? item.topicId : p1[Math.floor(rnd() * p1.length)].id;
        await addMarkEntry({
          ...common,
          kind: 'quick',
          earned: available - lost,
          available,
          topicTags: [{ topicId, lost, reason: reason() }],
          lostQuestions: [],
        });
      }
    }
    if (s.extra) {
      logs++;
      await addMarkEntry({
        subjectId: MATHS.id,
        paperId: 'wma11',
        source: 'past_paper',
        kind: 'quick',
        earned: 12,
        available: 16,
        topicTags: [{ topicId: p1[0].id, lost: 4, reason: reason() }],
        lostQuestions: [],
      });
    }
  }
  // "Ready to redo" in the exit chat, two days later (Sat 2 Jan).
  at(addDays(DAY14, 2));
  const ready = redoList((await ensureToday()).model).due.length;
  return { done, ready, rate: done / Math.max(1, done + ready), logs };
}

const median = (xs: number[]) => [...xs].sort((a, b) => a - b)[Math.floor(xs.length / 2)];

it.each(['2027-01-08', '2027-01-12'])(
  '40%% tells students who redo from those who do not (exam %s)',
  async (exam) => {
    jest.useFakeTimers({ doNotFake: ['nextTick', 'setImmediate', 'queueMicrotask', 'setTimeout'] });
    const rates: Record<string, number> = {};
    const table: string[] = [];
    for (const s of STUDENTS) {
      const rs: Result[] = [];
      for (let seed = 1; seed <= 15; seed++) rs.push(await twoWeeks(s, seed, exam));
      const pct = rs.map((r) => Math.round(100 * r.rate));
      rates[s.name] = median(pct);
      table.push(
        `${exam} | ${s.name} | ${median(pct)}% (${Math.min(...pct)}-${Math.max(...pct)}) | done ${median(rs.map((r) => r.done))} | ready ${median(rs.map((r) => r.ready))} | logs ${median(rs.map((r) => r.logs))}`,
      );
    }
    jest.useRealTimers();
    if (process.env.REDO_RATE_OUT)
      fs.appendFileSync(process.env.REDO_RATE_OUT, `${table.join('\n')}\n`);
    for (const [name, rate] of Object.entries(rates)) {
      if (name.startsWith('one redo in ten')) expect([name, rate < 25]).toEqual([name, true]);
      else expect([name, rate >= 45]).toEqual([name, true]);
    }
  },
  120_000,
);
