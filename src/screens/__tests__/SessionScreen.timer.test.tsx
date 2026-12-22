/**
 * QA 2.0: SessionScreen timer safety around the "Prove it" camera sheet, plus the blurt_enabled
 * flag flipping mid-session. Renders the real SessionScreen with its services mocked.
 *
 * The timer display is a single native Animated.timing (see CLAUDE.md "Session screen timer").
 * We observe it through Animated.timing calls with toValue 0 (= startTickFrom(remaining)) and
 * Animated.Value#setValue calls > 1 (= timer snaps). AppState is driven by hand.
 */
import React from 'react';
import { Animated, AppState, Text, TextInput } from 'react-native';
import TestRenderer, {
  act,
  type ReactTestInstance,
  type ReactTestRenderer,
} from 'react-test-renderer';

import SessionScreen from '../SessionScreen';
import { getEstimatedMinutes } from '../../utils/catalog';

// ── Mocks ────────────────────────────────────────────────────────────────────
const mockTopicParams = { topicId: 't1', subjectId: 's1' };
let mockParams: Record<string, unknown> = mockTopicParams;
const mockParentNavigate = jest.fn();
const mockNav = {
  navigate: jest.fn(),
  setParams: jest.fn(),
  goBack: jest.fn(),
  getParent: jest.fn(() => ({ navigate: mockParentNavigate })),
};
jest.mock('@expo/vector-icons', () => ({ Ionicons: () => null }));
jest.mock('@react-navigation/native', () => ({
  useNavigation: () => mockNav,
  useRoute: () => ({ params: mockParams }),
}));
jest.mock('../../context/AuthContext', () => ({
  useAuth: () => ({
    subjects: [
      { id: 's1', name: 'Biology', examLevel: 'GCSE', createdAt: 0, updatedAt: 0 },
      { id: 'm1', name: 'AQA Maths', examLevel: 'A_LEVEL', createdAt: 0, updatedAt: 0 },
      {
        id: 'i1',
        name: 'Edexcel International Maths',
        examLevel: 'A_LEVEL',
        createdAt: 0,
        updatedAt: 0,
      },
    ],
  }),
}));
jest.mock('../../context/ThemeContext', () => {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const { defaultTheme } = require('../../themes');
  return { useTheme: () => ({ theme: defaultTheme }) };
});
const TOPIC = {
  id: 't1',
  subjectId: 's1',
  name: 'Cells: Mitosis',
  confidence: 0,
  createdAt: 0,
  updatedAt: 0,
};
jest.mock('../../services/storage/nailexamsStorage', () => ({
  loadTopics: jest.fn(async () => [TOPIC]),
  saveTopics: jest.fn(async () => {}),
}));
jest.mock('../../services/storage/marksStorage', () => ({ loadMarks: async () => [] }));
jest.mock('../../services/storage/practiceStorage', () => ({
  loadAttempts: jest.fn(async () => []),
  appendAttempt: jest.fn(async () => {}),
}));
jest.mock('../../services/storage/planStorage', () => ({
  loadPlan: jest.fn(async () => null),
  loadPlanConfig: jest.fn(async () => ({ studyDays: [0, 1, 2, 3, 4] })),
}));
jest.mock('../../services/storage/blurtStorage', () => ({
  loadBlurts: jest.fn(async () => []),
  latestBlurtByTopic: jest.fn(() => new Map()),
}));
jest.mock('../../services/blurt/blurtFiles', () => ({
  photoUri: (f: string) => `file:///docs/blurts/u/${f}`,
}));
const mockRecordBlurt = jest.fn(async () => ({}));
jest.mock('../../services/blurt/blurtService', () => ({
  recordBlurt: (...a: unknown[]) => mockRecordBlurt(...(a as [])),
  checkinMethodFor: (text: string, photo: string | null) =>
    photo ? 'photo' : text.trim() ? 'typed' : 'tap',
}));
let mockResolvePick: ((r: unknown) => void) | null = null;
jest.mock('../../services/blurt/blurtPhoto', () => ({
  pickBlurtPhoto: jest.fn(
    () =>
      new Promise((res) => {
        mockResolvePick = res;
      }),
  ),
  discardTempPhoto: jest.fn(async () => {}),
}));
jest.mock('../../services/plan/rollAndReschedule', () => ({
  rollAndReschedule: jest.fn(async () => {}),
}));
jest.mock('../../services/badges/badgeService', () => ({
  checkForNewBadges: jest.fn(async () => []),
  markBadgesSeen: jest.fn(async () => {}),
}));
jest.mock('../../utils/reviewPrompt', () => ({ maybePromptOnNailedIt: jest.fn(async () => {}) }));
const mockLogEvent = jest.fn(async (..._a: unknown[]) => {});
jest.mock('../../services/logging/logEvent', () => ({
  logEvent: (...a: unknown[]) => mockLogEvent(...a),
}));
jest.mock('../../components/share/shareCard', () => ({ shareCardImage: jest.fn() }));
jest.mock('react-native-view-shot', () => 'ViewShot');
const mockOpenLogMarks = jest.fn();
jest.mock('../../navigation/marksLauncher', () => ({
  openLogMarks: (p: unknown) => mockOpenLogMarks(p),
}));
let mockCanAlert = true;
const mockArm = jest.fn(async (..._a: unknown[]) => mockCanAlert);
const mockCancelAlarm = jest.fn(async () => {});
jest.mock('../../services/notifications/paperAlarm', () => ({
  canAlertAtPaperEnd: async () => mockCanAlert,
  armPaperAlarm: (...a: unknown[]) => mockArm(...a),
  cancelPaperAlarm: () => mockCancelAlarm(),
}));
const mockSaveRunning = jest.fn(async (..._a: unknown[]) => {});
const mockClearRunning = jest.fn(async () => {});
jest.mock('../../services/storage/runningPaperStorage', () => ({
  saveRunningPaper: (...a: unknown[]) => mockSaveRunning(...a),
  clearRunningPaper: () => mockClearRunning(),
}));
// Real featureFlags module; fake PostHog client so we can deliver flags mid-session.
let mockFlag: boolean | undefined;
let mockFlagCb: (() => void) | null = null;
jest.mock('../../services/analytics/posthog', () => ({
  getPostHog: () => ({
    getFeatureFlag: () => mockFlag,
    onFeatureFlags: (cb: () => void) => {
      mockFlagCb = cb;
      return () => {
        mockFlagCb = null;
      };
    },
  }),
}));

// ── Observation helpers ─────────────────────────────────────────────────────
const DURATION = getEstimatedMinutes(TOPIC.name) * 60;
const START = DURATION - 1; // starting calls startTickFrom(timerDuration - 1)

let appStateHandler: ((s: string) => void) | null = null;
let timerStarts: number[] = []; // seconds each native countdown started from
let snaps: number[] = []; // Animated.Value#setValue(v > 1)

const realSetValue = Animated.Value.prototype.setValue;

// QA R6: the first renders of SessionScreen (cold module + Animated setup) can take >5 s when the
// whole suite runs on a loaded machine; 2 of 3 parallel full runs timed out on the first two tests.
// The assertions are fake-timer driven, so a longer budget changes nothing about what is tested.
jest.setTimeout(30_000);

beforeEach(() => {
  jest.useFakeTimers();
  jest.setSystemTime(new Date(2026, 11, 7, 18, 0, 0));
  mockParams = mockTopicParams;
  mockOpenLogMarks.mockClear();
  mockCanAlert = true;
  mockArm.mockClear();
  mockCancelAlarm.mockClear();
  mockNav.goBack.mockClear();
  mockParentNavigate.mockClear();
  mockFlag = undefined;
  mockFlagCb = null;
  mockResolvePick = null;
  timerStarts = [];
  snaps = [];
  mockLogEvent.mockClear();
  mockRecordBlurt.mockClear();
  jest.spyOn(AppState, 'addEventListener').mockImplementation(((
    _t: string,
    h: (s: string) => void,
  ) => {
    appStateHandler = h;
    return {
      remove: () => {
        appStateHandler = null;
      },
    };
  }) as never);
  jest.spyOn(Animated, 'timing').mockImplementation(((
    v: Animated.Value,
    cfg: Animated.TimingAnimationConfig,
  ) => {
    if (cfg.toValue === 0 && typeof cfg.duration === 'number')
      timerStarts.push(cfg.duration / 1000);
    return { start: () => {}, stop: () => {}, reset: () => {} };
  }) as never);
  // Celebration / popup springs: stubbed so nothing animates on the JS thread in tests.
  jest
    .spyOn(Animated, 'spring')
    .mockImplementation((() => ({ start: () => {}, stop: () => {}, reset: () => {} })) as never);
  jest
    .spyOn(Animated, 'loop')
    .mockImplementation((() => ({ start: () => {}, stop: () => {}, reset: () => {} })) as never);
  jest.spyOn(Animated.Value.prototype, 'setValue').mockImplementation(function (
    this: Animated.Value,
    v: number,
  ) {
    if (v > 1) snaps.push(v);
    return realSetValue.call(this, v);
  });
});

afterEach(() => {
  jest.restoreAllMocks();
  jest.useRealTimers();
});

function textOf(node: ReactTestInstance): string {
  return node.children.map((c) => (typeof c === 'string' ? c : textOf(c))).join('');
}
function hasText(root: ReactTestInstance, s: string): boolean {
  return root.findAllByType(Text).some((t) => textOf(t).includes(s));
}
async function press(root: ReactTestInstance, label: string): Promise<void> {
  const pressableOf = (t: ReactTestInstance): ReactTestInstance | null => {
    let p: ReactTestInstance | null = t;
    while (p && typeof p.props.onPress !== 'function') p = p.parent;
    return p;
  };
  const n =
    root
      .findAllByType(Text)
      .filter((t) => textOf(t).includes(label))
      .map(pressableOf)
      .find(Boolean) ??
    // An icon button has no text, only a spoken label.
    root.findAll((x) => x.props.accessibilityLabel === label && x.props.onPress)[0];
  if (!n) throw new Error(`Nothing pressable says "${label}"`);
  await act(async () => {
    n.props.onPress();
  });
}
/** JS keeps running (foreground, or 'inactive' with a sheet/Control Center on top). */
async function runFor(sec: number): Promise<void> {
  await act(async () => {
    jest.advanceTimersByTime(sec * 1000);
  });
}
/** iOS background: wall clock moves, JS timers don't fire. */
function suspendFor(sec: number): void {
  jest.setSystemTime(Date.now() + sec * 1000);
}
async function appState(s: 'active' | 'inactive' | 'background'): Promise<void> {
  await act(async () => {
    appStateHandler?.(s);
  });
}
let mounted: ReactTestRenderer | null = null;
async function render(): Promise<ReactTestInstance> {
  let r!: ReactTestRenderer;
  await act(async () => {
    r = TestRenderer.create(<SessionScreen />);
  });
  await act(async () => {});
  mounted = r;
  return r.root;
}
const lastStart = () => timerStarts[timerStarts.length - 1];

// ── Timer ───────────────────────────────────────────────────────────────────
describe('SessionScreen timer (architecture unchanged by 2.0)', () => {
  it('start, pause and resume continue from the paused second', async () => {
    const root = await render();
    await press(root, 'Time it');
    expect(timerStarts).toEqual([START]);
    await runFor(100);
    await press(root, 'Pause the timer');
    await runFor(50); // paused: time must not move
    await press(root, 'Carry on');
    expect(lastStart()).toBe(START - 100);
  });

  it('pause snaps the odometer to the whole second resume starts from (no half-rolled digit)', async () => {
    const root = await render();
    await press(root, 'Time it');
    await runFor(100);
    const before = snaps.length;
    await press(root, 'Pause the timer');
    expect(snaps.slice(before)).toEqual([START - 100]);
    expect(timerStarts).toEqual([START]); // pause starts no animation
    await press(root, 'Carry on');
    expect(lastStart()).toBe(START - 100);
  });

  it('a real background trip resumes from wall-clock time, once', async () => {
    const root = await render();
    await press(root, 'Time it');
    await runFor(10);
    await appState('background');
    suspendFor(60);
    await appState('active');
    expect(lastStart()).toBe(START - 70);
    expect(snaps.filter((v) => v < START)).toEqual([START - 70]);
  });

  it('backgrounding while paused does not move the timer', async () => {
    const root = await render();
    await press(root, 'Time it');
    await runFor(20);
    await press(root, 'Pause the timer');
    const before = timerStarts.length;
    await appState('background');
    suspendFor(300);
    await appState('active');
    expect(timerStarts.length).toBe(before);
    await press(root, 'Carry on');
    expect(lastStart()).toBe(START - 20);
  });

  it('timer ending while inactive leaves no stale background stamp (no restart afterwards)', async () => {
    const root = await render();
    await press(root, 'Time it');
    await appState('inactive');
    await runFor(START + 1); // JS still runs while inactive → interval ends the session
    expect(hasText(root, 'How does this topic feel?')).toBe(true);
    const n = timerStarts.length;
    await appState('active');
    expect(timerStarts.length).toBe(n);
  });

  it('the camera/photo buttons are not reachable while the timer runs', async () => {
    const root = await render();
    await press(root, 'Time it');
    expect(hasText(root, 'Photo of my page')).toBe(false);
    expect(hasText(root, 'Choose a photo')).toBe(false);
  });

  // Was a pre-existing bug (1.8 and earlier), fixed in 2.0: while the app is merely
  // 'inactive' (Control Center, notification shade, an incoming-call banner, a permission alert)
  // JS keeps ticking, so currentRemaining already includes that time; the 'active' handler then
  // must not subtract it again (remaining is now recomputed from startTimeRef).
  it('inactive → active (JS kept running) does not double-count the inactive time', async () => {
    const root = await render();
    await press(root, 'Time it');
    await runFor(10);
    await appState('inactive');
    await runFor(30);
    await appState('active');
    expect(lastStart() ?? START).toBe(START - 40);
  });
});

// ── Camera sheet vs timer ───────────────────────────────────────────────────
async function toBlurtPhase(root: ReactTestInstance, viaTimer: boolean): Promise<void> {
  if (viaTimer) {
    await press(root, 'Time it');
    await runFor(START + 1);
  }
  expect(hasText(root, 'How does this topic feel?')).toBe(true);
  await press(root, '4');
  await press(root, 'Blurt it');
  expect(hasText(root, 'Notes away. What do you remember?')).toBe(true);
}

describe('camera sheet during the blurt flow', () => {
  it('opening the camera after the timer ended never restarts or resets the timer', async () => {
    const root = await render();
    await toBlurtPhase(root, true);
    const starts = timerStarts.length;
    const snapCount = snaps.length;

    await press(root, 'Photo of my page');
    await appState('inactive');
    await runFor(5);
    await appState('background'); // e.g. student swipes home with the camera up
    suspendFor(120);
    await appState('active');
    await act(async () => {
      mockResolvePick!({ status: 'ok', tempUri: 'file:///cache/p.jpg' });
    });
    await appState('active'); // late 'active' after the promise resolved
    await runFor(1);

    expect(timerStarts.length).toBe(starts);
    expect(snaps.length).toBe(snapCount);
    expect(hasText(root, 'Notes away. What do you remember?')).toBe(true); // still on the blurt page
    expect(hasText(root, 'Retake')).toBe(true); // photo kept
  });

  it('a cancelled or denied camera keeps the typed blurt and the phase', async () => {
    const root = await render();
    await toBlurtPhase(root, false);
    const input = root
      .findAllByType(TextInput)
      .find((t) => String(t.props.placeholder).startsWith('Keywords'))!;
    await act(async () => {
      input.props.onChangeText('prophase metaphase');
    });
    await press(root, 'Photo of my page');
    await appState('inactive');
    await act(async () => {
      mockResolvePick!({ status: 'cancelled' });
    });
    await appState('active');
    await runFor(1);
    const again = root
      .findAllByType(TextInput)
      .find((t) => String(t.props.placeholder).startsWith('Keywords'))!;
    expect(again.props.value).toBe('prophase metaphase');
    expect(timerStarts).toEqual([]);
  });

  it('blurt keyboard bar sits on the keyboard: Done closes it, Check it moves on', async () => {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const { ScrollView, Keyboard } = require('react-native');
    const listeners: Record<string, ((e?: unknown) => void)[]> = {};
    const add = jest.spyOn(Keyboard, 'addListener').mockImplementation(((
      evt: string,
      cb: (e?: unknown) => void,
    ) => {
      (listeners[evt] ??= []).push(cb);
      return { remove: () => {} };
    }) as never);
    const fire = (...evts: string[]) =>
      evts.forEach((e) =>
        (listeners[e] ?? []).forEach((cb) => cb({ endCoordinates: { height: 300, screenY: 544 } })),
      );
    const dismiss = jest.spyOn(Keyboard, 'dismiss').mockImplementation(() => {});
    const root = await render();
    await toBlurtPhase(root, false);
    const sv = root.findAllByType(ScrollView)[0];
    expect(sv.props.keyboardShouldPersistTaps).toBe('handled');
    expect(hasText(root, 'Done')).toBe(false); // no bar until the keyboard is up

    await act(async () => {
      fire('keyboardWillShow', 'keyboardDidShow');
    });
    expect(hasText(root, 'Done')).toBe(true);
    // The bar is absolutely positioned on the keyboard's top edge (no measureInWindow here → keyboard height).
    const doneText = root.findAllByType(Text).find((n) => textOf(n) === 'Done')!;
    let bar: ReactTestInstance | null = doneText;
    while (
      bar &&
      !(
        Array.isArray(bar.props.style) &&
        bar.props.style.some((st: { bottom?: number }) => st?.bottom !== undefined)
      )
    )
      bar = bar.parent;
    const flat = Object.assign({}, ...(bar!.props.style as object[]));
    expect(flat).toMatchObject({ position: 'absolute', bottom: 300 });

    await press(root, 'Done');
    expect(dismiss).toHaveBeenCalledTimes(1);
    await act(async () => {
      fire('keyboardWillHide', 'keyboardDidHide');
    });
    expect(hasText(root, 'Done')).toBe(false);

    // With text typed, the bar's "Check it →" closes the keyboard and goes to self-marking.
    const input = root
      .findAllByType(TextInput)
      .find((t) => String(t.props.placeholder).startsWith('Keywords'))!;
    await act(async () => {
      input.props.onChangeText('mitosis has four stages');
    });
    await act(async () => {
      fire('keyboardWillShow', 'keyboardDidShow');
    });
    await press(root, 'Check it →');
    expect(dismiss).toHaveBeenCalledTimes(2);
    expect(hasText(root, 'Some of it')).toBe(true);
    dismiss.mockRestore();
    add.mockRestore();
  });

  it('saving a typed blurt sends only allow-listed props to logEvent', async () => {
    const root = await render();
    await toBlurtPhase(root, false);
    const input = root
      .findAllByType(TextInput)
      .find((t) => String(t.props.placeholder).startsWith('Keywords'))!;
    await act(async () => {
      input.props.onChangeText('SECRET blurt text');
    });
    await press(root, 'Check it against my notes');
    await press(root, 'Some of it');
    await press(root, 'Save');
    await act(async () => {});
    expect(mockRecordBlurt).toHaveBeenCalledWith(
      expect.objectContaining({ text: 'SECRET blurt text', selfMark: 'some', felt: 4, saved: 3 }),
    );
    const call = mockLogEvent.mock.calls.find((c) => c[0] === 'practice_checkin_saved')!;
    expect(Object.keys(call[1] as object).sort()).toEqual([
      'checkin_method',
      'confidence',
      'noteLen',
      'selfMark',
      'subjectId',
      'topicId',
    ]);
    expect(call[1]).toMatchObject({ checkin_method: 'typed', selfMark: 'some', confidence: 3 });
    expect(JSON.stringify(mockLogEvent.mock.calls)).not.toContain('SECRET');
  });
});

// ── 2.0 copy review (org/specs/2.0-copy-review.md) ──────────────────────────
describe('Prove it copy and flow (product MUSTs)', () => {
  it('opens on the feeling + Blurt it, with no countdown running (beta: the timer is opt-in)', async () => {
    const root = await render();
    expect(hasText(root, 'How does this topic feel?')).toBe(true);
    expect(hasText(root, 'Blurt it')).toBe(true);
    expect(hasText(root, 'Revise it first? Time it')).toBe(true);
    await runFor(60);
    expect(timerStarts).toEqual([]);
  });

  it('"Rate how it feels" only rates: no blurt page, no timer', async () => {
    mockParams = { ...mockTopicParams, mode: 'rate' };
    const root = await render();
    expect(hasText(root, 'Blurt it')).toBe(false);
    expect(hasText(root, 'Time it')).toBe(false);
    await press(root, '3');
    await press(root, 'Save');
    const call = mockLogEvent.mock.calls.find((c) => c[0] === 'practice_checkin_saved')!;
    expect(call[1]).toMatchObject({ checkin_method: 'tap', confidence: 3 });
  });

  it('R1/R6/P11: reveal shows both numbers and explains the suggestion; no "only you see this"', async () => {
    const root = await render();
    await toBlurtPhase(root, false);
    const input = root
      .findAllByType(TextInput)
      .find((t) => String(t.props.placeholder).startsWith('Keywords'))!;
    await act(async () => {
      input.props.onChangeText('mitosis');
    });
    await press(root, 'Check it against my notes');
    expect(hasText(root, 'Be honest: your page stays on your phone.')).toBe(true);
    expect(hasText(root, 'only you see this')).toBe(false);
    await press(root, 'Some of it');
    expect(hasText(root, 'You said 4. Your page says 3.')).toBe(true);
    expect(hasText(root, 'You said')).toBe(true);
    expect(hasText(root, 'Your page')).toBe(true);
    expect(hasText(root, 'We picked 3 from your page. Tap to change it.')).toBe(true);
    expect(hasText(root, 'Save as')).toBe(true);
  });

  it('F1: a blurt save below 5 skips the level celebration and leaves the screen', async () => {
    mockNav.goBack.mockClear();
    const root = await render();
    await toBlurtPhase(root, false);
    const input = root
      .findAllByType(TextInput)
      .find((t) => String(t.props.placeholder).startsWith('Keywords'))!;
    await act(async () => {
      input.props.onChangeText('mitosis');
    });
    await press(root, 'Check it against my notes');
    await press(root, 'Not much');
    await press(root, 'Save');
    await act(async () => {});
    for (const t of [
      'Getting there!',
      'Keep at it!',
      'A bit more to go!',
      'A few more practice sessions will help.',
    ]) {
      expect(hasText(root, t)).toBe(false);
    }
    // No celebration timer to wait for: the reveal was the moment, the screen leaves at once
    // (the mocked attempts list is empty, so no rhythm popup is queued here).
    expect(mockNav.goBack).toHaveBeenCalled();
  });

  it('beta: a rating is saved quietly (no level copy, popup, badge or share card)', async () => {
    const root = await render();
    await press(root, '3');
    await press(root, 'Just save my rating');
    await act(async () => {});
    expect(hasText(root, 'Saved.')).toBe(true);
    for (const t of ['Way to go!', 'Keep revising!', 'Good progress!', 'Share', 'Badge'])
      expect(hasText(root, t)).toBe(false);
  });

  it('decision 2.0: the free note stays on the blurt path, collapsed under the blurt; P6: no score before blurting', async () => {
    const root = await render();
    await toBlurtPhase(root, false);
    expect(hasText(root, 'Last time')).toBe(false);
    const noteInput = () =>
      root
        .findAllByType(TextInput)
        .find((t) => t.props.placeholder === 'What did you struggle with?');
    expect(noteInput()).toBeUndefined();
    await press(root, 'Note (optional)');
    expect(noteInput()).toBeDefined();
    await act(async () => {
      noteInput()!.props.onChangeText('forgot anaphase');
    });
    await press(root, 'Skip, just save my rating (4)');
    await act(async () => {});
    const call = mockLogEvent.mock.calls.find((c) => c[0] === 'practice_checkin_saved')!;
    expect(call[1]).toMatchObject({ noteLen: 'forgot anaphase'.length });
  });
});

// ── blurt_enabled flag ──────────────────────────────────────────────────────
describe('blurt_enabled kill switch', () => {
  it('fails open: no flag value → Blurt it is offered', async () => {
    const root = await render();
    expect(hasText(root, 'Blurt it')).toBe(true);
    expect(hasText(root, 'Just save my rating')).toBe(true);
  });

  it('flag off → the one-tap rating with the note field', async () => {
    mockFlag = false;
    const root = await render();
    expect(hasText(root, 'Blurt it')).toBe(false);
    expect(hasText(root, 'Save')).toBe(true);
    expect(hasText(root, 'Note (optional)')).toBe(true);
  });

  it('flags arriving mid-session (off) do not crash and do not strand a student mid-blurt', async () => {
    const root = await render();
    await toBlurtPhase(root, false);
    mockFlag = false;
    await act(async () => {
      mockFlagCb?.();
    });
    expect(hasText(root, 'Notes away. What do you remember?')).toBe(true);
    await press(root, 'Skip, just save my rating (4)');
    await act(async () => {});
    const call = mockLogEvent.mock.calls.find((c) => c[0] === 'practice_checkin_saved')!;
    expect(call[1]).toMatchObject({ checkin_method: 'tap', confidence: 4 });
  });

  it('flags arriving on the rating step swap Blurt it for Save', async () => {
    const root = await render();
    expect(hasText(root, 'Blurt it')).toBe(true);
    mockFlag = false;
    await act(async () => {
      mockFlagCb?.();
    });
    expect(hasText(root, 'Blurt it')).toBe(false);
    expect(hasText(root, 'Save')).toBe(true);
  });
});

// ── Timed paper (2.0 beta) ──────────────────────────────────────────────────
/** What the odometer shows right now, e.g. "119:59", read from the animated columns. */
function digits(root: ReactTestInstance): string {
  type Node = { __getValue?: () => number };
  const yOf = (n: ReactTestInstance): Node | undefined =>
    (n.props.style as { transform?: { translateY?: Node }[] } | undefined)?.transform?.[0]
      ?.translateY;
  const cols = root.findAll((n) => typeof yOf(n)?.__getValue === 'function', { deep: false });
  const vals = cols.map((c) => Math.round(Math.abs(yOf(c)!.__getValue!() / 66)));
  return `${vals.slice(0, -2).join('')}:${vals.slice(-2).join('')}`;
}

describe('timed paper', () => {
  const p1 = { mode: 'timed', subjectId: 'm1', paperId: '7357-1', series: '2024-06' }; // 2 h

  it('waits for Start, runs for the paper length, and ends in the whole-paper log', async () => {
    mockParams = { ...p1, returnTo: 'Plan' };
    const root = await render();
    await runFor(30);
    expect(timerStarts).toEqual([]);
    expect(hasText(root, 'Maths P1 · Jun 2024')).toBe(true);

    await press(root, 'Start');
    expect(timerStarts).toEqual([120 * 60 - 1]);
    await runFor(120 * 60);
    expect(hasText(root, 'Mark it with the mark scheme')).toBe(true);
    expect(hasText(root, 'How does this topic feel?')).toBe(false);
    expect(mockOpenLogMarks).not.toHaveBeenCalled(); // they have to mark it first

    await press(root, 'Log it');
    expect(mockNav.goBack).toHaveBeenCalledTimes(1);
    expect(mockParentNavigate).toHaveBeenCalledWith('Plan');
    expect(mockOpenLogMarks).toHaveBeenCalledWith({
      entryPoint: 'today',
      subjectId: 'm1',
      paperId: '7357-1',
      kind: 'paper',
      timed: true,
      series: '2024-06',
    });
    expect(mockLogEvent).not.toHaveBeenCalled(); // no check-in
  });

  it('over 100 minutes: three minute digits, right on both sides of 100:00', async () => {
    mockParams = p1;
    const root = await render();
    await press(root, 'Start');
    expect(digits(root)).toBe('119:59');
    const column = jest
      .mocked(Animated.timing)
      .mock.calls.find((c) => c[1].toValue === 0)![0] as Animated.Value;
    const shows = (secs: number) => {
      act(() => column.setValue(secs));
      return digits(root);
    };
    expect(shows(149 * 60 + 59)).toBe('149:59');
    expect(shows(100 * 60 + 5)).toBe('100:05');
    expect(shows(99 * 60 + 58)).toBe('099:58');
    expect(shows(60 * 60)).toBe('060:00');
    expect(shows(7)).toBe('000:07');
  });

  it('90 minutes keeps two digits; background time still counts', async () => {
    mockParams = { mode: 'timed', subjectId: 'i1', paperId: 'wma13', returnTo: 'Home' };
    const root = await render();
    await press(root, 'Start');
    expect(digits(root)).toBe('89:59');
    await appState('background');
    suspendFor(45 * 60);
    await appState('active');
    expect(lastStart()).toBe(45 * 60 - 1);
    await appState('background');
    suspendFor(50 * 60);
    await appState('active');
    expect(hasText(root, 'Mark it with the mark scheme')).toBe(true);
    await press(root, 'Log it');
    expect(mockOpenLogMarks).toHaveBeenCalledWith(
      expect.objectContaining({ entryPoint: 'exam_detail', kind: 'paper' }),
    );
  });

  it('another year can be chosen before Start, not after', async () => {
    mockParams = p1;
    const root = await render();
    await press(root, 'Choose another year');
    await press(root, 'Jun 2023');
    await press(root, 'Use this one');
    expect(mockNav.setParams).toHaveBeenCalledWith({ series: '2023-06', source: undefined });
    expect(timerStarts).toEqual([]);
    await press(root, 'Start');
    expect(hasText(root, 'Choose another year')).toBe(false);
  });

  it('a school mock is named on the timer and goes to the log as a mock', async () => {
    mockParams = { mode: 'timed', subjectId: 'i1', paperId: 'wma13', source: 'mock' };
    const root = await render();
    expect(hasText(root, 'Maths P3 · School mock')).toBe(true);
    await press(root, 'Start');
    expect(mockSaveRunning).toHaveBeenLastCalledWith(expect.objectContaining({ source: 'mock' }));
    await runFor(91 * 60);
    await press(root, 'Log it');
    expect(mockOpenLogMarks).toHaveBeenLastCalledWith(
      expect.objectContaining({ kind: 'paper', source: 'mock' }),
    );
  });

  it('last questions only: 25 minutes, logged as questions; leaving logs nothing', async () => {
    mockParams = { mode: 'timed', subjectId: 'i1', paperId: 'wma13', minutes: 25 };
    const root = await render();
    await press(root, 'Start');
    expect(timerStarts).toEqual([25 * 60 - 1]);
    await press(root, "Stop, don't log it");
    expect(mockOpenLogMarks).not.toHaveBeenCalled();
    expect(mockNav.goBack).toHaveBeenCalled();
  });

  describe('the app was closed while it was running', () => {
    it('remembers when it ends while it runs, the time left on pause, and forgets on leaving', async () => {
      mockParams = p1;
      mockSaveRunning.mockClear();
      mockClearRunning.mockClear();
      const root = await render();
      await press(root, 'Start');
      expect(mockSaveRunning).toHaveBeenLastCalledWith({
        subjectId: 'm1',
        paperId: '7357-1',
        series: '2024-06',
        endsAt: Date.now() + (120 * 60 - 1) * 1000,
      });
      await press(root, 'Pause the timer');
      expect(mockSaveRunning).toHaveBeenLastCalledWith(
        expect.objectContaining({ paperId: '7357-1', pausedLeft: 120 * 60 - 1 }),
      );
      expect(hasText(root, "You'll get a notification when time's up")).toBe(false);
      await press(root, 'Carry on');
      expect(hasText(root, "You'll get a notification when time's up")).toBe(true);
      expect(mockSaveRunning.mock.lastCall![0]).not.toHaveProperty('pausedLeft');
      await press(root, 'Pause the timer');
      mockClearRunning.mockClear();
      await press(root, "Stop, don't log it"); // left while paused
      act(() => mounted!.unmount());
      expect(mockClearRunning).toHaveBeenCalledTimes(1);
    });

    it('carries on with what is left, without Start, and can still be paused', async () => {
      mockParams = { ...p1, endsAt: Date.now() + 42 * 60_000 };
      const root = await render();
      expect(timerStarts).toEqual([42 * 60]);
      await runFor(60);
      await press(root, 'Pause the timer');
      await runFor(60);
      await press(root, 'Carry on');
      expect(lastStart()).toBe(41 * 60);
      await runFor(41 * 60);
      expect(hasText(root, 'Mark it with the mark scheme')).toBe(true);
    });

    it('already over by then: straight to marking and logging', async () => {
      mockParams = { ...p1, endsAt: Date.now() - 1000 };
      mockClearRunning.mockClear();
      const root = await render();
      expect(timerStarts).toEqual([]);
      expect(hasText(root, 'Mark it with the mark scheme')).toBe(true);
      expect(mockClearRunning).toHaveBeenCalled(); // not asked again at the next start
    });
  });

  describe("the time's up alert", () => {
    const MIN = 60_000;
    const endOf = (call: number) => (mockArm.mock.calls[call][1] as number) - Date.now();

    it('is set on Start, dropped on pause, set for the new end on resume', async () => {
      mockParams = p1;
      const root = await render();
      expect(mockArm).not.toHaveBeenCalled();
      await press(root, 'Start');
      expect(mockArm.mock.calls[0][0]).toEqual({
        subjectId: 'm1',
        paperId: '7357-1',
        series: '2024-06',
      });
      expect(endOf(0)).toBe(120 * MIN - 1000);
      expect(hasText(root, "You'll get a notification when time's up")).toBe(true);
      await runFor(10 * 60);
      await press(root, 'Pause the timer');
      expect(mockCancelAlarm).toHaveBeenCalledTimes(1);
      await runFor(5 * 60);
      await press(root, 'Carry on');
      expect(endOf(1)).toBe(110 * MIN - 1000);
    });

    it('rings by itself at the end, and is cleared on leaving', async () => {
      mockParams = p1;
      const root = await render();
      await press(root, 'Start');
      await runFor(120 * 60);
      expect(hasText(root, 'Mark it with the mark scheme')).toBe(true);
      // Not cancelled at zero: that could silence it in the same second it is due.
      expect(mockCancelAlarm).not.toHaveBeenCalled();
      act(() => mounted!.unmount());
      expect(mockCancelAlarm).toHaveBeenCalledTimes(1);
    });

    it('is dropped on "Finished early" and on leaving mid-paper', async () => {
      mockParams = p1;
      const root = await render();
      await press(root, 'Start');
      await press(root, 'Finished early');
      expect(mockCancelAlarm).toHaveBeenCalledTimes(1);

      const again = await render();
      await press(again, 'Start');
      act(() => mounted!.unmount());
      expect(mockCancelAlarm).toHaveBeenCalledTimes(2);
    });

    it('not allowed: the screen says so, the timer still runs, and turning it on is picked up', async () => {
      mockCanAlert = false;
      mockParams = p1;
      const root = await render();
      expect(hasText(root, "you won't get an alert")).toBe(true);
      await press(root, 'Start');
      expect(timerStarts).toEqual([120 * 60 - 1]);
      expect(hasText(root, "you won't get an alert")).toBe(true);

      await appState('background'); // iOS Settings
      suspendFor(60);
      mockCanAlert = true;
      await appState('active');
      expect(hasText(root, "you won't get an alert")).toBe(false);
      expect(endOf(1)).toBe(119 * MIN - 1000);
    });

    it('topic sessions never set or cancel one', async () => {
      const root = await render();
      await press(root, 'Time it');
      await runFor(60);
      act(() => mounted!.unmount());
      expect(mockArm).not.toHaveBeenCalled();
      expect(mockCancelAlarm).not.toHaveBeenCalled();
    });
  });
});
