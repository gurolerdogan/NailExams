import React, { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { Alert, Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useNavigation, useRoute, type RouteProp } from '@react-navigation/native';
import type { BottomTabNavigationProp } from '@react-navigation/bottom-tabs';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';

import { useTheme } from '../context/ThemeContext';
import { useReadiness } from '../components/readiness/useReadiness';
import { saveProfile } from '../services/storage/nailexamsStorage';
import { logEvent } from '../services/logging/logEvent';
import { shortTopicName } from '../services/notifications/reminderSchedule';
import { readinessBucket, sortWeakestFirst } from '../utils/readiness';
import { isInternationalSubject, subjectDisplayName } from '../utils/subjectDisplay';
import { now } from '../utils/time';
import { paperShortLabel, WHOLE_SUBJECT_PAPER_ID } from '../data/paperMap';
import { TILE_PALETTE } from '../constants/palette';
import { EXAM_DETAIL_COPY as COPY, durationLabel } from '../constants/readinessCopy';
import type { AppTabParamList } from '../navigation/TabNavigator';
import type { HomeStackParamList } from '../navigation/HomeNavigator';
import type { Theme } from '../themes';

const CONF_COLORS = ['#E24B4A', '#EF9F27', '#FAC775', '#97C459', '#1D9E75'];

/** "Mon 15 June" */
function formatExamDate(iso: string): string {
  const d = new Date(iso + 'T00:00:00');
  return `${d.toLocaleDateString('en-GB', { weekday: 'short' })} ${d.getDate()} ${d.toLocaleDateString('en-GB', { month: 'long' })}`;
}

/** One exam paper: readiness, coverage, topics weakest first (copy: org/specs/2.0-readiness-copy.md). */
export default function ExamDetailScreen() {
  const { theme } = useTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);
  const route = useRoute<RouteProp<HomeStackParamList, 'ExamDetail'>>();
  const stackNav = useNavigation<NativeStackNavigationProp<HomeStackParamList, 'ExamDetail'>>();
  const tabNav = useNavigation<BottomTabNavigationProp<AppTabParamList>>();
  const { subjectId, paperId } = route.params;
  const { profile, bySubject, loaded, reload } = useReadiness();
  const [howOpen, setHowOpen] = useState(false);
  const scrollRef = useRef<ScrollView>(null);
  const listY = useRef(0);

  const entry = bySubject.find((s) => s.subject.id === subjectId);
  const row = entry?.rows.find((r) => r.paper.id === paperId);
  const palette = TILE_PALETTE[(entry?.paletteIdx ?? 0) % TILE_PALETTE.length];
  const topics = useMemo(() => (row ? sortWeakestFirst(row.topics) : []), [row]);
  const name = entry ? subjectDisplayName(entry.subject.name) : '';
  const short = row ? paperShortLabel(row.paper) : null;
  const isFallback = row?.paper.id === WHOLE_SUBJECT_PAPER_ID;
  const canHide = (entry?.rows.length ?? 0) > 1;
  const isUnit = entry ? isInternationalSubject(entry.subject.name) : false;
  const allStrong = topics.length > 0 && topics.every((t) => (t.confidence ?? 0) >= 4);

  useLayoutEffect(() => {
    stackNav.setOptions({ title: entry ? COPY.navTitle(name, short) : '' });
  }, [stackNav, entry, name, short]);

  // exam_detail_opened once per paper visit, after data has loaded (no content: id + band only).
  const logged = useRef<string | null>(null);
  useEffect(() => {
    if (!loaded || !row || logged.current === row.key) return;
    logged.current = row.key;
    void logEvent('exam_detail_opened', {
      paper_id: row.paper.id,
      readiness_bucket: readinessBucket(row.percent),
    });
  }, [loaded, row]);

  if (!entry || !row) {
    return <View style={styles.container} />;
  }

  const openTopic = (topicId: string) =>
    tabNav.navigate('Practice', {
      screen: 'Session',
      params: { topicId, subjectId, returnTo: 'Home' },
    });

  const startWeakest = () => {
    const weakest = topics[0];
    if (!weakest) return;
    void logEvent('revise_weakest_tapped', { source: 'exam_detail' });
    openTopic(weakest.id);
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

  return (
    <ScrollView ref={scrollRef} style={styles.container} contentContainerStyle={styles.content}>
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
              styles.tileVal,
              { color: row.checkedIn === 0 ? theme.colors.textMuted : palette.text },
            ]}
          >
            {row.percent}%
          </Text>
          <Text style={[styles.tileLabel, { color: palette.text }]}>{COPY.ready}</Text>
        </View>
        <View style={[styles.tile, { backgroundColor: palette.bg }]}>
          <Text style={[styles.tileVal, { color: palette.text }]}>
            {row.checkedIn}/{row.total}
          </Text>
          <Text style={[styles.tileLabel, { color: palette.text }]}>{COPY.checkedIn}</Text>
        </View>
      </View>
      <Pressable onPress={() => setHowOpen(true)} hitSlop={6} style={styles.howLink}>
        <Text style={styles.link}>{COPY.howLink}</Text>
      </Pressable>

      {topics.length > 0 && !row.hidden && (
        <Pressable style={styles.primaryBtn} onPress={startWeakest} accessibilityRole="button">
          <Text style={styles.primaryBtnText}>
            {allStrong ? COPY.topUpWeakest : COPY.startWeakest}
          </Text>
        </Pressable>
      )}

      <View style={styles.links}>
        <Pressable
          onPress={() =>
            tabNav.navigate('Settings', {
              screen: 'ExamDates',
              params: { subjectId, paperId, fromExamDetail: true, nonce: Date.now() },
            })
          }
          hitSlop={6}
        >
          <Text style={styles.link}>{row.date ? COPY.editDate : COPY.addDate}</Text>
        </Pressable>
        <Pressable
          onPress={() => scrollRef.current?.scrollTo({ y: listY.current, animated: true })}
          hitSlop={6}
        >
          <Text style={styles.link}>{COPY.topicsInPaper}</Text>
        </Pressable>
      </View>

      <View
        onLayout={(e) => {
          listY.current = e.nativeEvent.layout.y;
        }}
      >
        <Text style={styles.sectionHeader}>{COPY.topicsHeader}</Text>
        {topics.length === 0 ? (
          <Text style={styles.empty}>{COPY.noTopics}</Text>
        ) : (
          <View style={styles.list}>
            {topics.map((t, i) => {
              const conf = t.confidence ?? 0;
              return (
                <Pressable
                  key={t.id}
                  style={[styles.topicRow, i === topics.length - 1 && { borderBottomWidth: 0 }]}
                  onPress={() => openTopic(t.id)}
                >
                  <Text style={styles.topicName} numberOfLines={2}>
                    {shortTopicName(t.name)}
                  </Text>
                  {conf === 0 ? (
                    <Text style={styles.notChecked}>{COPY.notCheckedIn}</Text>
                  ) : (
                    <View style={styles.confWrap}>
                      <View style={styles.confBars}>
                        {CONF_COLORS.map((c, idx) => (
                          <View
                            key={c}
                            style={[
                              styles.confBar,
                              {
                                backgroundColor:
                                  idx < conf ? CONF_COLORS[conf - 1] : theme.colors.divider,
                              },
                            ]}
                          />
                        ))}
                      </View>
                      <Text style={[styles.confText, { color: theme.colors.textPrimary }]}>
                        {conf}/5
                      </Text>
                    </View>
                  )}
                </Pressable>
              );
            })}
          </View>
        )}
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
    content: { padding: 16, paddingBottom: 40 },
    title: {
      fontSize: 20,
      fontWeight: theme.fonts.headingWeight,
      color: theme.colors.textPrimary,
      fontFamily: theme.fonts.heading,
      letterSpacing: theme.fonts.letterSpacingHeading,
    },
    meta: { fontSize: 13, color: theme.colors.textMuted, marginTop: 4, marginBottom: 10 },
    explainer: {
      fontSize: 13,
      color: theme.colors.textSecondary,
      marginBottom: 12,
      lineHeight: 18,
    },
    hiddenNote: {
      fontSize: 12,
      color: theme.colors.textMuted,
      fontStyle: 'italic',
      marginBottom: 12,
    },
    tiles: { flexDirection: 'row', gap: 10, marginTop: 4 },
    tile: { flex: 1, borderRadius: theme.radii.card, padding: 14, alignItems: 'center' },
    tileVal: { fontSize: 26, fontWeight: '800' },
    tileLabel: { fontSize: 12, fontWeight: '600', marginTop: 2, opacity: 0.8 },
    howLink: { alignSelf: 'center', marginVertical: 12 },
    primaryBtn: {
      backgroundColor: theme.colors.buttonPrimaryBg,
      borderRadius: theme.radii.button,
      paddingVertical: 15,
      alignItems: 'center',
      marginBottom: 12,
    },
    primaryBtnText: { color: theme.colors.buttonPrimaryText, fontSize: 15, fontWeight: '600' },
    links: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 18, gap: 12 },
    link: { fontSize: 13, fontWeight: '600', color: theme.colors.accent },
    sectionHeader: {
      fontSize: 12,
      fontWeight: '700',
      color: theme.colors.textMuted,
      textTransform: 'uppercase',
      letterSpacing: 0.5,
      marginBottom: 8,
    },
    empty: { fontSize: 13, color: theme.colors.textMuted },
    list: {
      backgroundColor: theme.colors.cardBg,
      borderRadius: theme.radii.card,
      overflow: 'hidden',
    },
    topicRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 10,
      paddingHorizontal: 14,
      paddingVertical: 12,
      borderBottomWidth: 0.5,
      borderBottomColor: theme.colors.divider,
    },
    topicName: { flex: 1, fontSize: 14, color: theme.colors.textPrimary },
    notChecked: { fontSize: 11, fontWeight: '500', color: theme.colors.textMuted },
    confWrap: { flexDirection: 'row', alignItems: 'center', gap: 6 },
    confBars: { flexDirection: 'row', gap: 2 },
    confBar: { width: 4, height: 12, borderRadius: 2 },
    confText: { fontSize: 11, fontWeight: '600' },
    hideBtn: { alignItems: 'center', paddingVertical: 14, marginTop: 18 },
    hideBtnText: { fontSize: 13, color: theme.colors.textMuted, textDecorationLine: 'underline' },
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
