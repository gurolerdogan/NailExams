/* 2.0 beta: Subjects + topic sheet, Exam detail, Today's "Not now", Settings and Edit subjects on
 * real marks code and storage. Logging UI is another module: only the launcher calls are checked. */
import React from 'react';
import { Alert, Text } from 'react-native';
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
import { loadMarks } from '../../services/storage/marksStorage';
import {
  loadPlan,
  loadPlanConfig,
  savePlan,
  savePlanConfig,
} from '../../services/storage/planStorage';
import { appendAttempt } from '../../services/storage/practiceStorage';
import { addMarkEntry } from '../../services/marks/marksService';
import { registerMarksUi } from '../../navigation/marksLauncher';
import { endReplay, LOG_TOUR_STEPS, readyTourState } from '../../navigation/readyTour';
import { logEvent } from '../../services/logging/logEvent';
import { ALEVEL_TOPIC_CATALOG } from '../../data/gcseTopicCatalog';
import { getJson } from '../../services/storage/storage';
import { STORAGE_KEYS } from '../../services/storage/keys';
import type { Subject, Topic, UserProfile } from '../../types/models';
import type { WeeklyPlan } from '../../types/plan';

jest.mock('@react-native-async-storage/async-storage', () =>
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  require('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);
jest.mock('expo-file-system/legacy', () => ({
  documentDirectory: 'file:///docs/',
  getInfoAsync: async () => ({ exists: false }),
  deleteAsync: async () => {},
}));
jest.mock('expo-constants', () => ({ expoConfig: { version: '2.0.0' }, appOwnership: null }));
jest.mock('@react-native-community/datetimepicker', () => () => null);
jest.mock('@expo/vector-icons', () => ({ Ionicons: () => null }));
jest.mock('../../services/auth/authService', () => ({}));
jest.mock('../../services/analytics/featureFlags', () => ({
  useBlurtEnabled: () => mockBlurt,
  isBlurtEnabled: () => mockBlurt,
}));
let mockBlurt = true;
jest.mock('../../services/notifications/notificationService', () => ({
  getNotificationPermission: async () => 'granted',
  rescheduleAll: async () => {},
}));
const mockAuth = {
  user: { email: 's@example.com' },
  profile: null as UserProfile | null,
  subjects: [] as Subject[],
  refreshUserData: async () => {
    mockAuth.profile = await loadProfile();
    mockAuth.subjects = await loadSubjects();
  },
};
jest.mock('../../context/AuthContext', () => ({ useAuth: () => mockAuth }));
jest.mock('../../context/ThemeContext', () => {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const { defaultTheme: theme } = require('../../themes');
  return { useTheme: () => ({ theme }) };
});
jest.mock('../../context/PlusContext', () => ({
  usePlus: () => ({ isPlus: true }),
  MAX_SUBJECTS_ALEVEL: 5,
  MAX_SUBJECTS_GCSE: 15,
  WARN_SUBJECTS_GCSE: 12,
}));
const mockNavigate = jest.fn();
let mockParams: Record<string, unknown> | undefined;
jest.mock('@react-navigation/native', () => {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const R = require('react');
  const nav = {
    navigate: mockNavigate,
    setOptions: jest.fn(),
    setParams: jest.fn(),
    getParent: () => nav,
  };
  return {
    useNavigation: () => nav,
    useRoute: () => ({ params: mockParams }),
    useFocusEffect: (cb: () => void) => R.useEffect(cb, [cb]),
  };
});
jest.mock('../../navigation/SettingsNavigator', () => ({ BackButton: () => null }));
jest.mock('../../services/logging/logEvent', () => ({ logEvent: jest.fn(async () => {}) }));
jest.mock('../../components/share/WeeklyCardSheet', () => ({
  __esModule: true,
  default: () => null,
  weeklyMarks: () => ({ any: false, banked: 0, redone: 0 }),
}));
// The picker has its own tests: here it hands over new picks.
let mockPicks: ((p: unknown) => void) | undefined;
jest.mock('../../components/subjects/SubjectBoardPicker', () => ({
  __esModule: true,
  default: (p: { onChange: (x: unknown) => void }) => {
    mockPicks = p.onChange;
    return null;
  },
}));

jest.setTimeout(30_000);
/* eslint-disable @typescript-eslint/no-require-imports */
type AnyScreen = React.ComponentType<{ navigation?: unknown }>;
const PracticeScreen = require('../PracticeScreen').default as AnyScreen;
const HomeScreen = require('../HomeScreen').default as AnyScreen;
const ExamDetailScreen = require('../ExamDetailScreen').default as AnyScreen;
const PlanScreen = require('../PlanScreen').default as AnyScreen;
const PlanSettingsScreen = require('../PlanSettingsScreen').default as AnyScreen;
const SettingsScreen = require('../SettingsScreen').default as AnyScreen;
const EditSubjectsScreen = require('../EditSubjectsScreen').default as AnyScreen;
/* eslint-enable @typescript-eslint/no-require-imports */

const NOW = new Date(2026, 11, 14, 10, 0); // Mon
const base = { createdAt: 1, updatedAt: 1 };
const maths: Subject = { id: 's1', name: 'AQA Maths', examLevel: 'GCSE', ...base };
const bio: Subject = { id: 's2', name: 'OCR Biology', examLevel: 'GCSE', ...base };
const topics: Topic[] = [
  { id: 't1', subjectId: 's1', name: 'Algebra: Quadratics', confidence: 3, ...base },
  { id: 't2', subjectId: 's1', name: 'Geometry: Circle theorems', ...base },
  { id: 't3', subjectId: 's2', name: 'Cells', ...base },
];

const allText = (r: ReactTestRenderer) =>
  r.root.findAllByType(Text).map((t) => [t.props.children].flat(3).join(''));
async function settle() {
  for (let i = 0; i < 25; i++) await act(async () => void (await Promise.resolve()));
}
async function render(C: AnyScreen): Promise<ReactTestRenderer> {
  let r!: ReactTestRenderer;
  await act(async () => {
    r = TestRenderer.create(<C navigation={{ navigate: mockNavigate, goBack: mockNavigate }} />);
  });
  await settle();
  return r;
}
async function press(r: ReactTestRenderer, label: string | RegExp) {
  const hit = r.root
    .findAllByType(Text)
    .find((n) =>
      typeof label === 'string'
        ? [n.props.children].flat(3).join('') === label
        : label.test([n.props.children].flat(3).join('')),
    );
  let n = hit ?? null;
  while (n && typeof n.props.onPress !== 'function') n = n.parent;
  if (!n) throw new Error(`Nothing to press: ${label}`);
  await act(async () => void n!.props.onPress());
  await settle();
}
const log = (earned: number, available: number, topicId = 't1') =>
  addMarkEntry({
    subjectId: 's1',
    paperId: 'all',
    kind: 'quick',
    source: 'past_paper',
    earned,
    available,
    topicTags: [{ topicId, lost: available - earned, reason: 'didnt_know' }],
    lostQuestions: [],
  });

const openLog = jest.fn();
const openRedo = jest.fn();
let unregister = () => {};
beforeEach(async () => {
  jest.useFakeTimers({ now: NOW, doNotFake: ['nextTick', 'setImmediate', 'queueMicrotask'] });
  await AsyncStorage.clear();
  setActiveUserId('u1');
  mockNavigate.mockClear();
  openLog.mockClear();
  openRedo.mockClear();
  jest.mocked(logEvent).mockClear();
  mockParams = undefined;
  mockBlurt = true;
  await saveSubjects([maths, bio]);
  await saveTopics(topics);
  await saveProfile({
    examLevel: 'GCSE',
    examDates: [{ subjectId: 's1', date: '2027-05-13' }],
    ...base,
  });
  await mockAuth.refreshUserData();
  unregister = registerMarksUi({ openLogMarks: openLog, openRedoList: openRedo });
});
afterEach(() => {
  unregister();
  jest.restoreAllMocks();
  jest.useRealTimers();
});

describe('Ready (build 11: the loop from one screen)', () => {
  const started = () =>
    jest.mocked(logEvent).mock.calls.filter((c) => c[0] === 'today_action_started');

  it('Next up starts the first Today item right there, says where it sits, and no Today line', async () => {
    const r = await render(HomeScreen);
    const t = allText(r);
    const small = t.find((x) => /^(\d of \d today|Next up) · about \d+ min$/.test(x));
    expect(small).toBeTruthy();
    const title = t[t.indexOf(small!) + 1];
    expect(title).toMatch(/^(Do|Practise) /);
    expect(title).not.toMatch(/min$/); // the time is on the small line (R4)
    expect(t.some((x) => /^Today: \d/.test(x))).toBe(false);
    await press(r, title);
    expect(openLog).toHaveBeenCalledWith(
      expect.objectContaining({ entryPoint: 'ready', subjectId: expect.any(String) }),
    );
    expect(mockNavigate).not.toHaveBeenCalledWith('Plan');
    expect(started()).toHaveLength(1);
    expect(['find_level', 'drill']).toContain((started()[0][1] as { type: string }).type);
    act(() => r.unmount());
  });

  it('offers the tour only while Ready is on screen: bars first, then Log marks', async () => {
    const r = await render(HomeScreen);
    const { offer } = readyTourState();
    expect(offer?.steps.slice(0, 7)).toEqual(['bar', 'log', ...LOG_TOUR_STEPS]);
    expect(offer?.steps[offer.steps.length - 1]).toBe('tabs');
    act(() => r.unmount());
    expect(readyTourState().offer).toBeNull();
  });

  it('a day off nobody chose says "Plan your week"; once planned it is a rest day with the next one', async () => {
    const config = await loadPlanConfig();
    await savePlanConfig({ ...config, studyDays: [1] }); // Mon is off, by default so far
    const r = await render(HomeScreen);
    expect(allText(r)).toContain('Plan your week');
    expect(allText(r)).not.toContain('Rest day. Enjoy it.');
    await press(r, 'Plan your week');
    expect(mockNavigate).toHaveBeenCalledWith('Settings', {
      screen: 'PlanSettings',
      params: { returnTo: 'Home' },
    });
    act(() => r.unmount());

    const plan = await render(PlanScreen);
    expect(allText(plan)).toEqual(expect.arrayContaining(['Plan your week', 'Pick my days']));
    act(() => plan.unmount());

    mockParams = { returnTo: 'Plan' };
    const week = await render(PlanSettingsScreen);
    await press(week, 'Save my week'); // the days as they are count as a choice
    expect(mockNavigate).toHaveBeenLastCalledWith('Plan');
    act(() => week.unmount());
    mockParams = undefined;
    expect(await loadPlanConfig()).toMatchObject({ studyDays: [1], minutesPerDay: 45 });

    for (const S of [HomeScreen, PlanScreen]) {
      const again = await render(S);
      expect(allText(again)).not.toContain('Plan your week');
      expect(allText(again)).toEqual(
        expect.arrayContaining([
          'Rest day. Enjoy it.',
          'Nothing planned today. Next study day: Tuesday.',
        ]),
      );
      act(() => again.unmount());
    }
  });

  it('the ? at the top plays the tour again', async () => {
    const r = await render(HomeScreen);
    expect(readyTourState().replay).toBe(false);
    act(() =>
      r.root
        .findAll((n) => n.props.onPress && n.props.accessibilityLabel === 'How it works')[0]
        .props.onPress(),
    );
    expect(readyTourState().replay).toBe(true);
    endReplay();
    act(() => r.unmount());
  });

  it('Next up on a timed paper opens the timer, with the same params as Today', async () => {
    await saveSubjects([{ ...maths, examLevel: 'A_LEVEL' }]);
    await saveTopics(topics.slice(0, 2));
    await saveProfile({
      examLevel: 'A_LEVEL',
      examDates: [{ subjectId: 's1', date: '2027-01-04' }],
      ...base,
    });
    await mockAuth.refreshUserData();
    for (let i = 0; i < 4; i++) await log(12, 25, i % 2 ? 't1' : 't2');
    const r = await render(HomeScreen);
    const title = allText(r).find((x) => /^Sit .* timed$/.test(x));
    expect(title).toBeTruthy();
    await press(r, title!);
    expect(mockNavigate).toHaveBeenCalledWith(
      'Practice',
      expect.objectContaining({
        screen: 'Session',
        params: expect.objectContaining({ mode: 'timed', subjectId: 's1', returnTo: 'Plan' }),
      }),
    );
    expect(started().map((c) => c[1])).toEqual([{ type: 'timed' }]);
    act(() => r.unmount());
  });

  it('the redo list shows up under Next up once anything is logged, and opens the whole list', async () => {
    const before = await render(HomeScreen);
    expect(allText(before).some((x) => x.includes('to win back'))).toBe(false);
    act(() => before.unmount());

    await log(12, 25);
    const r = await render(HomeScreen);
    expect(allText(r)).toContain('None ready today. They come back when it helps most.');
    await press(r, '1 question to win back');
    expect(openRedo).toHaveBeenCalledWith({}); // no subject or paper: the whole list
    act(() => r.unmount());
  });

  it('the first % gets one line about what it means; Got it puts it away for good', async () => {
    const first = await render(HomeScreen);
    expect(allText(first).some((x) => x.includes('ready counts'))).toBe(false); // no % yet
    act(() => first.unmount());

    await log(15, 25);
    const r = await render(HomeScreen);
    const note = allText(r).find((x) => x.includes('ready counts how much of Maths'))!;
    expect(note).toMatch(/^\d+% /);
    expect(allText(r)).toContain("You're getting 60% on what you've tried.");
    await press(r, 'Got it');
    expect(allText(r)).not.toContain(note);
    act(() => r.unmount());
    expect(await getJson(STORAGE_KEYS.readyNoteV2, null)).toBe('done');

    const again = await render(HomeScreen);
    expect(allText(again).some((x) => x.includes('ready counts'))).toBe(false);
    act(() => again.unmount());
  });
});

it('a student who had a % before build 17 is told once that it works differently', async () => {
  await log(15, 25);
  const r = await render(HomeScreen);
  expect(allText(r).filter((x) => x.startsWith('Your % works differently now.'))).toHaveLength(1);
  await press(r, 'Got it');
  act(() => r.unmount());
  const again = await render(HomeScreen);
  expect(allText(again).some((x) => x.includes('works differently'))).toBe(false);
  act(() => again.unmount());
});

describe('Subjects', () => {
  it('a topic shows its marks, and the old rating only as a muted "felt 3/5"', async () => {
    const r = await render(PracticeScreen);
    expect(allText(r)).toEqual(expect.arrayContaining(['AQA', 'Marks on 0/2 topics']));
    await press(r, 'Maths');
    expect(allText(r).filter((t) => t === 'no marks yet')).toHaveLength(2);
    expect(allText(r)).toContain('felt 3/5');

    // Saved from the log sheet while this screen stays focused: it refreshes by itself.
    await act(async () => void (await log(12, 20)));
    await settle();
    expect(allText(r)).toContain('60%');
    expect(allText(r)).toContain('Marks on 1/2 topics');
    expect(allText(r)).not.toContain('felt 3/5'); // a topic with marks shows only its marks
    await act(async () => void (await log(1, 3, 't2')));
    await settle();
    expect(allText(r)).toContain('few marks yet'); // under 6 marks on a topic: no % yet
    expect(allText(r)).not.toContain('early');
    expect(allText(r).join(' ')).not.toMatch(/check(ed)?.in|confidence/i);
    act(() => r.unmount());
  });

  it('the topic sheet closes, then opens the log on that topic', async () => {
    const r = await render(PracticeScreen);
    await press(r, 'Maths');
    await press(r, 'Quadratics');
    await press(r, 'Log marks on this topic');
    expect(openLog).toHaveBeenCalledWith({
      entryPoint: 'topic',
      subjectId: 's1',
      topicId: 't1',
      paperId: 'all',
    });
    expect(allText(r)).not.toContain('Log marks on this topic');
    act(() => r.unmount());
  });

  it('blurting and rating stay reachable; blurting goes when it is switched off', async () => {
    const r = await render(PracticeScreen);
    await press(r, 'Maths');
    await press(r, 'Quadratics');
    expect(allText(r)).not.toContain('Blurt it'); // behind "More": marks are the main action
    expect(allText(r)).not.toContain('Rate how it feels');
    await press(r, 'More');
    await press(r, 'Blurt it');
    expect(mockNavigate).toHaveBeenLastCalledWith('Session', {
      mode: 'blurt',
      topicId: 't1',
      subjectId: 's1',
    });
    await press(r, 'Quadratics');
    await press(r, 'More');
    await press(r, 'Rate how it feels');
    expect(mockNavigate).toHaveBeenLastCalledWith(
      'Session',
      expect.objectContaining({ mode: 'rate' }),
    );
    act(() => r.unmount());

    mockBlurt = false;
    const off = await render(PracticeScreen);
    await press(off, 'Maths');
    await press(off, 'Quadratics');
    await press(off, 'More');
    expect(allText(off)).toContain('Rate how it feels');
    expect(allText(off)).not.toContain('Blurt it');
    expect(allText(off)).toContain('Log marks on this topic');
    act(() => off.unmount());
  });

  it('opens on the subject Ready sent', async () => {
    mockParams = { subjectId: 's2' };
    const r = await render(PracticeScreen);
    expect(allText(r)).toContain('Cells');
    act(() => r.unmount());
  });
});

describe('Exam detail', () => {
  beforeEach(() => {
    mockParams = { subjectId: 's1', paperId: 'all' };
  });

  it('no marks, a few marks, then a %', async () => {
    const r = await render(ExamDetailScreen);
    expect(allText(r).some((t) => /^\d+%$/.test(t))).toBe(false);
    expect(allText(r)).toEqual(
      expect.arrayContaining([
        '20 more',
        'marks to see your %',
        'Log 20 marks of Maths questions to see how ready you are. Any questions count.',
      ]),
    );
    await act(async () => void (await log(1, 5)));
    await settle();
    expect(allText(r).some((t) => /^\d+%$/.test(t))).toBe(false); // under 20 marks: no % yet
    expect(allText(r)).toEqual(
      expect.arrayContaining([
        '15 more',
        'marks to see your %',
        "So far you got 1 of the 5 marks you've logged.",
      ]),
    );
    await act(async () => void (await log(14, 25)));
    await settle();
    expect(allText(r)).toContain('50%');
    act(() => r.unmount());
  });

  it('deleting a log takes it out of the bar, and Undo brings it back', async () => {
    await log(15, 30);
    const r = await render(ExamDetailScreen);
    await press(r, 'Delete');
    expect(await loadMarks()).toHaveLength(0);
    expect(allText(r)).not.toContain('50%');
    await press(r, 'Undo');
    expect(await loadMarks()).toHaveLength(1);
    expect(allText(r)).toContain('50%');
    act(() => r.unmount());
  });
});

describe('Start a timed paper', () => {
  const ial: Subject = {
    ...maths,
    name: 'Edexcel International Maths',
    examLevel: 'A_LEVEL',
  };
  beforeEach(async () => {
    mockParams = { subjectId: 's1', paperId: 'wma11' };
    await saveSubjects([ial]);
    await saveTopics(
      ALEVEL_TOPIC_CATALOG[ial.name].map(([name], i) => ({
        id: `ial${i}`,
        subjectId: 's1',
        name,
        ...base,
      })),
    );
    await saveProfile({ examLevel: 'A_LEVEL', ...base });
    await mockAuth.refreshUserData();
    mockNavigate.mockClear();
  });
  const sent = () => mockNavigate.mock.calls.at(-1)![1].params;

  it('asks which year first, on the one we would suggest', async () => {
    const r = await render(ExamDetailScreen);
    await press(r, 'Start a timed paper');
    expect(mockNavigate).not.toHaveBeenCalled();
    expect(allText(r)).toEqual(
      expect.arrayContaining(['Maths P1: which year?', 'Oct 2025', 'Jan 2024', 'Other years']),
    );
    expect(allText(r)).not.toContain('Oct 2026'); // a real sitting, but we have no paper for it
    await press(r, 'Go to the timer');
    expect(sent()).toMatchObject({ mode: 'timed', paperId: 'wma11', series: '2025-10' });
    act(() => r.unmount());
  });

  it('takes the chosen year, says which are done, and takes a mock without a year', async () => {
    await addMarkEntry({
      subjectId: 's1',
      paperId: 'wma11',
      kind: 'paper',
      source: 'past_paper',
      series: '2025-10',
      earned: 50,
      available: 75,
      topicTags: [],
      lostQuestions: [],
    });
    const r = await render(ExamDetailScreen);
    await press(r, 'Start a timed paper');
    expect(allText(r).filter((t) => t === 'done')).toHaveLength(1);
    await press(r, 'Jan 2024');
    await press(r, 'Go to the timer');
    expect(sent()).toMatchObject({ paperId: 'wma11', series: '2024-01', returnTo: 'Home' });
    expect(allText(r)).not.toContain('Maths P1: which year?');

    await press(r, 'Start a timed paper');
    await press(r, 'School mock');
    await press(r, 'Go to the timer');
    expect(sent()).toMatchObject({ source: 'mock' });
    expect(sent().series).toBeUndefined();
    act(() => r.unmount());
  });
});

describe('Settings in the beta', () => {
  it('shows marks and no Plus, badges or analytics', async () => {
    await log(12, 20);
    const r = await render(SettingsScreen);
    const t = allText(r);
    expect(t[t.indexOf('Marks banked') - 1]).toBe('12');
    expect(t).toContain('Plan your week');
    expect(t.join(' | ')).not.toMatch(/Plus|Badges|badges|Analytics|Subscription|Checked in/);

    await act(async () => void (await log(3, 5)));
    await settle();
    expect(allText(r)).toContain('15');
    act(() => r.unmount());
  });
});

describe('Edit subjects', () => {
  const pick = (subject: string, board: string) => ({
    subject,
    board,
    catalogName: `${board} ${subject}`,
    notSure: false,
  });
  /** Answers the confirm; returns what it said. */
  const answer = (yes: boolean) => {
    const said: string[] = [];
    jest.spyOn(Alert, 'alert').mockImplementation((title, body, buttons) => {
      said.push(`${title} ${body}`);
      buttons?.[yes ? 1 : 0]?.onPress?.();
    });
    return said;
  };
  const save = async (picks: unknown[]) => {
    const r = await render(EditSubjectsScreen);
    await act(async () => mockPicks!(picks));
    await press(r, /^Save \d/);
    act(() => r.unmount());
  };

  it('removing a subject with logged marks asks first; "Keep it" changes nothing', async () => {
    await log(12, 20);
    const said = answer(false);
    await save([pick('Biology', 'OCR')]);
    expect(said).toHaveLength(1);
    expect(said[0]).toMatch(/Remove Maths\?.*marks and redo questions.*deleted/);
    expect((await loadSubjects()).map((s) => s.id)).toEqual(['s1', 's2']);
    expect(await loadMarks()).toHaveLength(1);
  });

  it('switching board with only marks logged warns about the marks', async () => {
    await log(12, 20);
    const said = answer(true);
    await save([
      { ...pick('Maths', 'Edexcel'), catalogName: 'Edexcel Math' },
      pick('Biology', 'OCR'),
    ]);
    expect(said[0]).toMatch(/Switch Maths to Edexcel\?.*marks and redo questions/);
    expect((await loadSubjects()).map((s) => s.name)).toEqual(['Edexcel Math', 'OCR Biology']);
    expect(await loadMarks()).toHaveLength(0);
  });

  it('a subject in the old hidden plan can be removed; past days stay', async () => {
    await appendAttempt({ id: 'a', subjectId: 's1', topicId: 't1', ts: 5, confidence: 3 });
    const session = (date: string) => ({
      ...base,
      id: date,
      date,
      subjectId: 's1',
      topicId: 't1',
      title: 'x',
      status: 'PLANNED',
    });
    await savePlan({
      ...base,
      id: 'p',
      planStart: '2026-12-07',
      topicOrder: 'round-robin',
      weekStart: '2026-12-07',
      sessionsPerDay: 1,
      subjectIds: ['s1', 's2'],
      sessions: [session('2026-12-10'), session('2026-12-20')],
    } as unknown as WeeklyPlan);
    const said = answer(true);
    await save([pick('Biology', 'OCR')]);
    expect(said).toHaveLength(1);
    expect(said[0]).not.toMatch(/plan/i);
    expect((await loadSubjects()).map((s) => s.id)).toEqual(['s2']);
    expect((await loadPlan())!.sessions.map((s) => s.date)).toEqual(['2026-12-10']);
  });

  it('nothing to lose → no question', async () => {
    const said = answer(true);
    await save([pick('Maths', 'AQA')]);
    expect(said).toEqual([]);
    expect((await loadSubjects()).map((s) => s.id)).toEqual(['s1']);
  });
});

describe('Today', () => {
  const dated = (days: number) => {
    const d = new Date(Date.now() + days * 86_400_000).toISOString().slice(0, 10);
    return saveProfile({ examLevel: 'GCSE', examDates: [{ subjectId: 's1', date: d }], ...base });
  };
  /** Today with one subject whose exam is in `days` days. */
  const today = async (days: number) => {
    await saveSubjects([maths]);
    await savePlanConfig({ ...(await loadPlanConfig()), studyDays: [0, 1, 2, 3, 4, 5, 6] });
    await dated(days);
    await mockAuth.refreshUserData();
    const r = await render(PlanScreen);
    const t = allText(r);
    act(() => r.unmount());
    return t;
  };

  it('exam day and after: says so, never "Nothing lined up"', async () => {
    const day = await today(0);
    expect(day).toContain('Maths today. Good luck.');
    const after = await today(-1);
    expect(after).toContain("That's your exams done.");
    for (const t of [day, after]) expect(t).not.toContain('Nothing lined up for today.');
  });

  it('the night before: "You\'ve done the work" only to someone who logged some', async () => {
    expect(await today(1)).toEqual(
      expect.arrayContaining([
        'Light day before Maths. Keep it easy tonight.',
        'Look over your notes for Maths',
      ]),
    );
    await log(12, 25);
    expect(await today(1)).toEqual(
      expect.arrayContaining([
        "Light day before Maths. You've done the work.",
        'Look over your redo list for Maths',
      ]),
    );
  });

  it('an exam row with no % yet says "N more", as Ready does, never "early" (QA R1)', async () => {
    await log(1, 5);
    const r = await render(PlanScreen);
    const row = allText(r).find((t) => / · start with a first go$/.test(t));
    expect(row).toMatch(/ · 15 more · /);
    expect(allText(r).join(' ')).not.toMatch(/\bearly\b/);
    act(() => r.unmount());
  });

  it('"Not now" on a timed paper swaps it for shorter work', async () => {
    // Enough marks on a dated A-Level paper that Today offers a timed one.
    await saveSubjects([{ ...maths, examLevel: 'A_LEVEL' }]);
    await saveTopics(topics.slice(0, 2));
    await saveProfile({
      examLevel: 'A_LEVEL',
      examDates: [{ subjectId: 's1', date: '2027-01-04' }],
      ...base,
    });
    await mockAuth.refreshUserData();
    for (let i = 0; i < 4; i++) await log(12, 25, i % 2 ? 't1' : 't2');
    const r = await render(PlanScreen);
    expect(allText(r).some((t) => /^Timed paper ·/.test(t))).toBe(true);
    await press(r, 'Not now');
    expect(allText(r).some((t) => /^Timed paper ·/.test(t))).toBe(false);
    expect(allText(r).some((t) => /^Practise ·/.test(t))).toBe(true);
    act(() => r.unmount());
  });
});
