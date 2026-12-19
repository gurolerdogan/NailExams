import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Alert, Keyboard, Linking, Pressable, ScrollView, StyleSheet, View } from 'react-native';

import { TextInput } from '../ui/Text';
import { useTheme } from '../../context/ThemeContext';
import { LOG_COPY as COPY, TOAST_COPY } from '../../constants/marksCopy';
import { getPaperPdfs, getPastPaperLink } from '../../data/pastPaperLinks';
import type { LogMarksParams } from '../../navigation/marksLauncher';
import { logEvent } from '../../services/logging/logEvent';
import {
  buildMarksLogAbandoned,
  buildMarksLogged,
  buildPastPaperLinkOpened,
  type LogStep,
} from '../../services/marks/markEvents';
import {
  addMarkEntry,
  deleteMarkEntry,
  MAX_TYPED_QUESTIONS_LEN,
  updateMarkEntry,
} from '../../services/marks/marksService';
import type { EvidenceSource, LostQuestion } from '../../types/marks';
import { seriesLabel } from '../../utils/series';
import Keypad, { applyKey, NumberField, type KeypadKey } from './Keypad';
import {
  draftError,
  draftQuestionMarks,
  droppedMarks,
  EMPTY_DRAFT,
  guessPaper,
  paperTitle,
  pickedQuestions,
  rowOf,
  sameQuestion,
  setPaper,
  setSource,
  sortRows,
  sourceLabel,
  toEntryDraft,
  toggleQuestion,
  toggleTopic,
  visiblePapers,
  withOutOf,
  type LogContext,
  type LogDraft,
} from './logDraft';
import { loadLogContext, startDraft } from './loadLogContext';
import PaperPicker, { type PdfLinks } from './PaperPicker';
import QuestionEditor from './QuestionEditor';
import QuestionGrid from './QuestionGrid';
import Surface from './Surface';
import type { ToastMessage } from './Toast';
import { labelsFor } from './TopicChips';
import TopicStep from './TopicStep';
import WholePaper from './WholePaper';
import { Button, Chip, FIXED_SCALE, Header, MText } from './ui';

type Step = 'marks' | 'picker' | 'topics' | { question: LostQuestion | { q: string } };
type Field = 'got' | 'outOf' | null;

type Props = {
  params: LogMarksParams;
  onClose: () => void;
  onToast: (toast: ToastMessage) => void;
  /** Something was typed that closing would lose. */
  onDirty: () => void;
};

/** Log marks: the quick log (keypad, then topics) and the whole paper share one draft and one Save. */
export default function LogSheet({ params, onClose, onToast, onDirty }: Props) {
  const { theme } = useTheme();
  const editing = !!params.entryId;
  const [openedAt] = useState(() => Date.now());
  const [ctx, setCtx] = useState<LogContext | null>(null);
  const [loadFailed, setLoadFailed] = useState(false);
  const [draft, setDraft] = useState<LogDraft>({ ...EMPTY_DRAFT, kind: params.kind ?? 'quick' });
  const [step, setStep] = useState<Step>('marks');
  const [field, setField] = useState<Field>('got');
  const [fresh, setFresh] = useState(true);
  const [typing, setTyping] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const dirty = useRef(false);
  const saving = useRef(false);

  // The keypad works at once; the paper and its defaults follow when storage answers.
  useEffect(() => {
    let alive = true;
    void (async () => {
      try {
        const c = await loadLogContext();
        const start = await startDraft(c, params, openedAt);
        if (!alive) return;
        if (!start) {
          onClose();
          return;
        }
        setCtx(c);
        setDraft((typed) =>
          editing
            ? start
            : {
                ...start,
                got: typed.got,
                ...(typed.outOfTyped ? { outOf: typed.outOf, outOfTyped: true } : {}),
              },
        );
        if (!start.paperId) setStep('picker');
        if (editing && start.kind === 'paper') setField(null);
      } catch {
        if (alive) setLoadFailed(true);
      }
    })();
    return () => {
      alive = false;
    };
    // Once per log: the host remounts the sheet for new params.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const row = ctx ? rowOf(ctx, draft) : null;
  const subject = ctx?.subjects.find((s) => s.id === draft.subjectId);
  const link = subject && getPastPaperLink(subject.examLevel, subject.name);
  const pdfs =
    draft.source === 'past_paper'
      ? getPaperPdfs(draft.paperId ?? undefined, draft.series)
      : undefined;
  const label = useMemo(() => (ctx ? labelsFor(ctx, row) : () => ''), [ctx, row]);
  const whole = draft.kind === 'paper';
  const problem = draftError(draft);
  const valid = !problem && !!draft.paperId;
  const dropped = droppedMarks(draft);
  const full = valid && dropped === 0;
  /** Marks per question of this sitting, and the ones ticked; null = type them instead. */
  const worth = draftQuestionMarks(draft);
  const picked = pickedQuestions(draft);

  /** A change that closing would lose. */
  const edit = (change: (d: LogDraft) => LogDraft) => {
    dirty.current = true;
    onDirty();
    setError(null);
    setDraft(change);
  };

  const problemText = (): string | null => {
    if (problem) {
      return whole && problem === 'got_over' ? COPY.errors.got_over_paper : COPY.errors[problem];
    }
    return draft.paperId ? null : COPY.errors.paper;
  };

  // ── Closing ───────────────────────────────────────────────────────────────
  const abandon = () => {
    if (!editing) {
      const at: LogStep =
        step === 'picker' ? 'paper' : whole ? 'autopsy' : step === 'topics' ? 'topics' : 'marks';
      void logEvent('marks_log_abandoned', buildMarksLogAbandoned({ step: at, kind: draft.kind }));
    }
    onClose();
  };
  const close = () => {
    if (saving.current) return;
    if (!dirty.current) {
      abandon();
      return;
    }
    Alert.alert(COPY.discardTitle, undefined, [
      { text: COPY.keepEditing, style: 'cancel' },
      { text: COPY.discard, style: 'destructive', onPress: abandon },
    ]);
  };

  // ── Saving ────────────────────────────────────────────────────────────────
  const save = async () => {
    const entryDraft = toEntryDraft(draft);
    if (!entryDraft) {
      setError(problemText());
      return;
    }
    if (saving.current) return;
    saving.current = true;
    try {
      if (params.entryId) {
        await updateMarkEntry(params.entryId, entryDraft);
        onToast({ text: TOAST_COPY.updated });
      } else {
        const { entry, redo } = await addMarkEntry(entryDraft);
        void logEvent(
          'marks_logged',
          buildMarksLogged({ entry, openedAt, entryPoint: params.entryPoint }),
        );
        onToast({
          text: TOAST_COPY.logged(entry.earned, entry.available, entry.kind, redo.length),
          onUndo: async () => {
            await deleteMarkEntry(entry.id);
            return TOAST_COPY.undone;
          },
        });
      }
      onClose();
    } catch {
      saving.current = false;
      setError(COPY.errors.save);
    }
  };

  // ── Keypad ────────────────────────────────────────────────────────────────
  const focus = (f: Field) => {
    Keyboard.dismiss();
    setField(f);
    setFresh(true);
  };
  const onKey = (key: KeypadKey) => {
    setFresh(false);
    if (field === 'outOf') {
      edit((d) => ({ ...d, outOf: applyKey(d.outOf, key, fresh), outOfTyped: true }));
    } else {
      edit((d) => ({ ...d, got: applyKey(d.got, key, fresh) }));
    }
  };
  const ifValid = (then: () => void) => {
    const text = problemText();
    setError(text);
    if (!text) then();
  };
  const toTopics = () => ifValid(() => setStep('topics'));
  const onNextKey = () => {
    // Ticked questions already say what it was out of.
    if (field === 'got' && !(picked?.length && draft.outOf)) focus('outOf');
    else if (whole) ifValid(() => setField(null));
    else toTopics();
  };

  // ── Paper ─────────────────────────────────────────────────────────────────
  // Another paper isn't "data" in a new log, but it is a change to an old one.
  const changePaper = (change: (d: LogDraft) => LogDraft) => {
    if (editing) edit(change);
    else {
      setError(null);
      setDraft(change);
    }
  };
  const pickSubject = (subjectId: string) => {
    if (!ctx || subjectId === draft.subjectId) return;
    const next = guessPaper(ctx, subjectId);
    changePaper((d) =>
      next
        ? setPaper(ctx, d, next)
        : { ...d, subjectId, paperId: null, series: undefined, tags: [], manual: null },
    );
  };
  const pickPaper = (paperId: string) => {
    if (!ctx || !draft.subjectId) return;
    const next = visiblePapers(ctx, draft.subjectId).find((p) => p.paper.id === paperId);
    if (next) changePaper((d) => setPaper(ctx, d, next));
  };
  /** The last choice in the picker, so it goes straight back to the marks. */
  const pickSource = (source: EvidenceSource, series?: string) => {
    if (!ctx) return;
    changePaper((d) => setSource(ctx, d, source, series));
    setStep('marks');
  };
  const toggleWhole = () => {
    if (!ctx) return;
    setError(null);
    focus('got');
    setDraft((d) => withOutOf(ctx, { ...d, kind: d.kind === 'paper' ? 'quick' : 'paper' }));
  };
  const openPapers = () => {
    void logEvent('past_paper_link_opened', buildPastPaperLinkOpened({ source: 'picker' }));
    if (link) void Linking.openURL(link).catch(() => {});
  };
  const openPdf = (url: string) => {
    void logEvent('past_paper_link_opened', buildPastPaperLinkOpened({ source: 'picker' }));
    void Linking.openURL(url).catch(() => {});
  };
  const pdfLinks: PdfLinks | undefined =
    pdfs && draft.series
      ? {
          series: seriesLabel(draft.series),
          onPaper: () => openPdf(pdfs.qp),
          onScheme: () => openPdf(pdfs.ms),
        }
      : undefined;

  const saveLabel = !valid
    ? COPY.saveBlank
    : full
      ? COPY.saveFull
      : COPY.save(Number(draft.got), Number(draft.outOf));

  // ── Steps ─────────────────────────────────────────────────────────────────
  const renderPicker = (c: LogContext) => (
    <>
      <Header title={COPY.pickerTitle} onClose={close} closeLabel={COPY.close} />
      <PaperPicker
        ctx={c}
        draft={draft}
        onSubject={pickSubject}
        onPaper={pickPaper}
        onSource={pickSource}
        onOpenPapers={link ? openPapers : undefined}
        pdfLinks={pdfLinks}
        onDone={() => draft.paperId && setStep('marks')}
      />
    </>
  );

  const renderTopics = (c: LogContext) => (
    <>
      <Header
        title={full ? COPY.topicsTitleFull : COPY.topicsTitle(dropped)}
        onBack={() => setStep('marks')}
        backLabel={COPY.back}
        onClose={close}
        closeLabel={COPY.close}
      />
      <TopicStep
        ctx={c}
        draft={draft}
        onChange={edit}
        saveLabel={saveLabel}
        onSave={() => void save()}
        error={error}
      />
    </>
  );

  const renderQuestion = (c: LogContext, question: LostQuestion | { q: string }) => {
    const backWith = (rows: (d: LogDraft) => LostQuestion[]) => {
      edit((d) => ({ ...d, rows: sortRows(rows(d)) }));
      setField(null);
      setStep('marks');
    };
    return (
      <QuestionEditor
        ctx={c}
        row={row}
        initial={question}
        taken={draft.rows.map((r) => r.q)}
        worth={worth?.[Number(question.q) - 1]}
        onSave={(q) =>
          backWith((d) => [...d.rows.filter((r) => r.id !== q.id && !sameQuestion(r.q, q.q)), q])
        }
        onRemove={
          'id' in question
            ? () => backWith((d) => d.rows.filter((r) => r.id !== question.id))
            : undefined
        }
        onCancel={() => setStep('marks')}
      />
    );
  };

  const renderMarks = () => {
    const title = paperTitle(row);
    const text = !ctx
      ? COPY.loading
      : title
        ? `${title} · ${sourceLabel(draft) ?? COPY.noSeries}`
        : COPY.pickPaper;
    const top = (
      <>
        <Header
          title={editing ? COPY.editTitle : COPY.title}
          onClose={close}
          closeLabel={COPY.close}
        >
          {!editing && (
            <Chip
              label={COPY.wholePaper}
              a11yLabel={COPY.wholePaperA11y}
              selected={whole}
              onPress={toggleWhole}
            />
          )}
        </Header>
        <Pressable
          onPress={() => ctx && setStep('picker')}
          accessibilityRole="button"
          accessibilityLabel={COPY.changePaperA11y(text)}
          style={[
            styles.paper,
            {
              backgroundColor: theme.colors.inputBg,
              borderRadius: theme.radii.input,
            },
          ]}
        >
          <MText
            bold
            numberOfLines={2}
            maxFontSizeMultiplier={FIXED_SCALE}
            style={[styles.paperText, { color: theme.colors.inputText }]}
          >
            {text}
          </MText>
          <MText
            bold
            maxFontSizeMultiplier={FIXED_SCALE}
            style={[styles.change, { color: theme.colors.accent }]}
          >
            {COPY.changePaper}
          </MText>
        </Pressable>
        {pdfs && (
          <Pressable
            onPress={() => openPdf(pdfs.ms)}
            hitSlop={8}
            accessibilityRole="link"
            style={styles.scheme}
          >
            <MText bold style={{ color: theme.colors.accent }}>
              {COPY.markScheme}
            </MText>
          </Pressable>
        )}
      </>
    );

    if (ctx && whole) {
      return (
        <>
          {top}
          <WholePaper
            ctx={ctx}
            draft={draft}
            field={field}
            onField={focus}
            onKey={onKey}
            onNextKey={onNextKey}
            onTimed={(timed) => edit((d) => ({ ...d, timed }))}
            onQuestion={(question) => setStep({ question })}
            error={error}
            saveLabel={saveLabel}
            onSave={() => void save()}
          />
        </>
      );
    }

    // Save and Next keep their places; the filled one is the likely next tap.
    const nextFirst = valid && dropped > 0 && draft.tags.length === 0;
    return (
      <>
        {top}
        <ScrollView
          style={[styles.shrink, !!worth && styles.gridRoom]}
          keyboardShouldPersistTaps="handled"
        >
          {ctx && worth && picked ? (
            <QuestionGrid
              worth={worth}
              picked={picked}
              onToggle={(q) => edit((d) => toggleQuestion(ctx, d, q))}
            />
          ) : (
            <TextInput
              value={draft.questions}
              onChangeText={(questions) =>
                edit((d) => (ctx ? withOutOf(ctx, { ...d, questions }) : d))
              }
              onFocus={() => setTyping(true)}
              onBlur={() => setTyping(false)}
              editable={!!ctx}
              maxLength={MAX_TYPED_QUESTIONS_LEN}
              placeholder={COPY.questionsPlaceholder}
              accessibilityLabel={COPY.questionsLabel}
              placeholderTextColor={theme.colors.textSecondary}
              autoCorrect={false}
              returnKeyType="done"
              style={[
                styles.questions,
                {
                  color: theme.colors.inputText,
                  borderColor: theme.colors.inputBorder,
                  borderRadius: theme.radii.input,
                  fontFamily: theme.fonts.body,
                },
              ]}
            />
          )}
          {draft.tags.length > 0 && (
            <View style={styles.tags}>
              {draft.tags.map((t) => (
                <Chip
                  key={t.topicId}
                  label={`${label(t.topicId)}  ✕`}
                  a11yLabel={COPY.removeTopicA11y(label(t.topicId))}
                  onPress={() => edit((d) => toggleTopic(d, t.topicId))}
                />
              ))}
            </View>
          )}
        </ScrollView>
        <View style={styles.fields}>
          <NumberField
            value={draft.got}
            caption={COPY.got}
            a11yLabel={COPY.gotA11y(draft.got)}
            active={field === 'got' && !typing}
            onPress={() => focus('got')}
          />
          <NumberField
            value={draft.outOf}
            caption={COPY.outOfField}
            a11yLabel={COPY.outOfA11y(draft.outOf)}
            active={field === 'outOf' && !typing}
            onPress={() => focus('outOf')}
          />
        </View>
        {error && (
          <MText tone="error" accessibilityRole="alert" style={styles.error}>
            {error}
          </MText>
        )}
        {/* The system keyboard is up for "Which questions?": make room for it. */}
        {!typing && <Keypad onKey={onKey} onNext={onNextKey} />}
        <View style={styles.buttons}>
          <Button
            kind={nextFirst ? 'outline' : 'primary'}
            label={saveLabel}
            onPress={() => void save()}
            dimmed={!valid}
            style={styles.half}
          />
          <Button
            kind={nextFirst ? 'primary' : 'outline'}
            label={full ? COPY.addTopic : COPY.next}
            onPress={toTopics}
            dimmed={!valid}
            style={styles.half}
          />
        </View>
      </>
    );
  };

  const blocked = loadFailed
    ? COPY.loadError
    : ctx && ctx.subjects.length === 0
      ? COPY.noSubjects
      : null;

  return (
    <Surface
      size={
        blocked || step === 'picker'
          ? 'content'
          : whole
            ? 'full'
            : step === 'topics'
              ? 'tall'
              : 'content'
      }
      onClose={close}
    >
      {blocked ? (
        <>
          <Header title={COPY.title} onClose={abandon} closeLabel={COPY.close} />
          <MText style={styles.message}>{blocked}</MText>
        </>
      ) : ctx && step === 'picker' ? (
        renderPicker(ctx)
      ) : ctx && step === 'topics' ? (
        renderTopics(ctx)
      ) : ctx && typeof step === 'object' ? (
        renderQuestion(ctx, step.question)
      ) : (
        renderMarks()
      )}
    </Surface>
  );
}

const styles = StyleSheet.create({
  scheme: { alignSelf: 'flex-end', marginTop: 6 },
  message: { paddingVertical: 24, lineHeight: 21 },
  shrink: { flexGrow: 0, flexShrink: 1 },
  /** At least one row of questions shows, however small the phone. */
  gridRoom: { minHeight: 84 },
  paper: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: 50,
    paddingHorizontal: 14,
    paddingVertical: 6,
    gap: 8,
  },
  paperText: { flex: 1, fontSize: 16 },
  change: { fontSize: 14 },
  questions: {
    minHeight: 44,
    borderWidth: StyleSheet.hairlineWidth,
    paddingHorizontal: 12,
    fontSize: 15,
    marginTop: 6,
  },
  tags: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 6 },
  fields: { flexDirection: 'row', alignItems: 'center', gap: 8, marginVertical: 6 },
  error: { fontSize: 13, marginBottom: 6 },
  buttons: { flexDirection: 'row', gap: 8, marginTop: 8 },
  half: { flex: 1 },
});
