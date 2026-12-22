import React, { useMemo, useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';

import { LOG_COPY as COPY } from '../../constants/marksCopy';
import { logTourTarget } from '../../navigation/readyTour';
import { uuid } from '../../utils/id';
import {
  draftQuestionMarks,
  draftTopicIds,
  lostRows,
  pickedQuestions,
  rowOf,
  setRow,
  stepRow,
  toggleRow,
  unplacedMarks,
  type LogContext,
  type LogDraft,
} from './logDraft';
import LostLines from './LostLines';
import QuestionCells from './QuestionCells';
import ReasonChips from './ReasonChips';
import { labelsFor } from './TopicChips';
import { Button, Chip, MText } from './ui';

type Props = {
  ctx: LogContext;
  draft: LogDraft;
  onChange: (change: (d: LogDraft) => LogDraft) => void;
  saveLabel: string;
  onSave: () => void;
  error: string | null;
  /** The tour's example sheet. */
  tour?: boolean;
};

/**
 * "Which questions did you drop marks on?" We know what each question is on, so the topics follow by
 * themselves and every question comes back on its own redo card.
 */
export default function QuestionStep({
  ctx,
  draft,
  onChange,
  saveLabel,
  onSave,
  error,
  tour,
}: Props) {
  const [chosen, setChosen] = useState<string | null>(null);
  const label = useMemo(() => labelsFor(ctx, rowOf(ctx, draft)), [ctx, draft]);
  const worth = draftQuestionMarks(draft) ?? [];
  const rows = lostRows(draft);
  const left = unplacedMarks(draft);
  const active = rows.find((r) => r.id === chosen) ?? rows[rows.length - 1];
  const topicsOf = (q: string) => draftTopicIds(ctx, draft, Number(q)) ?? [];
  const parts = active ? topicsOf(active.q) : [];
  const share = rows.length > 1 || !!draft.rowsSet || left > 0;

  return (
    <>
      <ScrollView style={styles.body}>
        <MText bold style={styles.question}>
          {COPY.whichDropped}
        </MText>
        <MText tone="secondary" style={styles.sub} accessibilityLiveRegion="polite">
          {rows.length > 0 && left > 0 ? COPY.toPlace(left) : COPY.whichDroppedSub}
        </MText>
        <QuestionCells
          role="checkbox"
          cells={(pickedQuestions(draft) ?? []).map((n) => {
            const row = rows.find((r) => Number(r.q) === n);
            return {
              q: String(n),
              sub: row ? COPY.lostOn(row.lost) : COPY.questionWorth(worth[n - 1]),
              on: !!row,
              a11yLabel: COPY.questionPickA11y(n, worth[n - 1]),
            };
          })}
          onPress={(q) => {
            const id = uuid();
            setChosen(id);
            onChange((d) => toggleRow(ctx, d, Number(q), id));
          }}
        />
        {active && (
          <View ref={tour ? logTourTarget.logTopics : undefined} collapsable={false}>
            <View style={styles.lines}>
              <LostLines
                lines={rows.map((r) => ({
                  key: r.id,
                  name: COPY.question(r.q),
                  on: (r.topicId ? [r.topicId] : topicsOf(r.q)).map(label).join(', '),
                  reason: r.reason,
                  lost: r.lost,
                  canAdd: left > 0 && r.lost < (r.outOf ?? 0),
                }))}
                active={active.id}
                onActive={setChosen}
                onStep={share ? (id, by) => onChange((d) => stepRow(d, id, by)) : undefined}
              />
            </View>
            {parts.length > 1 && (
              <>
                <MText bold style={styles.part}>
                  {COPY.whichTopic(active.q)}
                </MText>
                <View style={styles.parts}>
                  {parts.map((id) => (
                    <Chip
                      key={id}
                      label={label(id)}
                      selected={active.topicId === id}
                      onPress={() => onChange((d) => setRow(d, active.id, { topicId: id }))}
                    />
                  ))}
                </View>
              </>
            )}
            <ReasonChips
              value={active.reason}
              of={rows.length > 1 ? COPY.question(active.q) : undefined}
              onPick={(reason) => onChange((d) => setRow(d, active.id, { reason }))}
            />
          </View>
        )}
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
  body: { flexGrow: 1, flexShrink: 1, flexBasis: 0 },
  question: { fontSize: 17, lineHeight: 22, marginTop: 2 },
  sub: { fontSize: 14, lineHeight: 19, marginTop: 2, marginBottom: 8 },
  lines: { marginTop: 8 },
  part: { fontSize: 15, marginTop: 6 },
  parts: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, paddingVertical: 6 },
  save: { marginTop: 8 },
});
