/* The tab bar's + is the way into logging marks from every screen. */
import React from 'react';
import TestRenderer, { act, type ReactTestRenderer } from 'react-test-renderer';
import type { BottomTabBarProps } from '@react-navigation/bottom-tabs';

import TabBar from '../TabBar';
import { registerMarksUi } from '../marksLauncher';
import { workedDays } from '../../components/today/WeekStrip';

jest.mock('@expo/vector-icons', () => ({ Ionicons: () => null }));
jest.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => ({ top: 47, bottom: 34, left: 0, right: 0 }),
}));
jest.mock('../../context/ThemeContext', () => {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const { defaultTheme } = require('../../themes');
  return { useTheme: () => ({ theme: defaultTheme }) };
});

const TITLES: Record<string, string> = {
  Home: 'Ready',
  Plan: 'Today',
  Practice: 'Subjects',
  Settings: 'Settings',
};
const openLog = jest.fn();
let off = () => {};
beforeEach(() => {
  openLog.mockClear();
  off = registerMarksUi({ openLogMarks: openLog, openRedoList: jest.fn() });
});
afterEach(() => off());

function bar(index: number, nested?: { name: string; params?: object }, prevented = false) {
  const routes = Object.keys(TITLES).map((name, i) => ({
    key: name,
    name,
    ...(nested && i === index ? { state: { index: 0, routes: [{ key: 'n', ...nested }] } } : {}),
  }));
  const navigation = {
    emit: jest.fn(() => ({ defaultPrevented: prevented })),
    navigate: jest.fn(),
  };
  const props = {
    state: { index, routes },
    descriptors: Object.fromEntries(
      routes.map((x) => [x.key, { options: { title: TITLES[x.name] } }]),
    ),
    navigation,
  } as unknown as BottomTabBarProps;
  let r!: ReactTestRenderer;
  act(() => {
    r = TestRenderer.create(<TabBar {...props} />);
  });
  return { r, navigation };
}
const press = (r: ReactTestRenderer, label: string) =>
  act(() =>
    r.root
      .findAll((n) => n.props.onPress && n.props.accessibilityLabel === label)[0]
      .props.onPress(),
  );

it('+ opens Log marks from every tab', () => {
  for (const [index, entryPoint] of [
    [0, 'ready'],
    [1, 'today'],
    [2, 'ready'],
    [3, 'ready'],
  ] as const) {
    openLog.mockClear();
    press(bar(index).r, 'Log marks');
    expect(openLog).toHaveBeenCalledWith({ entryPoint });
  }
});

it("+ on a paper's page logs that paper", () => {
  const params = { subjectId: 's0', paperId: 'wma11' };
  press(bar(0, { name: 'ExamDetail', params }).r, 'Log marks');
  expect(openLog).toHaveBeenCalledWith({ entryPoint: 'exam_detail', ...params });
});

it('is gone while the timer is open', () => {
  expect(bar(2, { name: 'Session' }).r.root.findAll((n) => n.props.onPress)).toEqual([]);
});

it('switches tabs, and lets a tab handle its own press (Subjects and Settings go back to the top)', () => {
  const a = bar(0);
  press(a.r, 'Today');
  expect(a.navigation.emit).toHaveBeenCalledWith(
    expect.objectContaining({ type: 'tabPress', target: 'Plan' }),
  );
  expect(a.navigation.navigate).toHaveBeenCalledWith('Plan', undefined);
  const b = bar(0, undefined, true);
  press(b.r, 'Settings');
  expect(b.navigation.navigate).not.toHaveBeenCalled();
});

it('the week strip counts a log and a redo try as a day worked', () => {
  const ts = (d: number) => new Date(2026, 11, d, 18).getTime();
  const model = {
    entries: [{ ts: ts(14) }, { ts: ts(14) }],
    redoItems: [{ tries: [{ ts: ts(16) }] }, { tries: [] }],
  };
  expect([...workedDays(model as never)]).toEqual(['2026-12-14', '2026-12-16']);
});
