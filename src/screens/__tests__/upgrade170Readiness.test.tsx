/* QA 2.0 R6 — 1.7.0 → 2.0 upgrade path for Exam Readiness (Ready home, exam dates, plan).
 *
 * A 1.7.0 device (App Store; 1.7.1 and 1.8 never shipped) holds:
 * - subjects named as 1.7.0 named them: branded A-Level ("AQA Biology", "Edexcel Politics"), legacy
 *   unbranded A-Level ("Physics"), and on a GCSE device "Edexcel Math" / "AQA Biology";
 * - topics seeded from the **1.7.0 catalogue** (names copied verbatim from `git show
 *   v1.7.0:src/data/gcseTopicCatalog.ts`). The catalogue was rewritten in 589ba6a after 1.7.0, and
 *   paperMap joins topics **by name**, so these are the names that really sit on devices;
 * - subject-wide exam dates `{ subjectId, date }` (no paperId);
 * - an auto plan with no `mode` / `rolledOn`.
 * "Now" = Fri 4 Dec 2026 10:00 UK, the TestFlight day.
 */
import React from 'react';
import { Text } from 'react-native';
import TestRenderer, { act, type ReactTestRenderer } from 'react-test-renderer';
import AsyncStorage from '@react-native-async-storage/async-storage';

import { setActiveUserId } from '../../services/storage/userScope';
import {
  loadProfile,
  loadSubjects,
  saveProfile,
  saveSubjects,
  saveTopics,
} from '../../services/storage/nailexamsStorage';
import { loadPlan, savePlan, savePlanConfig } from '../../services/storage/planStorage';
import { setJson } from '../../services/storage/storage';
import { STORAGE_KEYS } from '../../services/storage/keys';
import { ensureRolledPlan, rollPlan } from '../../services/plan/rollingPlan';
import {
  earliestUpcomingExamDates,
  planExamDatesFromProfile,
  setPaperDate,
  topicAwarePapersFor,
  examDatesForEndOfExams,
} from '../../utils/examDates';
import {
  pickReviseWeakest,
  subjectReadiness,
  topicsForPaper,
  topicsForPlan,
} from '../../utils/readiness';
import { remindersAreOver } from '../../services/notifications/reminderSchedule';
import { registerMarksUi } from '../../navigation/marksLauncher';
import { getPapers, paperKey } from '../../data/paperMap';
import type { ExamDate, Subject, Topic, UserProfile } from '../../types/models';
import type { PlanConfig, PlanSession, WeeklyPlan } from '../../types/plan';
import type { PracticeAttempt } from '../../types/practice';

jest.mock('@react-native-async-storage/async-storage', () =>
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  require('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);
jest.mock('expo-file-system/legacy', () => ({
  documentDirectory: 'file:///docs/',
  getInfoAsync: jest.fn(async () => ({ exists: false })),
  deleteAsync: jest.fn(async () => {}),
}));

// ── Screen dependencies ─────────────────────────────────────────────────────────
const mockAuth: {
  profile: UserProfile | null;
  subjects: Subject[];
  refreshUserData: () => Promise<void>;
} = {
  profile: null,
  subjects: [],
  refreshUserData: async () => {},
};
jest.mock('../../context/AuthContext', () => ({ useAuth: () => mockAuth }));
jest.mock('../../context/ThemeContext', () => {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const { defaultTheme: theme } = require('../../themes');
  return { useTheme: () => ({ theme }) };
});
jest.mock('../../context/PlusContext', () => ({ usePlus: () => ({ isPlus: true }) }));
const mockNavigate = jest.fn();
const mockSetOptions = jest.fn();
let mockRouteParams: Record<string, unknown> | undefined;
jest.mock('@react-navigation/native', () => {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const R = require('react');
  return {
    useNavigation: () => ({
      navigate: mockNavigate,
      setOptions: mockSetOptions,
      getParent: () => ({ navigate: mockNavigate }),
    }),
    useRoute: () => ({ params: mockRouteParams }),
    useFocusEffect: (cb: () => void) => R.useEffect(cb, [cb]),
  };
});
jest.mock('@expo/vector-icons', () => ({ Ionicons: () => null }));
jest.mock('../../navigation/SettingsNavigator', () => ({ BackButton: () => null }));
jest.mock('../../utils/reviewPrompt', () => ({
  maybePromptOnRhythm: jest.fn(),
  maybePromptOnNailedIt: jest.fn(),
}));
jest.mock('../../components/share/WeeklyCardSheet', () => ({
  ...jest.requireActual('../../components/share/WeeklyCardSheet'),
  default: () => null,
  __esModule: true,
}));
jest.mock('react-native-view-shot', () => 'ViewShot');
jest.mock('../../services/badges/badgeService', () => ({ markProgressShared: jest.fn() }));
jest.mock('../../components/share/shareCard', () => ({ shareCardImage: jest.fn() }));
const mockLog = jest.fn(async (..._args: unknown[]) => {});
jest.mock('../../services/logging/logEvent', () => ({
  logEvent: (...a: unknown[]) => mockLog(...a),
}));

// Cold first render of HomeScreen can pass 5 s under a loaded parallel run (seen in R6 load runs).
jest.setTimeout(30_000);
// eslint-disable-next-line @typescript-eslint/no-require-imports
const HomeScreen = require('../HomeScreen').default as React.ComponentType;
// eslint-disable-next-line @typescript-eslint/no-require-imports
const PlanScreen = require('../PlanScreen').default as React.ComponentType;
// eslint-disable-next-line @typescript-eslint/no-require-imports
const ExamDatesScreen = require('../ExamDatesScreen').default as React.ComponentType;

// ── 1.7.0 snapshot ──────────────────────────────────────────────────────────────
const UID = 'fbUid170ready';
const NOW = new Date(2026, 11, 4, 10, 0);
const TODAY = '2026-12-04';
const at = (iso: string, h: number) => {
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(y, m - 1, d, h).getTime();
};
const isoOf = (d: Date) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const CREATED = at('2026-10-01', 19);

/** v1.7.0 ALEVEL_TOPIC_CATALOG['AQA Biology'], verbatim. */
const BIO_170 = [
  'Biochemistry: carbohydrates — monosaccharides, disaccharides, polysaccharides',
  'Biochemistry: lipids — triglycerides, phospholipids and roles',
  'Biochemistry: proteins — amino acids, peptide bonds, protein structure',
  'Biochemistry: nucleic acids — DNA and RNA structure, replication',
  'Biochemistry: enzymes — mechanism, inhibition and cofactors',
  'Cell biology: cell structure and ultrastructure (electron microscopy)',
  'Cell biology: cell division — mitosis, meiosis and significance',
  'Cell biology: cell membranes — fluid mosaic model and transport',
  'Exchange: gas exchange — lungs, fish gills, insects, plants',
  'Exchange: circulatory system — heart structure and cardiac cycle',
  'Exchange: digestion — enzymes and absorption in the gut',
  'Transport in plants: xylem, phloem and transpiration',
  'Genetics: DNA, genes and chromosomes',
  'Genetics: monohybrid and dihybrid inheritance',
  'Genetics: codominance, sex-linkage and epistasis',
  'Genetics: mutation types and their effects',
  'Genetics: Hardy-Weinberg principle',
  'Evolution: natural selection mechanisms and speciation',
  'Evolution: evidence — fossil record, comparative anatomy',
  'Ecology: ecosystems, energy transfer and productivity',
  'Ecology: nitrogen and carbon cycles',
  'Ecology: succession, biodiversity and conservation',
  'Homeostasis: nervous system — resting and action potentials',
  'Homeostasis: hormonal control — insulin, glucagon and diabetes',
  'Homeostasis: kidney structure, ultrafiltration and osmoregulation',
  'Immunity: specific and non-specific immune responses',
  'Immunity: vaccination strategies and monoclonal antibodies',
  'Gene technology: PCR, gel electrophoresis, gene cloning',
  'Gene technology: CRISPR, GMOs and ethical issues',
];
/** v1.7.0 ALEVEL_TOPIC_CATALOG['Edexcel Politics'], verbatim. */
const POL_170 = [
  'UK politics: democracy and participation',
  'UK politics: political parties — ideologies and policies',
  'UK politics: electoral systems and voting behaviour',
  'UK politics: pressure groups and their influence',
  'UK government: the constitution and Parliament',
  'UK government: Prime Minister and executive power',
  'UK government: the Supreme Court and rights',
  'UK government: devolution and multi-level governance',
  'Comparative: the US Constitution — federalism and separation of powers',
  'Comparative: US Congress — functions and effectiveness',
  'Comparative: the US Presidency — powers and constraints',
  'Comparative: the US Supreme Court — judicial review and rights',
  'Comparative: US political parties and elections',
  'Political ideas: liberalism — classical, modern and social',
  'Political ideas: conservatism — traditional, New Right and One Nation',
  'Political ideas: socialism — Marxism, democratic socialism, social democracy',
  'Political ideas: nationalism — civic, ethnic and expansionist',
  'Political ideas: feminism — liberal, socialist and radical (if studied)',
  'Political ideas: anarchism or ecologism (if studied)',
  'Global politics: globalisation and global governance',
  'Global politics: human rights and humanitarian intervention',
  'Global politics: the environment and climate change politics',
];
/** v1.7.0 ALEVEL_TOPIC_CATALOG['Physics'] (legacy unbranded key), first five. */
const PHY_170 = [
  'Measurements: Units, dimensions and estimation',
  'Measurements: Uncertainties and data analysis',
  'Mechanics: Scalars and vectors',
  'Mechanics: Motion — kinematics and graphs',
  "Mechanics: Newton's laws and momentum",
];

const BIO = '1759345200000-bio170';
const POL = '1759345200001-pol170';
const PHY = '1759345200002-phy170';
const aSubjects: Subject[] = [
  { id: BIO, name: 'AQA Biology', examLevel: 'A_LEVEL', createdAt: CREATED, updatedAt: CREATED },
  {
    id: POL,
    name: 'Edexcel Politics',
    examLevel: 'A_LEVEL',
    createdAt: CREATED,
    updatedAt: CREATED,
  },
  { id: PHY, name: 'Physics', examLevel: 'A_LEVEL', createdAt: CREATED, updatedAt: CREATED },
];
const mk = (
  subjectId: string,
  prefix: string,
  names: string[],
  conf: (i: number) => number,
): Topic[] =>
  names.map((name, i) => ({
    id: `${prefix}-${i}`,
    subjectId,
    name,
    confidence: conf(i) as Topic['confidence'],
    ...(conf(i) > 0 ? { lastPracticedAt: at('2026-11-20', 18) - i * 60_000 } : {}),
    createdAt: CREATED,
    updatedAt: CREATED,
  }));
// Biology: first 10 topics checked in at 4, rest never. Politics: all at 3. Physics: all at 2.
const aTopics: Topic[] = [
  ...mk(BIO, 'bio', BIO_170, (i) => (i < 10 ? 4 : 0)),
  ...mk(POL, 'pol', POL_170, () => 3),
  ...mk(PHY, 'phy', PHY_170, () => 2),
];
const aAttempts: PracticeAttempt[] = aTopics
  .filter((t) => (t.confidence ?? 0) > 0)
  .map((t, i) => ({
    id: `att-${i}`,
    subjectId: t.subjectId,
    topicId: t.id,
    ts: t.lastPracticedAt!,
    confidence: t.confidence as PracticeAttempt['confidence'],
  }));
const OLD_DATES: ExamDate[] = [
  { subjectId: BIO, date: '2027-06-08' },
  { subjectId: POL, date: '2027-05-21' },
  { subjectId: PHY, date: '2027-06-15' },
];
const aProfile: UserProfile = {
  examLevel: 'A_LEVEL',
  examDates: OLD_DATES.map((e) => ({ ...e })),
  createdAt: CREATED,
  updatedAt: CREATED,
};
const config: PlanConfig = {
  durationDays: 30,
  subjectIds: [BIO, POL, PHY],
  topicsPerDay: 2,
  topicOrder: 'round-robin',
  studyDays: [0, 1, 2, 3, 4],
};
/** 1.7.0 auto plan generated Mon 23 Nov: 30 days, 2/day, Mon–Fri. No mode / rolledOn. */
function plan170(): WeeklyPlan {
  const ts = at('2026-11-23', 8);
  const sessions: PlanSession[] = [];
  const pool = aTopics;
  let k = 0;
  for (let day = 0; day < 30; day++) {
    const d = new Date(2026, 10, 23 + day);
    if ((d.getDay() + 6) % 7 > 4) continue;
    for (let j = 0; j < 2; j++) {
      const t = pool[k++ % pool.length];
      sessions.push({
        id: `${ts}-${t.id}-${day}`,
        date: isoOf(d),
        subjectId: t.subjectId,
        topicId: t.id,
        title: t.name,
        status: 'PLANNED',
        createdAt: ts,
        updatedAt: ts,
      });
    }
  }
  return {
    id: `${ts}-plan170`,
    planStart: '2026-11-23',
    weekStart: '2026-11-23',
    durationDays: 30,
    subjectIds: [BIO, POL, PHY],
    topicsPerDay: 2,
    topicOrder: 'round-robin',
    sessionsPerDay: 2,
    sessions,
    createdAt: ts,
    updatedAt: ts,
  };
}

async function seed1_7_0(extra?: {
  profile?: UserProfile;
  subjects?: Subject[];
  topics?: Topic[];
}) {
  await saveProfile(extra?.profile ?? aProfile);
  await saveSubjects(extra?.subjects ?? aSubjects);
  await saveTopics(extra?.topics ?? aTopics);
  await setJson(STORAGE_KEYS.attemptsV1, aAttempts);
  await savePlan(plan170());
  await savePlanConfig(config);
  mockAuth.profile = await loadProfile();
  mockAuth.subjects = await loadSubjects();
  mockAuth.refreshUserData = async () => {
    mockAuth.profile = await loadProfile();
    mockAuth.subjects = await loadSubjects();
  };
}

function texts(r: ReactTestRenderer): string[] {
  return r.root.findAllByType(Text).map((t) => {
    const c = t.props.children;
    return Array.isArray(c) ? c.join('') : String(c ?? '');
  });
}

async function pressText(r: ReactTestRenderer, label: string) {
  const t = r.root.findAllByType(Text).find((n) => [n.props.children].flat().join('') === label);
  if (!t) throw new Error(`No text "${label}"`);
  let n: typeof t | null = t;
  while (n && typeof n.props.onPress !== 'function') n = n.parent;
  await act(async () => {
    n!.props.onPress();
  });
}

async function renderScreen(C: React.ComponentType): Promise<ReactTestRenderer> {
  let r!: ReactTestRenderer;
  await act(async () => {
    r = TestRenderer.create(<C />);
  });
  // useMarks: refreshUserData → ensureToday (loads everything, saves today's list) → state.
  for (let i = 0; i < 12; i++)
    await act(async () => {
      await Promise.resolve();
    });
  return r;
}

beforeEach(async () => {
  jest.useFakeTimers({ doNotFake: ['nextTick', 'setImmediate', 'queueMicrotask'] });
  jest.setSystemTime(NOW);
  await AsyncStorage.clear();
  setActiveUserId(UID);
  mockNavigate.mockClear();
  mockLog.mockClear();
  mockRouteParams = undefined;
});
afterEach(() => {
  jest.useRealTimers();
});

// ─────────────────────────────────────────────────────────────────────────────────

describe('1.7.0 → 2.0: Ready renders from 1.7.0 data', () => {
  it('old ratings never move a bar: every paper starts at "no marks yet", nothing old is rewritten', async () => {
    await seed1_7_0();
    const before = Object.fromEntries(await AsyncStorage.multiGet(await AsyncStorage.getAllKeys()));

    const r = await renderScreen(HomeScreen);
    const t = texts(r);

    expect(t).toContain('Biology');
    expect(t).toContain('Politics');
    expect(t).toContain('Physics'); // legacy unbranded subject: fallback "Whole subject" bar
    // AQA Biology is mapped: P1 / P2 / P3 bars, each carrying the old subject-wide date.
    expect(t).toEqual(expect.arrayContaining(['P1', 'P2', 'P3']));
    // Next exam = Politics, 21 May 2027 (the earliest old date), shown with a countdown.
    expect(t.join(' | ')).toMatch(/Next exam: Politics/);
    // 100% of Politics is rated 3 and Biology 4, yet no bar shows a %.
    expect(t.some((x) => /^\d+%$/.test(x))).toBe(false);
    expect(t).toContain('· no marks yet');
    expect(t).toContain("New week. Log some marks when you're ready.");

    // Only today's list is written; every key from the old version is byte-for-byte the same.
    const after = Object.fromEntries(await AsyncStorage.multiGet(await AsyncStorage.getAllKeys()));
    const { [`${STORAGE_KEYS.todayV1}_${UID}`]: todayList, ...rest } = after;
    expect(todayList).toBeTruthy();
    expect(rest).toEqual(before);

    // readiness_home_viewed: counts only.
    const viewed = mockLog.mock.calls.find((c) => c[0] === 'readiness_home_viewed');
    // Biology P1–P3 (3) + Politics (1: its 1.7.0 names fall back to "Whole subject", R6-1) + Physics (1).
    expect(viewed?.[1]).toEqual({ subjects: 3, papers_with_dates: 5 });
    r.unmount();
  });

  it('the "runs on marks" card shows once, for students with old ratings only', async () => {
    await seed1_7_0();
    const r = await renderScreen(HomeScreen);
    expect(texts(r)).toContain('Ready now runs on marks.');
    await pressText(r, 'Got it');
    expect(mockLog).toHaveBeenCalledWith('marks_migration_card', { action: 'dismiss' });
    expect(texts(r)).not.toContain('Ready now runs on marks.');
    r.unmount();

    const again = await renderScreen(HomeScreen);
    expect(texts(again)).not.toContain('Ready now runs on marks.');
    again.unmount();

    await AsyncStorage.clear();
    await seed1_7_0({ topics: aTopics.map((x) => ({ ...x, confidence: 0 as const })) });
    await setJson(STORAGE_KEYS.attemptsV1, []);
    const unrated = await renderScreen(HomeScreen);
    expect(texts(unrated)).not.toContain('Ready now runs on marks.');
    unrated.unmount();
  });

  it('Next up names the first Today item and opens Today; + Log marks opens the log', async () => {
    await seed1_7_0();
    const openLog = jest.fn();
    const openRedo = jest.fn();
    const off = registerMarksUi({ openLogMarks: openLog, openRedoList: openRedo });
    const r = await renderScreen(HomeScreen);
    const t = texts(r);
    const title = t[t.indexOf('Next up') + 1];
    expect(title).toMatch(/^(Drill|Find your level) · /);
    await pressText(r, 'Next up');
    expect(mockNavigate).toHaveBeenCalledWith('Plan');
    await pressText(r, '+ Log marks');
    expect(openLog).toHaveBeenCalledWith({ entryPoint: 'ready' });
    off();
    r.unmount();
  });

  it('Today opens on the same data: one item list, one row per dated exam, no topic calendar', async () => {
    await seed1_7_0();
    const r = await renderScreen(PlanScreen);
    const t = texts(r);
    expect(t).toContain('Today · 45 min');
    expect(t).toContain('Done? Log it');
    expect(t.filter((x) => /days · /.test(x))).toHaveLength(5);
    expect(t).toContain('Politics · 168 days · find your level first');
    expect((await loadPlan())!.sessions).toEqual(plan170().sessions); // old plan untouched
    r.unmount();
  });

  it('a GCSE 1.7.0 device ("Edexcel Math", GCSE "AQA Biology") gets one Whole-subject bar per subject', () => {
    const g: Subject[] = [
      { id: 'g1', name: 'Edexcel Math', examLevel: 'GCSE', createdAt: CREATED, updatedAt: CREATED },
      { id: 'g2', name: 'AQA Biology', examLevel: 'GCSE', createdAt: CREATED, updatedAt: CREATED },
    ];
    const gt: Topic[] = [
      ...mk(
        'g1',
        'gm',
        ['Number: Fractions, decimals, percentages', 'Number: Ratio and proportion'],
        (i) => i * 5,
      ),
      ...mk('g2', 'gb', ['Cell biology: Cell structure'], () => 3),
    ];
    const dates: ExamDate[] = [{ subjectId: 'g1', date: '2027-05-14' }];
    const rows = g.flatMap((s) =>
      subjectReadiness({ subject: s, topics: gt, examDates: dates, todayISO: TODAY }),
    );
    expect(rows.map((x) => [x.subjectId, x.paper.id, x.total, x.percent, x.date])).toEqual([
      ['g1', 'all', 2, 50, '2027-05-14'],
      ['g2', 'all', 1, 60, null],
    ]);
    // GCSE "AQA Biology" must not pick up the A-Level AQA Biology papers.
    expect(getPapers('AQA Biology', 'GCSE')).toHaveLength(1);
  });
});

describe('1.7.0 → 2.0: the plan does not change', () => {
  it('the adapters hand the generator exactly the 1.x inputs (same topics array, same date entries)', () => {
    expect(topicsForPlan({ subjects: aSubjects, topics: aTopics, hiddenPaperIds: undefined })).toBe(
      aTopics,
    );
    expect(planExamDatesFromProfile(aSubjects, aProfile, NOW)).toEqual(OLD_DATES);
  });

  it('the first 2.0 roll equals a roll fed the raw 1.7.0 inputs; past and today are kept verbatim', async () => {
    await seed1_7_0();
    const old = plan170();
    const rolled = await ensureRolledPlan();
    expect(rolled).not.toBeNull();
    const raw = rollPlan({
      plan: old,
      subjects: aSubjects,
      topics: aTopics,
      config,
      attempts: aAttempts,
      blurts: [],
      examDates: OLD_DATES,
      now: NOW.getTime(),
    })!;
    const strip = (p: WeeklyPlan) =>
      p.sessions.map((s) => [s.date, s.subjectId, s.topicId, s.status]);
    expect(strip(rolled!)).toEqual(strip(raw));
    const keptOld = old.sessions.filter((s) => s.date <= TODAY);
    expect(rolled!.sessions.filter((s) => s.date <= TODAY)).toEqual(keptOld);
    expect(rolled!.id).toBe(old.id);
    expect(rolled!.planStart).toBe(old.planStart);
    // Storage holds the same rolled plan; the profile's 1.x dates were not rewritten.
    expect((await loadPlan())!.sessions).toEqual(rolled!.sessions);
    expect((await loadProfile())!.examDates).toEqual(OLD_DATES);
  });
});

describe('1.7.0 → 2.0: editing one paper date splits the old subject-wide date', () => {
  it('pure: P2 edited → P1 and P3 keep the old date; other subjects untouched; plan date = earliest', () => {
    const bio = aSubjects[0];
    const next = setPaperDate({
      examDates: OLD_DATES,
      subject: bio,
      paperId: '7402-2',
      date: '2027-06-15',
    });
    expect(next.filter((e) => e.subjectId === BIO)).toEqual([
      { subjectId: BIO, paperId: '7402-1', date: '2027-06-08' },
      { subjectId: BIO, paperId: '7402-2', date: '2027-06-15' },
      { subjectId: BIO, paperId: '7402-3', date: '2027-06-08' },
    ]);
    expect(next.filter((e) => e.subjectId !== BIO)).toEqual(
      OLD_DATES.filter((e) => e.subjectId !== BIO),
    );
    expect(
      earliestUpcomingExamDates({ subjects: [bio], examDates: next, todayISO: TODAY }),
    ).toEqual([{ subjectId: BIO, date: '2027-06-08' }]);
    // A legacy unbranded subject keeps the 1.x format (no paperId) when edited.
    const phy = setPaperDate({
      examDates: next,
      subject: aSubjects[2],
      paperId: 'all',
      date: '2027-06-20',
    });
    expect(phy.filter((e) => e.subjectId === PHY)).toEqual([
      { subjectId: PHY, date: '2027-06-20' },
    ]);
  });

  it('pure: clearing P1 keeps P2 and P3 on the old date', () => {
    const next = setPaperDate({
      examDates: OLD_DATES,
      subject: aSubjects[0],
      paperId: '7402-1',
      date: null,
    });
    expect(next.filter((e) => e.subjectId === BIO).map((e) => [e.paperId, e.date])).toEqual([
      ['7402-2', '2027-06-08'],
      ['7402-3', '2027-06-08'],
    ]);
  });

  it('screen: Exam dates → tap Biology P2 → pick a day → Set saves one entry per paper', async () => {
    await seed1_7_0();
    const r = await renderScreen(ExamDatesScreen);
    const t = texts(r);
    // Old subject-wide date shows on every Biology paper, with the legacy note.
    expect(t.filter((x) => /8 Jun/.test(x)).length).toBeGreaterThanOrEqual(3);

    const row = r.root.findAll(
      (n) =>
        typeof n.props.onPress === 'function' &&
        /^Biology Paper 2/.test(String(n.props.accessibilityLabel ?? '')),
    )[0];
    expect(row).toBeDefined();
    await act(async () => {
      row.props.onPress();
    });
    // The picker opens on June 2027 (the existing date). Pick the 15th, then the Set button.
    const day15 = r.root
      .findAll(
        (n) =>
          typeof n.props.onPress === 'function' &&
          n.findAllByType(Text).some((x) => x.props.children === 15),
      )
      .pop()!;
    await act(async () => {
      day15.props.onPress();
    });
    const setBtn = r.root.findAll(
      (n) =>
        typeof n.props.onPress === 'function' &&
        n.props.disabled === false &&
        n.findAllByType(Text).some((x) => /15 June/.test(String(x.props.children))),
    )[0];
    expect(setBtn).toBeDefined();
    await act(async () => {
      await setBtn.props.onPress();
    });
    for (let i = 0; i < 3; i++)
      await act(async () => {
        await Promise.resolve();
      });

    const saved = (await loadProfile())!.examDates!;
    expect(saved.filter((e) => e.subjectId === BIO)).toEqual([
      { subjectId: BIO, paperId: '7402-1', date: '2027-06-08' },
      { subjectId: BIO, paperId: '7402-2', date: '2027-06-15' },
      { subjectId: BIO, paperId: '7402-3', date: '2027-06-08' },
    ]);
    expect(saved.filter((e) => e.subjectId !== BIO)).toEqual(
      OLD_DATES.filter((e) => e.subjectId !== BIO),
    );
    expect(mockLog).toHaveBeenCalledWith('paper_date_set', { paper_id: '7402-2' });
    r.unmount();
  });
});

describe('1.7.0 → 2.0: stored topic names vs the paper map (topics join by name)', () => {
  const bio = aSubjects[0];
  const pol = aSubjects[1];
  const papersOf = (s: Subject) => getPapers(s.name, s.examLevel);

  it('AQA Biology: most 1.7.0 topics land in P1/P2; P3 (ALL) covers every one', () => {
    const own = aTopics.filter((x) => x.subjectId === BIO);
    const [p1, p2, p3] = papersOf(bio).map((p) => topicsForPaper(p, own).length);
    expect(p3).toBe(own.length);
    expect(p1 + p2).toBeGreaterThan(20);
  });

  // QA finding R6-1 (fixed): 1.7.0 devices hold pre-589ba6a topic names; paperMap uses the new
  // names. Edexcel Politics matched 3 of 22. The papers a student SEES now come from
  // topicAwarePapersFor: a poor match (< 80% or any named paper at 0) falls back to "Whole subject".
  const effectivePapersOf = (s: Subject) => topicAwarePapersFor(aTopics)(s);

  it('every 1.7.0 topic of a mapped subject without an ALL paper lands in at least one paper', () => {
    const own = aTopics.filter((x) => x.subjectId === POL);
    const inSome = new Set(
      effectivePapersOf(pol)
        .flatMap((p) => topicsForPaper(p, own))
        .map((x) => x.id),
    );
    expect(inSome.size).toBe(own.length);
  });

  it('no visible paper of a 1.7.0 mapped subject is left with zero topics', () => {
    const own = aTopics.filter((x) => x.subjectId === POL);
    for (const p of effectivePapersOf(pol))
      expect(topicsForPaper(p, own).length).toBeGreaterThan(0);
  });

  it('R6-1: 1.7.0 Edexcel Politics falls back to one "Whole subject" bar on Ready; AQA Biology keeps P1–P3', () => {
    const rows = (s: Subject) => subjectReadiness({ subject: s, topics: aTopics, todayISO: TODAY });
    expect(rows(pol).map((r) => r.paper.id)).toEqual(['all']);
    expect(rows(pol)[0].total).toBe(aTopics.filter((x) => x.subjectId === POL).length);
    expect(rows(bio).map((r) => r.paper.id)).toEqual(papersOf(bio).map((p) => p.id));
  });
});

describe('hidden papers on upgraded data', () => {
  it('hide Biology P1: out of readiness pick, plan dates and reminders; un-hide restores', () => {
    const key = paperKey(BIO, '7402-1');
    // Give P1 its own date so hiding it is observable in the plan/reminder date.
    const dates = setPaperDate({
      examDates: OLD_DATES,
      subject: aSubjects[0],
      paperId: '7402-1',
      date: '2026-12-10',
    });
    const rowsHidden = aSubjects.flatMap((s) =>
      subjectReadiness({
        subject: s,
        topics: aTopics,
        examDates: dates,
        hiddenPaperIds: [key],
        todayISO: TODAY,
      }),
    );
    const pickH = pickReviseWeakest(rowsHidden)!;
    expect(pickH.row.key).not.toBe(key);
    expect(
      earliestUpcomingExamDates({
        subjects: aSubjects,
        examDates: dates,
        hiddenPaperIds: [key],
        todayISO: TODAY,
      }).find((e) => e.subjectId === BIO)!.date,
    ).toBe('2027-06-08');
    const vis = examDatesForEndOfExams({
      subjects: aSubjects,
      examDates: dates,
      hiddenPaperIds: [key],
    })!;
    expect(vis.some((e) => e.subjectId === BIO && e.paperId === '7402-1')).toBe(false);
    // P3 is synoptic ('ALL') and still visible, so no Biology topic leaves the plan.
    expect(topicsForPlan({ subjects: aSubjects, topics: aTopics, hiddenPaperIds: [key] })).toBe(
      aTopics,
    );

    // Un-hide = the key removed → P1 date is back as the earliest, and readiness lists it again.
    expect(
      earliestUpcomingExamDates({
        subjects: aSubjects,
        examDates: dates,
        hiddenPaperIds: [],
        todayISO: TODAY,
      }).find((e) => e.subjectId === BIO)!.date,
    ).toBe('2026-12-10');
  });

  it('reminders stop when the only upcoming exam left is a hidden paper', () => {
    const s: Subject = {
      id: 'ial',
      name: 'Edexcel International Maths',
      examLevel: 'A_LEVEL',
      createdAt: 0,
      updatedAt: 0,
    };
    // R6-5: every visible unit needs a date for "over"; all sat already except hidden M1.
    const dates: ExamDate[] = [
      ...['wma11', 'wma12', 'wma13', 'wma14', 'wst01'].map((paperId) => ({
        subjectId: 'ial',
        paperId,
        date: '2026-11-20',
      })),
      { subjectId: 'ial', paperId: 'wme01', date: '2027-01-15' }, // hidden: doesn't sit M1
    ];
    const now = new Date(2026, 11, 4, 10);
    expect(remindersAreOver(dates, now)).toBe(false);
    const vis = examDatesForEndOfExams({
      subjects: [s],
      examDates: dates,
      hiddenPaperIds: [paperKey('ial', 'wme01')],
    });
    expect(remindersAreOver(vis, now)).toBe(true);
  });

  // QA finding R6-5: with per-unit dates, "last exam passed" fires when only the January units have
  // dates. Reminders + weekly summary stop for good and Ready says "All your exams are done." while
  // P3/P4/S1 (June) are still to sit, just without a date yet.
  it('an IAL student with only January unit dates still gets reminders after January', () => {
    const s: Subject = {
      id: 'ial',
      name: 'Edexcel International Maths',
      examLevel: 'A_LEVEL',
      createdAt: 0,
      updatedAt: 0,
    };
    const dates: ExamDate[] = [
      { subjectId: 'ial', paperId: 'wma11', date: '2027-01-08' },
      { subjectId: 'ial', paperId: 'wma12', date: '2027-01-14' },
    ];
    const vis = examDatesForEndOfExams({ subjects: [s], examDates: dates, hiddenPaperIds: [] });
    expect(remindersAreOver(vis, new Date(2027, 0, 20, 10))).toBe(false);
  });

  it('IAL Maths: hiding M1 drops mechanics topics from the plan; other units keep theirs', () => {
    const s: Subject = {
      id: 'ial',
      name: 'Edexcel International Maths',
      examLevel: 'A_LEVEL',
      createdAt: 0,
      updatedAt: 0,
    };
    const papers = getPapers(s.name, s.examLevel);
    const m1 = papers.find((p) => p.id === 'wme01')!;
    const names = papers.flatMap((p) => (p.topics === 'ALL' ? [] : p.topics));
    const topics: Topic[] = [...new Set(names)].map((name, i) => ({
      id: `t${i}`,
      subjectId: 'ial',
      name,
      confidence: 0,
      createdAt: 0,
      updatedAt: 0,
    }));
    const kept = topicsForPlan({
      subjects: [s],
      topics,
      hiddenPaperIds: [paperKey('ial', 'wme01')],
    });
    const m1Only = (m1.topics as string[]).filter(
      (n) => !papers.some((p) => p.id !== 'wme01' && p.topics !== 'ALL' && p.topics.includes(n)),
    );
    expect(m1Only.length).toBeGreaterThan(0);
    expect(kept.some((x) => m1Only.includes(x.name))).toBe(false);
    expect(kept.length).toBe(topics.length - m1Only.length);
  });
});

describe('QA R6-10: Edit exam date opens the picker every time', () => {
  it('a second request for the same paper (new nonce) opens the picker again', async () => {
    await seed1_7_0();
    const { Modal } = jest.requireActual('react-native');
    mockRouteParams = { subjectId: BIO, paperId: '7402-1', fromExamDetail: true, nonce: 1 };
    const r = await renderScreen(ExamDatesScreen);
    const modal = () => r.root.findAllByType(Modal)[0];
    expect(modal().props.visible).toBe(true);
    await act(async () => {
      modal().props.onRequestClose();
    });
    expect(modal().props.visible).toBe(false);

    // Same params again (re-render, no new tap) → stays closed.
    await act(async () => {
      r.update(<ExamDatesScreen />);
    });
    expect(modal().props.visible).toBe(false);

    // Exam detail → back → Edit exam date again on the same paper: new nonce.
    mockRouteParams = { subjectId: BIO, paperId: '7402-1', fromExamDetail: true, nonce: 2 };
    await act(async () => {
      r.update(<ExamDatesScreen />);
    });
    expect(modal().props.visible).toBe(true);
    r.unmount();
  });
});
