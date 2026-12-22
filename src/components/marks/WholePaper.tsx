import React, { useMemo } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';

import { useTheme } from '../../context/ThemeContext';
import { LOG_COPY as COPY, REASON_LABEL } from '../../constants/marksCopy';
import type { LostQuestion } from '../../types/marks';
import {
  draftQuestionMarks,
  droppedMarks,
  questionPills,
  rowOf,
  sameQuestion,
  sortRows,
  type LogContext,
  type LogDraft,
} from './logDraft';
import QuestionCells from './QuestionCells';
import { labelsFor } from './TopicChips';
import { Button, MText } from './ui';

type Props = {
  ctx: LogContext;
  draft: LogDraft;
  /** "Maths · P1 · Oct 2025" */
  title: string;
  /** Back to the total. */
  onEdit: () => void;
  onQuestion: (question: LostQuestion | { q: string }) => void;
  error: string | null;
  saveLabel: string;
  onSave: () => void;
};

/** Whole paper, after the total: only the questions with dropped marks. All of it is optional. */
export default function WholePaper({
  ctx,
  draft,
  title,
  onEdit,
  onQuestion,
  error,
  saveLabel,
  onSave,
}: Props) {
  const { theme } = useTheme();
  const row = rowOf(ctx, draft);
  const label = useMemo(() => labelsFor(ctx, row), [ctx, row]);
  const dropped = droppedMarks(draft);
  const worth = draftQuestionMarks(draft);
  const placed = draft.rows.reduce((n, r) => n + r.lost, 0);
  const score = `${draft.got}/${draft.outOf}`;
  const rowFor = (q: string) => draft.rows.find((r) => sameQuestion(r.q, q));

  return (
    <>
      <ScrollView style={styles.body}>
        <Pressable
          onPress={onEdit}
          accessibilityRole="button"
          accessibilityLabel={COPY.editTotalA11y(`${title}, ${score}`)}
          style={[
            styles.total,
            { backgroundColor: theme.colors.inputBg, borderRadius: theme.radii.input },
          ]}
        >
          <MText style={styles.paper}>{title}</MText>
          <MText bold style={styles.score}>
            {score}
          </MText>
          <MText bold style={[styles.edit, { color: theme.colors.accent }]}>
            {COPY.edit}
          </MText>
        </Pressable>
        <MText bold style={styles.title}>
          {COPY.whichDropped}
        </MText>
        <MText tone="secondary" style={styles.sub} accessibilityLiveRegion="polite">
          {draft.rows.length === 0
            ? COPY.whichDroppedSub
            : placed > dropped
              ? COPY.placedOver(placed, dropped)
              : placed === dropped
                ? COPY.allPlaced(dropped)
                : COPY.toPlace(dropped - placed)}
        </MText>
        <QuestionCells
          role="button"
          cells={questionPills(row, draft.rows, worth).map((q) => {
            const has = rowFor(q);
            const size = worth?.[Number(q) - 1];
            return {
              q,
              sub: has ? COPY.lostOn(has.lost) : size ? COPY.questionWorth(size) : undefined,
              on: !!has,
              a11yLabel: COPY.questionA11y(q, !!has),
            };
          })}
          onPress={(q) => onQuestion(rowFor(q) ?? { q })}
          // We have every question of this paper: nothing to add.
          onOther={worth ? undefined : () => onQuestion({ q: '' })}
        />
        <View style={styles.rows}>
          {sortRows(draft.rows).map((r) => (
            <Pressable
              key={r.id}
              onPress={() => onQuestion(r)}
              accessibilityRole="button"
              style={[styles.row, { borderTopColor: theme.colors.cardBorder }]}
            >
              <MText style={styles.rowText}>
                {COPY.row(
                  r.q,
                  r.lost,
                  r.outOf,
                  r.topicId ? label(r.topicId) : undefined,
                  r.reason ? REASON_LABEL[r.reason] : undefined,
                )}
              </MText>
              <MText tone="secondary">›</MText>
            </Pressable>
          ))}
        </View>
      </ScrollView>

      {error && (
        <MText tone="error" accessibilityRole="alert" style={styles.sub}>
          {error}
        </MText>
      )}
      <Button label={saveLabel} onPress={onSave} style={styles.save} />
    </>
  );
}

const styles = StyleSheet.create({
  body: { flex: 1 },
  total: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: 50,
    paddingHorizontal: 14,
    paddingVertical: 6,
    gap: 10,
  },
  paper: { flex: 1 },
  score: { fontSize: 18 },
  edit: { fontSize: 14 },
  title: { fontSize: 17, lineHeight: 22, marginTop: 14 },
  sub: { fontSize: 14, lineHeight: 19, marginTop: 2, marginBottom: 8 },
  rows: { marginTop: 10 },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: 48,
    paddingVertical: 8,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  rowText: { flex: 1, paddingRight: 8, fontSize: 14 },
  save: { marginTop: 8 },
});
