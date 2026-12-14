import React, { useCallback, useMemo, useState } from 'react';
import { Linking, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useFocusEffect, useNavigation } from '@react-navigation/native';
import type { BottomTabNavigationProp } from '@react-navigation/bottom-tabs';

import { useTheme } from '../context/ThemeContext';
import { useMarks } from '../components/readiness/useMarks';
import EmptyState from '../components/EmptyState';
import { logEvent } from '../services/logging/logEvent';
import {
  buildPastPaperLinkOpened,
  buildTodayActionStarted,
  type TodayActionType,
} from '../services/marks/markEvents';
import { loadPlanConfig } from '../services/storage/planStorage';
import { putOffTimed } from '../services/today/todayService';
import { openLogMarks, openRedoList } from '../navigation/marksLauncher';
import { TODAY_COPY as COPY, paperLabel, shortDay, todayItemText } from '../constants/todayCopy';
import { getPastPaperLink } from '../data/pastPaperLinks';
import { buildExamRows, examsToday } from '../utils/buildToday';
import { paperRowFor } from '../utils/marksReadiness';
import { DEFAULT_STUDY_DAYS } from '../utils/studyDays';
import type { TodayItem } from '../types/today';
import type { AppTabParamList } from '../navigation/TabNavigator';
import type { Theme } from '../themes';

/**
 * Today tab (route name still `Plan`): the few things worth doing today, worked back from the exam
 * dates, then one line per exam. Nothing here is ticked off by hand: logging marks or a redo does it.
 * Spec: org/specs/2.0-beta/ux.md §4.
 */
export default function PlanScreen() {
  const tabNav = useNavigation<BottomTabNavigationProp<AppTabParamList>>();
  const { theme } = useTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);
  const { subjects, model, today, setToday } = useMarks({ withToday: true });
  const [studyDays, setStudyDays] = useState<readonly number[]>(DEFAULT_STUDY_DAYS);
  const [busy, setBusy] = useState(false);

  useFocusEffect(
    useCallback(() => {
      void loadPlanConfig().then((c) => setStudyDays(c.studyDays));
    }, []),
  );

  const examRows = useMemo(
    () => (today ? buildExamRows(today.model, { studyDays, timedFrom: today.timedFrom }) : []),
    [today, studyDays],
  );

  if (subjects.length === 0) {
    return (
      <View style={styles.container}>
        <EmptyState
          icon="library-outline"
          title={COPY.noSubjectsTitle}
          body={COPY.noSubjectsBody}
          cta={COPY.noSubjectsCta}
          onCta={() => tabNav.navigate('Settings', { screen: 'EditSubjects' })}
        />
      </View>
    );
  }
  if (!today || !model) return <View style={styles.container} />;

  const { plan, items, allDone } = today;
  const started = (type: TodayActionType) =>
    void logEvent('today_action_started', buildTodayActionStarted({ type }));

  const logIt = (item: TodayItem) => {
    if (item.type === 'review' || item.type === 'redo') return;
    started(item.type);
    const whole = item.type === 'timed' || (item.type === 'find_level' && !item.half);
    openLogMarks({
      entryPoint: 'today',
      subjectId: item.subjectId,
      paperId: item.paperId,
      kind: whole ? 'paper' : 'quick',
      ...(item.type === 'drill' ? { topicId: item.topicId } : {}),
      ...('series' in item && item.series ? { series: item.series } : {}),
    });
  };

  const openRedo = (item: TodayItem) => {
    if (item.type === 'redo') started('redo');
    openRedoList({ subjectId: item.subjectId, paperId: item.paperId });
  };

  const startTimer = (item: TodayItem) => {
    if (item.type !== 'timed' && item.type !== 'timing') return;
    started(item.type);
    tabNav.navigate('Practice', {
      screen: 'Session',
      initial: false, // keep the Subjects list underneath, so leaving really closes the timer
      params: {
        mode: 'timed',
        subjectId: item.subjectId,
        paperId: item.paperId,
        series: item.series,
        ...(item.type === 'timing' ? { minutes: item.minutes } : {}),
        returnTo: 'Plan',
      },
    });
  };

  const linkFor = (item: TodayItem) => {
    const s = subjects.find((x) => x.id === item.subjectId);
    return s ? getPastPaperLink(s.examLevel, s.name) : undefined;
  };
  const openLink = (url: string) => {
    void logEvent('past_paper_link_opened', buildPastPaperLinkOpened({ source: 'today' }));
    void Linking.openURL(url).catch(() => {});
  };

  const notNow = async () => {
    if (busy) return;
    setBusy(true);
    try {
      setToday(await putOffTimed());
    } finally {
      setBusy(false);
    }
  };

  const timedWaiting = items.some((i) => i.item.type === 'timed' && !i.done);
  /** A whole paper can be longer than the usual day: say what today really asks for. */
  const minutes = timedWaiting
    ? Math.max(plan.budgetMinutes, plan.totalMinutes)
    : plan.budgetMinutes;
  const lightRow = plan.lightFor.length
    ? model.papers.find((p) => p.key === plan.lightFor[0])
    : undefined;

  const satToday = examsToday(model).map(paperLabel);
  const visible = model.papers.filter((p) => !p.hidden);
  const examsDone =
    visible.length > 0 && visible.every((p) => p.daysUntil != null && p.daysUntil < 0);

  const renderItem = ({ item, done }: { item: TodayItem; done: boolean }) => {
    const text = todayItemText(item, model);
    if (!text) return null;
    if (done) {
      return (
        <View key={item.id} style={[styles.card, styles.cardDone]}>
          <Text style={[styles.cardTitle, styles.doneTitle]} numberOfLines={2}>
            {text.title}
          </Text>
          <Text style={styles.doneText}>✓ {COPY.done}</Text>
        </View>
      );
    }
    const isRedo = item.type === 'redo';
    const hasRedos =
      item.type === 'review' &&
      model.redoItems.some(
        (r) => r.status === 'open' && paperRowFor(model, r)?.key === paperRowFor(model, item)?.key,
      );
    const timer = item.type === 'timed' || item.type === 'timing';
    const link = item.type === 'redo' || item.type === 'review' ? undefined : linkFor(item);
    return (
      <View key={item.id} style={styles.card}>
        <View style={styles.cardHead}>
          <Text style={[styles.cardTitle, styles.flex]}>{text.title}</Text>
          {item.minutes > 0 && <Text style={styles.mins}>{COPY.about(item.minutes)}</Text>}
        </View>
        <Text style={styles.cardBody}>{text.body}</Text>

        <View style={styles.actions}>
          {(isRedo || hasRedos) && (
            <Pressable style={styles.btn} onPress={() => openRedo(item)} accessibilityRole="button">
              <Text style={styles.btnText}>{COPY.redoIt}</Text>
            </Pressable>
          )}
          {timer && (
            <Pressable
              style={styles.btn}
              onPress={() => startTimer(item)}
              accessibilityRole="button"
            >
              <Text style={styles.btnText}>{COPY.startTimer}</Text>
            </Pressable>
          )}
          {!isRedo && item.type !== 'review' && (
            <Pressable
              style={[styles.btn, timer && styles.btnQuiet]}
              onPress={() => logIt(item)}
              accessibilityRole="button"
            >
              <Text style={[styles.btnText, timer && styles.btnQuietText]}>{COPY.doneLog}</Text>
            </Pressable>
          )}
          {item.type === 'timed' && (
            <Pressable
              style={[styles.btn, styles.btnQuiet, busy && { opacity: 0.5 }]}
              onPress={() => void notNow()}
              disabled={busy}
              accessibilityRole="button"
              accessibilityLabel={COPY.notNowA11y}
            >
              <Text style={[styles.btnText, styles.btnQuietText]}>{COPY.notNow}</Text>
            </Pressable>
          )}
        </View>
        {item.type === 'timed' && <Text style={styles.hint}>{COPY.notNowHint}</Text>}
        {link && (
          <Pressable
            onPress={() => openLink(link)}
            hitSlop={8}
            style={styles.linkRow}
            accessibilityRole="link"
          >
            <Text style={styles.link}>{COPY.openPapers}</Text>
          </Pressable>
        )}
      </View>
    );
  };

  const message = (title: string, body?: string) => (
    <View style={styles.card}>
      <Text style={styles.cardTitle}>{title}</Text>
      {body && <Text style={styles.cardBody}>{body}</Text>}
      <View style={styles.actions}>
        <Pressable
          style={[styles.btn, styles.btnQuiet]}
          onPress={() => openLogMarks({ entryPoint: 'today' })}
          accessibilityRole="button"
        >
          <Text style={[styles.btnText, styles.btnQuietText]}>{COPY.logMarks}</Text>
        </Pressable>
      </View>
    </View>
  );

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      <View style={styles.header}>
        <Text style={styles.title} accessibilityRole="header">
          {plan.kind === 'study' ? COPY.header(minutes) : COPY.title}
        </Text>
        <Pressable
          onPress={() => tabNav.navigate('Settings', { screen: 'PlanSettings' })}
          hitSlop={10}
          accessibilityRole="button"
          accessibilityLabel="Change your minutes and study days"
        >
          <Text style={styles.link}>{COPY.change}</Text>
        </Pressable>
      </View>

      {satToday.length > 0 && items.length > 0 && (
        <Text style={styles.lead}>{COPY.examDay(satToday)}</Text>
      )}
      {items.length === 0 &&
        (satToday.length > 0
          ? message(COPY.examDay(satToday), COPY.examDayBody)
          : examsDone
            ? message(COPY.examsDone, COPY.examsDoneBody)
            : plan.kind === 'rest'
              ? message(COPY.restDay)
              : message(COPY.nothing, COPY.nothingBody))}
      {plan.kind === 'light' && lightRow && (
        <Text style={styles.lead}>{COPY.light(paperLabel(lightRow), lightRow.available > 0)}</Text>
      )}
      {allDone && message(COPY.allDone, COPY.allDoneMore)}

      {items.map(renderItem)}

      {plan.noDates && (
        <Pressable
          style={[styles.card, styles.cardHead]}
          onPress={() => tabNav.navigate('Settings', { screen: 'ExamDates' })}
          accessibilityRole="button"
        >
          <Text style={[styles.cardBody, styles.flex]}>{COPY.noDates}</Text>
          <Text style={styles.link}>{COPY.addDates}</Text>
        </Pressable>
      )}

      {examRows.length > 0 && (
        <>
          <Text style={styles.sectionHeader}>{COPY.examsHeader}</Text>
          <View style={styles.list}>
            {examRows.map((r, i) => {
              const name = paperLabel(r.paper);
              const when = COPY.examDays(r.daysUntil);
              return (
                <Pressable
                  key={r.paper.key}
                  style={[styles.examRow, i === examRows.length - 1 && { borderBottomWidth: 0 }]}
                  onPress={() =>
                    tabNav.navigate('Home', {
                      screen: 'ExamDetail',
                      params: { subjectId: r.paper.subjectId, paperId: r.paper.paper.id },
                      initial: false,
                    })
                  }
                  accessibilityRole="button"
                >
                  <Text style={styles.examText}>
                    {r.findLevelFirst
                      ? COPY.examRowEarly(name, when, r.paper.state === 'early')
                      : COPY.examRow(name, when, r.paper.percent ?? 0, r.redoCount)}
                  </Text>
                  {r.nextTimed && (
                    <Text style={styles.examSub}>
                      {COPY.nextTimed(r.nextTimed === plan.date ? null : shortDay(r.nextTimed))}
                    </Text>
                  )}
                </Pressable>
              );
            })}
          </View>
        </>
      )}
    </ScrollView>
  );
}

function createStyles(theme: Theme) {
  return StyleSheet.create({
    container: { flex: 1, backgroundColor: theme.colors.screenBg },
    /** Room for the log toast. */
    content: { padding: 16, paddingBottom: 96 },
    flex: { flex: 1 },
    header: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: 12,
      marginBottom: 14,
    },
    title: {
      flexShrink: 1,
      fontSize: 24,
      fontWeight: theme.fonts.headingWeight,
      color: theme.colors.textPrimary,
      fontFamily: theme.fonts.heading,
      letterSpacing: theme.fonts.letterSpacingHeading,
    },
    lead: { fontSize: 15, lineHeight: 21, color: theme.colors.textPrimary, marginBottom: 14 },
    link: { fontSize: 14, fontWeight: '600', color: theme.colors.accent },

    card: {
      backgroundColor: theme.colors.cardBg,
      borderRadius: theme.radii.card,
      borderWidth: 1,
      borderColor: theme.colors.cardBorder,
      padding: 14,
      marginBottom: 12,
    },
    cardDone: { flexDirection: 'row', alignItems: 'center', gap: 10, opacity: 0.7 },
    cardHead: { flexDirection: 'row', alignItems: 'center', gap: 10 },
    cardTitle: { fontSize: 16, fontWeight: '700', color: theme.colors.textPrimary, lineHeight: 21 },
    cardBody: { fontSize: 13, lineHeight: 19, color: theme.colors.textSecondary, marginTop: 4 },
    doneTitle: { flex: 1, fontWeight: '500' },
    doneText: { fontSize: 13, fontWeight: '600', color: theme.colors.textSecondary },
    mins: {
      fontSize: 12,
      color: theme.colors.textSecondary,
      alignSelf: 'flex-start',
      marginTop: 3,
    },

    actions: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginTop: 12 },
    btn: {
      backgroundColor: theme.colors.buttonPrimaryBg,
      borderRadius: theme.radii.button,
      borderWidth: 1,
      borderColor: theme.colors.buttonPrimaryBg,
      paddingHorizontal: 16,
      paddingVertical: 11,
    },
    btnText: { fontSize: 14, fontWeight: '600', color: theme.colors.buttonPrimaryText },
    btnQuiet: { backgroundColor: 'transparent', borderColor: theme.colors.textMuted },
    btnQuietText: { color: theme.colors.textPrimary },
    hint: { fontSize: 12, lineHeight: 17, color: theme.colors.textSecondary, marginTop: 10 },
    linkRow: { alignSelf: 'flex-start', marginTop: 12 },

    sectionHeader: {
      fontSize: 12,
      fontWeight: '700',
      color: theme.colors.textSecondary,
      textTransform: 'uppercase',
      letterSpacing: 0.5,
      marginTop: 12,
      marginBottom: 8,
    },
    list: {
      backgroundColor: theme.colors.cardBg,
      borderRadius: theme.radii.card,
      overflow: 'hidden',
    },
    examRow: {
      paddingHorizontal: 14,
      paddingVertical: 12,
      borderBottomWidth: 0.5,
      borderBottomColor: theme.colors.divider,
    },
    examText: { fontSize: 14, lineHeight: 19, color: theme.colors.textPrimary },
    examSub: { fontSize: 12, color: theme.colors.textSecondary, marginTop: 3 },
  });
}
