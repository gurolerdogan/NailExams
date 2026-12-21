import React from 'react';
import { ScrollView, StyleSheet } from 'react-native';

import { REPEAT_COPY as COPY } from '../../constants/marksCopy';
import { RowCard } from '../ui/Screen';
import { repeatLine, type Repeat } from './repeat';
import { MText } from './ui';

const MAX_LOGS = 3;

type Props = {
  repeat: Repeat;
  onAgain: () => void;
  onSame: () => void;
  onRedo: () => void;
};

/** "You've logged these before": a second go, the same work, or only the ones they dropped. */
export default function RepeatStep({ repeat, onAgain, onSame, onRedo }: Props) {
  return (
    <ScrollView style={styles.body}>
      {repeat.logs.slice(0, MAX_LOGS).map((e) => (
        <MText key={e.id} tone="secondary" style={styles.line}>
          {repeatLine(e)}
        </MText>
      ))}
      <MText bold style={styles.ask}>
        {COPY.ask}
      </MText>
      <RowCard icon="refresh" title={COPY.again} body={COPY.againBody} onPress={onAgain} />
      <RowCard
        icon="create-outline"
        title={COPY.same}
        body={'replace' in repeat.same ? COPY.sameReplace : COPY.sameOpen}
        onPress={onSame}
      />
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
  body: { flexGrow: 0, flexShrink: 1, marginTop: 6 },
  line: { fontSize: 15, lineHeight: 21 },
  ask: { fontSize: 17, marginTop: 12, marginBottom: 10 },
});
