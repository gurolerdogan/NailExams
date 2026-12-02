import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Alert,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useRoute, type RouteProp } from '@react-navigation/native';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import { saveProfile } from '../services/storage/nailexamsStorage';
import { logEvent } from '../services/logging/logEvent';
import { now } from '../utils/time';
import { getPaperDate, setPaperDate } from '../utils/examDates';
import { getPapers, paperKey, WHOLE_SUBJECT_PAPER_ID } from '../data/paperMap';
import { TILE_PALETTE } from '../constants/palette';
import type { SettingsStackParamList } from '../navigation/SettingsNavigator';
import type { Theme } from '../themes';

// TODO(R2 copy): swap in org/specs/2.0-readiness-copy.md when it lands.
const COPY = {
  hint: 'Add a date for each exam paper. Use your mock dates now, swap in the real ones later.',
  setDate: 'Set date',
  passed: 'Passed',
  notSitting: 'Not sitting',
};

const MONTH_NAMES = [
  'January','February','March','April','May','June',
  'July','August','September','October','November','December',
];
const DAY_HEADERS = ['M','T','W','T','F','S','S'];

function toISODate(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;
}

function daysUntil(iso: string): number {
  const today = new Date(); today.setHours(0,0,0,0);
  const target = new Date(iso + 'T00:00:00');
  return Math.round((target.getTime() - today.getTime()) / 86400000);
}

function dayOfWeekMon(d: Date): number { return (d.getDay() + 6) % 7; }

function createStyles(theme: Theme) {
  return StyleSheet.create({
    container: { flex: 1, backgroundColor: theme.colors.screenBg },
    content: { padding: 16, paddingBottom: 40 },
    hint: { fontSize: 13, color: theme.colors.textMuted, marginBottom: 20, lineHeight: 19 },

    subjectRow: {
      flexDirection: 'row', alignItems: 'center', gap: 12,
      backgroundColor: theme.colors.cardBg, borderRadius: 12,
      padding: 14, marginBottom: 8,
    },
    dot: { width: 28, height: 28, borderRadius: 8, alignItems: 'center', justifyContent: 'center', flexShrink: 0 },
    dotInner: { width: 9, height: 9, borderRadius: 4 },
    subjectName: { flex: 1, fontSize: 14, fontWeight: '500', color: theme.colors.textPrimary },
    dateLabel: { fontSize: 13, color: theme.colors.textMuted },
    dateLabelSet: { fontSize: 13, color: theme.colors.accent, fontWeight: '600' },
    clearBtn: { padding: 4 },
    clearBtnText: { fontSize: 16, color: theme.colors.textMuted },

    // Mapped subject: header + one row per paper
    group: { marginBottom: 10 },
    groupHeader: { flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 4, marginBottom: 8 },
    groupName: { flex: 1, fontSize: 14, fontWeight: '700', color: theme.colors.textPrimary },
    paperRow: {
      flexDirection: 'row', alignItems: 'center', gap: 10,
      backgroundColor: theme.colors.cardBg, borderRadius: 12,
      paddingVertical: 12, paddingHorizontal: 14, marginBottom: 6,
    },
    paperShort: { fontSize: 12, fontWeight: '700', minWidth: 30 },
    paperName: { flex: 1, fontSize: 13, color: theme.colors.textPrimary },

    // Picker modal
    overlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.45)', justifyContent: 'flex-end' },
    picker: {
      backgroundColor: theme.colors.cardBg,
      borderTopLeftRadius: 24, borderTopRightRadius: 24,
      padding: 20, paddingBottom: 40,
    },
    pickerTitle: { fontSize: 16, fontWeight: '600', color: theme.colors.textPrimary, marginBottom: 16 },
    monthHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 10 },
    monthNav: { padding: 6 },
    monthNavText: { fontSize: 22, color: '#185FA5', fontWeight: '300' },
    monthLabel: { fontSize: 14, fontWeight: '600', color: theme.colors.textPrimary },
    calGrid: { flexDirection: 'row', flexWrap: 'wrap' },
    dayHeader: { width: '14.28%', textAlign: 'center', fontSize: 10, fontWeight: '500', color: theme.colors.textMuted, paddingBottom: 6 },
    dayCell: { width: '14.28%', aspectRatio: 1, alignItems: 'center', justifyContent: 'center', borderRadius: 8 },
    dayCellToday: { backgroundColor: theme.colors.divider },
    dayCellSelected: { backgroundColor: theme.colors.buttonPrimaryBg },
    dayCellPast: { opacity: 0.25 },
    dayText: { fontSize: 12, fontWeight: '500', color: theme.colors.textPrimary },
    dayTextSelected: { color: theme.colors.buttonPrimaryText },
    doneBtn: {
      backgroundColor: theme.colors.buttonPrimaryBg, borderRadius: 14,
      paddingVertical: 14, alignItems: 'center', marginTop: 16,
    },
    doneBtnText: { fontSize: 15, fontWeight: '600', color: theme.colors.buttonPrimaryText },
  });
}

type PickerTarget = { subjectId: string; paperId: string };

/**
 * Exam dates, one per paper (2.0). Subjects without a paper mapping keep one row and the 1.x
 * subject-wide format; old subject-wide dates show on every paper until one is edited
 * (src/utils/examDates.ts).
 */
export default function ExamDatesScreen() {
  const { profile, subjects, refreshUserData } = useAuth();
  const { theme } = useTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);
  const route = useRoute<RouteProp<SettingsStackParamList, 'ExamDates'>>();

  const examDates = profile?.examDates;
  const hidden = useMemo(() => new Set(profile?.hiddenPaperIds ?? []), [profile]);

  const [picker, setPicker] = useState<PickerTarget | null>(null);
  const [calMonth, setCalMonth] = useState(new Date().getMonth());
  const [calYear, setCalYear]   = useState(new Date().getFullYear());
  const [draftDate, setDraftDate] = useState<string | null>(null);

  const todayISO = toISODate(new Date());

  const openPicker = (subjectId: string, paperId: string) => {
    const existing = getPaperDate(examDates, subjectId, paperId);
    const base = existing ? new Date(existing + 'T00:00:00') : new Date();
    setCalMonth(base.getMonth());
    setCalYear(base.getFullYear());
    setDraftDate(existing);
    setPicker({ subjectId, paperId });
  };

  // Opened from Exam detail ("Edit exam date"): go straight to that paper's picker, once.
  const openedFor = useRef<string | null>(null);
  useEffect(() => {
    const p = route.params;
    if (!p?.subjectId || !p.paperId) return;
    const k = paperKey(p.subjectId, p.paperId);
    if (openedFor.current === k || !subjects.some((s) => s.id === p.subjectId)) return;
    openedFor.current = k;
    openPicker(p.subjectId, p.paperId);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [route.params, subjects]);

  const save = async (subjectId: string, paperId: string, date: string | null) => {
    const subject = subjects.find((s) => s.id === subjectId);
    if (!profile || !subject) return;
    const next = setPaperDate({ examDates: profile.examDates, subject, paperId, date });
    await saveProfile({ ...profile, examDates: next, updatedAt: now() });
    await refreshUserData();
    if (date) void logEvent('paper_date_set', { paper_id: paperId });
  };

  const confirmClear = (subjectId: string, paperId: string, label: string) => {
    Alert.alert('Clear date?', `Remove the exam date for ${label}?`, [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Remove', style: 'destructive', onPress: () => void save(subjectId, paperId, null) },
    ]);
  };

  const renderDate = (subjectId: string, paperId: string, label: string) => {
    const date = getPaperDate(examDates, subjectId, paperId);
    if (!date) return <Text style={styles.dateLabel}>{COPY.setDate}</Text>;
    const days = daysUntil(date);
    return (
      <>
        <Text style={[styles.dateLabelSet, days >= 0 && days < 14 && { color: '#E24B4A' }, days >= 14 && days < 30 && { color: '#EF9F27' }]}>
          {days >= 0 ? `${days}d` : COPY.passed}
        </Text>
        <Pressable style={styles.clearBtn} onPress={() => confirmClear(subjectId, paperId, label)}>
          <Text style={styles.clearBtnText}>×</Text>
        </Pressable>
      </>
    );
  };

  const calendarCells = useMemo(() => {
    const firstDay = new Date(calYear, calMonth, 1);
    const offset   = dayOfWeekMon(firstDay);
    const daysInMonth = new Date(calYear, calMonth + 1, 0).getDate();
    const cells: (number | null)[] = [];
    for (let i = 0; i < offset; i++) cells.push(null);
    for (let d = 1; d <= daysInMonth; d++) cells.push(d);
    return cells;
  }, [calYear, calMonth]);

  const changeMonth = (dir: 1 | -1) => {
    let m = calMonth + dir, y = calYear;
    if (m > 11) { m = 0; y++; }
    if (m < 0)  { m = 11; y--; }
    setCalMonth(m); setCalYear(y);
  };

  const pickerSubject = picker ? subjects.find((s) => s.id === picker.subjectId) : undefined;
  const pickerPaper = picker && pickerSubject
    ? getPapers(pickerSubject.name, pickerSubject.examLevel).find((p) => p.id === picker.paperId)
    : undefined;
  const pickerTitle = !pickerSubject
    ? 'Pick exam date'
    : pickerPaper && pickerPaper.id !== WHOLE_SUBJECT_PAPER_ID
      ? `${pickerSubject.name} · ${pickerPaper.name}`
      : pickerSubject.name;

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      <Text style={styles.hint}>{COPY.hint}</Text>

      {subjects.map((s, idx) => {
        const palette = TILE_PALETTE[idx % TILE_PALETTE.length];
        const papers  = getPapers(s.name, s.examLevel);

        // Unmapped subject: one row, as in 1.x.
        if (papers.length === 1 && papers[0].id === WHOLE_SUBJECT_PAPER_ID) {
          return (
            <Pressable key={s.id} style={styles.subjectRow} onPress={() => openPicker(s.id, WHOLE_SUBJECT_PAPER_ID)}>
              <View style={[styles.dot, { backgroundColor: palette.bg }]}>
                <View style={[styles.dotInner, { backgroundColor: palette.text }]} />
              </View>
              <Text style={styles.subjectName} numberOfLines={1}>{s.name}</Text>
              {renderDate(s.id, WHOLE_SUBJECT_PAPER_ID, s.name)}
            </Pressable>
          );
        }

        return (
          <View key={s.id} style={styles.group}>
            <View style={styles.groupHeader}>
              <View style={[styles.dot, { backgroundColor: palette.bg }]}>
                <View style={[styles.dotInner, { backgroundColor: palette.text }]} />
              </View>
              <Text style={styles.groupName} numberOfLines={1}>{s.name}</Text>
            </View>
            {papers.map((p) => {
              const isHidden = hidden.has(paperKey(s.id, p.id));
              return (
                <Pressable
                  key={p.id}
                  style={[styles.paperRow, isHidden && { opacity: 0.45 }]}
                  onPress={() => openPicker(s.id, p.id)}
                  accessibilityLabel={`${s.name} ${p.name}`}
                >
                  <Text style={[styles.paperShort, { color: palette.text }]}>{p.short}</Text>
                  <Text style={styles.paperName} numberOfLines={1}>{p.name}</Text>
                  {isHidden
                    ? <Text style={styles.dateLabel}>{COPY.notSitting}</Text>
                    : renderDate(s.id, p.id, `${s.name} ${p.short}`)}
                </Pressable>
              );
            })}
          </View>
        );
      })}

      {/* Calendar picker modal */}
      <Modal visible={!!picker} transparent animationType="slide" onRequestClose={() => setPicker(null)}>
        <Pressable style={styles.overlay} onPress={() => setPicker(null)}>
          <Pressable style={styles.picker} onPress={() => {}}>
            <Text style={styles.pickerTitle} numberOfLines={2}>{pickerTitle}</Text>

            <View style={styles.monthHeader}>
              <Pressable style={styles.monthNav} onPress={() => changeMonth(-1)}>
                <Text style={styles.monthNavText}>‹</Text>
              </Pressable>
              <Text style={styles.monthLabel}>{MONTH_NAMES[calMonth]} {calYear}</Text>
              <Pressable style={styles.monthNav} onPress={() => changeMonth(1)}>
                <Text style={styles.monthNavText}>›</Text>
              </Pressable>
            </View>

            <View style={styles.calGrid}>
              {DAY_HEADERS.map((h, i) => <Text key={i} style={styles.dayHeader}>{h}</Text>)}
              {calendarCells.map((day, i) => {
                if (!day) return <View key={`e${i}`} style={styles.dayCell} />;
                const iso      = toISODate(new Date(calYear, calMonth, day));
                const isToday  = iso === todayISO;
                const selected = iso === draftDate;
                const isPast   = iso < todayISO;
                return (
                  <Pressable
                    key={day}
                    style={[styles.dayCell, isToday && styles.dayCellToday, selected && styles.dayCellSelected, isPast && !selected && styles.dayCellPast]}
                    onPress={() => setDraftDate(iso)}
                  >
                    <Text style={[styles.dayText, selected && styles.dayTextSelected]}>{day}</Text>
                  </Pressable>
                );
              })}
            </View>

            <Pressable
              style={[styles.doneBtn, !draftDate && { opacity: 0.4 }]}
              disabled={!draftDate}
              onPress={async () => {
                if (!picker || !draftDate) return;
                await save(picker.subjectId, picker.paperId, draftDate);
                setPicker(null);
              }}
            >
              <Text style={styles.doneBtnText}>
                {draftDate ? `Set ${MONTH_NAMES[new Date(draftDate + 'T00:00:00').getMonth()]} ${new Date(draftDate + 'T00:00:00').getDate()}` : 'Pick a date'}
              </Text>
            </Pressable>
          </Pressable>
        </Pressable>
      </Modal>
    </ScrollView>
  );
}
