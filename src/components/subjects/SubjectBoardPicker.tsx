/**
 * Subject first, then board (2.0). Shared by onboarding step 2 and Settings → Edit subjects.
 * Spec + copy: org/specs/2.0-onboarding.md. Pure logic lives in subjectPicks.ts.
 *
 * Controlled: the screen owns `picks` and decides what to do with them (navigate / save).
 */
import React, { useMemo, useState } from 'react';
import { Alert, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';

import type { ExamLevel } from '../../types/models';
import {
  getSubjectIndex,
  isInternationalOnly,
  matchesQuery,
  POPULAR_SUBJECTS,
  type BoardOption,
  type IndexedSubject,
} from '../../data/subjectIndex';
import { TILE_PALETTE } from '../../constants/palette';
import BoardSheet from './BoardSheet';
import type { PickerColors } from './pickerColors';
import {
  CAP_COPY,
  WARN_COPY,
  capFor,
  chipA11yLabel,
  chipParts,
  hitsWarning,
  makePick,
  removePick,
  upsertPick,
  type SubjectPick,
} from './subjectPicks';

type Props = {
  level: ExamLevel;
  picks: SubjectPick[];
  onChange: (picks: SubjectPick[]) => void;
  colors: PickerColors;
  /** Rendered above the (sticky) search field: title, step dots… */
  header?: React.ReactNode;
  /** Space under the list so the screen's sticky footer never covers the last row. */
  bottomInset?: number;
  onSheetShown?: (entry: IndexedSubject) => void;
  onPicked?: (pick: SubjectPick) => void;
};

export default function SubjectBoardPicker({
  level,
  picks,
  onChange,
  colors,
  header,
  bottomInset = 24,
  onSheetShown,
  onPicked,
}: Props) {
  const index = useMemo(() => getSubjectIndex(level), [level]);
  const [query, setQuery] = useState('');
  const [sheetSubject, setSheetSubject] = useState<string | null>(null);

  const cap = capFor(level);
  const atCap = picks.length >= cap;
  const pickIndex = (subject: string) => picks.findIndex((p) => p.subject === subject);

  const popular = useMemo(() => {
    const by = new Map(index.map((e) => [e.subject, e]));
    return POPULAR_SUBJECTS[level].map((s) => by.get(s)).filter((e): e is IndexedSubject => !!e);
  }, [index, level]);
  const rest = useMemo(() => {
    const pop = new Set(popular.map((e) => e.subject));
    return index.filter((e) => !pop.has(e.subject));
  }, [index, popular]);
  const results = useMemo(
    () => (query.trim() ? index.filter((e) => matchesQuery(e, query)) : []),
    [index, query],
  );

  const sheetEntry = sheetSubject ? (index.find((e) => e.subject === sheetSubject) ?? null) : null;
  const sheetCurrent = sheetSubject ? picks.find((p) => p.subject === sheetSubject) : undefined;

  const openSheet = (entry: IndexedSubject) => {
    setSheetSubject(entry.subject);
    onSheetShown?.(entry);
  };

  const commit = (pick: SubjectPick, isNew: boolean) => {
    onChange(upsertPick(picks, pick));
    onPicked?.(pick);
    if (isNew && hitsWarning(level, picks.length)) {
      Alert.alert(WARN_COPY.title, WARN_COPY.body, [{ text: WARN_COPY.button }]);
    }
  };

  const onRowPress = (entry: IndexedSubject) => {
    if (pickIndex(entry.subject) !== -1) {
      openSheet(entry);
      return;
    }
    if (atCap) {
      Alert.alert(CAP_COPY[level].title, CAP_COPY[level].body, [{ text: 'OK' }]);
      return;
    }
    if (entry.boards.length === 1 && !isInternationalOnly(entry)) {
      commit(makePick(entry, entry.boards[0], false), true);
      return;
    }
    openSheet(entry);
  };

  const onSheetPick = (option: BoardOption, notSure: boolean) => {
    if (!sheetEntry) return;
    const prev = sheetCurrent;
    setSheetSubject(null);
    if (prev && prev.catalogName === option.catalogName && prev.notSure === notSure) return;
    commit(makePick(sheetEntry, option, notSure), !prev);
  };

  const onSheetRemove = () => {
    if (sheetSubject) onChange(removePick(picks, sheetSubject));
    setSheetSubject(null);
  };

  const renderRow = (entry: IndexedSubject) => {
    const i = pickIndex(entry.subject);
    const selected = i !== -1;
    const palette = selected ? TILE_PALETTE[i % TILE_PALETTE.length] : null;
    const pick = selected ? picks[i] : undefined;
    return (
      <Pressable
        key={entry.subject}
        style={[
          styles.row,
          { borderBottomColor: colors.border },
          !selected && atCap && styles.dimmed,
        ]}
        onPress={() => onRowPress(entry)}
        accessibilityRole="button"
        accessibilityState={{ selected }}
        accessibilityLabel={
          pick ? `${entry.subject}, selected. ${chipA11yLabel(pick)}` : entry.subject
        }
      >
        <View
          style={[
            styles.dot,
            palette
              ? { backgroundColor: palette.text, borderColor: palette.text }
              : { borderColor: colors.border },
          ]}
        />
        <Text style={[styles.rowName, { color: colors.text }]} numberOfLines={1}>
          {entry.subject}
        </Text>
        {selected && (
          <View style={[styles.check, { backgroundColor: colors.accent }]}>
            <Text style={[styles.checkMark, { color: colors.accentText }]}>✓</Text>
          </View>
        )}
      </Pressable>
    );
  };

  const sectionLabel = (text: string) => (
    <Text style={[styles.sectionLabel, { color: colors.muted }]} accessibilityRole="header">
      {text}
    </Text>
  );

  const body = () => {
    if (index.length === 0) {
      return (
        <Text style={[styles.empty, { color: colors.muted }]}>
          Subjects didn't load. Close the app and try again.
        </Text>
      );
    }
    if (query.trim()) {
      if (results.length === 0) {
        return (
          <View style={styles.noResult}>
            <Text style={[styles.noResultTitle, { color: colors.text }]}>
              No subject called "{query.trim()}" yet.
            </Text>
            <Text style={[styles.noResultBody, { color: colors.muted }]}>
              Try a shorter word, like "bio". We're adding more subjects over time.
            </Text>
          </View>
        );
      }
      return <View>{results.map(renderRow)}</View>;
    }
    return (
      <View>
        {popular.length > 0 && sectionLabel('Popular')}
        {popular.map(renderRow)}
        {sectionLabel('All subjects')}
        {rest.map(renderRow)}
      </View>
    );
  };

  return (
    <>
      <ScrollView
        style={[styles.scroll, { backgroundColor: colors.bg }]}
        contentContainerStyle={[styles.content, { paddingBottom: bottomInset }]}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        stickyHeaderIndices={[1]}
      >
        <View>{header}</View>

        <View style={[styles.searchWrap, { backgroundColor: colors.bg }]}>
          <TextInput
            style={[styles.search, { backgroundColor: colors.inputBg, color: colors.inputText }]}
            value={query}
            onChangeText={setQuery}
            placeholder="Search subjects"
            placeholderTextColor={colors.muted}
            autoCorrect={false}
            autoCapitalize="none"
            returnKeyType="search"
            clearButtonMode="while-editing"
            accessibilityLabel="Search subjects"
          />
        </View>

        {picks.length > 0 && (
          <View style={styles.chips}>
            {picks.map((p, i) => {
              const palette = TILE_PALETTE[i % TILE_PALETTE.length];
              const parts = chipParts(p);
              const entry = index.find((e) => e.subject === p.subject);
              return (
                <View
                  key={p.catalogName}
                  style={[
                    styles.chip,
                    { backgroundColor: palette.bg },
                    p.notSure ? { borderColor: palette.text, borderStyle: 'dashed' } : null,
                  ]}
                >
                  <Pressable
                    style={styles.chipBody}
                    onPress={entry ? () => openSheet(entry) : undefined}
                    disabled={!entry}
                    accessibilityRole={entry ? 'button' : 'text'}
                    accessibilityLabel={chipA11yLabel(p)}
                  >
                    <Text style={[styles.chipSubject, { color: palette.text }]} numberOfLines={1}>
                      {parts.subject}
                    </Text>
                    {parts.board ? (
                      <Text style={[styles.chipBoard, { color: palette.text }]} numberOfLines={1}>
                        {` · ${parts.board}`}
                      </Text>
                    ) : null}
                  </Pressable>
                  <Pressable
                    onPress={() => onChange(removePick(picks, p.subject))}
                    hitSlop={8}
                    style={styles.chipX}
                    accessibilityRole="button"
                    accessibilityLabel={`Remove ${p.subject}`}
                  >
                    <Text style={[styles.chipXText, { color: palette.text }]}>×</Text>
                  </Pressable>
                </View>
              );
            })}
          </View>
        )}

        {body()}
      </ScrollView>

      <BoardSheet
        entry={sheetEntry}
        current={sheetCurrent}
        colors={colors}
        onPick={onSheetPick}
        onRemove={onSheetRemove}
        onClose={() => setSheetSubject(null)}
      />
    </>
  );
}

const styles = StyleSheet.create({
  scroll: { flex: 1 },
  content: { paddingHorizontal: 16, paddingTop: 20 },

  searchWrap: { paddingVertical: 8 },
  search: { borderRadius: 12, paddingHorizontal: 14, paddingVertical: 11, fontSize: 15 },

  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, paddingTop: 6, paddingBottom: 4 },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    maxWidth: '100%',
    borderRadius: 16,
    borderWidth: 1.5,
    borderColor: 'transparent',
    paddingLeft: 12,
    paddingRight: 4,
    minHeight: 32,
  },
  chipBody: { flexDirection: 'row', alignItems: 'center', flexShrink: 1, paddingVertical: 6 },
  chipSubject: { fontSize: 13, fontWeight: '600', flexShrink: 1 },
  chipBoard: { fontSize: 13, fontWeight: '600', flexShrink: 0 },
  chipX: { paddingHorizontal: 8, paddingVertical: 4 },
  chipXText: { fontSize: 17, fontWeight: '600', lineHeight: 20 },

  sectionLabel: {
    fontSize: 12,
    fontWeight: '600',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
    marginTop: 18,
    marginBottom: 2,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    minHeight: 48,
    paddingVertical: 12,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  dimmed: { opacity: 0.4 },
  dot: { width: 12, height: 12, borderRadius: 6, borderWidth: 1.5 },
  rowName: { flex: 1, fontSize: 16 },
  check: {
    width: 22,
    height: 22,
    borderRadius: 11,
    alignItems: 'center',
    justifyContent: 'center',
  },
  checkMark: { fontSize: 12, fontWeight: '700' },

  noResult: { paddingTop: 24, gap: 6 },
  noResultTitle: { fontSize: 15, fontWeight: '600' },
  noResultBody: { fontSize: 13, lineHeight: 18 },
  empty: { paddingTop: 24, fontSize: 14, textAlign: 'center' },
});
