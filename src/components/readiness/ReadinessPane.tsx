import React, { useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { TILE_PALETTE } from '../../constants/palette';
import { READY_COPY as COPY } from '../../constants/readinessCopy';
import { boardShort, subjectDisplayName } from '../../utils/subjectDisplay';
import type { PaperReadiness } from '../../utils/readiness';
import type { Subject } from '../../types/models';
import type { Theme } from '../../themes';

const BAR_HEIGHT = 76;
const BAR_WIDTH = 28;

type Props = {
  subject: Subject;
  paletteIdx: number;
  rows: PaperReadiness[];
  anyCheckedIn: boolean;
  theme: Theme;
  onPressBar: (row: PaperReadiness) => void;
  onPressHeader: () => void;
  /** "board?" caption tapped (subject added with "Not sure yet"): opens Edit subjects. */
  onPressBoard?: () => void;
};

/**
 * One subject pane on Ready (copy + SE layout: org/specs/2.0-readiness-copy.md).
 * - Mapped subjects: one vertical bar per paper; "%" above, two lines below ("P1" / "23d").
 * - Single-paper (fallback) subjects render compact: one horizontal bar, to keep GCSE scroll short.
 * - A paper with nothing checked in is "not started": grey track and a muted 0%, never a red bar.
 * - Hidden papers sit behind "n hidden · Show"; if every paper is hidden: "All papers hidden · Show".
 */
export default function ReadinessPane({
  subject,
  paletteIdx,
  rows,
  anyCheckedIn,
  theme,
  onPressBar,
  onPressHeader,
  onPressBoard,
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

  const notStarted = (r: PaperReadiness) => r.checkedIn === 0;
  const pctColor = (r: PaperReadiness) => (notStarted(r) ? theme.colors.textMuted : palette.text);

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
      {!anyCheckedIn && !allHidden && (
        <Text style={[styles.footer, { color: palette.text }]}>{COPY.checkInToStart}</Text>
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
            style={[styles.hRow, r.hidden && { opacity: 0.35 }]}
            onPress={() => onPressBar(r)}
            accessibilityRole="button"
            accessibilityLabel={COPY.barA11y(name, r.paper.name, r.percent, r.daysUntil)}
          >
            <View
              style={[styles.hTrack, notStarted(r) && { backgroundColor: theme.colors.divider }]}
            >
              {!notStarted(r) && (
                <View
                  style={[
                    styles.hFill,
                    { width: `${Math.max(r.percent, 3)}%`, backgroundColor: r.color },
                  ]}
                />
              )}
            </View>
            <Text style={[styles.hPct, { color: pctColor(r) }]}>{r.percent}%</Text>
            <Text style={[styles.hWhen, { color: palette.text }]}>{COPY.barWhen(r.daysUntil)}</Text>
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
          {shown.map((r) => (
            <Pressable
              key={r.paper.id}
              style={[styles.barCol, r.hidden && { opacity: 0.35 }]}
              onPress={() => onPressBar(r)}
              accessibilityRole="button"
              accessibilityLabel={COPY.barA11y(name, r.paper.name, r.percent, r.daysUntil)}
            >
              <Text style={[styles.pct, { color: pctColor(r) }]}>{r.percent}%</Text>
              <View
                style={[styles.track, notStarted(r) && { backgroundColor: theme.colors.divider }]}
              >
                {!notStarted(r) && (
                  <View
                    style={[
                      styles.fill,
                      { height: `${Math.max(r.percent, 4)}%`, backgroundColor: r.color },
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
                {r.paper.short}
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
    pct: { fontSize: 13, fontWeight: '700', marginBottom: 4 },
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
    hWhen: { fontSize: 12, opacity: 0.75, minWidth: 48, textAlign: 'right' },

    footer: { fontSize: 12, marginTop: 10, opacity: 0.8 },
  });
}
