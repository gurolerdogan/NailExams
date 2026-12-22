import React from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';

import { LOG_COPY as COPY } from '../../constants/marksCopy';
import type { EvidenceSource } from '../../types/marks';
import { boardShort, subjectDisplayName } from '../../utils/subjectDisplay';
import type { PaperMarks } from '../../utils/marksReadiness';
import type { LogContext, LogDraft } from './logDraft';
import { visiblePapers } from './logDraft';
import { Button, Chip, MText } from './ui';
import YearGrid from './YearGrid';

/** "Which paper?": every paper under its subject. A tap goes straight on to its years. */
export function PaperPicker({
  ctx,
  draft,
  onPaper,
}: {
  ctx: LogContext;
  draft: LogDraft;
  onPaper: (row: PaperMarks) => void;
}) {
  const papers = visiblePapers(ctx);
  const groups = ctx.subjects
    .map((s) => ({ s, rows: papers.filter((p) => p.subjectId === s.id) }))
    .filter((g) => g.rows.length > 0);
  const names = groups.map((g) => subjectDisplayName(g.s.name));
  const nameOf = (i: number) => {
    const twice = names.indexOf(names[i]) !== names.lastIndexOf(names[i]);
    const board = boardShort(groups[i].s.name);
    return twice && board ? `${names[i]} (${board})` : names[i];
  };
  const chip = (row: PaperMarks, label: string, a11yLabel: string) => (
    <Chip
      key={row.key}
      label={label}
      a11yLabel={a11yLabel}
      selected={row.subjectId === draft.subjectId && row.paper.id === draft.paperId}
      onPress={() => onPaper(row)}
      style={styles.paper}
    />
  );
  const named = groups.map((g, i) => ({ ...g, name: nameOf(i) }));
  const many = named.filter((g) => g.rows.length > 1);
  const single = named.filter((g) => g.rows.length === 1);

  return (
    <ScrollView style={styles.body}>
      {many.map((g) => (
        <View key={g.s.id}>
          <MText bold accessibilityRole="header" style={styles.subject}>
            {g.name}
          </MText>
          <View style={styles.wrap}>
            {g.rows.map((r) => chip(r, r.paper.short, `${g.name}, ${r.paper.name}`))}
          </View>
        </View>
      ))}
      {single.length > 0 && (
        <>
          {many.length > 0 && (
            <MText bold accessibilityRole="header" style={styles.subject}>
              {COPY.moreSubjects}
            </MText>
          )}
          <View style={styles.wrap}>{single.map((g) => chip(g.rows[0], g.name, g.name))}</View>
        </>
      )}
    </ScrollView>
  );
}

/** "Oct 2025" and what its two links open. */
export type PdfLinks = { series: string; onPaper: () => void; onScheme: () => void };

/** "Which year?": stays open after a tap, so the paper and mark scheme of that year can be opened. */
export function YearPicker({
  ctx,
  draft,
  row,
  onSource,
  onOpenPapers,
  pdfLinks,
  onDone,
}: {
  ctx: LogContext;
  draft: LogDraft;
  row: PaperMarks;
  onSource: (source: EvidenceSource, series?: string) => void;
  /** Absent = no past-paper page for this subject. */
  onOpenPapers?: () => void;
  /** The picked series' own PDFs, when we have them: shown instead of the subject's page. */
  pdfLinks?: PdfLinks;
  onDone: () => void;
}) {
  return (
    <>
      <ScrollView style={styles.body}>
        <YearGrid
          paper={row.paper}
          todayISO={ctx.model.todayISO}
          source={draft.source}
          series={draft.series}
          others={['specimen', 'mock', 'other'] as const}
          onYear={(y) => onSource('past_paper', y)}
          onOther={(s) => onSource(s)}
        />
      </ScrollView>
      {pdfLinks ? (
        <View style={styles.pair}>
          <Button
            kind="outline"
            label={COPY.questionPaper}
            a11yLabel={COPY.openPaper(pdfLinks.series)}
            onPress={pdfLinks.onPaper}
            style={styles.half}
          />
          <Button
            kind="outline"
            label={COPY.markScheme}
            onPress={pdfLinks.onScheme}
            style={styles.half}
          />
        </View>
      ) : (
        onOpenPapers && (
          <Button kind="text" label={COPY.openPapers} onPress={onOpenPapers} style={styles.link} />
        )
      )}
      <Button label={COPY.done} onPress={onDone} style={styles.done} />
    </>
  );
}

const styles = StyleSheet.create({
  body: { flexGrow: 0, flexShrink: 1 },
  subject: { fontSize: 16, marginTop: 10, marginBottom: 8 },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 4 },
  paper: { minWidth: 56 },
  link: { alignSelf: 'flex-start', paddingHorizontal: 0 },
  pair: { flexDirection: 'row', gap: 8, marginTop: 8 },
  half: { flex: 1 },
  done: { marginTop: 8 },
});
