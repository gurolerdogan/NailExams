import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  FlatList,
  Modal,
  Pressable,
  ScrollView,
  Share,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useFocusEffect, useNavigation, useRoute } from '@react-navigation/native';
import type { RouteProp } from '@react-navigation/native';
import type { BottomTabNavigationProp } from '@react-navigation/bottom-tabs';

import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import { usePlus } from '../context/PlusContext';
import { loadPlan } from '../services/storage/planStorage';
import { loadTopics } from '../services/storage/nailexamsStorage';
import { loadAttempts } from '../services/storage/practiceStorage';
import { loadPlanConfig } from '../services/storage/planStorage';
import { computeWeeklyRhythm, rhythmLabel, type WeeklyRhythm } from '../utils/rhythm';
import { maybePromptOnRhythm } from '../utils/reviewPrompt';
import { loadEarnedBadgeIds } from '../services/badges/badgeService';
import { BADGE_CATALOG, BADGE_BY_ID } from '../types/badges';

import { computeBalanceWarning } from '../utils/balance';
import { buildCheckinIndex, datesAllDone } from '../utils/sessionDone';
import type { WeeklyPlan } from '../types/plan';
import type { Topic } from '../types/models';
import type { AppTabParamList } from '../navigation/TabNavigator';
import type { HomeStackParamList } from '../navigation/HomeNavigator';
import type { PracticeAttempt } from '../types/practice';
import WeeklyCard, { type WeeklyCardTopic } from '../components/share/WeeklyCard';
import { shareCardImage } from '../components/share/shareCard';
import {
  computeWeeklyStats,
  isWeeklyCardDay,
  weeklyCardRangeLabel,
  weeklyCardWindow,
} from '../utils/weeklyCard';
import { shortTopicName } from '../services/notifications/reminderSchedule';
import EmptyState from '../components/EmptyState';
import { TILE_PALETTE } from '../constants/palette';
import type { Theme, ProgressChartType, CheckedInType } from '../themes';

const TOTAL_VISIBLE_BADGES = BADGE_CATALOG.filter((b) => b.tier !== 'Hidden').length;
const CONF_BAR_COLORS = ['#E24B4A', '#EF9F27', '#FAC775', '#97C459', '#1D9E75'];

function toISODate(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}


function dayShortLabel(iso: string): string {
  const dt = new Date(iso + 'T00:00:00');
  return dt.toLocaleDateString(undefined, { weekday: 'short' });
}

function dayNum(iso: string) {
  return String(Number(iso.slice(-2)));
}

// ─── Progress chart variants ──────────────────────────────────────────────────

function ProgressChart({ type, bars, checkedIn, total, accentColor, trackColor }: {
  type: ProgressChartType;
  bars: number[];
  checkedIn: number;
  total: number;
  accentColor: string;
  trackColor: string;
}) {
  if (type === 'barchart') {
    const max = Math.max(...bars, 1);
    return (
      <View style={{ flexDirection: 'row', alignItems: 'flex-end', gap: 3, height: 24, flex: 1 }}>
        {bars.map((count, i) => (
          <View
            key={i}
            style={{
              flex: 1, borderRadius: 2,
              height: Math.max(4, Math.round((Math.max(0.15, count / max)) * 20)),
              backgroundColor: CONF_BAR_COLORS[i],
              opacity: count === 0 ? 0.2 : 1,
            }}
          />
        ))}
      </View>
    );
  }

  if (type === 'progressline') {
    const pct = total > 0 ? (checkedIn / total) * 100 : 0;
    return (
      <View style={{ height: 5, backgroundColor: trackColor, borderRadius: 3, flex: 1, overflow: 'hidden' }}>
        <View style={{ height: '100%', width: `${pct}%`, backgroundColor: accentColor, borderRadius: 3 }} />
      </View>
    );
  }

  // colordots — 5 rectangular cells, opacity reflects density at each confidence level
  const max = Math.max(...bars, 1);
  return (
    <View style={{ flexDirection: 'row', gap: 3, flex: 1 }}>
      {bars.map((count, i) => (
        <View
          key={i}
          style={{
            flex: 1, height: 10, borderRadius: 3,
            backgroundColor: CONF_BAR_COLORS[i],
            opacity: count === 0 ? 0.12 : 0.25 + (count / max) * 0.75,
          }}
        />
      ))}
    </View>
  );
}

function checkedInDisplay(checkedIn: number, total: number, type: CheckedInType): string {
  if (total === 0) return '—';
  return type === 'Percent'
    ? `${Math.round((checkedIn / total) * 100)}%`
    : `${checkedIn}/${total}`;
}

function createStyles(theme: Theme) {
  return StyleSheet.create({
    container: { flex: 1, backgroundColor: theme.colors.screenBg },
    content: { padding: 16, paddingBottom: 28 },

    appTitle: { fontSize: 32, fontWeight: theme.fonts.headingWeight, color: theme.colors.textPrimary, marginBottom: 12, fontFamily: theme.fonts.heading, letterSpacing: theme.fonts.letterSpacingHeading },

    // Merged profile + stats card
    profileCard: {
      backgroundColor: theme.colors.profileCardBg, borderRadius: theme.radii.card, padding: 16,
      marginBottom: 16,
    },
    profileTopRow: {
      flexDirection: 'row', alignItems: 'center', gap: 14, marginBottom: 14,
    },
    avatar: {
      width: 46, height: 46, borderRadius: 23, backgroundColor: '#333',
      alignItems: 'center', justifyContent: 'center', flexShrink: 0,
    },
    avatarText: { fontSize: 18, fontWeight: '600', color: theme.colors.profileCardText },
    profileInfo: { flex: 1, minWidth: 0 },
    profileEmail: { fontSize: 13, fontWeight: '500', color: theme.colors.profileCardText },
    profileMeta: { fontSize: 11, color: theme.colors.profileCardMeta, marginTop: 3 },
    levelBadge: {
      backgroundColor: theme.colors.profileBadgeBg, borderRadius: theme.radii.input,
      paddingHorizontal: 10, paddingVertical: 6, flexShrink: 0,
      alignItems: 'center', gap: 3,
    },
    levelBadgeText: { fontSize: 11, fontWeight: '600', color: theme.colors.profileBadgeText, textAlign: 'center' },
    levelBadgeMeta: { fontSize: 10, color: theme.colors.profileCardMeta, textAlign: 'center' },
    statsGrid: { flexDirection: 'row', gap: 8 },
    statCell: {
      flex: 1, backgroundColor: 'rgba(255,255,255,0.15)', borderRadius: 10, padding: 10,
      alignItems: 'center',
    },
    statVal: { fontSize: 18, fontWeight: '700', color: theme.colors.profileCardText, textAlign: 'center' },
    statLabel: { fontSize: 10, color: theme.colors.profileCardMeta, marginTop: 2, textAlign: 'center' },

    pillSwitcher: {
      flexDirection: 'row',
      backgroundColor: theme.colors.pillSwitcherBg,
      borderRadius: 10,
      padding: 3,
      marginBottom: 16,
    },
    pill: { flex: 1, paddingVertical: 7, borderRadius: 8, alignItems: 'center' },
    pillActive: {
      backgroundColor: theme.colors.pillActiveBg,
      shadowColor: '#000',
      shadowOpacity: 0.08,
      shadowRadius: 4,
      shadowOffset: { width: 0, height: 1 },
      elevation: 2,
    },
    pillText: { fontSize: 13, fontWeight: '500', color: theme.colors.pillInactiveText },
    pillTextActive: { color: theme.colors.pillActiveText },

    modeHint: {
      fontSize: 12,
      color: theme.colors.textMuted,
      marginBottom: 14,
      lineHeight: 17,
    },

    // Tile layout
    subjectGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
    subjectTile: { width: '47.5%', borderRadius: theme.radii.tile, padding: 12, paddingBottom: 10 },
    tileName: { fontSize: 13, fontWeight: theme.fonts.bodyWeight, marginBottom: 8, lineHeight: 18, fontFamily: theme.fonts.body },
    tileFooter: { flexDirection: 'row', alignItems: 'flex-end', gap: 6 },
    tileProgress: { fontSize: 11, fontWeight: '600', opacity: 0.6, paddingBottom: 2 },

    // List layout
    subjectList: {
      backgroundColor: theme.colors.cardBg,
      borderRadius: theme.radii.card,
      overflow: 'hidden',
    },
    subjectListRow: {
      flexDirection: 'row',
      alignItems: 'center',
      paddingHorizontal: 14,
      paddingVertical: 12,
      gap: 12,
      borderBottomWidth: 0.5,
      borderBottomColor: theme.colors.divider,
    },
    subjectListRowLast: { borderBottomWidth: 0 },
    subjectListDot: {
      width: 30, height: 30, borderRadius: 9,
      alignItems: 'center', justifyContent: 'center', flexShrink: 0,
    },
    subjectListName: {
      fontSize: 14, fontWeight: theme.fonts.bodyWeight,
      color: theme.colors.textPrimary, fontFamily: theme.fonts.body,
      marginBottom: 5,
    },
    subjectListBadge: {
      paddingHorizontal: 10, paddingVertical: 4,
      borderRadius: theme.radii.pill,
      backgroundColor: theme.dark ? theme.colors.cardBorder : theme.colors.screenBg,
      flexShrink: 0,
    },
    subjectListBadgeText: {
      fontSize: 12, fontWeight: '700',
      color: theme.colors.accent,
      fontFamily: theme.fonts.body,
    },

    weekStrip: { flexDirection: 'row', gap: 5, marginBottom: 12 },
    dayPill: {
      flex: 1,
      backgroundColor: theme.colors.cardBg,
      borderRadius: 10,
      paddingVertical: 7,
      alignItems: 'center',
      borderWidth: 0.5,
      borderColor: theme.colors.cardBorder,
    },
    dayPillActive: { backgroundColor: theme.colors.buttonPrimaryBg, borderColor: theme.colors.buttonPrimaryBg },
    dayPillToday: { borderColor: '#185FA5', borderWidth: 1.5 },
    dayPillDone: { backgroundColor: '#DCFCE7', borderColor: '#86EFAC' },
    dayText: { fontSize: 10, fontWeight: '500', color: theme.colors.textSecondary },
    dayNum: { fontSize: 13, fontWeight: '500', color: theme.colors.textPrimary },
    dayTextActive: { color: theme.colors.buttonPrimaryText },
    dayTextDone: { color: '#166534' },

    sessionCard: {
      backgroundColor: theme.colors.cardBg,
      borderRadius: 14,
      borderWidth: 0.5,
      borderColor: theme.colors.cardBorder,
      padding: 12,
      flexDirection: 'row',
      alignItems: 'center',
      gap: 10,
      marginBottom: 8,
    },
    sessionIconWrap: {
      width: 34, height: 34, borderRadius: 10,
      alignItems: 'center', justifyContent: 'center', flexShrink: 0,
    },
    sessionIconDot: { width: 10, height: 10, borderRadius: 5 },
    sessionTitle: { fontSize: 13, fontWeight: theme.fonts.bodyWeight, color: theme.colors.textPrimary, fontFamily: theme.fonts.body },
    sessionConfRow: { flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: 2 },
    sessionConfDot: { width: 6, height: 6, borderRadius: 3 },
    sessionConfLabel: { fontSize: 11, fontWeight: '600' },
    sessionBadgeDone: {
      backgroundColor: '#DCFCE7', paddingHorizontal: 8, paddingVertical: 4, borderRadius: 20,
    },
    sessionBadgeDoneText: { fontSize: 11, fontWeight: '500', color: '#166534' },
    sessionStartBtn: {
      backgroundColor: theme.colors.buttonPrimaryBg, paddingHorizontal: 10, paddingVertical: 6, borderRadius: 10,
    },
    sessionStartBtnText: { fontSize: 12, fontWeight: '600', color: theme.colors.buttonPrimaryText },
    emptySmall: { textAlign: 'center', color: theme.colors.textMuted, marginVertical: 12, fontSize: 13 },

    openPlanBtn: {
      backgroundColor: theme.colors.buttonPrimaryBg,
      borderRadius: 12,
      paddingVertical: 12,
      alignItems: 'center',
      marginTop: 4,
    },
    openPlanBtnText: { color: theme.colors.buttonPrimaryText, fontSize: 13, fontWeight: '500' },
  });
}

const PLUS_PROMOS = [
  { icon: '🎨', text: 'Unlock all app themes — Soft Focus, Neon and Dark Terminal — with Plus.' },
  { icon: '📅', text: 'Upgrade to Plus to create 60 and 90-day study plans.' },
  { icon: '✏️', text: 'Plan your revision manually, day by day, with Plus.' },
  { icon: '📊', text: 'See your confidence trend over time with Plus Analytics.' },
];

type HomeMode = 'subjects' | 'plan';

export default function HomeScreen() {
  const tabNav = useNavigation<BottomTabNavigationProp<AppTabParamList>>();
  const route = useRoute<RouteProp<HomeStackParamList, 'HomeMain'>>();
  const { user, profile, subjects, refreshUserData } = useAuth();
  const { theme } = useTheme();
  const { isPlus } = usePlus();

  const styles = useMemo(() => createStyles(theme), [theme]);

  // Pick a random promo once per mount so it feels fresh each time the screen is visited
  const promo = useMemo(
    () => PLUS_PROMOS[Math.floor(Math.random() * PLUS_PROMOS.length)],
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [],
  );

  const [mode, setMode] = useState<HomeMode>('plan');
  const [plan, setPlan] = useState<WeeklyPlan | null>(null);
  const [allTopics, setAllTopics] = useState<Topic[]>([]);
  const [selectedDate, setSelectedDate] = useState<string>(toISODate(new Date()));
  const [weeklyGoal, setWeeklyGoal]       = useState<number | null>(null);
  const [weekCheckins, setWeekCheckins]   = useState(0);
  const [balanceWarning, setBalanceWarning] = useState<ReturnType<typeof computeBalanceWarning>>(null);
  const [warnDismissed, setWarnDismissed] = useState(false);
  const [earnedCount, setEarnedCount] = useState(0);
  const [rhythm, setRhythm] = useState<WeeklyRhythm | null>(null);
  const [attempts, setAttempts] = useState<PracticeAttempt[]>([]);
  const [attemptsLoaded, setAttemptsLoaded] = useState(false);
  const [weeklyCardOpen, setWeeklyCardOpen] = useState(false);
  const weeklyCardRef = useRef<any>(null);

  const load = useCallback(async () => {
    await refreshUserData();
    const [p, t, attempts, config] = await Promise.all([
      loadPlan(), loadTopics(), loadAttempts(), loadPlanConfig(),
    ]);
    setPlan(p);
    setAllTopics(t);
    setAttempts(attempts);
    setAttemptsLoaded(true);
    // Derived weekly goal: topics/day × selected study days
    const derived = config.topicsPerDay * (config.studyDays?.length ?? 5);
    setWeeklyGoal(derived > 0 ? derived : null);
    // Count unique topics checked in since Monday 00:00
    const monday = new Date(); monday.setHours(0, 0, 0, 0);
    monday.setDate(monday.getDate() - ((monday.getDay() + 6) % 7));
    const weekAttempts = attempts.filter((a: { ts: number }) => a.ts >= monday.getTime());
    const uniqueTopics = new Set(weekAttempts.map((a: { topicId: string }) => a.topicId));
    setWeekCheckins(uniqueTopics.size);
    // Balance warning — reset dismiss on reload so fresh state is shown
    setWarnDismissed(false);
    setRhythm(computeWeeklyRhythm(attempts, new Date(), config.studyDays?.length ?? 5));
    setBalanceWarning(computeBalanceWarning(subjects, t, attempts, p));
    const ids = await loadEarnedBadgeIds();
    setEarnedCount(ids.filter((id) => BADGE_BY_ID.get(id)?.tier !== 'Hidden').length);
  }, [refreshUserData, subjects]);

  useEffect(() => { void load(); }, [load]);
  useFocusEffect(useCallback(() => { void load(); }, [load]));

  useEffect(() => {
    if (rhythm) void maybePromptOnRhythm(rhythm.rhythmWeeks);
  }, [rhythm]);

  const email        = user?.email ?? '—';
  const avatarLetter = user?.email ? user.email[0].toUpperCase() : '?';
  const level        = profile?.examLevel ?? '—';

  // Days remaining per subject (subjectId → days, only upcoming dates)
  const examDaysMap = useMemo(() => {
    const map = new Map<string, number>();
    const today = new Date(); today.setHours(0, 0, 0, 0);
    for (const e of profile?.examDates ?? []) {
      const d = new Date(e.date + 'T00:00:00');
      const days = Math.round((d.getTime() - today.getTime()) / 86400000);
      if (days >= 0) map.set(e.subjectId, days);
    }
    return map;
  }, [profile]);

  // Nearest upcoming exam date
  const nextExam = useMemo(() => {
    const dates = profile?.examDates ?? [];
    if (!dates.length) return null;
    const today = new Date(); today.setHours(0, 0, 0, 0);
    const upcoming = dates
      .map((e) => {
        const d = new Date(e.date + 'T00:00:00');
        const days = Math.round((d.getTime() - today.getTime()) / 86400000);
        const subject = subjects.find((s) => s.id === e.subjectId);
        return { days, name: subject?.name ?? 'Exam' };
      })
      .filter((e) => e.days >= 0)
      .sort((a, b) => a.days - b.days);
    return upcoming[0] ?? null;
  }, [profile, subjects]);

  const subjectStats = useMemo(() => {
    const map = new Map<string, { bars: number[]; checkedIn: number; total: number }>();
    for (const s of subjects) {
      const buckets = [0, 0, 0, 0, 0];
      let checkedIn = 0;
      let total = 0;
      for (const t of allTopics) {
        if (t.subjectId !== s.id) continue;
        total++;
        const c = t.confidence ?? 0;
        if (c >= 1 && c <= 5) { buckets[c - 1]++; checkedIn++; }
      }
      map.set(s.id, { bars: buckets, checkedIn, total });
    }
    return map;
  }, [subjects, allTopics]);

  // Sum of unique checked-in topics — same source as the subject tiles so the
  // stats tile number always matches the sum of the X/Y values shown below.
  const checkedInTopics = useMemo(() => {
    let sum = 0;
    for (const stats of subjectStats.values()) sum += stats.checkedIn;
    return sum;
  }, [subjectStats]);

  // Always show a rolling 7-day window starting from today so the strip
  // stays current regardless of when the plan was generated.
  const planWeekDays = useMemo(() => {
    const base = new Date();
    base.setHours(0, 0, 0, 0);
    return Array.from({ length: 7 }, (_, i) => {
      const d = new Date(base);
      d.setDate(base.getDate() + i);
      return toISODate(d);
    });
  }, []);

  const planHasAny = !!plan && plan.sessions.length > 0;

  const sessionsForSelectedDay = useMemo(() => {
    if (!planHasAny || !plan) return [];
    return plan.sessions.filter((s) => s.date === selectedDate);
  }, [plan, planHasAny, selectedDate]);

  const subjectPaletteIdx = useMemo(() => {
    const map = new Map<string, number>();
    subjects.forEach((s, i) => map.set(s.id, i % TILE_PALETTE.length));
    return map;
  }, [subjects]);

  const topicConfidenceMap = useMemo(() => {
    const map = new Map<string, number>();
    for (const t of allTopics) map.set(t.id, t.confidence ?? 0);
    return map;
  }, [allTopics]);

  const shareDayProgress = useCallback(async (dateISO: string) => {
    const sessions = plan?.sessions.filter((s) => s.date === dateISO) ?? [];
    const d = new Date(dateISO + 'T00:00:00');
    const dayLabel = d.toLocaleDateString(undefined, { weekday: 'long', day: 'numeric', month: 'short' });
    const lines = [
      `✅ All done for ${dayLabel}!`,
      '',
      ...sessions.map((s) => {
        const conf = topicConfidenceMap.get(s.topicId) ?? 0;
        const stars = conf > 0 ? ` · ${'⭐'.repeat(conf)}` : '';
        return `• ${s.title}${stars}`;
      }),
      '',
      'Tracked with NailExams 📚',
    ];
    try { await Share.share({ message: lines.join('\n') }); } catch { /* dismissed */ }
  }, [plan, topicConfidenceMap]);

  // Dates where every plan session was checked in on that date (src/utils/sessionDone.ts).
  // Not "the topic has a confidence": the rolling plan brings checked-in topics back.
  const checkinIndex = useMemo(() => buildCheckinIndex(attempts), [attempts]);
  const daysAllDone = useMemo(
    () => (plan ? datesAllDone(plan.sessions, checkinIndex) : new Set<string>()),
    [plan, checkinIndex],
  );

  // ── Weekly "show someone" card ─────────────────────────────────────────────
  // Derived from local attempts each time Home loads; nothing is stored.
  const weekly = useMemo(() => {
    const now = new Date();
    const window = weeklyCardWindow(now);
    const stats = computeWeeklyStats(attempts, window);
    const topicById = new Map(allTopics.map((t) => [t.id, t]));
    const subjectName = new Map(subjects.map((s) => [s.id, s.name]));
    const greenTopics: WeeklyCardTopic[] = stats.turnedGreen.flatMap((id) => {
      const t = topicById.get(id);
      return t ? [{ id, name: shortTopicName(t.name), subjectName: subjectName.get(t.subjectId) ?? '' }] : [];
    });
    return {
      ...stats,
      greenTopics,
      rangeLabel: weeklyCardRangeLabel(window),
      isLastWeek: now.getDay() === 1,
      showEntry: isWeeklyCardDay(now) && stats.checkins > 0,
    };
  }, [attempts, allTopics, subjects]);

  // Removed subjects keep their topics in storage; count only the current subjects' topics.
  const currentTopicCount = useMemo(() => {
    const ids = new Set(subjects.map((s) => s.id));
    return allTopics.filter((t) => ids.has(t.subjectId)).length;
  }, [allTopics, subjects]);

  // Opened from the Sunday summary notification (the param is a nonce).
  const weeklyCardParam = route.params?.weeklyCard;
  const handledWeeklyParam = useRef<number | undefined>(undefined);
  useEffect(() => {
    if (!weeklyCardParam || !attemptsLoaded || handledWeeklyParam.current === weeklyCardParam) return;
    handledWeeklyParam.current = weeklyCardParam;
    if (weekly.checkins > 0) setWeeklyCardOpen(true);
  }, [weeklyCardParam, attemptsLoaded, weekly.checkins]);

  const shareWeeklyCard = useCallback(async () => {
    const green = weekly.greenTopics.length;
    const fallback = green > 0
      ? `${green} topic${green === 1 ? '' : 's'} turned green this week on NailExams!`
      : `${weekly.checkins} check-in${weekly.checkins === 1 ? '' : 's'} this week on NailExams.`;
    await shareCardImage(weeklyCardRef, fallback, 'share_card', { type: 'weekly' });
    setWeeklyCardOpen(false);
  }, [weekly]);

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      <Text style={styles.appTitle}>NailExams</Text>

      {/* ── Profile + stats card ── */}
      <View style={styles.profileCard}>
        <View style={styles.profileTopRow}>
          <View style={styles.avatar}>
            <Text style={styles.avatarText}>{avatarLetter}</Text>
          </View>
          <View style={styles.profileInfo}>
            <Text style={styles.profileEmail} numberOfLines={1}>{email}</Text>
          </View>
          <View style={styles.levelBadge}>
            <Text style={styles.levelBadgeText}>{level}</Text>
            <Text style={styles.levelBadgeMeta}>
              {subjects.length} subj · {currentTopicCount} topics
            </Text>
          </View>
        </View>
        <View style={styles.statsGrid}>
          <View style={styles.statCell}>
            <Text style={[styles.statVal, { color: '#1D9E75' }]}>{checkedInTopics}</Text>
            <Text style={styles.statLabel}>Checked in</Text>
          </View>
          <View style={styles.statCell}>
            <Text style={[styles.statVal, { color: (rhythm?.daysThisWeek ?? 0) > 0 ? '#1D9E75' : undefined }]}>
              {rhythm ? `${rhythm.daysThisWeek}/${rhythm.target}` : '—'}
            </Text>
            <Text
              style={styles.statLabel}
              accessibilityLabel={rhythm ? `Days this week: ${rhythmLabel(rhythm)}` : undefined}
            >
              Days this week
            </Text>
          </View>
          <Pressable
            style={styles.statCell}
            onPress={() => tabNav.navigate('Settings', { screen: 'Badges' })}
          >
            <Text style={styles.statVal}>{earnedCount}/{TOTAL_VISIBLE_BADGES}</Text>
            <Text style={styles.statLabel}>Badges</Text>
          </Pressable>
        </View>
      </View>

      {/* ── Exam countdown banner ── */}
      {nextExam && (
        <View style={{
          flexDirection: 'row', alignItems: 'center', gap: 10,
          backgroundColor: nextExam.days < 14 ? '#FCEBEB' : nextExam.days < 30 ? '#FAEEDA' : theme.colors.cardBg,
          borderRadius: 12, padding: 12, marginBottom: 14,
        }}>
          <Text style={{ fontSize: 20 }}>
            {nextExam.days === 0 ? '🚨' : nextExam.days < 14 ? '⚠️' : '📅'}
          </Text>
          <View style={{ flex: 1 }}>
            <Text style={{
              fontSize: 14, fontWeight: '800', letterSpacing: -0.2,
              color: nextExam.days < 14 ? '#A32D2D' : nextExam.days < 30 ? '#633806' : theme.colors.textPrimary,
            }}>
              {nextExam.days === 0
                ? `${nextExam.name} is today!`
                : nextExam.days === 1
                  ? `1 day left to ${nextExam.name}!`
                  : `${nextExam.days} days left to ${nextExam.name}!`}
            </Text>
            <Text style={{ fontSize: 11, color: theme.colors.textMuted, marginTop: 2 }}>
              {nextExam.days === 0
                ? 'Good luck — you\'ve got this! 💪'
                : nextExam.days < 7
                  ? 'Final push — every check-in counts now.'
                  : nextExam.days < 14
                    ? 'Almost there — keep your revision going.'
                    : nextExam.days < 30
                      ? 'Getting close — stay on track and keep checking in.'
                      : 'Plenty of time — build the habit now.'}
            </Text>
          </View>
        </View>
      )}

      {/* ── Weekly goal progress bar ── */}
      {weeklyGoal && (
        <View style={{ marginBottom: 14 }}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginBottom: 6 }}>
            <Text style={{ fontSize: 12, fontWeight: '600', color: theme.colors.textPrimary }}>
              Weekly goal
            </Text>
            <Text style={{ fontSize: 12, color: weekCheckins >= weeklyGoal ? '#1D9E75' : theme.colors.textMuted, fontWeight: '600' }}>
              {weekCheckins} / {weeklyGoal} topics
            </Text>
          </View>
          <View style={{ height: 7, backgroundColor: theme.colors.cardBg, borderRadius: 4, overflow: 'hidden' }}>
            <View style={{
              height: '100%',
              width: `${Math.min((weekCheckins / weeklyGoal) * 100, 100)}%`,
              backgroundColor: weekCheckins >= weeklyGoal ? '#1D9E75' : theme.colors.accent,
              borderRadius: 4,
            }} />
          </View>
        </View>
      )}

      {/* ── Weekly card entry (Sunday + Monday) ── */}
      {weekly.showEntry && (
        <Pressable
          onPress={() => setWeeklyCardOpen(true)}
          style={{
            flexDirection: 'row', alignItems: 'center', gap: 12,
            backgroundColor: theme.colors.cardBg, borderRadius: 14, padding: 14, marginBottom: 14,
            borderWidth: 1, borderColor: theme.colors.cardBorder,
          }}
          accessibilityRole="button"
          accessibilityLabel="See your week and share it"
        >
          <View style={{ flexDirection: 'row', gap: 2 }}>
            {CONF_BAR_COLORS.map((c) => (
              <View key={c} style={{ width: 5, height: 18, borderRadius: 2, backgroundColor: c }} />
            ))}
          </View>
          <View style={{ flex: 1 }}>
            <Text style={{ fontSize: 13, fontWeight: '700', color: theme.colors.textPrimary }}>
              {weekly.isLastWeek ? 'Last week' : 'Your week'}
              {weekly.greenTopics.length > 0
                ? ` · ${weekly.greenTopics.length} topic${weekly.greenTopics.length === 1 ? '' : 's'} turned green`
                : ` · ${weekly.checkins} check-in${weekly.checkins === 1 ? '' : 's'}`}
            </Text>
            <Text style={{ fontSize: 11, color: theme.colors.textMuted, marginTop: 2 }}>
              Show someone how it went →
            </Text>
          </View>
        </Pressable>
      )}

      <View style={styles.pillSwitcher}>
        <Pressable
          style={[styles.pill, mode === 'plan' && styles.pillActive]}
          onPress={() => setMode('plan')}
        >
          <Text style={[styles.pillText, mode === 'plan' && styles.pillTextActive]}>
            Study plan
          </Text>
        </Pressable>
        <Pressable
          style={[styles.pill, mode === 'subjects' && styles.pillActive]}
          onPress={() => setMode('subjects')}
        >
          <Text style={[styles.pillText, mode === 'subjects' && styles.pillTextActive]}>
            Subjects
          </Text>
        </Pressable>
      </View>

      <Text style={styles.modeHint}>
        {mode === 'subjects'
          ? 'Tap a subject to review topics and check in your confidence.'
          : 'Your scheduled revision sessions — tap a session to start practising.'}
      </Text>

      {/* ── SUBJECTS MODE ── */}
      {mode === 'subjects' && (
        <View>
          {subjects.length === 0 ? (
            <EmptyState
              icon="library-outline"
              title="No subjects yet"
              body="Add your GCSE subjects to start tracking your confidence."
              cta="Edit subjects"
              onCta={() => tabNav.navigate('Settings', { screen: 'EditSubjects' })}
            />
          ) : theme.subjectPanel === 'tile' ? (
            /* ── TILE layout ── */
            <View style={styles.subjectGrid}>
              {subjects.map((s, idx) => {
                const palette  = TILE_PALETTE[idx % TILE_PALETTE.length];
                const stats    = subjectStats.get(s.id) ?? { bars: [0,0,0,0,0], checkedIn: 0, total: 0 };
                const examDays = examDaysMap.get(s.id);
                const examPhase = examDays === undefined ? null
                  : examDays <= 7 ? 'final'
                  : examDays <= 20 ? 'crunch'
                  : 'normal';
                const examColor = examPhase === 'final' ? '#E24B4A'
                  : examPhase === 'crunch' ? '#EF9F27'
                  : palette.text;
                return (
                  <Pressable
                    key={s.id}
                    style={[
                      styles.subjectTile,
                      { backgroundColor: palette.bg },
                      examPhase === 'final' && { borderWidth: 2, borderColor: '#E24B4A' },
                      examPhase === 'crunch' && { borderWidth: 1.5, borderColor: '#EF9F27' },
                    ]}
                    onPress={() => tabNav.navigate('Practice', { screen: 'PracticeHome', params: { subjectId: s.id } })}
                  >
                    {/* Exam countdown badge — top-right corner */}
                    {examDays !== undefined && (
                      <View style={{
                        position: 'absolute', top: 7, right: 8,
                        backgroundColor: examDays < 14 ? '#FCEBEB' : examDays < 30 ? '#FAEEDA' : 'rgba(0,0,0,0.06)',
                        borderRadius: 6, paddingHorizontal: 5, paddingVertical: 2,
                      }}>
                        <Text style={{ fontSize: 9, fontWeight: '700', color: examColor! }}>
                          {examDays === 0 ? 'Today' : `${examDays}d`}
                        </Text>
                      </View>
                    )}
                    <Text style={[styles.tileName, { color: palette.text }]} numberOfLines={2}>
                      {s.name}
                    </Text>
                    <View style={styles.tileFooter}>
                      <ProgressChart
                        type={theme.progressChart}
                        bars={stats.bars}
                        checkedIn={stats.checkedIn}
                        total={stats.total}
                        accentColor={palette.text}
                        trackColor={palette.bg}
                      />
                      <Text style={[styles.tileProgress, { color: palette.text }]}>
                        {checkedInDisplay(stats.checkedIn, stats.total, theme.checkedIn)}
                      </Text>
                    </View>
                  </Pressable>
                );
              })}
            </View>
          ) : (
            /* ── LIST layout ── */
            <View style={styles.subjectList}>
              {subjects.map((s, idx) => {
                const palette  = TILE_PALETTE[idx % TILE_PALETTE.length];
                const stats    = subjectStats.get(s.id) ?? { bars: [0,0,0,0,0], checkedIn: 0, total: 0 };
                const isLast   = idx === subjects.length - 1;
                const examDays = examDaysMap.get(s.id);
                const examColor = examDays === undefined ? null
                  : examDays < 14 ? '#E24B4A'
                  : examDays < 30 ? '#EF9F27'
                  : theme.colors.textMuted;
                return (
                  <Pressable
                    key={s.id}
                    style={[styles.subjectListRow, isLast && styles.subjectListRowLast]}
                    onPress={() => tabNav.navigate('Practice', { screen: 'PracticeHome', params: { subjectId: s.id } })}
                  >
                    {/* Color dot */}
                    <View style={[styles.subjectListDot, { backgroundColor: palette.bg }]}>
                      <View style={{ width: 10, height: 10, borderRadius: 3, backgroundColor: palette.text }} />
                    </View>

                    {/* Name + progress chart */}
                    <View style={{ flex: 1 }}>
                      <Text style={styles.subjectListName} numberOfLines={1}>{s.name}</Text>
                      <ProgressChart
                        type={theme.progressChart}
                        bars={stats.bars}
                        checkedIn={stats.checkedIn}
                        total={stats.total}
                        accentColor={theme.colors.accent}
                        trackColor={theme.colors.divider}
                      />
                    </View>

                    {/* Exam countdown pill */}
                    {examDays !== undefined && (
                      <View style={{
                        backgroundColor: examDays < 14 ? '#FCEBEB' : examDays < 30 ? '#FAEEDA' : theme.colors.screenBg,
                        borderRadius: 6, paddingHorizontal: 6, paddingVertical: 3, marginRight: 6,
                      }}>
                        <Text style={{ fontSize: 10, fontWeight: '700', color: examColor! }}>
                          {examDays === 0 ? 'Today' : `${examDays}d`}
                        </Text>
                      </View>
                    )}

                    {/* CheckedIn badge */}
                    <View style={styles.subjectListBadge}>
                      <Text style={styles.subjectListBadgeText}>
                        {checkedInDisplay(stats.checkedIn, stats.total, theme.checkedIn)}
                      </Text>
                    </View>
                  </Pressable>
                );
              })}
            </View>
          )}
        </View>
      )}

      {/* ── PLAN MODE ── */}
      {mode === 'plan' && (
        <View>
          {!planHasAny ? (
            <EmptyState
              icon="calendar-outline"
              title="No study plan yet"
              body={"Set up your plan in Plan Settings to get scheduled revision sessions — or browse your subjects and check in freely on any topic."}
              cta="Set up plan"
              onCta={() => tabNav.navigate('Settings', { screen: 'PlanSettings' })}
            />
          ) : (
            <>
              <View style={styles.weekStrip}>
                {planWeekDays.map((d) => {
                  const active  = d === selectedDate;
                  const today   = d === toISODate(new Date());
                  const allDone = daysAllDone.has(d);
                  return (
                    <Pressable
                      key={d}
                      onPress={() => setSelectedDate(d)}
                      style={[
                        styles.dayPill,
                        active && styles.dayPillActive,
                        today && !active && styles.dayPillToday,
                        allDone && !active && styles.dayPillDone,
                      ]}
                    >
                      <Text style={[styles.dayText, active && styles.dayTextActive, allDone && !active && styles.dayTextDone]}>
                        {allDone ? '✓' : dayShortLabel(d)}
                      </Text>
                      <Text style={[styles.dayNum, active && styles.dayTextActive, allDone && !active && styles.dayTextDone]}>
                        {dayNum(d)}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>

              <FlatList
                data={sessionsForSelectedDay}
                keyExtractor={(item) => item.id}
                scrollEnabled={false}
                ListEmptyComponent={
                  <Text style={styles.emptySmall}>No sessions for this day.</Text>
                }
                renderItem={({ item }) => {
                  const done        = item.status === 'DONE';
                  const paletteIdx  = subjectPaletteIdx.get(item.subjectId) ?? 0;
                  const palette     = TILE_PALETTE[paletteIdx];
                  const conf        = topicConfidenceMap.get(item.topicId) ?? 0;
                  const checkedIn   = conf > 0;
                  return (
                    <View style={styles.sessionCard}>
                      <View style={[styles.sessionIconWrap, { backgroundColor: palette.bg }]}>
                        <View style={[styles.sessionIconDot, { backgroundColor: palette.text }]} />
                      </View>
                      <View style={{ flex: 1 }}>
                        <Text style={styles.sessionTitle} numberOfLines={2}>{item.title}</Text>
                        {checkedIn && (
                          <View style={styles.sessionConfRow}>
                            <View style={[styles.sessionConfDot, { backgroundColor: CONF_BAR_COLORS[conf - 1] }]} />
                            <Text style={[styles.sessionConfLabel, { color: CONF_BAR_COLORS[conf - 1] }]}>
                              {conf}/5
                            </Text>
                          </View>
                        )}
                      </View>
                      {done ? (
                        <View style={styles.sessionBadgeDone}>
                          <Text style={styles.sessionBadgeDoneText}>Done</Text>
                        </View>
                      ) : (
                        <Pressable
                          style={styles.sessionStartBtn}
                          onPress={() => tabNav.navigate('Practice', {
                            screen: 'Session',
                            params: { topicId: item.topicId, subjectId: item.subjectId, returnTo: 'Home' },
                          })}
                        >
                          <Text style={styles.sessionStartBtnText}>
                            {checkinIndex.get(item.topicId)?.has(item.date) ? 'Mark again' : 'Start →'}
                          </Text>
                        </Pressable>
                      )}
                    </View>
                  );
                }}
              />

              {daysAllDone.has(selectedDate) && sessionsForSelectedDay.length > 0 && (
                <Pressable
                  onPress={() => void shareDayProgress(selectedDate)}
                  style={{
                    flexDirection: 'row', alignItems: 'center', justifyContent: 'center',
                    gap: 6, backgroundColor: '#DCFCE7', borderRadius: 12,
                    paddingVertical: 12, marginBottom: 10,
                  }}
                >
                  <Text style={{ fontSize: 13, fontWeight: '700', color: '#166534' }}>
                    🎉 Share today's progress
                  </Text>
                </Pressable>
              )}

              <Pressable style={styles.openPlanBtn} onPress={() => tabNav.navigate('Plan')}>
                <Text style={styles.openPlanBtnText}>Open full plan →</Text>
              </Pressable>
            </>
          )}
        </View>
      )}
      {/* ── Subject balance warning ── */}
      {balanceWarning && !warnDismissed && (
        <Pressable
          onPress={() => setWarnDismissed(true)}
          style={{
            flexDirection: 'row', alignItems: 'flex-start', gap: 10,
            backgroundColor: balanceWarning.severity === 3 ? '#FAEEDA' : theme.colors.cardBg,
            borderRadius: 12, padding: 12, marginTop: 8,
            borderWidth: 1,
            borderColor: balanceWarning.severity === 3 ? '#EF9F27' : theme.colors.cardBorder,
          }}
        >
          <Text style={{ fontSize: 18 }}>
            {balanceWarning.type === 'neglected' ? '⚖️' : balanceWarning.type === 'weekly_skew' ? '📊' : '💡'}
          </Text>
          <View style={{ flex: 1 }}>
            <Text style={{
              fontSize: 13, fontWeight: '600', lineHeight: 18,
              color: balanceWarning.severity === 3 ? '#633806' : theme.colors.textPrimary,
            }}>
              {balanceWarning.message}
            </Text>
            <Text style={{
              fontSize: 11, marginTop: 2,
              color: balanceWarning.severity === 3 ? '#854D0E' : theme.colors.textMuted,
            }}>
              {balanceWarning.detail}
            </Text>
          </View>
          <Text style={{ fontSize: 16, color: theme.colors.textMuted, marginTop: 1 }}>×</Text>
        </Pressable>
      )}

      {/* ── Plus promo banner — free users only ── */}
      {!isPlus && (
        <Pressable
          onPress={() => tabNav.navigate('Settings', { screen: 'Paywall' })}
          style={{
            flexDirection: 'row', alignItems: 'center', gap: 12,
            backgroundColor: theme.colors.cardBg,
            borderRadius: 14, padding: 14, marginTop: 8,
            borderWidth: 1, borderColor: theme.colors.cardBorder,
          }}
        >
          <Text style={{ fontSize: 22 }}>{promo.icon}</Text>
          <View style={{ flex: 1 }}>
            <Text style={{ fontSize: 12, color: theme.colors.textSecondary, lineHeight: 17 }}>
              {promo.text}
            </Text>
          </View>
          <View style={{
            backgroundColor: '#FAC775', borderRadius: 8,
            paddingHorizontal: 8, paddingVertical: 3,
          }}>
            <Text style={{ fontSize: 10, fontWeight: '700', color: '#633806' }}>PLUS</Text>
          </View>
        </Pressable>
      )}

      {/* ── Weekly card preview + share (student-initiated; nothing is posted) ── */}
      <Modal
        visible={weeklyCardOpen}
        transparent
        animationType="slide"
        onRequestClose={() => setWeeklyCardOpen(false)}
      >
        <Pressable
          style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.45)', justifyContent: 'flex-end' }}
          onPress={() => setWeeklyCardOpen(false)}
        >
          <Pressable
            onPress={() => {}}
            style={{
              backgroundColor: theme.colors.cardBg,
              borderTopLeftRadius: 24, borderTopRightRadius: 24,
              paddingTop: 20, paddingHorizontal: 20, paddingBottom: 40, alignItems: 'center',
            }}
          >
            <WeeklyCard
              cardRef={weeklyCardRef}
              rangeLabel={weekly.rangeLabel}
              greenTopics={weekly.greenTopics}
              checkins={weekly.checkins}
              topicsRevised={weekly.topicsRevised}
            />
            <Text style={{ fontSize: 11, color: theme.colors.textMuted, marginTop: 12, textAlign: 'center' }}>
              Only shared if you send it. Nothing is posted anywhere.
            </Text>
            <Pressable
              onPress={() => void shareWeeklyCard()}
              style={{
                alignSelf: 'stretch', marginTop: 14, paddingVertical: 15, alignItems: 'center',
                backgroundColor: theme.colors.buttonPrimaryBg, borderRadius: theme.radii.button,
              }}
              accessibilityRole="button"
            >
              <Text style={{ color: theme.colors.buttonPrimaryText, fontSize: 15, fontWeight: '600' }}>
                Share my week
              </Text>
            </Pressable>
            <Pressable onPress={() => setWeeklyCardOpen(false)} style={{ marginTop: 12, padding: 6 }}>
              <Text style={{ color: theme.colors.textMuted, fontSize: 13 }}>Not now</Text>
            </Pressable>
          </Pressable>
        </Pressable>
      </Modal>
    </ScrollView>
  );
}
