import React, { useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { TILE_PALETTE } from '../../constants/palette';
import { READY_COPY as COPY } from '../../constants/readinessCopy';
import { paperShortLabel } from '../../data/paperMap';
import { boardShort, subjectDisplayName } from '../../utils/subjectDisplay';
import type { PaperMarks } from '../../utils/marksReadiness';
import type { Subject } from '../../types/models';
import type { Theme } from '../../themes';

const BAR_HEIGHT = 76;
const BAR_WIDTH = 28;
const HATCH_GAP = 8;
/** Dynamic Type cap for the "%" / "N more" labels above and beside the bars. */
export const MAX_LABEL_SCALE = 1.3;

type Props = {
  subject: Subject;
  paletteIdx: number;
  rows: PaperMarks[];
  theme: Theme;
  onPressBar: (row: PaperMarks) => void;
  onPressHeader: () => void;
  /** "board?" caption tapped (subject added with "Not sure yet"): opens Edit subjects. */
  onPressBoard?: () => void;
  /** The bar whose % gets the one-time "62% = …" line (Ready shows it once, in one pane). */
  percentNoteFor?: PaperMarks | null;
  onPercentNoteDone?: () => void;
  /** Ready's tour points at this pane's first bar. */
  firstBarRef?: React.Ref<View>;
};

/** Grey diagonal stripes: there are marks, but too few for an honest %. */
function Hatch({ width, height }: { width: number; height: number }) {
  const spill = height; // the lines lean, so start and end well outside the bar
  return (
    <View style={hatch.wrap}>
      {Array.from({ length: Math.ceil((width + 2 * spill) / HATCH_GAP) }, (_, i) => (
        <View
          key={i}
          style={[
            hatch.line,
            { left: i * HATCH_GAP - spill, top: -height / 2, height: height * 2 },
          ]}
        />
      ))}
    </View>
  );
}

/**
 * One subject pane on Ready (org/specs/2.0-beta/ux.md §2.2, §5).
 * - Subjects with papers: one vertical bar per paper, "%" above, two lines below ("P1" / "23d").
 * - Whole-subject (fallback) subjects render compact: one horizontal bar, to keep GCSE scroll short.
 * - Three states: % with a coloured bar · marks still to go ("8 more") with a hatched grey bar ·
 *   "20 more" with an empty grey track. Never red for something the student hasn't tried.
 * - One line under the bars for the paper closest to a %: "8 more marks of P1 to see your %".
 * - A "›" by each bar: bars open Exam detail.
 * - Hidden papers sit behind "n hidden · Show"; if every paper is hidden: "All papers hidden · Show".
 */
export default function ReadinessPane({
  subject,
  paletteIdx,
  rows,
  theme,
  onPressBar,
  onPressHeader,
  onPressBoard,
  percentNoteFor,
  onPercentNoteDone,
  firstBarRef,
}: Props) {
  const palette = TILE_PALETTE[paletteIdx % TILE_PALETTE.length];
  const styles = useMemo(() => createStyles(theme), [theme]);
  const [showHidden, setShowHidden] = useState(false);

  const name = subjectDisplayName(subject.name);
  const board = boardShort(subject.name);
  const hiddenCount = rows.filter((r) => r.hidden).length;
  const allHidden = hiddenCount > 0 && hiddenCount === rows.length;
  const shown = showHidden ? rows : rows.filter((r) => !r.hidden);
  const compact = rows.length === 1;

  /** "P1", or the subject for a one-paper / whole-subject pane. */
  const labelOf = (r: PaperMarks) => (compact ? null : paperShortLabel(r.paper)) ?? name;
  const live = rows.filter((r) => !r.hidden);
  const closest = live
    .filter((r) => r.state !== 'shown')
    .reduce<PaperMarks | null>((b, r) => (!b || r.marksToShow < b.marksToShow ? r : b), null);
  const hint = !closest
    ? null
    : closest.state === 'early'
      ? COPY.moreToSee(closest.marksToShow, compact ? null : labelOf(closest))
      : COPY.logToSee(
          closest.marksToShow,
          labelOf(closest),
          !live.some((r) => r.state === 'shown'),
        );
  const note =
    percentNoteFor && percentNoteFor.state === 'shown' && percentNoteFor.percent != null
      ? COPY.percentNote(percentNoteFor.percent, labelOf(percentNoteFor))
      : null;
  const a11y = (r: PaperMarks) =>
    COPY.barA11y(name, r.paper.name, COPY.barStateA11y(r), r.daysUntil);

  const header = (
    <View style={styles.header}>
      <Pressable
        style={styles.headerMain}
        onPress={onPressHeader}
        accessibilityRole="button"
        accessibilityLabel={`${name} topics`}
      >
        <View style={styles.headerText}>
          <Text style={[styles.subjectName, { color: palette.text }]} numberOfLines={1}>
            {name}
          </Text>
          {board && !subject.boardUnconfirmed && (
            <Text style={[styles.board, { color: palette.text }]}>{board}</Text>
          )}
          {board && subject.boardUnconfirmed && (
            <Pressable
              onPress={onPressBoard}
              hitSlop={6}
              accessibilityRole="button"
              accessibilityLabel={COPY.boardUnconfirmedA11y(name, board)}
            >
              <Text style={[styles.board, styles.boardUnconfirmed, { color: palette.text }]}>
                {COPY.boardUnconfirmed(board)}
              </Text>
            </Pressable>
          )}
        </View>
        <Text style={[styles.topicsLink, { color: palette.text }]}>{COPY.topics}</Text>
      </Pressable>
    </View>
  );

  const footer = (
    <>
      {hiddenCount > 0 && (
        <Pressable
          onPress={() => setShowHidden((v) => !v)}
          hitSlop={6}
          accessibilityRole="button"
          accessibilityLabel={
            showHidden ? 'Hide papers you do not sit' : `Show ${hiddenCount} hidden papers`
          }
        >
          <Text style={[styles.footer, { color: palette.text }]}>
            {showHidden
              ? COPY.hiddenChipShowing
              : allHidden
                ? COPY.allHidden
                : COPY.hiddenChip(hiddenCount)}
          </Text>
        </Pressable>
      )}
      {hint && <Text style={[styles.footer, { color: palette.text }]}>{hint}</Text>}
      {note && (
        <View style={styles.note}>
          <Text style={[styles.noteText, { color: palette.text }]}>{note}</Text>
          <Pressable
            onPress={onPercentNoteDone}
            hitSlop={10}
            accessibilityRole="button"
            accessibilityLabel={COPY.percentNoteOkA11y}
          >
            <Text style={[styles.noteOk, { color: palette.text }]}>{COPY.percentNoteOk}</Text>
          </Pressable>
        </View>
      )}
    </>
  );

  if (compact) {
    const r = rows[0];
    const visible = !r.hidden || showHidden;
    return (
      <View style={[styles.pane, styles.paneCompact, { backgroundColor: palette.bg }]}>
        {header}
        {visible && (
          <Pressable
            ref={firstBarRef}
            style={[styles.hRow, r.hidden && { opacity: 0.35 }]}
            onPress={() => onPressBar(r)}
            accessibilityRole="button"
            accessibilityLabel={a11y(r)}
          >
            <View style={styles.hTrack}>
              {r.state === 'early' && <Hatch width={360} height={10} />}
              {r.state === 'shown' && (
                <View
                  style={[
                    styles.hFill,
                    { width: `${Math.max(r.percent ?? 0, 3)}%`, backgroundColor: r.color ?? '' },
                  ]}
                />
              )}
            </View>
            <Text
              style={[r.state === 'shown' ? styles.hPct : styles.hState, { color: palette.text }]}
              maxFontSizeMultiplier={MAX_LABEL_SCALE}
            >
              {r.state === 'shown' ? `${r.percent}%` : COPY.progress(r)}
            </Text>
            <Text style={[styles.hWhen, { color: palette.text }]}>{COPY.barWhen(r.daysUntil)}</Text>
            <Text style={[styles.chevron, { color: palette.text }]}>›</Text>
          </Pressable>
        )}
        {footer}
      </View>
    );
  }

  return (
    <View style={[styles.pane, { backgroundColor: palette.bg }]}>
      {header}
      {shown.length > 0 && (
        <View style={styles.bars}>
          {shown.map((r, i) => (
            <Pressable
              key={r.paper.id}
              ref={i === 0 ? firstBarRef : undefined}
              style={[styles.barCol, r.hidden && { opacity: 0.35 }]}
              onPress={() => onPressBar(r)}
              accessibilityRole="button"
              accessibilityLabel={a11y(r)}
            >
              {/* "20 more" may wrap to "20" over "more" (6 IAL units at 320 pt or large text):
                  never truncated, and capped at 1.3× so the two lines still fit the column. */}
              <Text
                style={[r.state === 'shown' ? styles.pct : styles.state, { color: palette.text }]}
                numberOfLines={r.state === 'shown' ? 1 : 2}
                adjustsFontSizeToFit
                minimumFontScale={0.85}
                maxFontSizeMultiplier={MAX_LABEL_SCALE}
              >
                {r.state === 'shown' ? `${r.percent}%` : COPY.progress(r)}
              </Text>
              <View style={styles.track}>
                {r.state === 'early' && <Hatch width={BAR_WIDTH} height={BAR_HEIGHT} />}
                {r.state === 'shown' && (
                  <View
                    style={[
                      styles.fill,
                      { height: `${Math.max(r.percent ?? 0, 4)}%`, backgroundColor: r.color ?? '' },
                    ]}
                  />
                )}
              </View>
              <Text
                style={[styles.label, { color: palette.text }]}
                numberOfLines={1}
                adjustsFontSizeToFit
                minimumFontScale={0.85}
              >
                {`${r.paper.short} ›`}
              </Text>
              <Text
                style={[styles.sub, { color: palette.text }]}
                numberOfLines={1}
                adjustsFontSizeToFit
                minimumFontScale={0.85}
              >
                {COPY.barWhen(r.daysUntil)}
              </Text>
            </Pressable>
          ))}
        </View>
      )}
      {footer}
    </View>
  );
}

const hatch = StyleSheet.create({
  wrap: { ...StyleSheet.absoluteFillObject, overflow: 'hidden' },
  line: {
    position: 'absolute',
    width: 2,
    backgroundColor: 'rgba(0,0,0,0.2)',
    transform: [{ rotate: '35deg' }],
  },
});

function createStyles(theme: Theme) {
  return StyleSheet.create({
    pane: { borderRadius: theme.radii.tile, padding: 14, marginBottom: 12 },
    paneCompact: { paddingVertical: 12 },
    header: { flexDirection: 'row', alignItems: 'center', marginBottom: 10, gap: 8 },
    headerMain: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 8, minWidth: 0 },
    headerText: { flex: 1, minWidth: 0 },
    subjectName: { fontSize: 15, fontWeight: '700', fontFamily: theme.fonts.body },
    board: { fontSize: 11, fontWeight: '600', opacity: 0.65, marginTop: 1 },
    boardUnconfirmed: { opacity: 0.9, textDecorationLine: 'underline' },
    topicsLink: { fontSize: 12, fontWeight: '600', opacity: 0.75, flexShrink: 0 },

    bars: { flexDirection: 'row', gap: 8, alignItems: 'flex-end' },
    barCol: { flex: 1, alignItems: 'center', minWidth: 0, maxWidth: 80 },
    pct: { fontSize: 13, lineHeight: 17, fontWeight: '700', marginBottom: 4 },
    state: {
      fontSize: 12,
      lineHeight: 15,
      fontWeight: '600',
      marginBottom: 4,
      opacity: 0.9,
      textAlign: 'center',
    },
    track: {
      width: BAR_WIDTH,
      height: BAR_HEIGHT,
      borderRadius: 6,
      backgroundColor: 'rgba(0,0,0,0.07)',
      justifyContent: 'flex-end',
      overflow: 'hidden',
    },
    fill: { width: '100%', borderRadius: 6 },
    label: { fontSize: 11, fontWeight: '700', marginTop: 5, opacity: 0.9 },
    sub: { fontSize: 11, opacity: 0.7, marginTop: 1 },

    hRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
    hTrack: {
      flex: 1,
      height: 10,
      borderRadius: 5,
      backgroundColor: 'rgba(0,0,0,0.07)',
      overflow: 'hidden',
    },
    hFill: { height: '100%', borderRadius: 5 },
    hPct: { fontSize: 13, fontWeight: '700', minWidth: 38, textAlign: 'right' },
    hState: { fontSize: 12, fontWeight: '600', opacity: 0.9, textAlign: 'right' },
    hWhen: { fontSize: 12, opacity: 0.75, minWidth: 48, textAlign: 'right' },

    chevron: { fontSize: 16, fontWeight: '600', opacity: 0.6, marginLeft: -2 },

    footer: { fontSize: 12, marginTop: 10, opacity: 0.9 },
    note: {
      marginTop: 10,
      paddingTop: 10,
      borderTopWidth: StyleSheet.hairlineWidth,
      borderTopColor: 'rgba(0,0,0,0.15)',
      gap: 6,
    },
    noteText: { fontSize: 13, lineHeight: 18 },
    noteOk: { fontSize: 13, fontWeight: '700', textDecorationLine: 'underline' },
  });
}
