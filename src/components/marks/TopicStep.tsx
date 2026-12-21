import React, { useMemo, useRef } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';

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
import ReasonChips from './ReasonChips';
import TopicChips, { labelsFor } from './TopicChips';
import { Button, FIXED_SCALE, MText } from './ui';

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
 * Where the marks went. Topics on top; the picked ones sit right above Save, so topic, reason and
 * Save are all in thumb reach.
 */
export default function TopicStep({ ctx, draft, onChange, saveLabel, onSave, error, tour }: Props) {
  const { theme } = useTheme();
  const picked = useRef<ScrollView>(null);
  const row = rowOf(ctx, draft);
  const label = useMemo(() => labelsFor(ctx, row), [ctx, row]);
  const only = useMemo(() => draftTopicIds(ctx, draft), [ctx, draft]);
  const dropped = droppedMarks(draft);
  const split = splitLost(draft);
  const untagged = untaggedMarks(draft);
  const showSteppers = dropped > 0 && (draft.tags.length > 1 || !!draft.manual);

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
          selected={draft.tags.map((t) => t.topicId)}
          onToggle={(id) => onChange((d) => toggleTopic(d, id))}
        />
      </ScrollView>

      {dropped > 0 && draft.tags.length > 0 && (
        <ScrollView
          ref={picked}
          style={[styles.picked, { borderTopColor: theme.colors.cardBorder }]}
          keyboardShouldPersistTaps="handled"
          onContentSizeChange={() => picked.current?.scrollToEnd({ animated: false })}
        >
          {draft.tags.map((t) => {
            const name = label(t.topicId);
            return (
              <View
                key={t.topicId}
                ref={tour ? logTourTarget.logTopics : undefined}
                collapsable={false}
                style={styles.card}
              >
                <View style={styles.cardTop}>
                  <MText bold numberOfLines={1} style={styles.cardName}>
                    {name}
                  </MText>
                  {showSteppers && (
                    <Stepper
                      value={split[t.topicId]}
                      topic={name}
                      canAdd={untagged > 0}
                      onStep={(by) => onChange((d) => stepTopic(d, t.topicId, by))}
                    />
                  )}
                </View>
                <ReasonChips
                  value={t.reason}
                  topic={name}
                  onPick={(r) => onChange((d) => setTopicReason(d, t.topicId, r))}
                />
              </View>
            );
          })}
          {untagged > 0 && (
            <MText tone="secondary" style={styles.sub}>
              {COPY.untagged(untagged)}
            </MText>
          )}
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

function Stepper({
  value,
  topic,
  canAdd,
  onStep,
}: {
  value: number;
  topic: string;
  canAdd: boolean;
  onStep: (by: 1 | -1) => void;
}) {
  const { theme } = useTheme();
  const button = (by: 1 | -1, enabled: boolean) => (
    <Pressable
      onPress={() => onStep(by)}
      disabled={!enabled}
      hitSlop={4}
      accessibilityRole="button"
      accessibilityLabel={by > 0 ? COPY.lostMore(topic) : COPY.lostLess(topic)}
      accessibilityState={{ disabled: !enabled }}
      style={[
        styles.step,
        { borderColor: theme.colors.textSecondary, borderRadius: theme.radii.input },
        !enabled && styles.off,
      ]}
    >
      <MText bold maxFontSizeMultiplier={FIXED_SCALE} style={styles.stepText}>
        {by > 0 ? '+' : '−'}
      </MText>
    </Pressable>
  );
  return (
    <View style={styles.stepper}>
      <MText tone="secondary" maxFontSizeMultiplier={FIXED_SCALE} style={styles.lost}>
        {COPY.lost}
      </MText>
      {button(-1, value > 0)}
      <MText
        bold
        maxFontSizeMultiplier={FIXED_SCALE}
        accessibilityLabel={COPY.lostA11y(topic, value)}
        style={styles.lostValue}
      >
        {value}
      </MText>
      {button(1, canAdd)}
    </View>
  );
}

const styles = StyleSheet.create({
  topics: { flexGrow: 1, flexShrink: 1, flexBasis: 0 },
  question: { fontSize: 17, marginTop: 2 },
  sub: { fontSize: 14, lineHeight: 19, marginVertical: 4 },
  picked: {
    flexGrow: 0,
    flexShrink: 1,
    maxHeight: '50%',
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  card: { paddingTop: 8 },
  cardTop: { flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 30 },
  cardName: { flex: 1, fontSize: 15 },
  stepper: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  step: { width: 40, height: 40, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  stepText: { fontSize: 18 },
  off: { opacity: 0.35 },
  lost: { fontSize: 13 },
  lostValue: { fontSize: 16, minWidth: 22, textAlign: 'center' },
  save: { marginTop: 8 },
});
