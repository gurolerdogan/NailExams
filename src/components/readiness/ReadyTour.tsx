import React, { useCallback, useEffect, useState } from 'react';
import {
  AccessibilityInfo,
  Pressable,
  ScrollView,
  StyleSheet,
  useWindowDimensions,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Text } from '../ui/Text';
import { useTheme } from '../../context/ThemeContext';
import { TOUR_COPY as COPY } from '../../constants/readinessCopy';
import { PLUS_LIFT, PLUS_SIZE, TAB_BAR_HEIGHT } from '../../navigation/tabBarMetrics';
import {
  endReplay,
  isLogTourStep,
  measureLogTarget,
  onReadyTourChanged,
  READY_TOUR_KEY,
  readyTourState,
  setLogTour,
  type TourOffer,
  type TourRect,
} from '../../navigation/readyTour';

const DIM = 'rgba(0,0,0,0.72)';
const PAD = 6;
const GAP = 14;
/** Clear space between the card and the edge of the screen. */
const EDGE = 12;
const CLOSE_SIZE = 44;

/**
 * Ready's one-time tour: dims the screen, leaves one control lit and says what it does. In the middle
 * it walks through an example Log marks sheet. Mounted once over the tabs, after the walkthrough. Shows itself when Ready offers it (navigation/readyTour.ts).
 */
export default function ReadyTour() {
  const [seen, setSeen] = useState<boolean | null>(null);
  const [state, setState] = useState(readyTourState);

  useEffect(() => {
    let live = true;
    AsyncStorage.getItem(READY_TOUR_KEY)
      .then((v) => live && setSeen(v === 'true'))
      .catch(() => live && setSeen(true));
    const sync = () => setState(readyTourState());
    sync();
    const off = onReadyTourChanged(sync);
    return () => {
      live = false;
      off();
    };
  }, []);

  const { offer, replay, sheetOpen } = state;
  const done = useCallback(() => {
    endReplay();
    setSeen(true);
    setState(readyTourState());
    void AsyncStorage.setItem(READY_TOUR_KEY, 'true').catch(() => {});
    offer?.onDone();
  }, [offer]);

  if (!offer || seen === null || sheetOpen || (seen && !replay)) return null;
  return <Tour offer={offer} onDone={done} />;
}

/** The tab bar draws itself at a known place (navigation/tabBarMetrics.ts). `floor` = its bottom. */
function inTabBar(step: 'tabs' | 'log', W: number, floor: number): TourRect {
  return step === 'tabs'
    ? { x: PAD, y: floor - TAB_BAR_HEIGHT, width: W - 2 * PAD, height: TAB_BAR_HEIGHT }
    : {
        x: (W - PLUS_SIZE) / 2,
        y: floor - TAB_BAR_HEIGHT - PLUS_LIFT,
        width: PLUS_SIZE,
        height: PLUS_SIZE,
      };
}

function Tour({ offer, onDone }: { offer: TourOffer; onDone: () => void }) {
  const { theme } = useTheme();
  const insets = useSafeAreaInsets();
  const { width: W, height: H } = useWindowDimensions();
  const [index, setIndex] = useState(0);
  /** undefined while measuring; null when there is nothing to light up (the text still helps). */
  const [found, setFound] = useState<{ step: string; rect: TourRect | null } | undefined>();

  const [cardHeight, setCardHeight] = useState(0);

  // Ready can reload under the tour and lose a step (Next up done): stay inside the list.
  const at = Math.min(index, offer.steps.length - 1);
  const step = offer.steps[at];
  const last = at === offer.steps.length - 1;

  // The example Log marks sheet opens for its steps and goes away after them.
  useEffect(() => setLogTour(isLogTourStep(step) ? step : null), [step]);
  useEffect(() => () => setLogTour(null), []);

  useEffect(() => {
    let live = true;
    void (
      isLogTourStep(step)
        ? measureLogTarget(step)
        : step === 'tabs' || step === 'log'
          ? Promise.resolve(inTabBar(step, W, H - insets.bottom))
          : offer.measure(step).catch(() => null)
    ).then((rect) => {
      if (!live) return;
      setFound({ step, rect });
      AccessibilityInfo.announceForAccessibility(`${COPY[step].title}. ${COPY[step].body}`);
    });
    return () => {
      live = false;
    };
  }, [offer, step, H, W, insets.bottom]);

  if (!found) return null;
  const c = theme.colors;
  const closeTop = insets.top + 6;
  // Always there, also between steps and whatever was measured: the way out never depends on the card.
  const close = (
    <Pressable
      onPress={onDone}
      hitSlop={8}
      accessibilityRole="button"
      accessibilityLabel={COPY.close}
      style={[styles.close, { top: closeTop, backgroundColor: c.sheetBg }]}
    >
      <Ionicons name="close" size={24} color={c.textPrimary} />
    </Pressable>
  );
  // Between two steps the next target is still moving: keep the screen dim, show no words yet.
  if (found.step !== step) {
    return (
      <View style={[StyleSheet.absoluteFill, styles.wait]} testID="ready-tour">
        {close}
      </View>
    );
  }
  // A target off the screen can't be lit: just the words then.
  const rect =
    found.rect && found.rect.y < H && found.rect.y + found.rect.height > 0 ? found.rect : null;

  const hole = rect && {
    left: Math.max(0, rect.x - PAD),
    top: Math.max(0, rect.y - PAD),
    right: Math.min(W, rect.x + rect.width + PAD),
    bottom: Math.min(H, rect.y + rect.height + PAD),
  };
  // The words go on the side with more room, but never off the screen or under the ✕: if there is
  // too little room they cover part of the lit control instead.
  const minTop = closeTop + CLOSE_SIZE + EDGE;
  const minBottom = insets.bottom + EDGE;
  const room = H - minTop - minBottom;
  const tall = Math.min(cardHeight, room);
  const below = !hole || hole.top + hole.bottom < H;
  const place = below
    ? { top: Math.max(minTop, Math.min(hole ? hole.bottom + GAP : H * 0.35, H - minBottom - tall)) }
    : { bottom: Math.max(minBottom, Math.min(H - hole.top + GAP, H - minTop - tall)) };
  const advance = () => (last ? onDone() : setIndex(at + 1));

  return (
    <View
      style={StyleSheet.absoluteFill}
      accessibilityViewIsModal
      onAccessibilityEscape={onDone}
      testID="ready-tour"
    >
      {hole ? (
        <>
          <View style={[styles.dim, { top: 0, left: 0, right: 0, height: hole.top }]} />
          <View style={[styles.dim, { top: hole.bottom, left: 0, right: 0, bottom: 0 }]} />
          <View
            style={[
              styles.dim,
              { top: hole.top, left: 0, width: hole.left, height: hole.bottom - hole.top },
            ]}
          />
          <View
            style={[
              styles.dim,
              { top: hole.top, left: hole.right, right: 0, height: hole.bottom - hole.top },
            ]}
          />
          {/* Tapping the lit control is the natural thing to do: it moves the tour on. */}
          <Pressable
            onPress={advance}
            accessible={false}
            testID="ready-tour-target"
            style={[
              styles.ring,
              {
                top: hole.top,
                left: hole.left,
                width: hole.right - hole.left,
                height: hole.bottom - hole.top,
              },
            ]}
          />
        </>
      ) : (
        <View style={[styles.dim, StyleSheet.absoluteFill]} />
      )}

      <View
        style={[styles.card, { backgroundColor: c.sheetBg, maxHeight: room }, place]}
        onLayout={(e) => setCardHeight(e.nativeEvent.layout.height)}
        testID="ready-tour-card"
      >
        {/* Scrolls only when very large text makes it taller than the screen; the buttons stay. */}
        <ScrollView style={styles.words} alwaysBounceVertical={false}>
          <Text
            style={[styles.title, { color: c.textPrimary, fontFamily: theme.fonts.heading }]}
            accessibilityRole="header"
          >
            {COPY[step].title}
          </Text>
          <Text style={[styles.body, { color: c.textPrimary, fontFamily: theme.fonts.body }]}>
            {COPY[step].body}
          </Text>
        </ScrollView>
        <View style={styles.actions}>
          <Text style={[styles.count, { color: c.textSecondary }]}>
            {COPY.count(at + 1, offer.steps.length)}
          </Text>
          {!last && (
            <Pressable onPress={onDone} hitSlop={10} accessibilityRole="button" style={styles.skip}>
              <Text style={[styles.skipText, { color: c.textSecondary }]}>{COPY.skip}</Text>
            </Pressable>
          )}
          <Pressable
            onPress={advance}
            accessibilityRole="button"
            accessibilityLabel={last ? COPY.done : COPY.nextStep}
            style={[
              styles.next,
              { backgroundColor: c.buttonPrimaryBg, borderRadius: theme.radii.button },
            ]}
          >
            <Text style={[styles.nextText, { color: c.buttonPrimaryText }]}>
              {last ? COPY.done : COPY.nextStep}
            </Text>
          </Pressable>
        </View>
      </View>
      {close}
    </View>
  );
}

const styles = StyleSheet.create({
  dim: { position: 'absolute', backgroundColor: DIM },
  wait: { backgroundColor: DIM },
  ring: { position: 'absolute', borderWidth: 3, borderColor: '#FFFFFF', borderRadius: 24 },
  card: { position: 'absolute', left: 20, right: 20, borderRadius: 24, padding: 20 },
  words: { flexGrow: 0, flexShrink: 1 },
  close: {
    position: 'absolute',
    right: 16,
    width: CLOSE_SIZE,
    height: CLOSE_SIZE,
    borderRadius: CLOSE_SIZE / 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: { fontSize: 18, fontWeight: '700' },
  body: { fontSize: 15, lineHeight: 21, marginTop: 6 },
  actions: { flexDirection: 'row', alignItems: 'center', marginTop: 14, gap: 14 },
  count: { flex: 1, fontSize: 13 },
  skip: { minHeight: 44, justifyContent: 'center' },
  skipText: { fontSize: 15, fontWeight: '600' },
  next: { minHeight: 44, paddingHorizontal: 22, justifyContent: 'center' },
  nextText: { fontSize: 15, fontWeight: '700' },
});
