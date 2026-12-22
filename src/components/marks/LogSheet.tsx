import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Alert,
  Keyboard,
  Linking,
  Pressable,
  ScrollView,
  StyleSheet,
  useWindowDimensions,
  View,
} from 'react-native';

import { TextInput } from '../ui/Text';
import { useTheme } from '../../context/ThemeContext';
import { LOG_COPY as COPY, REPEAT_COPY, TOAST_COPY } from '../../constants/marksCopy';
import { getPaperPdfs, getPastPaperLink } from '../../data/pastPaperLinks';
import { openRedoList, type LogMarksParams } from '../../navigation/marksLauncher';
import { navigationRef } from '../../navigation/navigationRef';
import { logTourTarget, type LogTourStep } from '../../navigation/readyTour';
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
  MAX_AVAILABLE,
  MAX_TYPED_QUESTIONS_LEN,
  replaceMarkEntries,
  updateMarkEntry,
} from '../../services/marks/marksService';
import type { EvidenceSource, LostQuestion } from '../../types/marks';
import { buildLedger } from '../../utils/markLedger';
import { seriesLabel } from '../../utils/series';
import type { PaperMarks } from '../../utils/marksReadiness';
import Keypad, { applyKey, NumberField, type KeypadKey } from './Keypad';
import {
  draftError,
  draftFromEntry,
  draftQuestionMarks,
  draftTopicIds,
  droppedMarks,
  EMPTY_DRAFT,
  exampleDraft,
  namesQuestions,
  paperInWords,
  paperTitle,
  pickedQuestions,
  rowOf,
  setKind,
  sameQuestion,
  setPaper,
  setSource,
  sortRows,
  sourceLabel,
  toEntryDraft,
  toggleQuestion,
  toggleRow,
  toggleTopic,
  withOutOf,
  type LogContext,
  type LogDraft,
} from './logDraft';
import { loadLogContext, startDraft } from './loadLogContext';
import KindSwitch from './KindSwitch';
import { PaperPicker, YearPicker, type PdfLinks } from './PaperPicker';
import QuestionEditor from './QuestionEditor';
import QuestionGrid from './QuestionGrid';
import QuestionStep from './QuestionStep';
import RepeatStep from './RepeatStep';
import { findRepeat, keepOldDetails, type Repeat } from './repeat';
import Surface from './Surface';
import type { ToastMessage } from './Toast';
import { labelsFor } from './TopicChips';
import TopicStep from './TopicStep';
import WholePaper from './WholePaper';
import { Button, Chip, FIXED_SCALE, Header, MText } from './ui';

type Step =
  | 'marks'
  | 'picker'
  | 'year'
  /** Quick log: where the dropped marks went (questions or topics). */
  | 'topics'
  /** Whole paper: the questions with dropped marks. */
  | 'questions'
  | { question: LostQuestion | { q: string } }
  /** Logged before: ask, then carry on with what they were doing. */
  | { repeat: Repeat; then: 'save' | 'next' };
type Field = 'got' | 'outOf';

/** A log taken back with Undo, exactly as it was. */
export type Reopened = { draft: LogDraft; again: string | null };

type Props = {
  params: LogMarksParams;
  onClose: () => void;
  onToast: (toast: ToastMessage) => void;
  /** Something was typed that closing would lose. */
  onDirty: () => void;
  /** Undo: starts on this log instead of an empty one. */
  reopened?: Reopened;
  onReopen: (params: LogMarksParams, log: Reopened) => void;
  /** Shows a filled-in example at this step of the tour instead of a real log. */
  tour?: LogTourStep;
};

/** Log marks: the quick log (keypad, then topics) and the whole paper share one draft and one Save. */
export default function LogSheet({
  params,
  onClose,
  onToast,
  onDirty,
  reopened,
  onReopen,
  tour,
}: Props) {
  const { theme } = useTheme();
  const { height } = useWindowDimensions();
  /** 320×568 (display zoom): every row gives a little, so Save stays on screen. */
  const short = height < 600;
  /** The log being edited: the one asked for, or an older one it turned out to be ("same work"). */
  const [entryId, setEntryId] = useState(params.entryId);
  const editing = !!entryId;
  const [openedAt] = useState(() => Date.now());
  const [ctx, setCtx] = useState<LogContext | null>(null);
  const [loadFailed, setLoadFailed] = useState(false);
  const [stored, setDraft] = useState<LogDraft>(
    reopened?.draft ?? { ...EMPTY_DRAFT, kind: params.kind ?? 'quick' },
  );
  const [ownStep, setStep] = useState<Step>('marks');
  const [field, setField] = useState<Field>('got');
  const [fresh, setFresh] = useState(true);
  const [typing, setTyping] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const dirty = useRef(!!reopened);
  const saving = useRef(false);
  /** Repeat.id the student already answered "Yes, a second go" for. */
  const again = useRef<string | null>(reopened?.again ?? null);
  /** Older logs this one takes the place of, once saved. */
  const replaces = useRef<{ id: string; logs: string[] } | null>(null);

  // The keypad works at once; the paper and its defaults follow when storage answers.
  useEffect(() => {
    let alive = true;
    void (async () => {
      try {
        const c = await loadLogContext();
        if (reopened) {
          if (alive) setCtx(c);
          return;
        }
        const start = await startDraft(c, params, openedAt);
        if (!alive) return;
        if (!start) {
          onClose();
          return;
        }
        setCtx(c);
        if (tour) {
          setDraft(exampleDraft(c, start));
          return;
        }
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
        if (editing && start.kind === 'paper' && droppedMarks(start) > 0) setStep('questions');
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

  const exampleTopic =
    tour && ctx
      ? (draftTopicIds(ctx, stored) ?? rowOf(ctx, stored)?.topics.map((t) => t.id))?.[0]
      : undefined;
  const draft: LogDraft =
    tour !== 'logTopics' || !ctx
      ? stored
      : namesQuestions(stored)
        ? toggleRow(ctx, stored, 1, 'example')
        : exampleTopic
          ? { ...stored, tags: [{ topicId: exampleTopic }] }
          : stored;
  const step: Step = tour ? (tour === 'logTopics' ? 'topics' : 'marks') : ownStep;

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
      return problem === 'got_over'
        ? COPY.errors.got_over(Number(draft.outOf))
        : COPY.errors[problem];
    }
    return draft.paperId ? null : COPY.errors.paper;
  };

  // ── Closing ───────────────────────────────────────────────────────────────
  const abandon = () => {
    if (!editing) {
      const at: LogStep =
        step === 'picker' || step === 'year'
          ? 'paper'
          : whole
            ? 'autopsy'
            : step === 'topics'
              ? 'topics'
              : 'marks';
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
  /** A tap outside, or the phone's own back: out of a picker is back to the log, never out of it. */
  const leave = () => {
    if ((step === 'picker' || step === 'year') && draft.paperId) setStep('marks');
    else close();
  };
  const addSubjects = () => {
    onClose();
    if (navigationRef.isReady()) navigationRef.navigate('Settings', { screen: 'EditSubjects' });
  };

  // ── Saving ────────────────────────────────────────────────────────────────
  /** Asks once when these questions of this paper are in the mark bank already. True = asked. */
  const askRepeat = (then: 'save' | 'next', d: LogDraft): boolean => {
    const repeat = !editing && ctx ? findRepeat(ctx, d) : null;
    // An answer only holds for the questions it was given for.
    if (again.current !== repeat?.id) again.current = null;
    if (replaces.current?.id !== repeat?.id) replaces.current = null;
    if (!repeat || again.current || replaces.current) return false;
    Keyboard.dismiss();
    setStep({ repeat, then });
    return true;
  };

  const save = async (d: LogDraft = draft) => {
    const entryDraft = toEntryDraft(d);
    if (!entryDraft) {
      setError(problemText());
      return;
    }
    if (saving.current || askRepeat('save', d)) return;
    saving.current = true;
    try {
      if (entryId) {
        await updateMarkEntry(entryId, entryDraft);
        onToast({ text: TOAST_COPY.updated });
      } else if (replaces.current) {
        await replaceMarkEntries(replaces.current.logs, entryDraft);
        onToast({ text: TOAST_COPY.updated });
      } else {
        const { entry, redo } = await addMarkEntry(entryDraft);
        void logEvent(
          'marks_logged',
          buildMarksLogged({ entry, openedAt, entryPoint: params.entryPoint }),
        );
        const gain =
          again.current && ctx
            ? buildLedger([...ctx.entries, entry], ctx.model.redoItems).gains.find(
                (g) => g.entryId === entry.id,
              )
            : undefined;
        const paper = paperInWords(ctx ? rowOf(ctx, d) : null, d);
        const back: Reopened = { draft: d, again: again.current };
        onToast({
          text: gain
            ? TOAST_COPY.secondGo(gain.banked, gain.wonBack, redo.length, paper)
            : TOAST_COPY.logged({
                got: entry.earned,
                outOf: entry.available,
                kind: entry.kind,
                paper,
                redo: redo.length,
                redoMarks: redo.reduce((n, i) => n + i.lostAtLog, 0),
              }),
          onUndo: async () => {
            await deleteMarkEntry(entry.id);
            onReopen(params, back);
            return null;
          },
        });
      }
      onClose();
    } catch {
      saving.current = false;
      setError(COPY.errors.save);
    }
  };

  // ── Logged before ─────────────────────────────────────────────────────────
  const carryOn = (then: 'save' | 'next', d: LogDraft) => {
    if (then === 'save') {
      setStep('marks');
      void save(d);
    } else setStep(d.kind === 'paper' ? 'questions' : 'topics');
  };
  const sameWork = (c: LogContext, repeat: Repeat, then: 'save' | 'next') => {
    if ('replace' in repeat.same) {
      const logs = repeat.same.replace;
      replaces.current = { id: repeat.id, logs };
      const next = keepOldDetails(c, draft, logs);
      setDraft(next);
      carryOn(then, next);
      return;
    }
    const { open } = repeat.same;
    const old = c.entries.find((e) => e.id === open);
    if (!old) return;
    setEntryId(old.id);
    const before = draftFromEntry(old);
    setDraft(before);
    dirty.current = false;
    focus('got');
    setStep(before.kind === 'paper' && droppedMarks(before) > 0 ? 'questions' : 'marks');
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
  /** On to where the marks went. */
  const next = () =>
    ifValid(() => {
      if (!askRepeat('next', draft)) carryOn('next', draft);
    });
  const outOf = Number(draft.outOf);
  /** The key after 0: over to "out of", or full marks once that is known. */
  const extraKey =
    field !== 'got'
      ? undefined
      : outOf >= 1 && outOf <= MAX_AVAILABLE
        ? {
            label: COPY.allKey(outOf),
            a11yLabel: COPY.allKeyA11y(outOf),
            onPress: () => {
              setFresh(true);
              edit((d) => ({ ...d, got: d.outOf }));
            },
          }
        : { label: '→', a11yLabel: COPY.nextKey, onPress: () => focus('outOf') };

  // ── Paper ─────────────────────────────────────────────────────────────────
  // Another paper isn't "data" in a new log, but it is a change to an old one.
  const changePaper = (change: (d: LogDraft) => LogDraft) => {
    if (editing) edit(change);
    else {
      setError(null);
      setDraft(change);
    }
  };
  const pickPaper = (c: LogContext, to: PaperMarks) => {
    if (to.subjectId !== draft.subjectId || to.paper.id !== draft.paperId) {
      changePaper((d) => setPaper(c, d, to));
    }
    setStep('year');
  };
  /** Stays on the years: the links follow the one picked. Done goes on to the marks. */
  const pickSource = (source: EvidenceSource, series?: string) => {
    if (!ctx) return;
    changePaper((d) => setSource(ctx, d, source, series));
  };
  const pickKind = (isWhole: boolean) => {
    if (!ctx) return;
    setError(null);
    focus('got');
    setDraft((d) => setKind(ctx, d, isWhole ? 'paper' : 'quick'));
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
      {draft.paperId ? (
        <Header title={COPY.pickerTitle} onBack={() => setStep('marks')} backLabel={COPY.back} />
      ) : (
        <Header title={COPY.pickerTitle} onClose={close} closeLabel={COPY.close} />
      )}
      <PaperPicker ctx={c} draft={draft} onPaper={(to) => pickPaper(c, to)} />
    </>
  );

  const renderYear = (c: LogContext, of: PaperMarks) => (
    <>
      <Header
        title={COPY.yearTitle(paperTitle(of).replace(' · ', ' '))}
        onBack={() => setStep('picker')}
        backLabel={COPY.back}
      />
      <YearPicker
        key={of.key}
        ctx={c}
        draft={draft}
        row={of}
        onSource={pickSource}
        onOpenPapers={link ? openPapers : undefined}
        pdfLinks={pdfLinks}
        onDone={() => setStep('marks')}
      />
    </>
  );

  const Where = namesQuestions(draft) && !full ? QuestionStep : TopicStep;
  const renderTopics = (c: LogContext) => (
    <>
      <Header
        title={full ? COPY.topicsTitleFull : COPY.topicsTitle(dropped)}
        onBack={() => setStep('marks')}
        backLabel={COPY.back}
        onClose={close}
        closeLabel={COPY.close}
      />
      <Where
        ctx={c}
        draft={draft}
        onChange={edit}
        saveLabel={saveLabel}
        onSave={() => void save()}
        error={error}
        tour={!!tour}
      />
    </>
  );

  const renderQuestion = (c: LogContext, question: LostQuestion | { q: string }) => {
    const backWith = (rows: (d: LogDraft) => LostQuestion[]) => {
      edit((d) => ({ ...d, rows: sortRows(rows(d)) }));
      setStep('questions');
    };
    const put = (d: LogDraft, q: LostQuestion) => [
      ...d.rows.filter((r) => r.id !== q.id && !sameQuestion(r.q, q.q)),
      q,
    ];
    return (
      <QuestionEditor
        key={question.q || 'new'}
        ctx={c}
        row={row}
        initial={question}
        taken={draft.rows.map((r) => r.q)}
        worth={worth?.[Number(question.q) - 1]}
        only={draftTopicIds(c, draft, Number(question.q) || undefined)}
        onSave={(q) => backWith((d) => put(d, q))}
        jump={
          worth && {
            questions: worth.map((_, i) => String(i + 1)),
            onJump: (to, done) => {
              if (done) edit((d) => ({ ...d, rows: sortRows(put(d, done)) }));
              setStep({ question: draft.rows.find((r) => sameQuestion(r.q, to)) ?? { q: to } });
            },
          }
        }
        onRemove={
          'id' in question
            ? () => backWith((d) => d.rows.filter((r) => r.id !== question.id))
            : undefined
        }
        onCancel={() => setStep('questions')}
      />
    );
  };

  const renderRepeat = (
    c: LogContext,
    { repeat, then }: { repeat: Repeat; then: 'save' | 'next' },
  ) => (
    <>
      <Header
        title={
          repeat.all
            ? REPEAT_COPY.title(whole ? REPEAT_COPY.thisPaper : draft.questions)
            : REPEAT_COPY.titleSome
        }
        onBack={() => setStep('marks')}
        backLabel={COPY.back}
        onClose={close}
        closeLabel={COPY.close}
      />
      <RepeatStep
        repeat={repeat}
        draft={draft}
        onAgain={() => {
          again.current = repeat.id;
          carryOn(then, draft);
        }}
        onSame={() => sameWork(c, repeat, then)}
        onRedo={() => {
          const { subjectId, paperId } = repeat.logs[0];
          onClose();
          openRedoList({ subjectId, paperId });
        }}
      />
    </>
  );

  const target = (at: LogTourStep) => (tour ? logTourTarget[at] : undefined);

  const title = paperTitle(row);
  const paperText = title && `${title} · ${sourceLabel(draft) ?? COPY.noSeries}`;

  const renderWhole = (c: LogContext) => {
    const toTotal = () => {
      focus('got');
      setStep('marks');
    };
    return (
      <>
        <Header
          title={editing ? COPY.editTitle : COPY.topicsTitle(dropped)}
          onBack={editing ? undefined : toTotal}
          backLabel={COPY.back}
          onClose={close}
          closeLabel={COPY.close}
        />
        <WholePaper
          ctx={c}
          draft={draft}
          title={paperText}
          onEdit={toTotal}
          onQuestion={(question) => setStep({ question })}
          error={error}
          saveLabel={saveLabel}
          onSave={() => void save()}
        />
      </>
    );
  };

  const renderMarks = () => {
    const text = !ctx ? COPY.loading : paperText || COPY.pickPaper;
    const top = (
      <>
        <Header
          title={editing ? COPY.editTitle : COPY.title}
          onClose={close}
          closeLabel={COPY.close}
        />
        <Pressable
          ref={target('logPaper')}
          onPress={() => ctx && setStep('picker')}
          accessibilityRole="button"
          accessibilityLabel={COPY.changePaperA11y(text)}
          style={[
            styles.paper,
            short && styles.slim,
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
        {/* Short phones keep the room for the questions: the picker has the links too. */}
        {pdfs && height >= 700 && (
          <View style={styles.links}>
            {[
              [COPY.questionPaper, pdfs.qp],
              [COPY.markScheme, pdfs.ms],
            ].map(([text, url]) => (
              <Pressable
                key={text}
                onPress={() => openPdf(url)}
                hitSlop={8}
                accessibilityRole="link"
              >
                <MText
                  bold
                  maxFontSizeMultiplier={FIXED_SCALE}
                  style={[styles.linkText, { color: theme.colors.accent }]}
                >
                  {text}
                </MText>
              </Pressable>
            ))}
          </View>
        )}
        {!editing && (
          <View ref={target('logKind')} collapsable={false} style={styles.kind}>
            <KindSwitch whole={whole} onChange={pickKind} />
          </View>
        )}
      </>
    );

    return (
      <>
        {top}
        {!whole && (
          <View
            ref={target('logQuestions')}
            collapsable={false}
            style={[styles.shrink, !!worth && styles.gridRoom]}
          >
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
          </View>
        )}
        <View ref={target('logGot')} collapsable={false} style={styles.fields}>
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
        {!typing && <Keypad onKey={onKey} extra={extraKey} />}
        <View style={styles.buttons}>
          <Button
            label={full ? COPY.saveFull : COPY.next}
            onPress={full ? () => void save() : next}
            dimmed={!valid}
            style={[styles.main, short && styles.slim]}
          />
          {/* Labelled questions know their topics; elsewhere one tap says what went well. */}
          {full && !whole && !namesQuestions(draft) && (
            <Button kind="text" label={COPY.addTopic} onPress={next} style={short && styles.slim} />
          )}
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
      still={!!tour}
      size={
        blocked || step === 'marks'
          ? 'content'
          : step === 'topics'
            ? 'tall'
            : step === 'questions' || (typeof step === 'object' && 'question' in step)
              ? 'full'
              : 'content'
      }
      onClose={leave}
    >
      {blocked ? (
        <>
          <Header title={COPY.title} onClose={abandon} closeLabel={COPY.close} />
          <MText style={styles.message}>{blocked}</MText>
          {!loadFailed && <Button label={COPY.addSubjects} onPress={addSubjects} />}
        </>
      ) : ctx && step === 'picker' ? (
        renderPicker(ctx)
      ) : ctx && row && step === 'year' ? (
        renderYear(ctx, row)
      ) : ctx && step === 'questions' ? (
        renderWhole(ctx)
      ) : ctx && step === 'topics' ? (
        renderTopics(ctx)
      ) : ctx && typeof step === 'object' && 'repeat' in step ? (
        renderRepeat(ctx, step)
      ) : ctx && typeof step === 'object' && 'question' in step ? (
        renderQuestion(ctx, step.question)
      ) : (
        renderMarks()
      )}
    </Surface>
  );
}

const styles = StyleSheet.create({
  slim: { minHeight: 44, paddingVertical: 4 },
  links: { flexDirection: 'row', flexWrap: 'wrap', columnGap: 20, marginTop: 8, marginLeft: 2 },
  linkText: { fontSize: 14 },
  kind: { marginTop: 8 },
  message: { paddingVertical: 24, lineHeight: 21 },
  shrink: { flexGrow: 0, flexShrink: 1 },
  /** One row of questions always shows, and the top of the next one wherever there is room. */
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
  main: { flex: 1 },
});
