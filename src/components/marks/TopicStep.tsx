import React, { useMemo, useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';

import { useTheme } from '../../context/ThemeContext';
import { LOG_COPY as COPY } from '../../constants/marksCopy';
import {
  draftTopicIds,
  droppedMarks,
  rowOf,
  setTopicReason,
  splitLost,
  stepTopic,
  toggleTopic,
  untaggedMarks,
  type LogContext,
  type LogDraft,
} from './logDraft';
import { logTourTarget } from '../../navigation/readyTour';
import LostLines from './LostLines';
import ReasonChips from './ReasonChips';
import TopicChips, { labelsFor } from './TopicChips';
import { Button, MText } from './ui';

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
 * Where the marks went, on papers whose questions we haven't labelled. Topics on top; the picked ones
 * sit right above Save, one line each, with the reasons of the last one tapped.
 */
export default function TopicStep({ ctx, draft, onChange, saveLabel, onSave, error, tour }: Props) {
  const { theme } = useTheme();
  const [chosen, setChosen] = useState<string | null>(null);
  const row = rowOf(ctx, draft);
  const label = useMemo(() => labelsFor(ctx, row), [ctx, row]);
  const only = useMemo(() => draftTopicIds(ctx, draft), [ctx, draft]);
  const dropped = droppedMarks(draft);
  const split = splitLost(draft);
  const untagged = untaggedMarks(draft);
  const { tags } = draft;
  const share = tags.length > 1 || !!draft.manual;
  const active = tags.find((t) => t.topicId === chosen) ?? tags[tags.length - 1];

  return (
    <>
      <ScrollView style={styles.topics} keyboardShouldPersistTaps="handled">
        {dropped > 0 && (
          <MText bold style={styles.question}>
            {COPY.whatTopic}
          </MText>
        )}
        <MText tone="secondary" style={styles.sub}>
          {dropped > 0 ? COPY.topicsSub : COPY.topicsSubFull}
        </MText>
        <TopicChips
          ctx={ctx}
          row={row}
          only={only}
          selected={tags.map((t) => t.topicId)}
          onToggle={(id) => {
            setChosen(id);
            onChange((d) => toggleTopic(d, id));
          }}
        />
      </ScrollView>

      {dropped > 0 && active && (
        <ScrollView
          style={[styles.picked, { borderTopColor: theme.colors.cardBorder }]}
          keyboardShouldPersistTaps="handled"
        >
          <View ref={tour ? logTourTarget.logTopics : undefined} collapsable={false}>
            <LostLines
              lines={tags.map((t) => ({
                key: t.topicId,
                name: label(t.topicId),
                reason: t.reason,
                lost: split[t.topicId],
                canAdd: untagged > 0,
              }))}
              active={active.topicId}
              onActive={setChosen}
              onStep={share ? (id, by) => onChange((d) => stepTopic(d, id, by)) : undefined}
            />
            {untagged > 0 && (
              <MText tone="secondary" style={styles.sub}>
                {COPY.untagged(untagged)}
              </MText>
            )}
            <ReasonChips
              value={active.reason}
              of={tags.length > 1 ? label(active.topicId) : undefined}
              onPick={(r) => onChange((d) => setTopicReason(d, active.topicId, r))}
            />
          </View>
        </ScrollView>
      )}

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
  topics: { flexGrow: 1, flexShrink: 1, flexBasis: 0 },
  question: { fontSize: 17, marginTop: 2 },
  sub: { fontSize: 14, lineHeight: 19, marginVertical: 4 },
  picked: {
    flexGrow: 0,
    flexShrink: 1,
    maxHeight: '58%',
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  save: { marginTop: 8 },
});
