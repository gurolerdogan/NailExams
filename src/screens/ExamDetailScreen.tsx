import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Alert, Modal, Pressable, StyleSheet, View } from 'react-native';
import { useNavigation, useRoute, type RouteProp } from '@react-navigation/native';
import type { BottomTabNavigationProp } from '@react-navigation/bottom-tabs';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';

import TimedPaperSheet, { type TimedPick } from '../components/marks/TimedPaperSheet';
import { glowFor } from '../components/ui/Glow';
import { RowCard, Screen, SectionHeader, TopBar } from '../components/ui/Screen';
import StepBars from '../components/ui/StepBars';
import { Text } from '../components/ui/Text';
import { useTheme } from '../context/ThemeContext';
import { useMarks } from '../components/readiness/useMarks';
import { saveProfile } from '../services/storage/nailexamsStorage';
import { logEvent } from '../services/logging/logEvent';
import { deleteMarkEntry, restoreMarkEntry } from '../services/marks/marksService';
import { openLogMarks, openRedoList } from '../navigation/marksLauncher';
import { daysBetween, toISODate } from '../utils/examDates';
import { marksReadinessBucket, paperDetail } from '../utils/marksReadiness';
import { wonBackFor } from '../utils/redo';
import { seriesLabel } from '../utils/series';
import { isInternationalSubject, subjectDisplayName } from '../utils/subjectDisplay';
import { topicChipLabels } from '../utils/topicLabel';
import { now } from '../utils/time';
import { paperKey, paperShortLabel, WHOLE_SUBJECT_PAPER_ID } from '../data/paperMap';
import { STEP_COLORS } from '../constants/palette';
import { TIMED_PICK_COPY } from '../constants/marksCopy';
import { EXAM_DETAIL_COPY as COPY, READY_COPY, durationLabel } from '../constants/readinessCopy';
import type { MarkEntry } from '../types/marks';
import type { AppTabParamList } from '../navigation/TabNavigator';
import type { HomeStackParamList } from '../navigation/HomeNavigator';
import type { Theme } from '../themes';

const REASONS = ['didnt_know', 'careless', 'time', 'misread', 'untagged'] as const;
const MAX_LEAKS = 5;
const MAX_LOGS = 5;
/** Why marks went: no reds or greens, because these are reasons, not good or bad. */
const REASON_COLORS = {
  didnt_know: '#14201B',
  careless: '#4E8F78',
  time: '#E9B44C',
  misread: '#A9CDB9',
  untagged: '#D5DCD0',
} as const;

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
  const [timedOpen, setTimedOpen] = useState(false);
  const [allLogs, setAllLogs] = useState(false);
  const [deleted, setDeleted] = useState<Awaited<ReturnType<typeof deleteMarkEntry>>>(null);

  const entry = bySubject.find((s) => s.subject.id === subjectId);
  const detail = useMemo(
    () => (model ? paperDetail(model, paperKey(subjectId, paperId)) : null),
    [model, subjectId, paperId],
  );
  const row = detail?.row;
  const chipLabels = useMemo(() => topicChipLabels(row?.topics ?? []), [row]);
  const name = entry ? subjectDisplayName(entry.subject.name) : '';
  const short = row ? paperShortLabel(row.paper) : null;
  const isFallback = row?.paper.id === WHOLE_SUBJECT_PAPER_ID;
  const canHide = (entry?.rows.length ?? 0) > 1;
  const isUnit = entry ? isInternationalSubject(entry.subject.name) : false;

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

  const goBack = () =>
    stackNav.canGoBack() ? stackNav.goBack() : stackNav.navigate('HomeMain', undefined);

  if (!loaded || !entry || !detail || !row) {
    return <Screen glow="start" top={<TopBar title="" onBack={goBack} />} />;
  }

  const logMarks = () => openLogMarks({ entryPoint: 'exam_detail', subjectId, paperId });

  const startTimed = (pick: TimedPick) => {
    setTimedOpen(false);
    tabNav.navigate('Practice', {
      screen: 'Session',
      initial: false, // keep the Subjects list underneath, so leaving really closes the timer
      params: {
        mode: 'timed',
        subjectId,
        paperId,
        ...pick,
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
  const leaks = detail.leaks.slice(0, MAX_LEAKS);
  const wonBack = detail.redo.wonBack.reduce((n, r) => n + wonBackFor(r), 0);
  const logs = allLogs ? detail.logs : detail.logs.slice(0, MAX_LOGS);

  const shown = row.state === 'shown';
  const editDate = () =>
    tabNav.navigate('Settings', {
      screen: 'ExamDates',
      params: { subjectId, paperId, fromExamDetail: true, nonce: Date.now() },
    });

  return (
    <Screen
      glow={glowFor(shown ? row.percent : null)}
      top={<TopBar title={COPY.navTitle(name, short)} onBack={goBack} />}
    >
      <Text style={styles.title} numberOfLines={3}>
        {isFallback ? COPY.wholeSubject : row.paper.name}
      </Text>
      <Text style={styles.meta}>{meta}</Text>
      {isFallback && <Text style={styles.explainer}>{COPY.wholeSubjectExplainer(name)}</Text>}
      {row.hidden && <Text style={styles.explainer}>{COPY.hiddenNote}</Text>}

      <View style={styles.hero}>
        <StepBars percent={shown ? row.percent : null} width={142} height={84} />
        <View style={styles.heroText}>
          <Text style={shown ? styles.big : styles.bigWord} maxFontSizeMultiplier={1.3}>
            {shown ? `${row.percent}%` : READY_COPY.progress(row)}
          </Text>
          <Text style={styles.heroSub}>{shown ? COPY.ready : COPY.progressLabel}</Text>
          <Text style={styles.heroSub}>
            {detail.marksLogged} {COPY.marksLogged(detail.marksLogged)}
          </Text>
        </View>
      </View>
      {shown && row.tried != null && <Text style={styles.sub}>{READY_COPY.tried(row.tried)}</Text>}
      {!shown && (
        <Text style={styles.sub}>
          {row.state === 'early'
            ? COPY.earlySub(row.earned, row.available, row.marksToShow)
            : COPY.noneSub(row.marksToShow, paperShortLabel(row.paper) ?? name)}
        </Text>
      )}
      {row.state !== 'none' && (
        <Text style={styles.sub}>
          {COPY.coverage(detail.coverage.covered, detail.coverage.total)}
        </Text>
      )}

      {!row.hidden && (
        <View style={styles.actions}>
          <Pressable
            style={[styles.btn, styles.btnMain]}
            onPress={logMarks}
            accessibilityRole="button"
            accessibilityLabel={COPY.logMarks(short)}
          >
            <Text style={styles.btnMainText} maxFontSizeMultiplier={1.4}>
              {READY_COPY.logMarks}
            </Text>
          </Pressable>
          <Pressable
            style={[styles.btn, styles.btnSoft]}
            onPress={() => setTimedOpen(true)}
            accessibilityRole="button"
          >
            <Text style={styles.btnSoftText} maxFontSizeMultiplier={1.4}>
              {COPY.timedPaper}
            </Text>
          </Pressable>
        </View>
      )}
      <Pressable
        onPress={() => setHowOpen(true)}
        hitSlop={6}
        style={styles.howLink}
        accessibilityRole="button"
      >
        <Text style={styles.link}>{COPY.howLink}</Text>
      </Pressable>

      {leaks.length > 0 && (
        <>
          <SectionHeader title={COPY.leaksHeader} />
          <View style={[styles.list, styles.pad]}>
            {leaks.map(({ topic, score }) => {
              const label = chipLabels.get(topic.id) ?? topic.name;
              const dropped = Math.round(score.leak);
              const percent = !score.sizeUnknown && score.state === 'shown' ? score.percent : null;
              return (
                <View
                  key={topic.id}
                  style={styles.leak}
                  accessible
                  accessibilityLabel={COPY.leakA11y(
                    label,
                    score.percent,
                    dropped,
                    score.sizeUnknown,
                  )}
                >
                  <View style={styles.leakTop}>
                    <Text style={styles.leakName} numberOfLines={2}>
                      {label}
                    </Text>
                    <Text style={styles.leakMarks}>{dropped > 0 ? COPY.dropped(dropped) : ''}</Text>
                  </View>
                  <View style={styles.leakTop}>
                    <View style={styles.track}>
                      {percent != null && (
                        <View
                          style={[
                            styles.fill,
                            {
                              width: `${Math.max(3, percent)}%`,
                              backgroundColor: STEP_COLORS[Math.min(4, Math.floor(percent / 20))],
                            },
                          ]}
                        />
                      )}
                    </View>
                    <Text style={styles.leakPct}>
                      {score.sizeUnknown ? '' : percent != null ? `${percent}%` : COPY.early}
                    </Text>
                  </View>
                </View>
              );
            })}
          </View>
        </>
      )}

      {reasons.length > 0 && (
        <>
          <SectionHeader title={COPY.reasonsHeader} />
          <View style={[styles.list, styles.pad]}>
            <View style={styles.strip}>
              {reasons.map((r) => (
                <View
                  key={r.key}
                  style={{ flex: r.marks, backgroundColor: REASON_COLORS[r.key] }}
                />
              ))}
            </View>
            {reasons.map((r) => (
              <View
                key={r.key}
                style={styles.reason}
                accessible
                accessibilityLabel={COPY.reasonA11y(COPY.reasons[r.key], r.marks)}
              >
                <View style={[styles.dot, { backgroundColor: REASON_COLORS[r.key] }]} />
                <Text style={styles.rowName}>{COPY.reasons[r.key]}</Text>
                <Text style={styles.reasonMarks}>{r.marks}</Text>
              </View>
            ))}
          </View>
        </>
      )}

      {(detail.redo.due.length > 0 || detail.redo.comingUp.length > 0 || wonBack > 0) && (
        <>
          <SectionHeader title={COPY.redoHeader} />
          <View style={styles.redo}>
            <RowCard
              icon="refresh"
              title={[
                detail.redo.due.length > 0 ? COPY.redoDue(detail.redo.due.length) : null,
                detail.redo.comingUp.length > 0
                  ? COPY.redoComing(detail.redo.comingUp.length)
                  : null,
                wonBack > 0 ? COPY.wonBack(wonBack) : null,
              ]
                .filter(Boolean)
                .join(' · ')}
              onPress={() => openRedoList({ subjectId, paperId })}
              hint={COPY.openRedo}
            />
          </View>
        </>
      )}

      <SectionHeader title={COPY.recentHeader} />
      <View>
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

      <View style={styles.dateRow}>
        <RowCard
          icon="calendar-outline"
          title={row.date ? COPY.editDate : COPY.addDate}
          onPress={editDate}
        />
      </View>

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

      {timedOpen && (
        <TimedPaperSheet
          subjectId={subjectId}
          paper={row.paper}
          title={COPY.navTitle(name, short)}
          cta={TIMED_PICK_COPY.toTimer}
          onPick={startTimed}
          onClose={() => setTimedOpen(false)}
        />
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
              style={[styles.btn, styles.btnMain, styles.sheetBtn]}
              onPress={() => setHowOpen(false)}
              accessibilityRole="button"
            >
              <Text style={styles.btnMainText}>{COPY.howOk}</Text>
            </Pressable>
          </Pressable>
        </Pressable>
      </Modal>
    </Screen>
  );
}

function createStyles(theme: Theme) {
  const c = theme.colors;
  return StyleSheet.create({
    title: { fontSize: 22, lineHeight: 28, fontWeight: '800', color: c.textPrimary },
    meta: { fontSize: 14, lineHeight: 19, color: c.textSecondary, marginTop: 3 },
    explainer: { fontSize: 14, lineHeight: 19, color: c.textSecondary, marginTop: 8 },

    hero: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 22,
      paddingVertical: 22,
    },
    heroText: { flexShrink: 1 },
    big: {
      fontSize: 46,
      lineHeight: 52,
      fontWeight: '800',
      letterSpacing: -1.2,
      color: c.textPrimary,
    },
    bigWord: { fontSize: 30, lineHeight: 38, fontWeight: '800', color: c.textPrimary },
    heroSub: { fontSize: 14, lineHeight: 19, fontWeight: '500', color: c.textSecondary },
    sub: { fontSize: 14, lineHeight: 20, color: c.textSecondary, marginBottom: 6 },

    actions: { flexDirection: 'row', gap: 10, marginTop: 8 },
    btn: {
      flex: 1,
      minHeight: 52,
      borderRadius: theme.radii.button,
      paddingHorizontal: 12,
      paddingVertical: 14,
      alignItems: 'center',
      justifyContent: 'center',
    },
    btnMain: { backgroundColor: c.buttonPrimaryBg },
    btnMainText: { fontSize: 16, fontWeight: '700', color: c.buttonPrimaryText },
    btnSoft: { backgroundColor: c.pillSwitcherBg },
    btnSoftText: { fontSize: 16, fontWeight: '700', color: c.textPrimary },
    sheetBtn: { flex: 0 },
    howLink: { alignSelf: 'flex-start', marginTop: 14, marginLeft: 2 },
    link: { fontSize: 14, fontWeight: '600', color: c.accent },

    list: { backgroundColor: c.cardBg, borderRadius: theme.radii.card, overflow: 'hidden' },
    pad: { paddingHorizontal: 16, paddingVertical: 8 },

    leak: { paddingVertical: 9, gap: 6 },
    leakTop: { flexDirection: 'row', alignItems: 'center', gap: 12 },
    leakName: {
      flex: 1,
      fontSize: 15,
      lineHeight: 20,
      fontWeight: '600',
      color: c.textPrimary,
    },
    leakMarks: { fontSize: 14, color: c.textSecondary },
    leakPct: { fontSize: 13, fontWeight: '600', color: c.textSecondary },
    track: {
      flex: 1,
      height: 8,
      borderRadius: 4,
      backgroundColor: '#E1E6DC',
      overflow: 'hidden',
    },
    fill: { height: 8, borderRadius: 4 },

    strip: {
      flexDirection: 'row',
      height: 16,
      borderRadius: 8,
      overflow: 'hidden',
      gap: 2,
      marginVertical: 8,
    },
    reason: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 6 },
    dot: { width: 11, height: 11, borderRadius: 6 },
    reasonMarks: { fontSize: 15, fontWeight: '700', color: c.textPrimary },

    redo: { marginTop: -10 },
    empty: { fontSize: 14, color: c.textSecondary },
    row: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 12,
      minHeight: 50,
      paddingHorizontal: 16,
      paddingVertical: 13,
      borderBottomWidth: StyleSheet.hairlineWidth,
      borderBottomColor: '#D5DCD0',
    },
    rowLast: { borderBottomWidth: 0 },
    rowName: { flex: 1, fontSize: 15, color: c.textPrimary },
    rowMeta: { fontSize: 14, fontWeight: '500', color: c.textSecondary },
    logMain: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 10 },
    deleteText: { fontSize: 14, color: c.textSecondary },
    undoRow: { marginBottom: 8 },
    showAll: { alignSelf: 'center', paddingVertical: 12 },
    dateRow: { marginTop: 12 },
    hideBtn: { alignItems: 'center', paddingVertical: 14, marginTop: 12 },
    hideBtnText: { fontSize: 14, color: c.textSecondary, textDecorationLine: 'underline' },

    overlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.45)', justifyContent: 'flex-end' },
    sheet: {
      backgroundColor: c.sheetBg,
      borderTopLeftRadius: 28,
      borderTopRightRadius: 28,
      padding: 22,
      paddingBottom: 40,
    },
    sheetBody: { fontSize: 16, lineHeight: 23, color: c.textPrimary, marginBottom: 18 },
  });
}
