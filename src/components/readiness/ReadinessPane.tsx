import React, { useMemo, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { GoIcon, SectionHeader } from '../ui/Screen';
import StepBars from '../ui/StepBars';
import { Text } from '../ui/Text';
import { READY_COPY as COPY } from '../../constants/readinessCopy';
import { paperShortLabel } from '../../data/paperMap';
import { boardShort, subjectDisplayName } from '../../utils/subjectDisplay';
import type { PaperMarks } from '../../utils/marksReadiness';
import type { Subject } from '../../types/models';
import type { Theme } from '../../themes';

/** Dynamic Type cap for the "%" / "N more" labels above and beside the bars. */
export const MAX_LABEL_SCALE = 1.3;

type Props = {
  subject: Subject;
  rows: PaperMarks[];
  theme: Theme;
  onPressBar: (row: PaperMarks) => void;
  onPressHeader: () => void;
  /** "board?" caption tapped (subject added with "Not sure yet"): opens Edit subjects. */
  onPressBoard?: () => void;
  /** The bar whose % gets the one-time line (Ready shows it once, in one pane). */
  percentNoteFor?: PaperMarks | null;
  /** The student had a % before it was worked out this way. */
  percentChanged?: boolean;
  onPercentNoteDone?: () => void;
  /** Ready's tour points at this pane's first bar. */
  firstBarRef?: React.Ref<View>;
};

/**
 * One subject on Ready: its name with a Topics link, then one card per paper.
 * - A card: the paper with an arrow, the five bars, the % (or marks still to go, "8 more marks"), the days.
 * - Bars stay grey until there is an honest %. Never red for something the student hasn't tried.
 * - One-paper / whole-subject subjects get one wide card, to keep GCSE scroll short.
 * - One line under the cards for the paper closest to a %: "8 more marks of P1 to see your %".
 * - Hidden papers sit behind "n hidden · Show"; if every paper is hidden: "All papers hidden · Show".
 */
export default function ReadinessPane({
  subject,
  rows,
  theme,
  onPressBar,
  onPressHeader,
  onPressBoard,
  percentNoteFor,
  percentChanged,
  onPercentNoteDone,
  firstBarRef,
}: Props) {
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
      ? percentChanged
        ? COPY.percentNoteChanged(labelOf(percentNoteFor))
        : COPY.percentNote(percentNoteFor.percent, labelOf(percentNoteFor))
      : null;
  const a11y = (r: PaperMarks) =>
    COPY.barA11y(name, r.paper.name, COPY.barStateA11y(r), r.daysUntil);

  /** Two papers share the row, four make two rows of two, anything else goes three in a row. */
  const perRow = shown.length === 2 || shown.length === 4 ? 2 : 3;
  const basis = { flexBasis: perRow === 2 ? ('46%' as const) : ('30%' as const) };

  return (
    <View>
      <SectionHeader title={name}>
        <Pressable
          onPress={onPressHeader}
          hitSlop={10}
          accessibilityRole="button"
          accessibilityLabel={`${name} topics`}
        >
          <Text style={styles.topics}>{COPY.topics}</Text>
        </Pressable>
      </SectionHeader>
      {board && !subject.boardUnconfirmed && <Text style={styles.board}>{board}</Text>}
      {board && subject.boardUnconfirmed && (
        <Pressable
          onPress={onPressBoard}
          hitSlop={6}
          accessibilityRole="button"
          accessibilityLabel={COPY.boardUnconfirmedA11y(name, board)}
        >
          <Text style={[styles.board, styles.boardUnconfirmed]}>
            {COPY.boardUnconfirmed(board)}
          </Text>
        </Pressable>
      )}

      {compact && shown[0] && (
        <Pressable
          ref={firstBarRef}
          style={({ pressed }) => [
            styles.wide,
            shown[0].hidden && styles.hidden,
            pressed && styles.pressed,
          ]}
          onPress={() => onPressBar(shown[0])}
          accessibilityRole="button"
          accessibilityLabel={a11y(shown[0])}
        >
          <StepBars percent={percentOf(shown[0])} width={78} height={44} />
          <View style={styles.wideText}>
            <PaperState row={shown[0]} styles={styles} />
            <Text style={styles.when}>{COPY.barWhen(shown[0].daysUntil)}</Text>
          </View>
          <GoIcon />
        </Pressable>
      )}

      {!compact && shown.length > 0 && (
        <View style={styles.cards}>
          {shown.map((r, i) => (
            <Pressable
              key={r.paper.id}
              ref={i === 0 ? firstBarRef : undefined}
              style={({ pressed }) => [
                styles.card,
                basis,
                r.hidden && styles.hidden,
                pressed && styles.pressed,
              ]}
              onPress={() => onPressBar(r)}
              accessibilityRole="button"
              accessibilityLabel={a11y(r)}
            >
              <View style={styles.cardTop}>
                <Text
                  style={styles.label}
                  numberOfLines={1}
                  adjustsFontSizeToFit
                  minimumFontScale={0.8}
                  maxFontSizeMultiplier={MAX_LABEL_SCALE}
                >
                  {r.paper.short}
                </Text>
                <GoIcon size={16} />
              </View>
              <StepBars percent={percentOf(r)} width={74} height={42} />
              <PaperState row={r} styles={styles} />
              <Text
                style={styles.when}
                numberOfLines={1}
                adjustsFontSizeToFit
                minimumFontScale={0.85}
                maxFontSizeMultiplier={MAX_LABEL_SCALE}
              >
                {COPY.barWhen(r.daysUntil)}
              </Text>
            </Pressable>
          ))}
          {/* Keeps a last row of one or two cards the same width as the rows above. */}
          {Array.from({ length: (perRow - (shown.length % perRow)) % perRow }, (_, i) => (
            <View key={`gap${i}`} style={[styles.spacer, basis]} />
          ))}
        </View>
      )}

      {hiddenCount > 0 && (
        <Pressable
          onPress={() => setShowHidden((v) => !v)}
          hitSlop={6}
          accessibilityRole="button"
          accessibilityLabel={
            showHidden ? 'Hide papers you do not sit' : `Show ${hiddenCount} hidden papers`
          }
        >
          <Text style={styles.footer}>
            {showHidden
              ? COPY.hiddenChipShowing
              : allHidden
                ? COPY.allHidden
                : COPY.hiddenChip(hiddenCount)}
          </Text>
        </Pressable>
      )}
      {hint && <Text style={styles.footer}>{hint}</Text>}
      {note && (
        <View style={styles.note}>
          <Text style={styles.noteText}>{note}</Text>
          <Pressable
            onPress={onPercentNoteDone}
            hitSlop={10}
            accessibilityRole="button"
            accessibilityLabel={COPY.percentNoteOkA11y}
          >
            <Text style={styles.noteOk}>{COPY.percentNoteOk}</Text>
          </Pressable>
        </View>
      )}
    </View>
  );
}

const percentOf = (r: PaperMarks) => (r.state === 'shown' ? r.percent : null);

function PaperState({ row, styles }: { row: PaperMarks; styles: Styles }) {
  const shown = row.state === 'shown';
  return (
    <Text
      style={shown ? styles.pct : styles.state}
      numberOfLines={1}
      adjustsFontSizeToFit
      minimumFontScale={0.7}
      maxFontSizeMultiplier={MAX_LABEL_SCALE}
    >
      {shown ? `${row.percent}%` : COPY.heroMarks(row.marksToShow)}
    </Text>
  );
}

type Styles = ReturnType<typeof createStyles>;

function createStyles(theme: Theme) {
  const c = theme.colors;
  return StyleSheet.create({
    topics: { fontSize: 15, fontWeight: '600', color: c.accent },
    board: { fontSize: 13, color: c.textSecondary, marginTop: -8, marginBottom: 10, marginLeft: 2 },
    boardUnconfirmed: { textDecorationLine: 'underline' },

    cards: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
    card: {
      flexGrow: 1,
      flexShrink: 1,
      minWidth: 0,
      alignItems: 'center',
      backgroundColor: c.cardBg,
      borderRadius: theme.radii.card,
      paddingHorizontal: 6,
      paddingTop: 11,
      paddingBottom: 12,
    },
    spacer: { flexGrow: 1, flexShrink: 1, paddingHorizontal: 6 },
    hidden: { opacity: 0.45 },
    pressed: { opacity: 0.7 },
    cardTop: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      alignSelf: 'stretch',
      paddingLeft: 5,
      marginBottom: 6,
    },
    label: { flexShrink: 1, fontSize: 15, fontWeight: '700', color: c.textPrimary },
    pct: {
      fontSize: 19,
      lineHeight: 24,
      fontWeight: '800',
      letterSpacing: -0.4,
      color: c.textPrimary,
      marginTop: 8,
    },
    state: {
      fontSize: 14,
      lineHeight: 24,
      fontWeight: '700',
      color: c.textPrimary,
      marginTop: 8,
    },
    when: { fontSize: 13, lineHeight: 17, color: c.textSecondary },

    wide: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 16,
      backgroundColor: c.cardBg,
      borderRadius: theme.radii.card,
      paddingHorizontal: 16,
      paddingVertical: 12,
    },
    wideText: { flex: 1, marginTop: -8 },

    footer: {
      fontSize: 13,
      lineHeight: 18,
      color: c.textSecondary,
      marginTop: 10,
      marginHorizontal: 2,
    },
    note: {
      marginTop: 10,
      padding: 14,
      borderRadius: theme.radii.card,
      backgroundColor: '#EAF5EE',
      gap: 8,
    },
    noteText: { fontSize: 14, lineHeight: 20, color: c.textPrimary },
    noteOk: { fontSize: 14, fontWeight: '700', color: c.accent },
  });
}
