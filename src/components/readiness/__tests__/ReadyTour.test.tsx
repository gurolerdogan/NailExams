/* Ready's one-time tour: one lit control at a time, then never again unless asked for. */
import React from 'react';
import { AccessibilityInfo, Dimensions, StyleSheet, Text, type View } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import TestRenderer, { act, type ReactTestRenderer } from 'react-test-renderer';

import ReadyTour from '../ReadyTour';
import { TOUR_COPY } from '../../../constants/readinessCopy';
import {
  endReplay,
  logTourTarget,
  offerReadyTour,
  READY_TOUR_KEY,
  readyTourState,
  replayReadyTour,
  setSheetOpen,
  type TourOffer,
} from '../../../navigation/readyTour';

jest.mock('@react-native-async-storage/async-storage', () =>
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  require('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);
jest.mock('@expo/vector-icons', () => ({ Ionicons: () => null }));
jest.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => ({ top: 20, bottom: 34, left: 0, right: 0 }),
}));
jest.mock('../../../context/ThemeContext', () => {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const { defaultTheme } = require('../../../themes');
  return { useTheme: () => ({ theme: defaultTheme }) };
});

let r: ReactTestRenderer;
let withdraw: () => void = () => {};
const settle = () => act(async () => void (await new Promise((d) => setTimeout(d, 10))));
const texts = () => r.root.findAllByType(Text).map((t) => [t.props.children].flat().join(''));
const tapLabel = async (label: string) => {
  const b = r.root.findAll((n) => n.props.onPress && n.props.accessibilityLabel === label)[0];
  act(() => b.props.onPress());
  await settle();
};
const offer = (over: Partial<TourOffer> = {}): TourOffer => ({
  steps: ['bar', 'log', 'next', 'tabs'],
  measure: jest.fn(async () => ({ x: 20, y: 300, width: 60, height: 120 })),
  onDone: jest.fn(),
  ...over,
});
const show = async (o: TourOffer) => {
  act(() => {
    withdraw = offerReadyTour(o);
  });
  await settle();
};

beforeEach(async () => {
  await AsyncStorage.clear();
  endReplay();
  jest.spyOn(AccessibilityInfo, 'announceForAccessibility').mockImplementation(() => {});
  act(() => {
    r = TestRenderer.create(<ReadyTour />);
  });
  await settle();
});
afterEach(() => {
  act(() => withdraw());
  act(() => r.unmount());
  jest.restoreAllMocks();
});
jest.setTimeout(30_000);

it('starts with a paper card, and a tap on the lit card moves on', async () => {
  expect(texts()).toEqual([]);
  await show(offer());
  expect(texts()).toContain(TOUR_COPY.bar.title);
  expect(TOUR_COPY.bar.body).toContain('Tap a card');
  act(() => r.root.findAll((n) => n.props.testID === 'ready-tour-target')[0].props.onPress());
  await settle();
  expect(texts()).toContain(TOUR_COPY.log.title);
});

it('goes through every step once, then never comes back on this phone', async () => {
  const o = offer();
  await show(o);
  await tapLabel('Next');
  await tapLabel('Next');
  expect(texts()).toContain(TOUR_COPY.next.title);
  await tapLabel('Next');
  expect(texts()).toContain(TOUR_COPY.tabs.title);
  await tapLabel('Got it');
  expect(texts()).toEqual([]);
  expect(o.onDone).toHaveBeenCalledTimes(1);
  expect(await AsyncStorage.getItem(READY_TOUR_KEY)).toBe('true');

  act(() => r.unmount());
  act(() => {
    r = TestRenderer.create(<ReadyTour />);
  });
  await settle();
  expect(texts()).toEqual([]);
  // Settings → Show me around.
  act(() => replayReadyTour());
  await settle();
  expect(texts()).toContain(TOUR_COPY.bar.title);
});

it('opens the example Log marks sheet for its steps only, and waits under a real one', async () => {
  await show(offer({ steps: ['log', 'logPaper', 'tabs'] }));
  const view = {
    measureInWindow: (cb: (...r: number[]) => void) => cb(10, 200, 300, 50),
  } as unknown as View;
  logTourTarget.logPaper(view);
  expect(readyTourState().logStep).toBeNull();
  await tapLabel('Next');
  expect(readyTourState().logStep).toBe('logPaper');
  await act(async () => void (await new Promise((d) => setTimeout(d, 250))));
  expect(texts()).toContain(TOUR_COPY.logPaper.title);

  act(() => setSheetOpen(true)); // "Time's up" opened a real log
  expect(texts()).toEqual([]);
  expect(readyTourState().logStep).toBeNull();
  act(() => setSheetOpen(false));
  await settle();
  expect(texts()).toContain(TOUR_COPY.log.title);
  const tour = r.root.findAll((n) => n.props.onAccessibilityEscape)[0];
  act(() => tour.props.onAccessibilityEscape());
  await settle();
  expect(readyTourState().logStep).toBeNull();
  expect(await AsyncStorage.getItem(READY_TOUR_KEY)).toBe('true');
  logTourTarget.logPaper(null);
});

it('leaving Ready puts it away without marking it as seen', async () => {
  await show(offer());
  act(() => withdraw());
  expect(texts()).toEqual([]);
  expect(await AsyncStorage.getItem(READY_TOUR_KEY)).toBeNull();
  await show(offer());
  expect(texts()).toContain(TOUR_COPY.bar.title);
});

// Build 14 on an iPhone: the example sheet was measured below the screen and the words went with it.
it.each([
  ['below the screen', 5000, 50],
  ['at the very bottom', 1, 40],
  ['above the screen', -900, 50],
  ['as tall as the screen', 0, 5000],
])('keeps the words on screen when the control is %s', async (_, y, height) => {
  const H = Dimensions.get('window').height;
  const at = y === 1 ? H - 40 : y;
  await show(offer({ measure: async () => ({ x: 20, y: at, width: 60, height }) }));
  const card = () => r.root.findAll((n) => n.props.testID === 'ready-tour-card')[0];
  act(() => card().props.onLayout({ nativeEvent: { layout: { height: 200 } } }));
  const style = StyleSheet.flatten(card().props.style);
  const top = style.top ?? H - style.bottom - 200;
  expect(top).toBeGreaterThanOrEqual(20);
  expect(top + 200).toBeLessThanOrEqual(H - 34);
});

it('has a ✕ on every step that ends the tour for good', async () => {
  const o = offer({ steps: ['bar', 'logPaper', 'tabs'] });
  await show(o);
  const closes = () =>
    r.root.findAll((n) => n.props.onPress && n.props.accessibilityLabel === TOUR_COPY.close);
  expect(closes().length).toBeGreaterThan(0);
  await tapLabel('Next'); // the sheet isn't there yet: still a way out while it is looked for
  expect(texts()).not.toContain(TOUR_COPY.logPaper.title);
  await tapLabel(TOUR_COPY.close);
  expect(texts()).toEqual([]);
  expect(o.onDone).toHaveBeenCalledTimes(1);
  expect(readyTourState().logStep).toBeNull();
  expect(await AsyncStorage.getItem(READY_TOUR_KEY)).toBe('true');
});

it('still explains a control it could not find', async () => {
  await show(offer({ measure: async () => null }));
  expect(texts()).toContain(TOUR_COPY.bar.title);
});
