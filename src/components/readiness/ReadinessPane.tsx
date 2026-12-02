import React, { useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { TILE_PALETTE } from '../../constants/palette';
import { READY_COPY } from '../../constants/readinessCopy';
import type { PaperReadiness } from '../../utils/readiness';
import type { Subject } from '../../types/models';
import type { Theme } from '../../themes';

const BAR_HEIGHT = 76;

type Props = {
  subject: Subject;
  paletteIdx: number;
  rows: PaperReadiness[];
  anyCheckedIn: boolean;
  theme: Theme;
  onPressBar: (row: PaperReadiness) => void;
  onPressHeader: () => void;
};

/**
 * One subject pane on Ready: header (subject + "Topics ›") and one vertical bar per exam paper:
 * % above, the bar, "P1 · 23d" below. Hidden papers are left out behind a "n hidden" chip that
 * shows them dimmed (so a student can reach Exam detail to un-hide).
 */
export default function ReadinessPane({
  subject, paletteIdx, rows, anyCheckedIn, theme, onPressBar, onPressHeader,
}: Props) {
  const palette = TILE_PALETTE[paletteIdx % TILE_PALETTE.length];
  const styles = useMemo(() => createStyles(theme), [theme]);
  const [showHidden, setShowHidden] = useState(false);

  const hiddenCount = rows.filter((r) => r.hidden).length;
  // If every paper is hidden, show them all (dimmed) rather than an empty pane.
  const allHidden = hiddenCount === rows.length;
  const shown = showHidden || allHidden ? rows : rows.filter((r) => !r.hidden);
  // Wider panes fit "P1 · 23d" on one line; many papers (IAL units) stack it.
  const stacked = shown.length > 4;

  return (
    <View style={[styles.pane, { backgroundColor: palette.bg }]}>
      <View style={styles.header}>
        <Pressable
          style={styles.headerMain}
          onPress={onPressHeader}
          accessibilityRole="button"
          accessibilityLabel={`${subject.name} topics`}
        >
          <Text style={[styles.subjectName, { color: palette.text }]} numberOfLines={1}>
            {subject.name}
          </Text>
          <Text style={[styles.topicsLink, { color: palette.text }]}>{READY_COPY.topics}</Text>
        </Pressable>
        {hiddenCount > 0 && !allHidden && (
          <Pressable
            onPress={() => setShowHidden((v) => !v)}
            style={styles.hiddenChip}
            hitSlop={6}
            accessibilityRole="button"
            accessibilityLabel={showHidden ? 'Hide papers you do not sit' : `Show ${hiddenCount} hidden papers`}
          >
            <Text style={[styles.hiddenChipText, { color: palette.text }]}>
              {showHidden ? READY_COPY.hiddenChipShowing : READY_COPY.hiddenChip(hiddenCount)}
            </Text>
          </Pressable>
        )}
      </View>

      <View style={styles.bars}>
        {shown.map((r) => {
          const when = r.daysUntil == null ? READY_COPY.noDate : READY_COPY.barDays(r.daysUntil);
          return (
            <Pressable
              key={r.paper.id}
              style={[styles.barCol, r.hidden && { opacity: 0.35 }]}
              onPress={() => onPressBar(r)}
              accessibilityRole="button"
              accessibilityLabel={`${r.paper.name}: ${r.percent}% ready, ${r.daysUntil == null ? 'no date' : when}`}
            >
              <Text style={[styles.pct, { color: palette.text }]}>{r.percent}%</Text>
              <View style={styles.track}>
                <View
                  style={[
                    styles.fill,
                    { height: `${Math.max(r.percent, r.percent > 0 ? 4 : 0)}%`, backgroundColor: r.color },
                  ]}
                />
              </View>
              {stacked ? (
                <>
                  <Text style={[styles.label, { color: palette.text }]} numberOfLines={1}>{r.paper.short}</Text>
                  <Text style={[styles.sub, { color: palette.text }]} numberOfLines={1}>{when}</Text>
                </>
              ) : (
                <Text style={[styles.label, { color: palette.text }]} numberOfLines={1}>
                  {r.paper.short} · {when}
                </Text>
              )}
            </Pressable>
          );
        })}
      </View>

      {!anyCheckedIn && (
        <Text style={[styles.emptyHint, { color: palette.text }]}>{READY_COPY.checkInToStart}</Text>
      )}
    </View>
  );
}

function createStyles(theme: Theme) {
  return StyleSheet.create({
    pane: { borderRadius: theme.radii.tile, padding: 14, marginBottom: 12 },
    header: { flexDirection: 'row', alignItems: 'center', marginBottom: 10, gap: 8 },
    headerMain: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 8, minWidth: 0 },
    subjectName: { flex: 1, fontSize: 15, fontWeight: '700', fontFamily: theme.fonts.body },
    topicsLink: { fontSize: 12, fontWeight: '600', opacity: 0.75 },
    hiddenChip: { paddingHorizontal: 8, paddingVertical: 3, borderRadius: 10, backgroundColor: 'rgba(0,0,0,0.06)' },
    hiddenChipText: { fontSize: 11, fontWeight: '600' },
    bars: { flexDirection: 'row', gap: 8, alignItems: 'flex-end' },
    barCol: { flex: 1, alignItems: 'center', minWidth: 0, maxWidth: 72 },
    pct: { fontSize: 13, fontWeight: '700', marginBottom: 4 },
    track: {
      width: '70%', maxWidth: 36, height: BAR_HEIGHT, borderRadius: 6,
      backgroundColor: 'rgba(0,0,0,0.07)', justifyContent: 'flex-end', overflow: 'hidden',
    },
    fill: { width: '100%', borderRadius: 6 },
    label: { fontSize: 11, fontWeight: '600', marginTop: 5, opacity: 0.85 },
    sub: { fontSize: 10, opacity: 0.7, marginTop: 1 },
    emptyHint: { fontSize: 12, marginTop: 10, opacity: 0.8 },
  });
}
