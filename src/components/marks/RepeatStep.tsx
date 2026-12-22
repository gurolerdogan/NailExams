import React from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';

import { REPEAT_COPY as COPY } from '../../constants/marksCopy';
import { RowCard } from '../ui/Screen';
import type { LogDraft } from './logDraft';
import { repeatLine, type Repeat } from './repeat';
import { MText } from './ui';

const MAX_LOGS = 3;

type Props = {
  repeat: Repeat;
  /** The log being typed. */
  draft: Pick<LogDraft, 'got' | 'outOf'>;
  onAgain: () => void;
  onSame: () => void;
  onRedo: () => void;
};

/** "Did you do Q1–5 again?": a second go, a fix of the old log, or only the ones they dropped. */
export default function RepeatStep({ repeat, draft, onAgain, onSame, onRedo }: Props) {
  const [old] = repeat.logs;
  const [before, now] = [`${old.earned}/${old.available}`, `${draft.got}/${draft.outOf}`];
  const same =
    'open' in repeat.same
      ? COPY.sameOpen
      : repeat.logs.length === 1 && old.available === Number(draft.outOf) && before !== now
        ? COPY.sameScore(before, now)
        : COPY.sameReplace;
  return (
    <ScrollView style={styles.body}>
      {repeat.logs.slice(0, MAX_LOGS).map((e) => (
        <MText key={e.id} tone="secondary" style={styles.line}>
          {repeatLine(e)}
        </MText>
      ))}
      <View style={styles.gap} />
      <RowCard icon="refresh" title={COPY.again} body={COPY.againBody} onPress={onAgain} />
      <RowCard icon="create-outline" title={COPY.same} body={same} onPress={onSame} />
      {repeat.redo && (
        <RowCard
          icon="checkmark-circle-outline"
          title={COPY.redo}
          body={COPY.redoBody}
          onPress={onRedo}
        />
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  body: { flexGrow: 0, flexShrink: 1, marginTop: 4 },
  line: { fontSize: 15, lineHeight: 21 },
  gap: { height: 14 },
});
