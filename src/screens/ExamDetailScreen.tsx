import React, { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { Alert, Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useNavigation, useRoute, type RouteProp } from '@react-navigation/native';
import type { BottomTabNavigationProp } from '@react-navigation/bottom-tabs';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';

import { useTheme } from '../context/ThemeContext';
import { useMarks } from '../components/readiness/useMarks';
import { saveProfile } from '../services/storage/nailexamsStorage';
import { logEvent } from '../services/logging/logEvent';
import { deleteMarkEntry, restoreMarkEntry } from '../services/marks/marksService';
import { openLogMarks, openRedoList } from '../navigation/marksLauncher';
import { daysBetween, toISODate } from '../utils/examDates';
import { marksReadinessBucket, paperDetail } from '../utils/marksReadiness';
import { wonBackFor } from '../utils/redo';
import { seriesLabel, suggestSeries } from '../utils/series';
import { isInternationalSubject, subjectDisplayName } from '../utils/subjectDisplay';
import { topicChipLabels } from '../utils/topicLabel';
import { now } from '../utils/time';
import { paperKey, paperShortLabel, WHOLE_SUBJECT_PAPER_ID } from '../data/paperMap';
import { TILE_PALETTE } from '../constants/palette';
import { EXAM_DETAIL_COPY as COPY, durationLabel } from '../constants/readinessCopy';
import type { MarkEntry } from '../types/marks';
import type { AppTabParamList } from '../navigation/TabNavigator';
import type { HomeStackParamList } from '../navigation/HomeNavigator';
import type { Theme } from '../themes';

const REASONS = ['didnt_know', 'careless', 'time', 'misread', 'untagged'] as const;
const MAX_LEAKS = 5;
const MAX_LOGS = 5;

/** "Jan 2024 whole", "Jun 2024 Q4–7", "Questions". */
function logLabel(e: MarkEntry): string {
  const what =
    e.kind === 'paper'
      ? COPY.wholePaper
      : e.questions
        ? /^\d/.test(e.questions)
          ? `Q${e.questions}`
          : e.questions
        : null;
  return (
    [e.series ? seriesLabel(e.series) : null, what].filter(Boolean).join(' ') || COPY.justMarks
  );
}

/** "Mon 15 June" */
function formatExamDate(iso: string): string {
  const d = new Date(iso + 'T00:00:00');
  return `${d.toLocaleDateString('en-GB', { weekday: 'short' })} ${d.getDate()} ${d.toLocaleDateString('en-GB', { month: 'long' })}`;
}

/** One exam paper: ready %, where the marks go, leaks, recent logs, redo (org/specs/2.0-beta/ux.md §5). */
export default function ExamDetailScreen() {
  const { theme } = useTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);
  const route = useRoute<RouteProp<HomeStackParamList, 'ExamDetail'>>();
  const stackNav = useNavigation<NativeStackNavigationProp<HomeStackParamList, 'ExamDetail'>>();
  const tabNav = useNavigation<BottomTabNavigationProp<AppTabParamList>>();
  const { subjectId, paperId } = route.params;
  const { profile, model, bySubject, loaded, loadCount, reload } = useMarks();
  const [howOpen, setHowOpen] = useState(false);
  const [allLogs, setAllLogs] = useState(false);
  const [deleted, setDeleted] = useState<Awaited<ReturnType<typeof deleteMarkEntry>>>(null);

  const entry = bySubject.find((s) => s.subject.id === subjectId);
  const detail = useMemo(
    () => (model ? paperDetail(model, paperKey(subjectId, paperId)) : null),
    [model, subjectId, paperId],
  );
  const row = detail?.row;
  const palette = TILE_PALETTE[(entry?.paletteIdx ?? 0) % TILE_PALETTE.length];
  const chipLabels = useMemo(() => topicChipLabels(row?.topics ?? []), [row]);
  const name = entry ? subjectDisplayName(entry.subject.name) : '';
  const short = row ? paperShortLabel(row.paper) : null;
  const isFallback = row?.paper.id === WHOLE_SUBJECT_PAPER_ID;
  const canHide = (entry?.rows.length ?? 0) > 1;
  const isUnit = entry ? isInternationalSubject(entry.subject.name) : false;

  useLayoutEffect(() => {
    stackNav.setOptions({ title: entry ? COPY.navTitle(name, short) : '' });
  }, [stackNav, entry, name, short]);

  // exam_detail_opened once per paper visit, after data has loaded (no content: id + band only).
  const logged = useRef<string | null>(null);
  useEffect(() => {
    if (loadCount === 0 || !row || logged.current === row.key) return;
    logged.current = row.key;
    void logEvent('exam_detail_opened', {
      paper_id: row.paper.id,
      readiness_bucket: marksReadinessBucket(row),
    });
  }, [loadCount, row]);

  if (!loaded || !entry || !detail || !row) {
    return <View style={styles.container} />;
  }

  const logMarks = () => openLogMarks({ entryPoint: 'exam_detail', subjectId, paperId });

  const startTimed = () => {
    const sat = detail.logs.flatMap((e) => (e.kind === 'paper' && e.series ? [e.series] : []));
    tabNav.navigate('Practice', {
      screen: 'Session',
      initial: false, // keep the Subjects list underneath, so leaving really closes the timer
      params: {
        mode: 'timed',
        subjectId,
        paperId,
        series: suggestSeries(row.paper, sat, toISODate(new Date())),
        returnTo: 'Home',
      },
    });
  };

  const removeLog = async (id: string) => setDeleted(await deleteMarkEntry(id));
  const undoDelete = async () => {
    if (!deleted) return;
    setDeleted(null);
    await restoreMarkEntry(deleted);
  };

  const setHidden = async (hide: boolean) => {
    if (!profile) return;
    const current = new Set(profile.hiddenPaperIds ?? []);
    if (hide) current.add(row.key);
    else current.delete(row.key);
    await saveProfile({ ...profile, hiddenPaperIds: [...current], updatedAt: now() });
    await reload();
  };

  const confirmHide = () =>
    Alert.alert(COPY.hideTitle(name, short), COPY.hideBody, [
      { text: COPY.cancel, style: 'cancel' },
      { text: COPY.hideCta, style: 'destructive', onPress: () => void setHidden(true) },
    ]);

  const when =
    row.date == null
      ? COPY.noDate
      : row.daysUntil != null && row.daysUntil < 0
        ? `${formatExamDate(row.date)} · ${COPY.done}`
        : row.daysUntil === 0
          ? COPY.today
          : `${formatExamDate(row.date)} · ${COPY.inDays(row.daysUntil ?? 0)}`;
  const meta = [when, row.paper.durationMins ? durationLabel(row.paper.durationMins) : null]
    .filter(Boolean)
    .join(' · ');

  const reasons = REASONS.map((key) => ({ key, marks: detail.reasons[key] })).filter(
    (r) => r.marks > 0,
  );
  const mostMarks = Math.max(1, ...reasons.map((r) => r.marks));
  const leaks = detail.leaks.slice(0, MAX_LEAKS);
  const wonBack = detail.redo.wonBack.reduce((n, r) => n + wonBackFor(r), 0);
  const logs = allLogs ? detail.logs : detail.logs.slice(0, MAX_LOGS);

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      <Text style={styles.title} numberOfLines={3}>
        {isFallback ? COPY.wholeSubject : row.paper.name}
      </Text>
      <Text style={styles.meta}>{meta}</Text>
      {isFallback && <Text style={styles.explainer}>{COPY.wholeSubjectExplainer(name)}</Text>}
      {row.hidden && <Text style={styles.hiddenNote}>{COPY.hiddenNote}</Text>}

      <View style={styles.tiles}>
        <View style={[styles.tile, { backgroundColor: palette.bg }]}>
          <Text
            style={[
              row.state === 'shown' ? styles.tileVal : styles.tileWord,
              { color: palette.text },
            ]}
            numberOfLines={1}
            adjustsFontSizeToFit
          >
            {row.state === 'shown'
              ? `${row.percent}%`
              : row.state === 'early'
                ? COPY.early
                : COPY.noMarksYet}
          </Text>
          {row.state === 'shown' && (
            <Text style={[styles.tileLabel, { color: palette.text }]}>{COPY.ready}</Text>
          )}
        </View>
        <View style={[styles.tile, { backgroundColor: palette.bg }]}>
          <Text style={[styles.tileVal, { color: palette.text }]}>{detail.marksLogged}</Text>
          <Text style={[styles.tileLabel, { color: palette.text }]}>
            {COPY.marksLogged(detail.marksLogged)}
          </Text>
        </View>
      </View>
      {row.state !== 'shown' && (
        <Text style={styles.sub}>
          {row.state === 'early'
            ? COPY.earlySub(row.earned, row.available, row.marksToShow)
            : COPY.noneSub(row.marksToShow)}
        </Text>
      )}
      {row.state !== 'none' && (
        <Text style={styles.sub}>
          {COPY.coverage(detail.coverage.covered, detail.coverage.total)}
        </Text>
      )}
      <Pressable
        onPress={() => setHowOpen(true)}
        hitSlop={6}
        style={styles.howLink}
        accessibilityRole="button"
      >
        <Text style={styles.link}>{COPY.howLink}</Text>
      </Pressable>

      {!row.hidden && (
        <>
          <Pressable style={styles.primaryBtn} onPress={logMarks} accessibilityRole="button">
            <Text style={styles.primaryBtnText}>{COPY.logMarks(short)}</Text>
          </Pressable>
          <Pressable style={styles.secondaryBtn} onPress={startTimed} accessibilityRole="button">
            <Text style={styles.secondaryBtnText}>{COPY.timedPaper}</Text>
          </Pressable>
        </>
      )}

      {reasons.length > 0 && (
        <View style={styles.section}>
          <Text style={styles.sectionHeader}>{COPY.reasonsHeader}</Text>
          <View style={[styles.list, styles.pad]}>
            {reasons.map((r) => (
              <View
                key={r.key}
                style={styles.reasonRow}
                accessible
                accessibilityLabel={COPY.reasonA11y(COPY.reasons[r.key], r.marks)}
              >
                <Text style={styles.reasonName}>{COPY.reasons[r.key]}</Text>
                <View style={styles.reasonTrack}>
                  <View
                    style={[
                      styles.reasonFill,
                      { width: `${Math.max(4, (100 * r.marks) / mostMarks)}%` },
                    ]}
                  />
                </View>
                <Text style={styles.reasonMarks}>{r.marks}</Text>
              </View>
            ))}
          </View>
        </View>
      )}

      {leaks.length > 0 && (
        <View style={styles.section}>
          <Text style={styles.sectionHeader}>{COPY.leaksHeader}</Text>
          <View style={styles.list}>
            {leaks.map(({ topic, score }, i) => {
              const label = chipLabels.get(topic.id) ?? topic.name;
              const dropped = Math.round(score.leak);
              return (
                <View
                  key={topic.id}
                  style={[styles.row, i === leaks.length - 1 && styles.rowLast]}
                  accessible
                  accessibilityLabel={COPY.leakA11y(
                    label,
                    score.percent,
                    dropped,
                    score.sizeUnknown,
                  )}
                >
                  <Text style={styles.rowName} numberOfLines={2}>
                    {label}
                  </Text>
                  <Text style={styles.rowMeta}>
                    {score.sizeUnknown
                      ? ''
                      : score.state === 'shown'
                        ? `${score.percent}%`
                        : COPY.early}
                  </Text>
                  <Text style={styles.leakMarks}>{dropped > 0 ? `−${dropped}` : ''}</Text>
                </View>
              );
            })}
          </View>
        </View>
      )}

      {(detail.redo.due.length > 0 || detail.redo.comingUp.length > 0 || wonBack > 0) && (
        <View style={styles.section}>
          <Text style={styles.sectionHeader}>{COPY.redoHeader}</Text>
          <Pressable
            style={[styles.list, styles.row, styles.rowLast]}
            onPress={() => openRedoList({ subjectId, paperId })}
            accessibilityRole="button"
            accessibilityHint={COPY.openRedo}
          >
            <Text style={styles.rowName}>
              {[
                detail.redo.due.length > 0 ? COPY.redoDue(detail.redo.due.length) : null,
                detail.redo.comingUp.length > 0
                  ? COPY.redoComing(detail.redo.comingUp.length)
                  : null,
                wonBack > 0 ? COPY.wonBack(wonBack) : null,
              ]
                .filter(Boolean)
                .join(' · ')}
            </Text>
            <Text style={styles.link}>›</Text>
          </Pressable>
        </View>
      )}

      <View style={styles.section}>
        <Text style={styles.sectionHeader}>{COPY.recentHeader}</Text>
        {deleted && (
          <View style={[styles.list, styles.row, styles.rowLast, styles.undoRow]}>
            <Text style={styles.rowName}>{COPY.deleted}</Text>
            <Pressable onPress={() => void undoDelete()} hitSlop={10} accessibilityRole="button">
              <Text style={styles.link}>{COPY.undo}</Text>
            </Pressable>
          </View>
        )}
        {detail.logs.length === 0 ? (
          <Text style={styles.empty}>{COPY.noLogs}</Text>
        ) : (
          <View style={styles.list}>
            {logs.map((e, i) => {
              const label = logLabel(e);
              const age = daysBetween(toISODate(new Date(e.ts)), toISODate(new Date()));
              return (
                <View key={e.id} style={[styles.row, i === logs.length - 1 && styles.rowLast]}>
                  <Pressable
                    style={styles.logMain}
                    onPress={() =>
                      openLogMarks({
                        entryPoint: 'exam_detail',
                        subjectId: e.subjectId,
                        paperId: e.paperId,
                        kind: e.kind,
                        entryId: e.id,
                      })
                    }
                    accessibilityRole="button"
                    accessibilityHint={COPY.editLog}
                  >
                    <Text style={styles.rowName} numberOfLines={1}>
                      {label}
                    </Text>
                    <Text style={styles.rowMeta}>
                      {e.earned}/{e.available} · {age <= 0 ? 'today' : `${age}d`}
                    </Text>
                  </Pressable>
                  <Pressable
                    onPress={() => void removeLog(e.id)}
                    hitSlop={10}
                    accessibilityRole="button"
                    accessibilityLabel={COPY.deleteLogA11y(label)}
                  >
                    <Text style={styles.deleteText}>{COPY.deleteLog}</Text>
                  </Pressable>
                </View>
              );
            })}
          </View>
        )}
        {!allLogs && detail.logs.length > MAX_LOGS && (
          <Pressable
            onPress={() => setAllLogs(true)}
            hitSlop={8}
            style={styles.showAll}
            accessibilityRole="button"
          >
            <Text style={styles.link}>{COPY.showAllLogs(detail.logs.length)}</Text>
          </Pressable>
        )}
      </View>

      <Pressable
        style={styles.dateLink}
        onPress={() =>
          tabNav.navigate('Settings', {
            screen: 'ExamDates',
            params: { subjectId, paperId, fromExamDetail: true, nonce: Date.now() },
          })
        }
        hitSlop={6}
        accessibilityRole="button"
      >
        <Text style={styles.link}>{row.date ? COPY.editDate : COPY.addDate}</Text>
      </Pressable>

      {canHide && (
        <Pressable
          style={styles.hideBtn}
          onPress={() => (row.hidden ? void setHidden(false) : confirmHide())}
          accessibilityRole="button"
        >
          <Text style={styles.hideBtnText}>
            {row.hidden ? COPY.unhide : isUnit ? COPY.hideUnit : COPY.hidePaper}
          </Text>
        </Pressable>
      )}

      <Modal
        visible={howOpen}
        transparent
        animationType="fade"
        onRequestClose={() => setHowOpen(false)}
      >
        <Pressable style={styles.overlay} onPress={() => setHowOpen(false)}>
          <Pressable style={styles.sheet} onPress={() => {}}>
            <Text style={styles.sheetBody}>{COPY.howBody}</Text>
            <Pressable
              style={styles.primaryBtn}
              onPress={() => setHowOpen(false)}
              accessibilityRole="button"
            >
              <Text style={styles.primaryBtnText}>{COPY.howOk}</Text>
            </Pressable>
          </Pressable>
        </Pressable>
      </Modal>
    </ScrollView>
  );
}

function createStyles(theme: Theme) {
  return StyleSheet.create({
    container: { flex: 1, backgroundColor: theme.colors.screenBg },
    /** Room for the log toast. */
    content: { padding: 16, paddingBottom: 96 },
    title: {
      fontSize: 20,
      fontWeight: theme.fonts.headingWeight,
      color: theme.colors.textPrimary,
      fontFamily: theme.fonts.heading,
      letterSpacing: theme.fonts.letterSpacingHeading,
    },
    meta: { fontSize: 13, color: theme.colors.textSecondary, marginTop: 4, marginBottom: 10 },
    explainer: {
      fontSize: 13,
      color: theme.colors.textSecondary,
      marginBottom: 12,
      lineHeight: 18,
    },
    hiddenNote: {
      fontSize: 12,
      color: theme.colors.textSecondary,
      fontStyle: 'italic',
      marginBottom: 12,
    },
    tiles: { flexDirection: 'row', gap: 10, marginTop: 4 },
    tile: { flex: 1, borderRadius: theme.radii.card, padding: 14, alignItems: 'center' },
    tileVal: { fontSize: 26, fontWeight: '800' },
    tileLabel: { fontSize: 12, fontWeight: '600', marginTop: 2, opacity: 0.8 },
    tileWord: { fontSize: 17, fontWeight: '700', marginTop: 8 },
    sub: { fontSize: 13, lineHeight: 18, color: theme.colors.textSecondary, marginTop: 10 },
    howLink: { alignSelf: 'flex-start', marginVertical: 12 },
    primaryBtn: {
      backgroundColor: theme.colors.buttonPrimaryBg,
      borderRadius: theme.radii.button,
      paddingVertical: 15,
      alignItems: 'center',
      marginBottom: 12,
    },
    primaryBtnText: { color: theme.colors.buttonPrimaryText, fontSize: 15, fontWeight: '600' },
    secondaryBtn: {
      borderRadius: theme.radii.button,
      borderWidth: 1,
      borderColor: theme.colors.cardBorder,
      backgroundColor: theme.colors.cardBg,
      paddingVertical: 14,
      alignItems: 'center',
    },
    secondaryBtnText: { color: theme.colors.textPrimary, fontSize: 15, fontWeight: '600' },
    section: { marginTop: 22 },
    link: { fontSize: 13, fontWeight: '600', color: theme.colors.accent },
    sectionHeader: {
      fontSize: 12,
      fontWeight: '700',
      color: theme.colors.textSecondary,
      textTransform: 'uppercase',
      letterSpacing: 0.5,
      marginBottom: 8,
    },
    empty: { fontSize: 13, color: theme.colors.textSecondary },
    list: {
      backgroundColor: theme.colors.cardBg,
      borderRadius: theme.radii.card,
      overflow: 'hidden',
    },
    pad: { paddingHorizontal: 14, paddingVertical: 8 },
    reasonRow: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 6 },
    reasonName: { width: 112, fontSize: 13, color: theme.colors.textPrimary },
    reasonTrack: { flex: 1, height: 8 },
    reasonFill: { height: 8, borderRadius: 4, backgroundColor: theme.colors.accent },
    reasonMarks: {
      minWidth: 24,
      textAlign: 'right',
      fontSize: 13,
      fontWeight: '600',
      color: theme.colors.textPrimary,
    },
    row: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 12,
      paddingHorizontal: 14,
      paddingVertical: 12,
      borderBottomWidth: 0.5,
      borderBottomColor: theme.colors.divider,
    },
    rowLast: { borderBottomWidth: 0 },
    rowName: { flex: 1, fontSize: 14, color: theme.colors.textPrimary },
    rowMeta: { fontSize: 13, fontWeight: '500', color: theme.colors.textSecondary },
    leakMarks: {
      minWidth: 28,
      textAlign: 'right',
      fontSize: 13,
      fontWeight: '600',
      color: theme.colors.textPrimary,
    },
    logMain: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 10 },
    deleteText: { fontSize: 13, color: theme.colors.textSecondary },
    undoRow: { marginBottom: 8 },
    showAll: { alignSelf: 'center', paddingVertical: 12 },
    dateLink: { alignSelf: 'flex-start', marginTop: 22 },
    hideBtn: { alignItems: 'center', paddingVertical: 14, marginTop: 18 },
    hideBtnText: {
      fontSize: 13,
      color: theme.colors.textSecondary,
      textDecorationLine: 'underline',
    },
    overlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.45)', justifyContent: 'flex-end' },
    sheet: {
      backgroundColor: theme.colors.cardBg,
      borderTopLeftRadius: 24,
      borderTopRightRadius: 24,
      padding: 20,
      paddingBottom: 40,
    },
    sheetBody: { fontSize: 14, lineHeight: 20, color: theme.colors.textPrimary, marginBottom: 16 },
  });
}
