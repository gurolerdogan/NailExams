import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Linking, SectionList, StyleSheet, View } from 'react-native';

import { useTheme } from '../../context/ThemeContext';
import { REDO_COPY as COPY, LOG_COPY, TOAST_COPY } from '../../constants/marksCopy';
import { redoDetail } from '../../constants/todayCopy';
import { paperKey } from '../../data/paperMap';
import { getPaperPdfs, getPastPaperLink } from '../../data/pastPaperLinks';
import type { RedoListParams } from '../../navigation/marksLauncher';
import { logEvent } from '../../services/logging/logEvent';
import {
  buildPastPaperLinkOpened,
  buildRedoResult,
  buildRedoSkipped,
} from '../../services/marks/markEvents';
import {
  recordRedoTry,
  removeRedo,
  snoozeRedo,
  undoRedoTry,
  undoRemoveRedo,
  validateMarks,
} from '../../services/marks/marksService';
import { onMarksChanged } from '../../services/storage/marksStorage';
import type { RedoItem } from '../../types/marks';
import { daysBetween } from '../../utils/examDates';
import { paperRowFor, redoList } from '../../utils/marksReadiness';
import { effectiveDueDate, isQuickRedo, redoProgress, wonBackFor } from '../../utils/redo';
import { seriesLabel } from '../../utils/series';
import Keypad, { applyKey, NumberField } from './Keypad';
import { loadLogContext } from './loadLogContext';
import { paperTitle, toNumber, type LogContext } from './logDraft';
import Surface from './Surface';
import type { ToastMessage } from './Toast';
import { Button, Header, MText } from './ui';

type Props = {
  params: RedoListParams;
  onClose: () => void;
  onToast: (toast: ToastMessage) => void;
};

export default function RedoList({ params, onClose, onToast }: Props) {
  const { theme } = useTheme();
  const [ctx, setCtx] = useState<LogContext | null>(null);
  const [failed, setFailed] = useState(false);
  /** "Dropped some": the item being scored. */
  const [trying, setTrying] = useState<RedoItem | null>(null);
  const busy = useRef(false);

  const reload = useCallback(async () => {
    try {
      setCtx(await loadLogContext());
      setFailed(false);
    } catch {
      setFailed(true);
    }
  }, []);
  useEffect(() => {
    void reload();
    return onMarksChanged(() => void reload());
  }, [reload]);

  const row =
    ctx && params.subjectId && params.paperId
      ? (ctx.model.papers.find((p) => p.key === paperKey(params.subjectId!, params.paperId!)) ??
        null)
      : null;

  const lists = useMemo(() => {
    if (!ctx) return null;
    return redoList(ctx.model, (i) =>
      row
        ? paperRowFor(ctx.model, i) === row
        : !params.subjectId || i.subjectId === params.subjectId,
    );
  }, [ctx, row, params.subjectId]);

  const run = async (action: () => Promise<void>) => {
    if (busy.current) return;
    busy.current = true;
    try {
      await action();
      // Busy until the list has moved on: a second tap must not hit the next card.
      await reload();
    } catch {
      onToast({ text: TOAST_COPY.failed });
    }
    busy.current = false;
  };

  const tried = (item: RedoItem, got: number) =>
    run(async () => {
      const out = await recordRedoTry(item, got);
      setTrying(null);
      if (!out) return;
      const { outcome } = out;
      void logEvent('redo_result', buildRedoResult({ item, result: outcome.result }));
      onToast({
        text: outcome.cleared
          ? TOAST_COPY.wonBack(outcome.wonBack)
          : outcome.result === 'full'
            ? TOAST_COPY.nice(outcome.backInDays)
            : TOAST_COPY.dropped(outcome.backInDays),
        onUndo: async () => {
          await undoRedoTry(item, out.item);
          return null;
        },
      });
    });

  const notNow = (item: RedoItem) =>
    run(async () => {
      const due = await snoozeRedo(item);
      if (!due || !ctx) return;
      void logEvent('redo_skipped', buildRedoSkipped({ action: 'not_now' }));
      onToast({ text: TOAST_COPY.snoozed(COPY.when(daysBetween(ctx.model.todayISO, due))) });
    });

  const remove = (item: RedoItem) =>
    run(async () => {
      await removeRedo(item.id);
      void logEvent('redo_skipped', buildRedoSkipped({ action: 'remove' }));
      onToast({
        text: TOAST_COPY.removed,
        onUndo: async () => {
          await undoRemoveRedo(item.id);
          return null;
        },
      });
    });

  if (trying) {
    return (
      <Surface size="full" onClose={() => setTrying(null)}>
        <TryForm
          item={trying}
          title={ctx ? `${itemTitle(ctx, trying)}\n${redoDetail(trying, ctx.model)}` : trying.label}
          onSave={(got) => void tried(trying, got)}
          onCancel={() => setTrying(null)}
        />
      </Surface>
    );
  }

  const sections = lists
    ? [
        { key: 'due' as const, title: COPY.due(lists.due.length), data: lists.due },
        { key: 'next' as const, title: COPY.comingUp(lists.comingUp.length), data: lists.comingUp },
        {
          key: 'won' as const,
          title: COPY.wonBack(lists.wonBack.reduce((n, i) => n + wonBackFor(i), 0)),
          data: lists.wonBack,
        },
      ].filter((s) => s.data.length > 0)
    : [];
  const message = failed
    ? LOG_COPY.loadError
    : !lists
      ? LOG_COPY.loading
      : sections.length === 0
        ? COPY.empty
        : lists.due.length === 0
          ? COPY.noneDue
          : null;

  return (
    <Surface size="full" onClose={onClose}>
      <Header
        title={row ? COPY.titleFor(paperTitle(row)) : COPY.title}
        onBack={onClose}
        backLabel={LOG_COPY.back}
      />
      <SectionList
        sections={sections}
        keyExtractor={(i) => i.id}
        stickySectionHeadersEnabled={false}
        contentContainerStyle={styles.list}
        ListHeaderComponent={
          <>
            <MText tone="secondary" style={styles.sub}>
              {COPY.sub}
            </MText>
            {message && <MText style={styles.message}>{message}</MText>}
          </>
        }
        renderSectionHeader={({ section }) => (
          <MText bold accessibilityRole="header" style={styles.section}>
            {section.title}
          </MText>
        )}
        renderItem={({ item, section }) =>
          !ctx ? null : section.key === 'due' ? (
            <RedoCard
              ctx={ctx}
              item={item}
              onFull={() => void tried(item, item.outOf)}
              onSome={() => setTrying(item)}
              onNotNow={() => void notNow(item)}
              onRemove={() => void remove(item)}
            />
          ) : (
            <View style={[styles.line, { borderTopColor: theme.colors.cardBorder }]}>
              <View style={styles.lineText}>
                <MText style={styles.lineTitle}>{itemTitle(ctx, item)}</MText>
                <MText tone="secondary" style={styles.lineEnd}>
                  {redoDetail(item, ctx.model)}
                </MText>
              </View>
              <MText tone="secondary" style={styles.lineEnd}>
                {section.key === 'won'
                  ? COPY.won(wonBackFor(item))
                  : COPY.when(daysBetween(ctx.model.todayISO, dueOf(ctx, item)))}
              </MText>
            </View>
          )
        }
      />
    </Surface>
  );
}

/** "Maths · P3 · Jan 2024 · Q6" */
function itemTitle(ctx: LogContext, item: RedoItem): string {
  return [
    paperTitle(paperRowFor(ctx.model, item)),
    item.series ? seriesLabel(item.series) : null,
    item.label,
  ]
    .filter(Boolean)
    .join(' · ');
}

const dueOf = (ctx: LogContext, item: RedoItem) =>
  effectiveDueDate(item, paperRowFor(ctx.model, item)?.date ?? null, ctx.model.todayISO);

function RedoCard({
  ctx,
  item,
  onFull,
  onSome,
  onNotNow,
  onRemove,
}: {
  ctx: LogContext;
  item: RedoItem;
  onFull: () => void;
  onSome: () => void;
  onNotNow: () => void;
  onRemove: () => void;
}) {
  const { theme } = useTheme();
  const title = itemTitle(ctx, item);
  const progress = redoProgress(item);
  const subject = ctx.subjects.find((s) => s.id === item.subjectId);
  // The exact paper and mark scheme when we have them, else the subject's past-papers page.
  const pdfs = getPaperPdfs(item.paperId, item.series);
  const link = pdfs?.qp ?? (subject && getPastPaperLink(subject.examLevel, subject.name));

  const open = (url: string) => {
    void logEvent('past_paper_link_opened', buildPastPaperLinkOpened({ source: 'redo' }));
    void Linking.openURL(url).catch(() => {});
  };

  return (
    <View
      style={[
        styles.card,
        {
          backgroundColor: theme.colors.cardBg,
          borderRadius: theme.radii.card,
        },
      ]}
    >
      <MText bold style={styles.cardTitle}>
        {title}
      </MText>
      <MText tone="secondary" style={styles.cardLine}>
        {COPY.lost(item.lostAtLog, item.outOf, item.reason)}
      </MText>
      <MText style={styles.cardLine}>{redoDetail(item, ctx.model)}</MText>
      {isQuickRedo(item) && <MText style={styles.cardLine}>{COPY.quickJob}</MText>}
      <MText tone="secondary" style={styles.cardLine}>
        {progress.retry ? COPY.retry(progress.tryNo) : COPY.step(progress.step, progress.total)}
      </MText>
      <View style={styles.actions}>
        <Button
          label={COPY.full}
          a11yLabel={COPY.a11y(COPY.full, title)}
          onPress={onFull}
          style={styles.half}
        />
        <Button
          kind="outline"
          label={COPY.some}
          a11yLabel={COPY.a11y(COPY.some, title)}
          onPress={onSome}
          style={styles.half}
        />
      </View>
      <View style={styles.links}>
        {link && (
          <Button
            kind="text"
            label={COPY.openPaper}
            a11yLabel={COPY.a11y(COPY.openPaper, title)}
            onPress={() => open(link)}
            style={styles.link}
          />
        )}
        {pdfs && (
          <Button
            kind="text"
            label={COPY.markScheme}
            a11yLabel={COPY.a11y(COPY.markScheme, title)}
            onPress={() => open(pdfs.ms)}
            style={styles.link}
          />
        )}
        <Button
          kind="text"
          label={COPY.notNow}
          a11yLabel={COPY.a11y(COPY.notNow, title)}
          onPress={onNotNow}
          style={styles.link}
        />
        <Button
          kind="text"
          label={COPY.remove}
          a11yLabel={COPY.a11y(COPY.remove, title)}
          onPress={onRemove}
          style={styles.link}
        />
      </View>
    </View>
  );
}

/** "Dropped some": how many this time. Typing the full marks counts as full marks. */
function TryForm({
  item,
  title,
  onSave,
  onCancel,
}: {
  item: RedoItem;
  title: string;
  onSave: (got: number) => void;
  onCancel: () => void;
}) {
  const [got, setGot] = useState('');
  const [error, setError] = useState<string | null>(null);
  const problem = validateMarks(toNumber(got), item.outOf);

  const save = () => {
    if (problem === 'got_over' && item.outOf === item.lostAtLog) {
      setError(COPY.tooManyBack(item.lostAtLog));
    } else if (problem === 'got_over') setError(LOG_COPY.errors.got_over(item.outOf));
    else if (problem) setError(LOG_COPY.errors[problem]);
    else onSave(Number(got));
  };
  return (
    <>
      <Header
        title={COPY.tryTitle(item.label, item.lostAtLog, item.outOf)}
        onBack={onCancel}
        backLabel={LOG_COPY.back}
      />
      <MText tone="secondary">{title}</MText>
      <View style={styles.spacer} />
      <View style={styles.tryFields}>
        <NumberField
          value={got}
          caption={LOG_COPY.got}
          a11yLabel={LOG_COPY.gotA11y(got)}
          active
          onPress={() => setGot('')}
        />
        <MText bold style={styles.tryOf}>
          / {item.outOf}
        </MText>
      </View>
      {error && (
        <MText tone="error" accessibilityRole="alert" style={styles.cardLine}>
          {error}
        </MText>
      )}
      <Keypad
        onKey={(k) => {
          setError(null);
          setGot((v) => applyKey(v, k, false));
        }}
      />
      <Button
        label={problem ? LOG_COPY.saveBlank : LOG_COPY.save(Number(got), item.outOf)}
        onPress={save}
        dimmed={!!problem}
        style={styles.trySave}
      />
    </>
  );
}

const styles = StyleSheet.create({
  list: { paddingBottom: 90 },
  sub: { fontSize: 14, lineHeight: 20 },
  message: { paddingVertical: 20, lineHeight: 21 },
  section: { fontSize: 18, marginTop: 18, marginBottom: 8 },
  card: { padding: 16, marginBottom: 10 },
  cardTitle: { fontSize: 16, lineHeight: 21, marginBottom: 2 },
  cardLine: { fontSize: 14, lineHeight: 19, marginTop: 2 },
  actions: { flexDirection: 'row', gap: 8, marginTop: 12 },
  half: { flex: 1 },
  links: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', marginTop: 2 },
  link: { minHeight: 44, paddingHorizontal: 4, paddingVertical: 8 },
  line: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: 44,
    paddingVertical: 8,
    borderTopWidth: StyleSheet.hairlineWidth,
    gap: 10,
  },
  lineText: { flex: 1 },
  lineTitle: { fontSize: 14 },
  lineEnd: { fontSize: 13 },
  spacer: { flexGrow: 1 },
  tryFields: { flexDirection: 'row', alignItems: 'center', gap: 10, marginVertical: 8 },
  tryOf: { fontSize: 24 },
  trySave: { marginTop: 8 },
});
