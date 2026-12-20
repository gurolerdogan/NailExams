import React, { useCallback, useMemo, useState } from 'react';
import { Linking, Pressable, StyleSheet, View } from 'react-native';
import { useFocusEffect, useNavigation } from '@react-navigation/native';
import type { BottomTabNavigationProp } from '@react-navigation/bottom-tabs';

import { Ionicons } from '@expo/vector-icons';

import { RowCard, Screen, ScreenTitle, SectionHeader } from '../components/ui/Screen';
import StepBars from '../components/ui/StepBars';
import { Text } from '../components/ui/Text';
import WeekStrip from '../components/today/WeekStrip';
import { todayIcon } from '../components/today/todayIcon';
import { useTheme } from '../context/ThemeContext';
import { useMarks } from '../components/readiness/useMarks';
import EmptyState from '../components/EmptyState';
import { logEvent } from '../services/logging/logEvent';
import { buildPastPaperLinkOpened } from '../services/marks/markEvents';
import { loadPlanConfig } from '../services/storage/planStorage';
import { putOffTimed } from '../services/today/todayService';
import { openLogMarks } from '../navigation/marksLauncher';
import { logTodayItem, openTodayRedo, startTodayTimer } from '../components/today/startTodayItem';
import { TODAY_COPY as COPY, paperLabel, shortDay, todayItemText } from '../constants/todayCopy';
import { getPaperPdfs, getPastPaperLink } from '../data/pastPaperLinks';
import { buildExamRows, examsToday } from '../utils/buildToday';
import { marksStats, paperRowFor } from '../utils/marksReadiness';
import { weekStartOf } from '../utils/weeklyCard';
import { DEFAULT_STUDY_DAYS } from '../utils/studyDays';
import { seriesLabel } from '../utils/series';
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
      <Screen glow="ready">
        <ScreenTitle>{COPY.title}</ScreenTitle>
        <EmptyState
          icon="library-outline"
          title={COPY.noSubjectsTitle}
          body={COPY.noSubjectsBody}
          cta={COPY.noSubjectsCta}
          onCta={() => tabNav.navigate('Settings', { screen: 'EditSubjects' })}
        />
      </Screen>
    );
  }
  if (!today || !model) return <Screen glow="ready" />;

  const { plan, items, allDone } = today;
  const logIt = (item: TodayItem) => logTodayItem(item);
  const openRedo = (item: TodayItem) => openTodayRedo(item);
  const startTimer = (item: TodayItem) => startTodayTimer(item, tabNav);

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
          <View style={styles.icon}>
            <Ionicons name="checkmark" size={21} color={theme.colors.accent} />
          </View>
          <Text style={[styles.cardTitle, styles.doneTitle]} numberOfLines={2}>
            {text.title}
          </Text>
          <Text style={styles.doneText}>{COPY.done}</Text>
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
    const series = 'series' in item ? item.series : undefined;
    const pdfs = link ? getPaperPdfs(item.paperId, series) : undefined;
    return (
      <View key={item.id} style={styles.card}>
        <View style={styles.cardHead}>
          <View style={styles.icon}>
            <Ionicons name={todayIcon(item)} size={21} color={theme.colors.textPrimary} />
          </View>
          <View style={styles.flex}>
            <Text style={styles.cardTitle}>{text.title}</Text>
            {item.minutes > 0 && <Text style={styles.mins}>{COPY.about(item.minutes)}</Text>}
          </View>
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
        {pdfs && series ? (
          <View style={[styles.linkRow, styles.linkPair]}>
            <Pressable onPress={() => openLink(pdfs.qp)} hitSlop={8} accessibilityRole="link">
              <Text style={styles.link}>{COPY.openPaper(seriesLabel(series))}</Text>
            </Pressable>
            <Pressable onPress={() => openLink(pdfs.ms)} hitSlop={8} accessibilityRole="link">
              <Text style={styles.link}>{COPY.markScheme}</Text>
            </Pressable>
          </View>
        ) : (
          link && (
            <Pressable
              onPress={() => openLink(link)}
              hitSlop={8}
              style={styles.linkRow}
              accessibilityRole="link"
            >
              <Text style={styles.link}>{COPY.openPapers}</Text>
            </Pressable>
          )
        )}
      </View>
    );
  };

  const openWeek = () =>
    tabNav.navigate('Settings', { screen: 'PlanSettings', params: { returnTo: 'Plan' } });
  const planWeek = !today.weekPlanned && !examsDone && satToday.length === 0;

  const message = (title: string, body?: string, offerWeek = false) => (
    <View style={styles.card}>
      <Text style={styles.cardTitle}>{title}</Text>
      {body && <Text style={styles.cardBody}>{body}</Text>}
      <View style={styles.actions}>
        {offerWeek && (
          <Pressable style={styles.btn} onPress={openWeek} accessibilityRole="button">
            <Text style={styles.btnText}>{COPY.planWeekCta}</Text>
          </Pressable>
        )}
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

  const now = new Date();
  const week = marksStats(model, {
    start: weekStartOf(now).getTime(),
    end: now.getTime() + 1,
  });

  return (
    <Screen glow="ready">
      <View style={styles.header}>
        <View style={styles.flex}>
          <ScreenTitle
            sub={plan.kind === 'study' ? COPY.header(plan.date, minutes) : COPY.weekday(plan.date)}
          >
            {COPY.title}
          </ScreenTitle>
        </View>
        <Pressable
          onPress={openWeek}
          hitSlop={10}
          style={styles.change}
          accessibilityRole="button"
          accessibilityLabel="Change your minutes and study days"
        >
          <Text style={styles.link}>{COPY.change}</Text>
        </Pressable>
      </View>
      <WeekStrip model={model} />

      {satToday.length > 0 && items.length > 0 && (
        <Text style={styles.lead}>{COPY.examDay(satToday)}</Text>
      )}
      {items.length === 0 &&
        (satToday.length > 0
          ? message(COPY.examDay(satToday), COPY.examDayBody)
          : examsDone
            ? message(COPY.examsDone, COPY.examsDoneBody)
            : plan.kind === 'rest'
              ? planWeek
                ? message(COPY.planWeek, COPY.planWeekBody, true)
                : message(COPY.restDay, COPY.restDayBody(today.nextStudyDay))
              : message(COPY.nothing, COPY.nothingBody))}
      {plan.kind === 'light' && lightRow && (
        <Text style={styles.lead}>{COPY.light(paperLabel(lightRow), lightRow.available > 0)}</Text>
      )}
      {allDone && message(COPY.allDone, COPY.allDoneMore)}

      {planWeek && plan.kind !== 'rest' && (
        <View style={styles.week}>
          <RowCard
            icon="today-outline"
            title={COPY.planWeek}
            body={COPY.planWeekShort}
            onPress={openWeek}
          />
        </View>
      )}

      {items.map(renderItem)}

      {plan.noDates && (
        <View style={styles.dates}>
          <RowCard
            icon="calendar-outline"
            title={COPY.addDates}
            body={COPY.noDates}
            onPress={() => tabNav.navigate('Settings', { screen: 'ExamDates' })}
          />
        </View>
      )}

      {model.entries.length > 0 && (
        <>
          <SectionHeader title={COPY.weekHeader} />
          <View style={styles.stats}>
            <View style={styles.stat} accessible>
              <Text style={styles.statValue}>{week.banked}</Text>
              <Text style={styles.statLabel}>{COPY.weekBanked(week.banked)}</Text>
            </View>
            <View style={styles.stat} accessible>
              <Text style={styles.statValue}>{week.wonBack}</Text>
              <Text style={styles.statLabel}>{COPY.weekWonBack(week.wonBack)}</Text>
            </View>
          </View>
        </>
      )}

      {examRows.length > 0 && (
        <>
          <SectionHeader title={COPY.examsHeader} />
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
                  <StepBars
                    percent={r.paper.state === 'shown' ? r.paper.percent : null}
                    width={40}
                    height={26}
                  />
                  <View style={styles.flex}>
                    <Text style={styles.examName}>{name}</Text>
                    <Text style={styles.examSub}>
                      {r.findLevelFirst
                        ? COPY.examRowEarly(when, r.paper.marksToShow, r.paper.state === 'early')
                        : COPY.examRow(when, r.paper.percent ?? 0, r.redoCount)}
                    </Text>
                    {r.nextTimed && (
                      <Text style={styles.examSub}>
                        {COPY.nextTimed(r.nextTimed === plan.date ? null : shortDay(r.nextTimed))}
                      </Text>
                    )}
                  </View>
                  <Ionicons name="chevron-forward" size={18} color={theme.colors.textMuted} />
                </Pressable>
              );
            })}
          </View>
        </>
      )}
    </Screen>
  );
}

function createStyles(theme: Theme) {
  const c = theme.colors;
  return StyleSheet.create({
    flex: { flex: 1 },
    header: { flexDirection: 'row', alignItems: 'flex-start', gap: 12 },
    change: { paddingTop: 9 },
    lead: { fontSize: 16, lineHeight: 22, color: c.textPrimary, marginBottom: 14 },
    link: { fontSize: 15, fontWeight: '600', color: c.accent },

    card: {
      backgroundColor: c.cardBg,
      borderRadius: theme.radii.card,
      padding: 16,
      marginBottom: 10,
    },
    cardDone: { flexDirection: 'row', alignItems: 'center', gap: 12, opacity: 0.65 },
    cardHead: { flexDirection: 'row', alignItems: 'center', gap: 12 },
    icon: {
      width: 42,
      height: 42,
      borderRadius: 14,
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: '#DDEBD3',
    },
    cardTitle: { fontSize: 16, fontWeight: '700', color: c.textPrimary, lineHeight: 21 },
    cardBody: { fontSize: 14, lineHeight: 20, color: c.textSecondary, marginTop: 10 },
    doneTitle: { flex: 1, fontWeight: '600' },
    doneText: { fontSize: 14, fontWeight: '700', color: c.accent },
    mins: { fontSize: 14, lineHeight: 19, color: c.textSecondary },

    actions: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 14 },
    btn: {
      minHeight: 44,
      justifyContent: 'center',
      backgroundColor: c.buttonPrimaryBg,
      borderRadius: 22,
      paddingHorizontal: 18,
      paddingVertical: 10,
    },
    btnText: { fontSize: 15, fontWeight: '700', color: c.buttonPrimaryText },
    btnQuiet: { backgroundColor: c.pillSwitcherBg },
    btnQuietText: { color: c.textPrimary },
    hint: { fontSize: 13, lineHeight: 18, color: c.textSecondary, marginTop: 12 },
    linkRow: { alignSelf: 'flex-start', marginTop: 14 },
    linkPair: { flexDirection: 'row', flexWrap: 'wrap', columnGap: 20, rowGap: 8 },
    dates: { marginTop: -10, marginBottom: 10 },
    week: { marginTop: -10, marginBottom: 10 },

    stats: { flexDirection: 'row', gap: 10 },
    stat: { flex: 1, backgroundColor: c.cardBg, borderRadius: theme.radii.card, padding: 16 },
    statValue: {
      fontSize: 34,
      lineHeight: 40,
      fontWeight: '800',
      letterSpacing: -0.8,
      color: c.textPrimary,
    },
    statLabel: { fontSize: 14, lineHeight: 19, color: c.textSecondary },

    list: { backgroundColor: c.cardBg, borderRadius: theme.radii.card, overflow: 'hidden' },
    examRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 14,
      paddingHorizontal: 16,
      paddingVertical: 13,
      borderBottomWidth: StyleSheet.hairlineWidth,
      borderBottomColor: '#D5DCD0',
    },
    examName: { fontSize: 15, lineHeight: 20, fontWeight: '700', color: c.textPrimary },
    examSub: { fontSize: 13, lineHeight: 18, color: c.textSecondary },
  });
}
