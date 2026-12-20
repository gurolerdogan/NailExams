import React, { useMemo } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';

import { useTheme } from '../../context/ThemeContext';
import { LOG_COPY as COPY, REASON_LABEL } from '../../constants/marksCopy';
import type { LostQuestion } from '../../types/marks';
import {
  draftError,
  draftQuestionMarks,
  droppedMarks,
  questionPills,
  rowOf,
  sameQuestion,
  sortRows,
  type LogContext,
  type LogDraft,
} from './logDraft';
import Keypad, { NumberField, type KeypadKey } from './Keypad';
import { labelsFor } from './TopicChips';
import { Button, Chip, FIXED_SCALE, MText } from './ui';

type Props = {
  ctx: LogContext;
  draft: LogDraft;
  /** The total being typed; null = keypad put away. */
  field: 'got' | 'outOf' | null;
  onField: (field: 'got' | 'outOf') => void;
  onKey: (key: KeypadKey) => void;
  onNextKey: () => void;
  onTimed: (timed: boolean | undefined) => void;
  onQuestion: (question: LostQuestion | { q: string }) => void;
  error: string | null;
  saveLabel: string;
  onSave: () => void;
  /** Puts the keypad away, so the questions come into sight. */
  onNext: () => void;
};

/** Total first (keypad up), then only the questions with dropped marks (keypad away). All of it after the total is optional. */
export default function WholePaper({
  ctx,
  draft,
  field,
  onField,
  onKey,
  onNextKey,
  onTimed,
  onQuestion,
  error,
  saveLabel,
  onSave,
  onNext,
}: Props) {
  const { theme } = useTheme();
  const c = theme.colors;
  const row = rowOf(ctx, draft);
  const label = useMemo(() => labelsFor(ctx, row), [ctx, row]);
  const valid = draftError(draft) === null;
  const dropped = droppedMarks(draft);
  const worth = draftQuestionMarks(draft);
  const placed = draft.rows.reduce((n, r) => n + r.lost, 0);

  return (
    <>
      <ScrollView style={styles.body} keyboardShouldPersistTaps="handled">
        <MText bold style={styles.title}>
          {COPY.total}
        </MText>
        <View style={styles.fields}>
          <NumberField
            value={draft.got}
            caption={COPY.got}
            a11yLabel={COPY.gotA11y(draft.got)}
            active={field === 'got'}
            onPress={() => onField('got')}
          />
          <NumberField
            value={draft.outOf}
            caption={COPY.outOfField}
            a11yLabel={COPY.outOfA11y(draft.outOf)}
            active={field === 'outOf'}
            onPress={() => onField('outOf')}
          />
        </View>

        <View style={styles.timed}>
          <MText style={styles.timedLabel}>{COPY.timed}</MText>
          {[true, false].map((v) => {
            const text = v ? COPY.timedYes : COPY.timedNo;
            return (
              <Chip
                key={text}
                label={text}
                a11yLabel={`${COPY.timed} ${text}`}
                selected={draft.timed === v}
                onPress={() => onTimed(draft.timed === v ? undefined : v)}
              />
            );
          })}
        </View>

        <MText bold style={styles.title}>
          {COPY.droppedOn(dropped)}
        </MText>
        <MText tone="secondary" style={styles.sub}>
          {COPY.droppedOnSub}
        </MText>
        <View style={styles.pills}>
          {questionPills(row, draft.rows, worth).map((q) => {
            const has = draft.rows.find((r) => sameQuestion(r.q, q));
            const size = worth?.[Number(q) - 1];
            const color = has ? c.buttonPrimaryText : c.inputText;
            return (
              <Pressable
                key={q}
                onPress={() => onQuestion(has ?? { q })}
                accessibilityRole="button"
                accessibilityState={{ selected: !!has }}
                accessibilityLabel={COPY.questionA11y(q, !!has)}
                style={({ pressed }) => [
                  styles.cell,
                  {
                    borderRadius: theme.radii.input,
                    backgroundColor: has ? c.buttonPrimaryBg : c.inputBg,
                  },
                  pressed && { opacity: 0.7 },
                ]}
              >
                <MText bold maxFontSizeMultiplier={FIXED_SCALE} style={[styles.q, { color }]}>
                  {COPY.question(q)}
                </MText>
                {(has || size) && (
                  <MText maxFontSizeMultiplier={FIXED_SCALE} style={[styles.worth, { color }]}>
                    {has ? COPY.lostOn(has.lost) : COPY.questionWorth(size!)}
                  </MText>
                )}
              </Pressable>
            );
          })}
          <Chip
            label={COPY.otherQuestion}
            a11yLabel={COPY.otherQuestionA11y}
            onPress={() => onQuestion({ q: '' })}
            style={[styles.cell, { borderRadius: theme.radii.input }]}
          />
        </View>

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
        {valid && draft.rows.length > 0 && (
          <MText tone="secondary" style={styles.note}>
            {placed > dropped ? COPY.placedOver(placed, dropped) : COPY.placed(placed, dropped)}
          </MText>
        )}
      </ScrollView>

      {error && (
        <MText tone="error" accessibilityRole="alert" style={styles.note}>
          {error}
        </MText>
      )}
      {field && <Keypad onKey={onKey} onNext={onNextKey} />}
      <View style={styles.buttons}>
        <Button
          kind={field && dropped > 0 ? 'outline' : 'primary'}
          label={saveLabel}
          onPress={onSave}
          dimmed={!valid}
          style={styles.half}
        />
        {field && dropped > 0 && <Button label={COPY.next} onPress={onNext} style={styles.half} />}
      </View>
    </>
  );
}

const styles = StyleSheet.create({
  body: { flex: 1 },
  title: { fontSize: 15, marginTop: 8 },
  fields: { flexDirection: 'row', gap: 8, marginTop: 6 },
  timed: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 8, marginTop: 10 },
  timedLabel: { marginRight: 4 },
  sub: { fontSize: 14, lineHeight: 19, marginTop: 2 },
  pills: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginVertical: 8 },
  cell: {
    width: '18.4%',
    minHeight: 50,
    paddingHorizontal: 2,
    paddingVertical: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  q: { fontSize: 16 },
  worth: { fontSize: 11, opacity: 0.85 },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: 48,
    paddingVertical: 8,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  rowText: { flex: 1, paddingRight: 8, fontSize: 14 },
  note: { fontSize: 13, marginVertical: 6 },
  buttons: { flexDirection: 'row', gap: 8, marginTop: 8 },
  half: { flex: 1 },
});
