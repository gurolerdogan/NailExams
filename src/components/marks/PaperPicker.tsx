import React, { useRef } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';

import { LOG_COPY as COPY, SOURCE_LABEL } from '../../constants/marksCopy';
import { WHOLE_SUBJECT_PAPER_ID } from '../../data/paperMap';
import type { EvidenceSource } from '../../types/marks';
import { seriesLabel, seriesOptions } from '../../utils/series';
import { boardShort, subjectDisplayName } from '../../utils/subjectDisplay';
import type { LogContext, LogDraft } from './logDraft';
import { visiblePapers } from './logDraft';
import { Button, Chip, MText } from './ui';

type Option = { key: string; label: string; a11yLabel?: string; selected: boolean };

/** One line of chips that starts scrolled to the selected one. */
function ChipRow({
  title,
  options,
  onPick,
}: {
  title: string;
  options: Option[];
  onPick: (key: string) => void;
}) {
  const scroll = useRef<ScrollView>(null);
  const placed = useRef(false);
  return (
    <View style={styles.block}>
      <MText tone="secondary" style={styles.rowTitle}>
        {title}
      </MText>
      <ScrollView
        ref={scroll}
        horizontal
        showsHorizontalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={styles.chipRow}
      >
        {options.map((o) => (
          <Chip
            key={o.key}
            label={o.label}
            a11yLabel={o.a11yLabel}
            selected={o.selected}
            onPress={() => onPick(o.key)}
            onLayout={
              o.selected
                ? (e) => {
                    if (placed.current) return;
                    placed.current = true;
                    const x = e.nativeEvent.layout.x;
                    if (x > 160) scroll.current?.scrollTo({ x: x - 60, animated: false });
                  }
                : undefined
            }
          />
        ))}
      </ScrollView>
    </View>
  );
}

/** "Oct 2025" and what its two links open. */
export type PdfLinks = { series: string; onPaper: () => void; onScheme: () => void };

type Props = {
  ctx: LogContext;
  draft: LogDraft;
  onSubject: (subjectId: string) => void;
  onPaper: (paperId: string) => void;
  onSource: (source: EvidenceSource, series?: string) => void;
  /** Absent = no past-paper page for this subject. */
  onOpenPapers?: () => void;
  /** The picked series' own PDFs, when we have them: shown instead of the subject's page. */
  pdfLinks?: PdfLinks;
  onDone: () => void;
};

export default function PaperPicker({
  ctx,
  draft,
  onSubject,
  onPaper,
  onSource,
  onOpenPapers,
  pdfLinks,
  onDone,
}: Props) {
  const papers = visiblePapers(ctx);
  const subjects = ctx.subjects.filter((s) => papers.some((p) => p.subjectId === s.id));
  const names = subjects.map((s) => subjectDisplayName(s.name));
  const mine = papers.filter((p) => p.subjectId === draft.subjectId);
  const row = mine.find((p) => p.paper.id === draft.paperId);

  const subjectOptions = subjects.map((s, i) => {
    const twice = names.indexOf(names[i]) !== names.lastIndexOf(names[i]);
    const board = boardShort(s.name);
    return {
      key: s.id,
      label: twice && board ? `${names[i]} (${board})` : names[i],
      selected: s.id === draft.subjectId,
    };
  });
  const paperOptions = mine.map(({ paper }) => ({
    key: paper.id,
    label: paper.id === WHOLE_SUBJECT_PAPER_ID ? paper.name : paper.short,
    a11yLabel: paper.name,
    selected: paper.id === draft.paperId,
  }));
  const seriesChips = row
    ? seriesOptions(row.paper, ctx.model.todayISO).map((s) => ({
        key: s,
        label: seriesLabel(s),
        selected: draft.source === 'past_paper' && draft.series === s,
      }))
    : [];

  return (
    <>
      <ScrollView style={styles.body} keyboardShouldPersistTaps="handled">
        <ChipRow title={COPY.subjectRow} options={subjectOptions} onPick={onSubject} />
        {mine.length > 0 && (
          <ChipRow
            key={draft.subjectId}
            title={row ? `${COPY.paperRow} · ${row.paper.name}` : COPY.paperRow}
            options={paperOptions}
            onPick={onPaper}
          />
        )}
        {row && (
          <>
            {seriesChips.length > 0 && (
              <ChipRow
                key={`${row.key}-series`}
                title={COPY.seriesRow}
                options={seriesChips}
                onPick={(s) => onSource('past_paper', s)}
              />
            )}
            <View style={styles.wrap}>
              {(['specimen', 'mock', 'other'] as const).map((s) => (
                <Chip
                  key={s}
                  label={SOURCE_LABEL[s]}
                  selected={draft.source === s}
                  onPress={() => onSource(s)}
                />
              ))}
            </View>
          </>
        )}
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
            <Button
              kind="text"
              label={COPY.openPapers}
              onPress={onOpenPapers}
              style={styles.link}
            />
          )
        )}
      </ScrollView>
      <Button label={COPY.done} onPress={onDone} dimmed={!row} style={styles.done} />
    </>
  );
}

const styles = StyleSheet.create({
  body: { flexShrink: 1 },
  block: { marginTop: 8 },
  rowTitle: { fontSize: 13, marginBottom: 6 },
  chipRow: { gap: 8, paddingRight: 20 },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 10 },
  link: { alignSelf: 'flex-start', paddingHorizontal: 0, marginTop: 4 },
  pair: { flexDirection: 'row', gap: 8, marginTop: 16 },
  half: { flex: 1 },
  done: { marginTop: 14 },
});
