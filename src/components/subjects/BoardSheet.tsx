import React from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, View } from 'react-native';

import { Text } from '../ui/Text';
import {
  BOARD_SHORT_LABEL,
  defaultBoardFor,
  isInternationalOnly,
  type Board,
  type BoardOption,
  type IndexedSubject,
} from '../../data/subjectIndex';
import type { SubjectPick } from './subjectPicks';
import type { PickerColors } from './pickerColors';

const BOARD_LABEL: Record<Board, string> = {
  AQA: 'AQA',
  Edexcel: 'Edexcel (Pearson)',
  OCR: 'OCR',
  'Edexcel International': 'Pearson Edexcel International',
};

type Props = {
  entry: IndexedSubject | null;
  /** The subject's current pick, if it is already selected. */
  current?: SubjectPick;
  colors: PickerColors;
  onPick: (option: BoardOption, notSure: boolean) => void;
  onRemove: () => void;
  onClose: () => void;
};

/** Bottom sheet: "{Subject}: which exam board?" — only that subject's boards. */
export default function BoardSheet({ entry, current, colors, onPick, onRemove, onClose }: Props) {
  if (!entry) return null;

  const ialOnly = isInternationalOnly(entry);
  const hasIal = entry.boards.some((b) => b.board === 'Edexcel International');
  const fallback = defaultBoardFor(entry);
  const showNotSure = !ialOnly && !!fallback && entry.boards.length >= 2;

  const subtitleFor = (board: Board): string | null => {
    if (board === 'Edexcel International')
      return ialOnly ? null : 'International A Level. Units like P1, M1 or Unit 4';
    if (board === 'Edexcel' && entry.level === 'A_LEVEL' && hasIal) return 'UK A Level';
    return null;
  };

  const tick = (on: boolean) =>
    on ? <Text style={[styles.tick, { color: colors.text }]}>✓</Text> : null;

  return (
    <Modal visible transparent animationType="slide" onRequestClose={onClose}>
      <Pressable style={styles.overlay} onPress={onClose} accessibilityLabel="Close">
        <Pressable style={[styles.sheet, { backgroundColor: colors.surface }]} onPress={() => {}}>
          <ScrollView bounces={false} contentContainerStyle={styles.sheetContent}>
            <View style={[styles.grabber, { backgroundColor: colors.border }]} />
            <Text style={[styles.title, { color: colors.text }]} accessibilityRole="header">
              {entry.subject}: which exam board?
            </Text>
            <Text style={[styles.helper, { color: colors.muted }]}>
              {ialOnly
                ? 'We have the International A Level (Pearson Edexcel) for this one so far.'
                : "It's on your past papers, or ask your teacher."}
            </Text>

            {entry.boards.map((option) => {
              const sub = subtitleFor(option.board);
              const selected = !!current && !current.notSure && current.board === option.board;
              return (
                <Pressable
                  key={option.board}
                  style={[styles.row, { borderBottomColor: colors.border }]}
                  onPress={() => onPick(option, false)}
                  accessibilityRole="button"
                  accessibilityState={{ selected }}
                >
                  <View style={styles.rowText}>
                    <Text style={[styles.rowLabel, { color: colors.text }]}>
                      {BOARD_LABEL[option.board]}
                    </Text>
                    {sub && <Text style={[styles.rowSub, { color: colors.muted }]}>{sub}</Text>}
                  </View>
                  {tick(selected)}
                </Pressable>
              );
            })}

            {showNotSure && fallback && (
              <>
                <View style={[styles.divider, { backgroundColor: colors.border }]} />
                <Pressable
                  style={[styles.row, { borderBottomColor: colors.border }]}
                  onPress={() => onPick(fallback, true)}
                  accessibilityRole="button"
                  accessibilityState={{ selected: !!current?.notSure }}
                >
                  <View style={styles.rowText}>
                    <Text style={[styles.rowLabel, { color: colors.text }]}>Not sure yet</Text>
                    <Text style={[styles.rowSub, { color: colors.muted }]}>
                      We'll use {BOARD_SHORT_LABEL[fallback.board]} for now. You can change it later
                      in Settings.
                    </Text>
                  </View>
                  {tick(!!current?.notSure)}
                </Pressable>
              </>
            )}

            {current && (
              <Pressable style={styles.row} onPress={onRemove} accessibilityRole="button">
                <Text style={[styles.rowLabel, styles.remove]}>Remove subject</Text>
              </Pressable>
            )}

            <Pressable
              style={[styles.cancel, { backgroundColor: colors.inputBg }]}
              onPress={onClose}
              accessibilityRole="button"
            >
              <Text style={[styles.cancelText, { color: colors.text }]}>Cancel</Text>
            </Pressable>
          </ScrollView>
        </Pressable>
      </Pressable>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.35)', justifyContent: 'flex-end' },
  sheet: { borderTopLeftRadius: 28, borderTopRightRadius: 28, maxHeight: '85%' },
  sheetContent: { paddingHorizontal: 20, paddingTop: 8, paddingBottom: 34 },
  grabber: { alignSelf: 'center', width: 36, height: 4, borderRadius: 2, marginBottom: 14 },
  title: { fontSize: 21, lineHeight: 27, fontWeight: '800', marginBottom: 4 },
  helper: { fontSize: 15, lineHeight: 21, marginBottom: 10 },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 14,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: 'transparent',
    minHeight: 48,
  },
  rowText: { flex: 1, paddingRight: 12 },
  rowLabel: { fontSize: 17, fontWeight: '600' },
  rowSub: { fontSize: 14, marginTop: 2, lineHeight: 19 },
  tick: { fontSize: 17, fontWeight: '700' },
  divider: { height: 6, marginHorizontal: -20, opacity: 0.5 },
  remove: { color: '#D92D20' },
  cancel: { marginTop: 14, borderRadius: 18, paddingVertical: 16, alignItems: 'center' },
  cancelText: { fontSize: 16, fontWeight: '700' },
});
