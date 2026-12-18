import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useFocusEffect, useNavigation, useRoute } from '@react-navigation/native';
import type { RouteProp } from '@react-navigation/native';
import type { BottomTabNavigationProp } from '@react-navigation/bottom-tabs';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';

import { useTheme } from '../context/ThemeContext';
import { useMarks } from '../components/readiness/useMarks';
import EmptyState from '../components/EmptyState';
import { openLogMarks } from '../navigation/marksLauncher';
import { useBlurtEnabled } from '../services/analytics/featureFlags';
import { loadTopics } from '../services/storage/nailexamsStorage';
import { loadAttempts } from '../services/storage/practiceStorage';
import { latestBlurtByTopic, loadBlurts } from '../services/storage/blurtStorage';
import { SUBJECTS_COPY as COPY } from '../constants/subjectsCopy';
import { TILE_PALETTE } from '../constants/palette';
import { daysBetween, toISODate } from '../utils/examDates';
import { boardShort, subjectDisplayName } from '../utils/subjectDisplay';
import type { Topic } from '../types/models';
import type { Blurt } from '../types/blurt';
import type { AppTabParamList } from '../navigation/TabNavigator';
import type { PracticeStackParamList } from '../navigation/PracticeNavigator';
import type { Theme } from '../themes';

type PracticeRoute = RouteProp<PracticeStackParamList, 'PracticeHome'>;

/** "Domain: topic" → "Domain". A long prefix is part of a title, not a catalogue group. */
function splitName(name: string): { domain: string; short: string } {
  const i = name.indexOf(': ');
  return i > 0 && i <= 25
    ? { domain: name.slice(0, i), short: name.slice(i + 2) }
    : { domain: 'General', short: name };
}

/**
 * Subjects tab: subjects → topics → topic sheet. A topic's number comes from marks; the old 1–5
 * rating stays as a muted "felt 3/5" and blurts as one line. Spec: org/specs/2.0-beta/ux.md §5.
 */
export default function PracticeScreen() {
  const { theme } = useTheme();
  const route = useRoute<PracticeRoute>();
  const navigation =
    useNavigation<NativeStackNavigationProp<PracticeStackParamList, 'PracticeHome'>>();
  const styles = useMemo(() => createStyles(theme), [theme]);
  const blurtEnabled = useBlurtEnabled();
  const { subjects, model } = useMarks();

  const [allTopics, setAllTopics] = useState<Topic[]>([]);
  const [blurts, setBlurts] = useState<Blurt[]>([]);
  const [notes, setNotes] = useState<Map<string, string>>(new Map());
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [collapsed, setCollapsed] = useState<Set<string>>(new Set());
  const [sheetTopicId, setSheetTopicId] = useState<string | null>(null);
  /** Blurt + Rate sit behind one quiet "More" link in the topic sheet (marks are the main path). */
  const [moreOpen, setMoreOpen] = useState(false);
  useEffect(() => setMoreOpen(false), [sheetTopicId]);

  useFocusEffect(
    useCallback(() => {
      let live = true;
      void Promise.all([loadTopics(), loadAttempts(), loadBlurts()]).then(([t, attempts, b]) => {
        if (!live) return;
        setAllTopics(t);
        setBlurts(b);
        setNotes(new Map(attempts.flatMap((a) => (a.note ? [[a.topicId, a.note] as const] : []))));
      });
      return () => {
        live = false;
      };
    }, []),
  );

  // Opened on a subject from Ready ("Topics ›").
  const subjectIdFromNav = route.params?.subjectId;
  useEffect(() => {
    if (subjectIdFromNav) setSelectedId(subjectIdFromNav);
  }, [subjectIdFromNav]);

  const selected = subjects.find((s) => s.id === selectedId) ?? null;
  const pages = useMemo(() => {
    const m = new Map<string, number>();
    for (const b of blurts) m.set(b.subjectId, (m.get(b.subjectId) ?? 0) + 1);
    return m;
  }, [blurts]);
  const lastBlurt = useMemo(() => latestBlurtByTopic(blurts), [blurts]);
  const scoreOf = (topicId: string) => model?.topicScores.get(topicId);
  const covered = (topics: Topic[]) =>
    topics.filter((t) => (scoreOf(t.id)?.state ?? 'none') !== 'none').length;

  const subjectTopics = useMemo(
    () => allTopics.filter((t) => t.subjectId === selectedId),
    [allTopics, selectedId],
  );
  const groups = useMemo(() => {
    const m = new Map<string, { topic: Topic; short: string }[]>();
    for (const topic of subjectTopics) {
      const { domain, short } = splitName(topic.name);
      m.set(domain, [...(m.get(domain) ?? []), { topic, short }]);
    }
    return [...m].map(([domain, rows]) => ({
      domain,
      rows: rows.sort((a, b) => a.short.localeCompare(b.short)),
    }));
  }, [subjectTopics]);

  const back = () => {
    setSheetTopicId(null);
    setSelectedId(null);
    navigation.setParams({ subjectId: undefined }); // so the same subject opens again from Ready
  };
  const toggleDomain = (domain: string) =>
    setCollapsed((prev) => {
      const next = new Set(prev);
      if (!next.delete(domain)) next.add(domain);
      return next;
    });

  // ── Subjects ──────────────────────────────────────────────────────────────
  if (!selected) {
    return (
      <ScrollView style={styles.container} contentContainerStyle={styles.content}>
        <View style={styles.titleRow}>
          <Text style={styles.screenTitle} accessibilityRole="header">
            {COPY.title}
          </Text>
          {pages.size > 0 && (
            <Pressable
              onPress={() => navigation.navigate('Blurts')}
              hitSlop={10}
              accessibilityRole="button"
            >
              <Text style={styles.link}>{COPY.pages}</Text>
            </Pressable>
          )}
        </View>
        {subjects.length === 0 && (
          <EmptyState
            icon="library-outline"
            title={COPY.emptyTitle}
            body={COPY.emptyBody}
            cta={COPY.emptyCta}
            onCta={() =>
              navigation
                .getParent<BottomTabNavigationProp<AppTabParamList>>()
                ?.navigate('Settings', { screen: 'EditSubjects' })
            }
          />
        )}
        {subjects.map((s, i) => {
          const palette = TILE_PALETTE[i % TILE_PALETTE.length];
          const topics = allTopics.filter((t) => t.subjectId === s.id);
          const done = covered(topics);
          const board = boardShort(s.name);
          return (
            <Pressable
              key={s.id}
              style={[styles.subject, { backgroundColor: palette.bg }]}
              onPress={() => setSelectedId(s.id)}
              accessibilityRole="button"
            >
              <View style={styles.flex}>
                <Text style={[styles.subjectName, { color: palette.text }]} numberOfLines={2}>
                  {subjectDisplayName(s.name)}
                </Text>
                <Text style={[styles.subjectMeta, { color: palette.text }]}>
                  {[board, COPY.coverage(done, topics.length)].filter(Boolean).join(' · ')}
                </Text>
              </View>
              <Text style={[styles.chevron, { color: palette.text }]}>›</Text>
            </Pressable>
          );
        })}
      </ScrollView>
    );
  }

  // ── Topics of one subject ─────────────────────────────────────────────────
  const name = subjectDisplayName(selected.name);
  const sheetTopic = subjectTopics.find((t) => t.id === sheetTopicId) ?? null;

  const logOn = (topic: Topic) => {
    const papers = (model?.papers ?? []).filter(
      (p) => p.subjectId === topic.subjectId && p.topics.some((t) => t.id === topic.id),
    );
    // Its own paper before one that covers everything, and never a paper they don't sit.
    const paper =
      papers.find((p) => !p.hidden && p.paper.topics !== 'ALL') ??
      papers.find((p) => !p.hidden) ??
      papers[0];
    setSheetTopicId(null);
    openLogMarks({
      entryPoint: 'topic',
      subjectId: topic.subjectId,
      topicId: topic.id,
      ...(paper ? { paperId: paper.paper.id } : {}),
    });
  };
  const openSession = (topic: Topic, mode: 'blurt' | 'rate') => {
    setSheetTopicId(null);
    navigation.navigate('Session', { mode, topicId: topic.id, subjectId: topic.subjectId });
  };
  const todayISO = toISODate(new Date());
  /** "felt 3/5" and the last blurt, only for a topic with no marks yet: marks speak for the rest. */
  const metaOf = (topic: Topic) => {
    if ((scoreOf(topic.id)?.state ?? 'none') !== 'none') return '';
    const blurt = lastBlurt.get(topic.id);
    return [
      (topic.confidence ?? 0) > 0 ? COPY.felt(topic.confidence!) : null,
      blurt
        ? COPY.blurted(daysBetween(toISODate(new Date(blurt.ts)), todayISO), blurt.selfMark)
        : null,
    ]
      .filter(Boolean)
      .join(' · ');
  };

  const renderSheet = (topic: Topic) => {
    const score = scoreOf(topic.id);
    const meta = metaOf(topic);
    return (
      <View style={StyleSheet.absoluteFill} accessibilityViewIsModal>
        <Pressable
          style={[StyleSheet.absoluteFill, styles.overlay]}
          onPress={() => setSheetTopicId(null)}
          accessibilityRole="button"
          accessibilityLabel={COPY.close}
        />
        <View style={styles.sheet}>
          <Text style={styles.sheetTitle} accessibilityRole="header">
            {splitName(topic.name).short}
          </Text>
          <Text style={styles.sheetBody}>
            {score?.sizeUnknown
              ? COPY.sheetState.sizeUnknown(Math.max(1, Math.round(score.leak)))
              : score?.state === 'shown'
                ? COPY.sheetState.shown(score.percent ?? 0)
                : COPY.sheetState[score?.state === 'early' ? 'early' : 'none']}
          </Text>
          {meta !== '' && <Text style={styles.sheetMeta}>{meta}</Text>}
          {notes.has(topic.id) && <Text style={styles.sheetMeta}>“{notes.get(topic.id)}”</Text>}

          <Pressable style={styles.mainBtn} onPress={() => logOn(topic)} accessibilityRole="button">
            <Text style={styles.mainBtnText}>{COPY.sheetLog}</Text>
          </Pressable>
          {moreOpen && blurtEnabled && (
            <Pressable
              style={styles.quietBtn}
              onPress={() => openSession(topic, 'blurt')}
              accessibilityRole="button"
            >
              <Text style={styles.quietBtnText}>{COPY.sheetBlurt}</Text>
            </Pressable>
          )}
          <View style={styles.sheetLinks}>
            {moreOpen ? (
              <Pressable
                onPress={() => openSession(topic, 'rate')}
                hitSlop={10}
                accessibilityRole="button"
              >
                <Text style={styles.smallLink}>{COPY.sheetRate}</Text>
              </Pressable>
            ) : (
              <Pressable
                onPress={() => setMoreOpen(true)}
                hitSlop={10}
                accessibilityRole="button"
                accessibilityState={{ expanded: false }}
                accessibilityLabel={blurtEnabled ? COPY.sheetMoreA11y : COPY.sheetMoreRateA11y}
              >
                <Text style={styles.smallLink}>{COPY.sheetMore}</Text>
              </Pressable>
            )}
            {lastBlurt.has(topic.id) && (
              <Pressable
                onPress={() => {
                  setSheetTopicId(null);
                  navigation.navigate('Blurts', { topicId: topic.id });
                }}
                hitSlop={10}
                accessibilityRole="button"
              >
                <Text style={styles.smallLink}>{COPY.sheetPages}</Text>
              </Pressable>
            )}
          </View>
        </View>
      </View>
    );
  };

  return (
    <View style={styles.container}>
      <View style={styles.topicHeader}>
        <Pressable onPress={back} style={styles.headerSide} hitSlop={8} accessibilityRole="button">
          <Text style={styles.link}>{COPY.back}</Text>
        </Pressable>
        <Text style={styles.topicHeaderTitle} numberOfLines={1} accessibilityRole="header">
          {name}
        </Text>
        <View style={[styles.headerSide, styles.headerRight]}>
          {(pages.get(selected.id) ?? 0) > 0 && (
            <Pressable
              onPress={() => navigation.navigate('Blurts', { subjectId: selected.id })}
              hitSlop={8}
              accessibilityRole="button"
            >
              <Text style={styles.link}>{COPY.pagesShort}</Text>
            </Pressable>
          )}
        </View>
      </View>

      {subjectTopics.length === 0 ? (
        <EmptyState icon="list-outline" title={COPY.noTopicsTitle} body={COPY.noTopicsBody} />
      ) : (
        <ScrollView contentContainerStyle={styles.content}>
          <Text style={styles.coverage}>
            {COPY.coverage(covered(subjectTopics), subjectTopics.length)}
          </Text>
          {groups.map(({ domain, rows }) => {
            const open = !collapsed.has(domain);
            return (
              <View key={domain} style={styles.group}>
                {groups.length > 1 && (
                  <Pressable
                    style={styles.groupHeader}
                    onPress={() => toggleDomain(domain)}
                    accessibilityRole="button"
                    accessibilityState={{ expanded: open }}
                  >
                    <Text style={styles.groupTitle}>{domain}</Text>
                    <Text style={styles.groupChevron}>{open ? '⌄' : '›'}</Text>
                  </Pressable>
                )}
                {open && (
                  <View style={styles.groupCard}>
                    {rows.map(({ topic, short }, i) => {
                      const score = scoreOf(topic.id);
                      const meta = metaOf(topic);
                      return (
                        <Pressable
                          key={topic.id}
                          style={[styles.topicRow, i === rows.length - 1 && styles.topicRowLast]}
                          onPress={() => setSheetTopicId(topic.id)}
                          accessibilityRole="button"
                        >
                          <View style={styles.flex}>
                            <Text style={styles.topicName} numberOfLines={2}>
                              {groups.length > 1 ? short : topic.name}
                            </Text>
                            {meta !== '' && <Text style={styles.topicMeta}>{meta}</Text>}
                          </View>
                          <Text
                            style={score?.state === 'shown' ? styles.topicScore : styles.topicState}
                          >
                            {COPY.score(score)}
                          </Text>
                        </Pressable>
                      );
                    })}
                  </View>
                )}
              </View>
            );
          })}
        </ScrollView>
      )}

      {sheetTopic && renderSheet(sheetTopic)}
    </View>
  );
}

function createStyles(theme: Theme) {
  return StyleSheet.create({
    container: { flex: 1, backgroundColor: theme.colors.screenBg },
    /** Room for the log toast. */
    content: { padding: 16, paddingBottom: 96 },
    flex: { flex: 1 },
    link: { fontSize: 14, fontWeight: '600', color: theme.colors.accent },

    titleRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: 12,
      marginTop: 12,
      marginBottom: 16,
    },
    screenTitle: {
      fontSize: 28,
      fontWeight: theme.fonts.headingWeight,
      color: theme.colors.textPrimary,
      fontFamily: theme.fonts.heading,
      letterSpacing: theme.fonts.letterSpacingHeading,
    },
    subject: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 10,
      borderRadius: theme.radii.tile,
      padding: 16,
      marginBottom: 10,
    },
    subjectName: { fontSize: 16, fontWeight: '700', fontFamily: theme.fonts.body },
    subjectMeta: { fontSize: 12, opacity: 0.8, marginTop: 3 },
    chevron: { fontSize: 20, opacity: 0.7 },

    topicHeader: {
      flexDirection: 'row',
      alignItems: 'center',
      paddingHorizontal: 16,
      paddingVertical: 12,
      backgroundColor: theme.colors.headerBg,
      borderBottomWidth: 0.5,
      borderBottomColor: theme.colors.divider,
    },
    headerSide: { minWidth: 76 },
    headerRight: { alignItems: 'flex-end' },
    topicHeaderTitle: {
      flex: 1,
      textAlign: 'center',
      fontSize: 16,
      fontWeight: '600',
      color: theme.colors.headerText,
      fontFamily: theme.fonts.body,
    },
    coverage: { fontSize: 13, color: theme.colors.textSecondary, marginBottom: 14 },

    group: { marginBottom: 14 },
    groupHeader: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 8,
      paddingVertical: 6,
      marginBottom: 4,
    },
    groupTitle: {
      flex: 1,
      fontSize: 12,
      fontWeight: '700',
      color: theme.colors.textSecondary,
      textTransform: 'uppercase',
      letterSpacing: 0.5,
    },
    groupChevron: { fontSize: 16, color: theme.colors.textMuted },
    groupCard: {
      backgroundColor: theme.colors.cardBg,
      borderRadius: theme.radii.card,
      overflow: 'hidden',
    },
    topicRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 12,
      paddingHorizontal: 14,
      paddingVertical: 12,
      borderBottomWidth: 0.5,
      borderBottomColor: theme.colors.divider,
    },
    topicRowLast: { borderBottomWidth: 0 },
    topicName: { fontSize: 14, lineHeight: 19, color: theme.colors.textPrimary },
    topicMeta: { fontSize: 12, color: theme.colors.textSecondary, marginTop: 2 },
    topicScore: { fontSize: 14, fontWeight: '700', color: theme.colors.textPrimary },
    topicState: { fontSize: 12, color: theme.colors.textSecondary },

    overlay: { backgroundColor: 'rgba(0,0,0,0.45)' },
    sheet: {
      position: 'absolute',
      left: 0,
      right: 0,
      bottom: 0,
      backgroundColor: theme.colors.cardBg,
      borderTopLeftRadius: 24,
      borderTopRightRadius: 24,
      borderTopWidth: 1,
      borderColor: theme.colors.cardBorder,
      padding: 20,
      paddingBottom: 24,
    },
    sheetTitle: {
      fontSize: 18,
      lineHeight: 24,
      fontWeight: '700',
      color: theme.colors.textPrimary,
      fontFamily: theme.fonts.heading,
    },
    sheetBody: { fontSize: 14, lineHeight: 20, color: theme.colors.textSecondary, marginTop: 6 },
    sheetMeta: { fontSize: 12, lineHeight: 17, color: theme.colors.textSecondary, marginTop: 6 },
    mainBtn: {
      backgroundColor: theme.colors.buttonPrimaryBg,
      borderRadius: theme.radii.button,
      paddingVertical: 15,
      alignItems: 'center',
      marginTop: 18,
    },
    mainBtnText: { color: theme.colors.buttonPrimaryText, fontSize: 15, fontWeight: '600' },
    quietBtn: {
      borderRadius: theme.radii.button,
      borderWidth: 1,
      borderColor: theme.colors.cardBorder,
      paddingVertical: 14,
      alignItems: 'center',
      marginTop: 10,
    },
    quietBtnText: { color: theme.colors.textPrimary, fontSize: 15, fontWeight: '600' },
    sheetLinks: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      justifyContent: 'center',
      gap: 22,
      marginTop: 16,
    },
    smallLink: {
      fontSize: 13,
      color: theme.colors.textSecondary,
      textDecorationLine: 'underline',
    },
  });
}
