/* Ready's one-time tour: one lit control at a time, then never again unless asked for. */
import React from 'react';
import { AccessibilityInfo, Text } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import TestRenderer, { act, type ReactTestRenderer } from 'react-test-renderer';

import ReadyTour from '../ReadyTour';
import { TOUR_COPY } from '../../../constants/readinessCopy';
import {
  endReplay,
  offerReadyTour,
  READY_TOUR_KEY,
  replayReadyTour,
  type TourOffer,
} from '../../../navigation/readyTour';

jest.mock('@react-native-async-storage/async-storage', () =>
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  require('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);
jest.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => ({ top: 20, bottom: 34, left: 0, right: 0 }),
}));
jest.mock('../../../context/ThemeContext', () => {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const { THEME_REGISTRY } = require('../../../themes');
  return { useTheme: () => ({ theme: THEME_REGISTRY[0] }) };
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

it('starts with the bars, and a tap on the lit bar moves on', async () => {
  expect(texts()).toEqual([]);
  await show(offer());
  expect(texts()).toContain(TOUR_COPY.bar.title);
  expect(TOUR_COPY.bar.body).toContain('Tap a bar');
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

it('leaving Ready puts it away without marking it as seen', async () => {
  await show(offer());
  act(() => withdraw());
  expect(texts()).toEqual([]);
  expect(await AsyncStorage.getItem(READY_TOUR_KEY)).toBeNull();
  await show(offer());
  expect(texts()).toContain(TOUR_COPY.bar.title);
});

it('still explains a control it could not find', async () => {
  await show(offer({ measure: async () => null }));
  expect(texts()).toContain(TOUR_COPY.bar.title);
});
