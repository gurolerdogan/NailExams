import React, { useRef, useState } from 'react';
import { ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native';

import { TextInput } from '../ui/Text';
import { useTheme } from '../../context/ThemeContext';
import { LOG_COPY as COPY } from '../../constants/marksCopy';
import { MAX_AVAILABLE, MAX_Q_LEN } from '../../services/marks/marksService';
import type { LostQuestion, LostReason } from '../../types/marks';
import type { PaperMarks } from '../../utils/marksReadiness';
import { uuid } from '../../utils/id';
import Keypad, { applyKey, NumberField, type KeypadKey } from './Keypad';
import { cleanQuestion, sameQuestion, toNumber, type LogContext } from './logDraft';
import ReasonChips from './ReasonChips';
import TopicChips from './TopicChips';
import { Button, Chip, Header, MText } from './ui';

type Props = {
  ctx: LogContext;
  row: PaperMarks | null;
  /** Question to edit, or a label to start with; '' = ask for one ("6b"). */
  initial: LostQuestion | { q: string };
  /** Labels already on the list. */
  taken: string[];
  /** What this question is worth on the paper, when we know. */
  worth?: number;
  /** What this question is on, when we know. */
  only?: string[];
  onSave: (question: LostQuestion) => void;
  /** The paper's questions, to go straight to the next one. `done` = this one, when it says anything. */
  jump?: { questions: string[]; onJump: (q: string, done: LostQuestion | null) => void };
  onRemove?: () => void;
  onCancel: () => void;
};

/**
 * One dropped question: how many marks, what it was on, what went wrong (the last two are optional).
 * When we know what the question is worth it is all one page of taps; otherwise the marks come first,
 * on the keypad.
 */
export default function QuestionEditor({
  ctx,
  row,
  initial,
  taken,
  worth,
  only,
  onSave,
  jump,
  onRemove,
  onCancel,
}: Props) {
  const { theme } = useTheme();
  const { height } = useWindowDimensions();
  const strip = useRef<ScrollView>(null);
  const start = 'id' in initial ? initial : null;
  const [id] = useState(() => start?.id ?? uuid());
  const [q, setQ] = useState(initial.q);
  /** Worth known, and an older log says nothing else: tap the number instead of typing it. */
  const sized = !!worth && (!start || ((start.outOf ?? worth) === worth && start.lost <= worth));
  const [stage, setStage] = useState<'label' | 'marks' | 'where'>(
    !initial.q ? 'label' : sized ? 'where' : 'marks',
  );
  const [lost, setLost] = useState(start ? String(start.lost) : sized && worth === 1 ? '1' : '');
  const [outOf, setOutOf] = useState(String(start?.outOf ?? worth ?? ''));
  const [field, setField] = useState<'lost' | 'outOf'>('lost');
  const [fresh, setFresh] = useState(true);
  const [topicId, setTopicId] = useState(
    start ? start.topicId : only?.length === 1 ? only[0] : undefined,
  );
  const [reason, setReason] = useState<LostReason | undefined>(start?.reason);
  const [error, setError] = useState<string | null>(null);

  const onKey = (key: KeypadKey) => {
    setError(null);
    setFresh(false);
    if (field === 'lost') setLost((v) => applyKey(v, key, fresh));
    else setOutOf((v) => applyKey(v, key, fresh));
  };
  const focus = (f: 'lost' | 'outOf') => {
    setField(f);
    setFresh(true);
  };

  const marksError = (): string | null => {
    const n = toNumber(lost);
    const of = toNumber(outOf);
    if (!n) return COPY.lostMissing;
    if (n > MAX_AVAILABLE || (of ?? 0) > MAX_AVAILABLE) return COPY.errors.out_of_max;
    return of != null && of < n ? COPY.errors.got_over(of) : null;
  };
  const checked = (then: () => void) => {
    const problem = marksError();
    setError(problem);
    if (!problem) then();
  };
  const result = (): LostQuestion => ({
    id,
    q,
    lost: Number(lost),
    ...(toNumber(outOf) ? { outOf: Number(outOf) } : {}),
    ...(topicId ? { topicId } : {}),
    ...(reason ? { reason } : {}),
  });
  const save = () => checked(() => onSave(result()));
  /** Opened by mistake: nothing tapped, nothing to keep. */
  const jumpTo = (next: string) => {
    if (!lost && !reason) jump!.onJump(next, null);
    else checked(() => jump!.onJump(next, result()));
  };

  const confirmLabel = () => {
    const clean = cleanQuestion(q);
    if (!clean) return;
    if (taken.some((t) => sameQuestion(t, clean))) {
      setError(COPY.questionTaken(clean));
      return;
    }
    setError(null);
    setQ(clean);
    setStage('marks');
  };

  const errorLine = error && (
    <MText tone="error" accessibilityRole="alert" style={styles.note}>
      {error}
    </MText>
  );

  const remove = onRemove && (
    <Button kind="text" label={COPY.removeQuestion} onPress={onRemove} style={styles.slim} />
  );

  if (stage === 'label') {
    return (
      <>
        <Header title={COPY.newQuestion} onBack={onCancel} backLabel={COPY.back} />
        <TextInput
          value={q}
          onChangeText={(t) => {
            setQ(t);
            setError(null);
          }}
          autoFocus
          autoCapitalize="none"
          autoCorrect={false}
          maxLength={MAX_Q_LEN + 1}
          placeholder={COPY.questionPlaceholder}
          placeholderTextColor={theme.colors.textSecondary}
          accessibilityLabel={COPY.newQuestion}
          returnKeyType="next"
          onSubmitEditing={confirmLabel}
          style={[
            styles.input,
            {
              color: theme.colors.inputText,
              backgroundColor: theme.colors.inputBg,
              borderColor: theme.colors.inputBorder,
              borderRadius: theme.radii.input,
              fontFamily: theme.fonts.body,
            },
          ]}
        />
        {errorLine}
        <Button label={COPY.next} onPress={confirmLabel} dimmed={!q.trim()} style={styles.save} />
      </>
    );
  }

  if (stage === 'marks') {
    const toWhere = () => checked(() => setStage('where'));
    return (
      <>
        <Header title={COPY.question(q)} onBack={onCancel} backLabel={COPY.back}>
          {remove}
        </Header>
        <View style={styles.spacer} />
        <View style={styles.fields}>
          <NumberField
            value={lost}
            caption={COPY.lostField}
            a11yLabel={COPY.lostFieldA11y(lost)}
            active={field === 'lost'}
            onPress={() => focus('lost')}
          />
          <NumberField
            value={outOf}
            caption={COPY.ofField}
            a11yLabel={COPY.ofFieldA11y(outOf)}
            active={field === 'outOf'}
            onPress={() => focus('outOf')}
          />
        </View>
        {errorLine}
        <Keypad
          onKey={onKey}
          extra={
            field === 'lost' && !outOf
              ? { label: '→', a11yLabel: COPY.nextKey, onPress: () => focus('outOf') }
              : undefined
          }
        />
        <View style={styles.buttons}>
          <Button
            kind="outline"
            label={COPY.done}
            onPress={save}
            dimmed={!!marksError()}
            style={styles.half}
          />
          <Button label={COPY.next} onPress={toWhere} dimmed={!!marksError()} style={styles.half} />
        </View>
      </>
    );
  }

  return (
    <>
      <Header
        title={sized ? COPY.questionTitle(q, worth!) : COPY.whereTitle(q, Number(lost))}
        onBack={sized ? onCancel : () => setStage('marks')}
        backLabel={COPY.back}
      >
        {sized && remove}
      </Header>
      {/* Small phones need the room for the marks and the topics. */}
      {sized && jump && height >= 600 && (
        <ScrollView
          ref={strip}
          horizontal
          showsHorizontalScrollIndicator={false}
          style={styles.strip}
          contentContainerStyle={styles.stripRow}
          onContentSizeChange={() =>
            strip.current?.scrollTo({
              x: Math.max(0, (jump.questions.indexOf(q) - 2) * STRIP_STEP),
              animated: false,
            })
          }
        >
          {jump.questions.map((n) => (
            <Chip
              key={n}
              label={COPY.question(n)}
              a11yLabel={COPY.questionA11y(
                n,
                taken.some((t) => sameQuestion(t, n)),
              )}
              selected={n === q}
              onPress={() => n !== q && jumpTo(n)}
              style={styles.stripChip}
            />
          ))}
        </ScrollView>
      )}
      <ScrollView style={styles.topics} keyboardShouldPersistTaps="handled">
        {sized && (
          <>
            <MText bold style={styles.question}>
              {COPY.howMany}
            </MText>
            <View style={styles.numbers}>
              {Array.from({ length: worth! }, (_, i) => i + 1).map((n) => (
                <Chip
                  key={n}
                  label={String(n)}
                  a11yLabel={COPY.lostPickA11y(n)}
                  selected={lost === String(n)}
                  onPress={() => {
                    setError(null);
                    setLost(String(n));
                  }}
                />
              ))}
            </View>
          </>
        )}
        <MText bold style={styles.question}>
          {COPY.whatTopic}
        </MText>
        <TopicChips
          ctx={ctx}
          row={row}
          only={only}
          selected={topicId ? [topicId] : []}
          onToggle={(t) => setTopicId(t === topicId ? undefined : t)}
        />
      </ScrollView>
      <ReasonChips value={reason} onPick={(r) => setReason(r === reason ? undefined : r)} />
      {errorLine}
      <Button label={COPY.done} onPress={save} dimmed={!!marksError()} style={styles.save} />
    </>
  );
}

const STRIP_STEP = 60;

const styles = StyleSheet.create({
  strip: { flexGrow: 0, flexShrink: 0 },
  stripRow: { gap: 6, paddingRight: 20 },
  stripChip: { width: STRIP_STEP - 6, paddingHorizontal: 2 },
  input: { minHeight: 50, borderWidth: 1, paddingHorizontal: 14, fontSize: 18, marginTop: 6 },
  spacer: { flexGrow: 1 },
  fields: { flexDirection: 'row', gap: 8, marginVertical: 8 },
  buttons: { flexDirection: 'row', gap: 8, marginTop: 8 },
  half: { flex: 1 },
  note: { fontSize: 13, marginVertical: 4 },
  save: { marginTop: 8 },
  question: { fontSize: 17, marginTop: 8 },
  numbers: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, paddingVertical: 8 },
  slim: { minHeight: 44, paddingVertical: 6 },
  topics: { flexGrow: 1, flexShrink: 1, flexBasis: 0 },
});
