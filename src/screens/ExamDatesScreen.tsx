import React, { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { Alert, Modal, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useNavigation, useRoute, type RouteProp } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import type { BottomTabNavigationProp } from '@react-navigation/bottom-tabs';
import { Text } from '../components/ui/Text';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import { loadTopics, saveProfile } from '../services/storage/nailexamsStorage';
import { logEvent } from '../services/logging/logEvent';
import { now } from '../utils/time';
import { getPaperDate, setPaperDate, topicAwarePapersFor } from '../utils/examDates';
import type { Topic } from '../types/models';
import { boardShort, isInternationalSubject, subjectDisplayName } from '../utils/subjectDisplay';
import { paperKey, paperShortLabel, WHOLE_SUBJECT_PAPER_ID } from '../data/paperMap';
import { TILE_PALETTE } from '../constants/palette';
import { EXAM_DATES_COPY as COPY } from '../constants/readinessCopy';
import { BackButton, type SettingsStackParamList } from '../navigation/SettingsNavigator';
import type { AppTabParamList } from '../navigation/TabNavigator';
import type { Theme } from '../themes';

const MONTH_NAMES = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
];
const DAY_HEADERS = ['M', 'T', 'W', 'T', 'F', 'S', 'S'];

function toISODate(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

function daysUntil(iso: string): number {
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const target = new Date(iso + 'T00:00:00');
  return Math.round((target.getTime() - today.getTime()) / 86400000);
}

/** "15 Jun" */
function dMon(iso: string): string {
  const d = new Date(iso + 'T00:00:00');
  return `${d.getDate()} ${MONTH_NAMES[d.getMonth()].slice(0, 3)}`;
}

function dayOfWeekMon(d: Date): number {
  return (d.getDay() + 6) % 7;
}

function createStyles(theme: Theme) {
  return StyleSheet.create({
    container: { flex: 1, backgroundColor: theme.colors.screenBg },
    content: { padding: 16, paddingBottom: 40 },
    hint: { fontSize: 15, color: theme.colors.textSecondary, marginBottom: 6, lineHeight: 21 },
    hintLast: { marginBottom: 20 },

    dot: {
      width: 28,
      height: 28,
      borderRadius: 8,
      alignItems: 'center',
      justifyContent: 'center',
      flexShrink: 0,
    },
    dotInner: { width: 9, height: 9, borderRadius: 4 },
    dateLabel: { fontSize: 15, fontWeight: '600', color: theme.colors.accent },
    // Countdown is information, not pressure: one neutral colour (copy spec, R2).
    dateLabelSet: { fontSize: 15, color: theme.colors.textPrimary, fontWeight: '600' },
    clearBtn: { padding: 4 },
    clearBtnText: { fontSize: 20, color: theme.colors.textMuted },

    group: { marginBottom: 16 },
    groupHeader: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 10,
      marginTop: 4,
      marginBottom: 8,
    },
    groupName: { flex: 1, fontSize: 18, fontWeight: '700', color: theme.colors.textPrimary },
    legacyNote: { fontSize: 13, color: theme.colors.textSecondary, marginBottom: 6 },
    paperRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 10,
      minHeight: 52,
      backgroundColor: theme.colors.cardBg,
      borderRadius: 18,
      paddingVertical: 14,
      paddingHorizontal: 16,
      marginBottom: 6,
    },
    paperName: { flex: 1, fontSize: 15, color: theme.colors.textPrimary },

    // Picker modal
    overlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.45)', justifyContent: 'flex-end' },
    picker: {
      backgroundColor: theme.colors.sheetBg,
      borderTopLeftRadius: 28,
      borderTopRightRadius: 28,
      padding: 22,
      paddingBottom: 40,
    },
    pickerTitle: {
      fontSize: 20,
      fontWeight: '800',
      color: theme.colors.textPrimary,
      marginBottom: 16,
    },
    monthHeader: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      marginBottom: 10,
    },
    monthNav: { padding: 6 },
    monthNavText: { fontSize: 28, lineHeight: 30, color: theme.colors.accent, fontWeight: '500' },
    monthLabel: { fontSize: 16, fontWeight: '700', color: theme.colors.textPrimary },
    calGrid: { flexDirection: 'row', flexWrap: 'wrap' },
    dayHeader: {
      width: '14.28%',
      textAlign: 'center',
      fontSize: 13,
      fontWeight: '600',
      color: theme.colors.textSecondary,
      paddingBottom: 6,
    },
    dayCell: {
      width: '14.28%',
      aspectRatio: 1,
      alignItems: 'center',
      justifyContent: 'center',
      borderRadius: 16,
    },
    dayCellToday: { backgroundColor: theme.colors.divider },
    dayCellSelected: { backgroundColor: theme.colors.buttonPrimaryBg },
    dayCellPast: { opacity: 0.4 },
    dayText: { fontSize: 16, fontWeight: '500', color: theme.colors.textPrimary },
    dayTextSelected: { color: theme.colors.buttonPrimaryText },
    doneBtn: {
      backgroundColor: theme.colors.buttonPrimaryBg,
      borderRadius: theme.radii.button,
      paddingVertical: 16,
      alignItems: 'center',
      marginTop: 16,
    },
    doneBtnText: { fontSize: 16, fontWeight: '700', color: theme.colors.buttonPrimaryText },
  });
}

type PickerTarget = { subjectId: string; paperId: string };

/**
 * Exam dates, one row per paper (2.0), grouped by subject. Unmapped subjects get one
 * "All · Whole subject" row and keep the 1.x subject-wide format; old subject-wide dates show on
 * every paper until one is edited (src/utils/examDates.ts). Past days stay selectable (a student
 * may log an IAL unit already sat).
 */
export default function ExamDatesScreen() {
  const { profile, subjects, refreshUserData } = useAuth();
  const { theme } = useTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);
  const route = useRoute<RouteProp<SettingsStackParamList, 'ExamDates'>>();
  const navigation =
    useNavigation<NativeStackNavigationProp<SettingsStackParamList, 'ExamDates'>>();

  const examDates = profile?.examDates;
  // Papers as the student has them: old (1.7.0) topic names that match the map poorly get the
  // single "Whole subject" row, same as on Ready (QA R6-1).
  const [topics, setTopics] = useState<Topic[]>([]);
  useEffect(() => {
    void loadTopics().then(setTopics);
  }, [subjects]);
  const papersFor = useMemo(() => topicAwarePapersFor(topics), [topics]);
  const hidden = useMemo(() => new Set(profile?.hiddenPaperIds ?? []), [profile]);
  const hasIal = subjects.some((s) => isInternationalSubject(s.name));

  const [picker, setPicker] = useState<PickerTarget | null>(null);
  const [calMonth, setCalMonth] = useState(new Date().getMonth());
  const [calYear, setCalYear] = useState(new Date().getFullYear());
  const [draftDate, setDraftDate] = useState<string | null>(null);

  const todayISO = toISODate(new Date());

  // Opened from Exam detail: back returns there, not to Settings.
  const from = route.params?.fromExamDetail ? route.params : null;
  useLayoutEffect(() => {
    if (!from?.subjectId || !from.paperId) return;
    const { subjectId, paperId } = from;
    navigation.setOptions({
      headerLeft: () => (
        <BackButton
          onPress={() =>
            navigation.getParent<BottomTabNavigationProp<AppTabParamList>>()?.navigate('Home', {
              screen: 'ExamDetail',
              params: { subjectId, paperId },
            })
          }
          bg={theme.colors.headerBackBg}
          icon={theme.colors.headerBackIcon}
        />
      ),
    });
  }, [navigation, from, theme]);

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
    // The nonce makes every "Edit exam date" tap a new request, even for the same paper while
    // this screen is still mounted in the Settings stack (QA R6-10).
    const k = `${paperKey(p.subjectId, p.paperId)}:${p.nonce ?? ''}`;
    if (openedFor.current === k || !subjects.some((s) => s.id === p.subjectId)) return;
    openedFor.current = k;
    openPicker(p.subjectId, p.paperId);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [route.params, subjects]);

  const save = async (subjectId: string, paperId: string, date: string | null) => {
    const subject = subjects.find((s) => s.id === subjectId);
    if (!profile || !subject) return;
    const next = setPaperDate({ examDates: profile.examDates, subject, paperId, date, papersFor });
    await saveProfile({ ...profile, examDates: next, updatedAt: now() });
    await refreshUserData();
    if (date) void logEvent('paper_date_set', { paper_id: paperId });
  };

  const unhide = async (key: string) => {
    if (!profile) return;
    const nextHidden = (profile.hiddenPaperIds ?? []).filter((k) => k !== key);
    await saveProfile({ ...profile, hiddenPaperIds: nextHidden, updatedAt: now() });
    await refreshUserData();
  };

  const confirmClear = (subjectId: string, paperId: string, name: string, short: string | null) => {
    Alert.alert(COPY.clearTitle, COPY.clearBody(name, short), [
      { text: COPY.cancel, style: 'cancel' },
      {
        text: COPY.remove,
        style: 'destructive',
        onPress: () => void save(subjectId, paperId, null),
      },
    ]);
  };

  const calendarCells = useMemo(() => {
    const firstDay = new Date(calYear, calMonth, 1);
    const offset = dayOfWeekMon(firstDay);
    const daysInMonth = new Date(calYear, calMonth + 1, 0).getDate();
    const cells: (number | null)[] = [];
    for (let i = 0; i < offset; i++) cells.push(null);
    for (let d = 1; d <= daysInMonth; d++) cells.push(d);
    return cells;
  }, [calYear, calMonth]);

  const changeMonth = (dir: 1 | -1) => {
    let m = calMonth + dir,
      y = calYear;
    if (m > 11) {
      m = 0;
      y++;
    }
    if (m < 0) {
      m = 11;
      y--;
    }
    setCalMonth(m);
    setCalYear(y);
  };

  const pickerSubject = picker ? subjects.find((s) => s.id === picker.subjectId) : undefined;
  const pickerPaper =
    picker && pickerSubject
      ? papersFor(pickerSubject).find((p) => p.id === picker.paperId)
      : undefined;
  const pickerTitle = pickerSubject
    ? COPY.pickerTitle(
        subjectDisplayName(pickerSubject.name),
        pickerPaper ? paperShortLabel(pickerPaper) : null,
      )
    : COPY.pickDate;

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      <Text style={[styles.hint, !hasIal && styles.hintLast]}>{COPY.hint}</Text>
      {hasIal && <Text style={[styles.hint, styles.hintLast]}>{COPY.ialHint}</Text>}

      {subjects.map((s, idx) => {
        const palette = TILE_PALETTE[idx % TILE_PALETTE.length];
        const papers = papersFor(s);
        const name = subjectDisplayName(s.name);
        const mapped = !(papers.length === 1 && papers[0].id === WHOLE_SUBJECT_PAPER_ID);
        const legacy =
          mapped &&
          (examDates ?? []).some(
            (e) =>
              e.subjectId === s.id && (e.paperId == null || e.paperId === WHOLE_SUBJECT_PAPER_ID),
          );
        return (
          <View key={s.id} style={styles.group}>
            <View style={styles.groupHeader}>
              <View style={[styles.dot, { backgroundColor: palette.bg }]}>
                <View style={[styles.dotInner, { backgroundColor: palette.text }]} />
              </View>
              <Text style={styles.groupName} numberOfLines={1}>
                {COPY.groupHeader(name, boardShort(s.name))}
              </Text>
            </View>
            {legacy && <Text style={styles.legacyNote}>{COPY.legacyNote}</Text>}
            {papers.map((p) => {
              const key = paperKey(s.id, p.id);
              const short = paperShortLabel(p);
              const isHidden = hidden.has(key);
              const date = getPaperDate(examDates, s.id, p.id);
              return (
                <Pressable
                  key={p.id}
                  style={[styles.paperRow, isHidden && { opacity: 0.55 }]}
                  onPress={() => (isHidden ? void unhide(key) : openPicker(s.id, p.id))}
                  accessibilityLabel={`${name} ${p.name}`}
                >
                  <Text style={styles.paperName} numberOfLines={1}>
                    {mapped ? COPY.rowLeft(p.short, p.name) : COPY.wholeSubjectRow}
                  </Text>
                  {isHidden ? (
                    <Text style={styles.dateLabel}>{COPY.hiddenShow}</Text>
                  ) : date ? (
                    <>
                      <Text style={styles.dateLabelSet}>
                        {COPY.rowSet(dMon(date), daysUntil(date))}
                      </Text>
                      <Pressable
                        style={styles.clearBtn}
                        onPress={() => confirmClear(s.id, p.id, name, short)}
                      >
                        <Text style={styles.clearBtnText}>×</Text>
                      </Pressable>
                    </>
                  ) : (
                    <Text style={styles.dateLabel}>{COPY.setDate}</Text>
                  )}
                </Pressable>
              );
            })}
          </View>
        );
      })}

      {/* Calendar picker modal */}
      <Modal
        visible={!!picker}
        transparent
        animationType="slide"
        onRequestClose={() => setPicker(null)}
      >
        <Pressable style={styles.overlay} onPress={() => setPicker(null)}>
          <Pressable style={styles.picker} onPress={() => {}}>
            <Text style={styles.pickerTitle} numberOfLines={2}>
              {pickerTitle}
            </Text>

            <View style={styles.monthHeader}>
              <Pressable style={styles.monthNav} onPress={() => changeMonth(-1)}>
                <Text style={styles.monthNavText}>‹</Text>
              </Pressable>
              <Text style={styles.monthLabel}>
                {MONTH_NAMES[calMonth]} {calYear}
              </Text>
              <Pressable style={styles.monthNav} onPress={() => changeMonth(1)}>
                <Text style={styles.monthNavText}>›</Text>
              </Pressable>
            </View>

            <View style={styles.calGrid}>
              {DAY_HEADERS.map((h, i) => (
                <Text key={i} style={styles.dayHeader}>
                  {h}
                </Text>
              ))}
              {calendarCells.map((day, i) => {
                if (!day) return <View key={`e${i}`} style={styles.dayCell} />;
                const iso = toISODate(new Date(calYear, calMonth, day));
                const isToday = iso === todayISO;
                const selected = iso === draftDate;
                const isPast = iso < todayISO;
                return (
                  <Pressable
                    key={day}
                    style={[
                      styles.dayCell,
                      isToday && styles.dayCellToday,
                      selected && styles.dayCellSelected,
                      isPast && !selected && styles.dayCellPast,
                    ]}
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
                {draftDate
                  ? COPY.setButton(
                      `${new Date(draftDate + 'T00:00:00').getDate()} ${MONTH_NAMES[new Date(draftDate + 'T00:00:00').getMonth()]}`,
                    )
                  : COPY.pickDate}
              </Text>
            </Pressable>
          </Pressable>
        </Pressable>
      </Modal>
    </ScrollView>
  );
}
