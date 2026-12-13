import React, { useCallback, useMemo, useState } from 'react';
import {
  Alert,
  Image,
  Modal,
  Pressable,
  SafeAreaView,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useFocusEffect, useNavigation, useRoute } from '@react-navigation/native';
import type { RouteProp } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';

import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import { loadTopics } from '../services/storage/nailexamsStorage';
import { loadBlurts, deleteBlurt } from '../services/storage/blurtStorage';
import { blurtFolderBytes, photoUri } from '../services/blurt/blurtFiles';
import { compareToLastTime, SELF_MARK_LABEL } from '../utils/selfMark';
import type { Blurt, SelfMark } from '../types/blurt';
import type { Topic } from '../types/models';
import type { PracticeStackParamList } from '../navigation/PracticeNavigator';
import { subjectDisplayName } from '../utils/subjectDisplay';
import { TILE_PALETTE } from '../constants/palette';
import EmptyState from '../components/EmptyState';
import type { Theme } from '../themes';

/**
 * "Your pages": every blurt, on this phone only.
 * - no params: subjects with page counts (+ storage used)
 * - subjectId: the subject pack, grouped by catalogue domain ("Domain: topic")
 * - topicId: one topic's history, oldest → newest, with "more / same / less" vs the one before
 */
type BlurtsRoute = RouteProp<PracticeStackParamList, 'Blurts'>;
type BlurtsNav = NativeStackNavigationProp<PracticeStackParamList, 'Blurts'>;

// Amber for both "some" and "not much": a row of red dots in your own history reads as a report card.
const MARK_COLOR: Record<SelfMark, string> = {
  most: '#1D9E75',
  some: '#EF9F27',
  not_much: '#EF9F27',
};

function domainOf(name: string): string {
  const i = name.indexOf(': ');
  const prefix = i === -1 ? '' : name.slice(0, i);
  return prefix.length > 0 && prefix.length <= 25 ? prefix : 'General';
}

function shortName(name: string): string {
  return name.includes(': ') ? name.split(': ').slice(1).join(': ') : name;
}

function fmtDate(ts: number): string {
  return new Date(ts).toLocaleDateString(undefined, { day: 'numeric', month: 'short' });
}

function fmtBytes(n: number): string {
  if (n < 1024 * 1024) return `${Math.max(1, Math.round(n / 1024))} KB`;
  return `${(n / (1024 * 1024)).toFixed(1)} MB`;
}

function createStyles(theme: Theme) {
  return StyleSheet.create({
    container: { flex: 1, backgroundColor: theme.colors.screenBg },
    header: {
      flexDirection: 'row',
      alignItems: 'center',
      paddingHorizontal: 16,
      paddingTop: 12,
      paddingBottom: 8,
    },
    backBtn: { width: 60 },
    backText: { fontSize: 14, fontWeight: '500', color: '#185FA5' },
    headerTitle: {
      flex: 1,
      textAlign: 'center',
      fontSize: 15,
      fontWeight: '600',
      color: theme.colors.textPrimary,
    },
    content: { paddingHorizontal: 16, paddingBottom: 32 },
    intro: { fontSize: 12, color: theme.colors.textSecondary, lineHeight: 18, marginBottom: 14 },
    card: {
      backgroundColor: theme.colors.cardBg,
      borderRadius: 14,
      overflow: 'hidden',
      marginBottom: 12,
    },
    row: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 12,
      padding: 12,
      borderBottomWidth: 0.5,
      borderBottomColor: theme.colors.cardBorder,
    },
    rowLast: { borderBottomWidth: 0 },
    dot: { width: 30, height: 30, borderRadius: 9, alignItems: 'center', justifyContent: 'center' },
    rowTitle: { fontSize: 14, fontWeight: '600', color: theme.colors.textPrimary },
    rowMeta: { fontSize: 11, color: theme.colors.textMuted, marginTop: 2 },
    count: { fontSize: 12, fontWeight: '700', color: theme.colors.accent },
    domain: {
      fontSize: 11,
      fontWeight: '700',
      textTransform: 'uppercase',
      letterSpacing: 0.6,
      color: theme.colors.sectionLabel,
      marginTop: 6,
      marginBottom: 6,
      paddingHorizontal: 4,
    },
    topicTitle: {
      fontSize: 13,
      fontWeight: '700',
      color: theme.colors.textPrimary,
      padding: 12,
      paddingBottom: 4,
    },
    strip: { paddingHorizontal: 12, paddingBottom: 12, gap: 8 },
    page: {
      width: 120,
      borderRadius: 10,
      borderWidth: 1,
      borderColor: theme.colors.cardBorder,
      backgroundColor: theme.colors.screenBg,
      overflow: 'hidden',
    },
    pageImg: { width: '100%', height: 90, backgroundColor: '#00000010' },
    pageText: { fontSize: 10, color: theme.colors.textSecondary, padding: 6, height: 90 },
    pageFoot: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 4,
      paddingHorizontal: 6,
      paddingVertical: 5,
    },
    markDot: { width: 7, height: 7, borderRadius: 4 },
    pageFootText: { fontSize: 10, color: theme.colors.textMuted },
    historyItem: {
      padding: 12,
      borderBottomWidth: 0.5,
      borderBottomColor: theme.colors.cardBorder,
    },
    historyHead: { flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 8 },
    historyHeadText: { fontSize: 12, fontWeight: '600', color: theme.colors.textPrimary },
    historyCmp: { fontSize: 11, color: theme.colors.textMuted, fontStyle: 'italic' },
    historyImg: { width: '100%', height: 200, borderRadius: 10, backgroundColor: '#00000010' },
    historyText: { fontSize: 13, color: theme.colors.textSecondary, lineHeight: 19 },
    footer: { fontSize: 11, color: theme.colors.textMuted, textAlign: 'center', marginTop: 8 },
    modalBg: { flex: 1, backgroundColor: 'rgba(10,10,12,0.96)' },
    modalBar: { flexDirection: 'row', justifyContent: 'space-between', padding: 16 },
    modalBtn: { fontSize: 15, fontWeight: '600', color: '#FFFFFF' },
    modalDelete: { fontSize: 15, fontWeight: '600', color: '#F09595' },
    modalImg: { flex: 1, width: '100%' },
    modalText: { fontSize: 15, color: '#FFFFFF', lineHeight: 22, padding: 20 },
    modalMeta: {
      fontSize: 12,
      color: 'rgba(255,255,255,0.6)',
      textAlign: 'center',
      paddingBottom: 24,
    },
  });
}

export default function BlurtsScreen() {
  const { subjects } = useAuth();
  const { theme } = useTheme();
  const navigation = useNavigation<BlurtsNav>();
  const { subjectId, topicId } = useRoute<BlurtsRoute>().params ?? {};
  const styles = useMemo(() => createStyles(theme), [theme]);

  const [blurts, setBlurts] = useState<Blurt[]>([]);
  const [topics, setTopics] = useState<Topic[]>([]);
  const [bytes, setBytes] = useState(0);
  const [open, setOpen] = useState<Blurt | null>(null);

  const load = useCallback(async () => {
    const [b, t] = await Promise.all([loadBlurts(), loadTopics()]);
    setBlurts(b);
    setTopics(t);
    setBytes(await blurtFolderBytes().catch(() => 0));
  }, []);
  useFocusEffect(
    useCallback(() => {
      void load();
    }, [load]),
  );

  const topicById = useMemo(() => new Map(topics.map((t) => [t.id, t])), [topics]);
  const subject = subjects.find(
    (s) => s.id === (subjectId ?? topicById.get(topicId ?? '')?.subjectId),
  );
  const topic = topicId ? topicById.get(topicId) : undefined;

  const onDelete = (b: Blurt) => {
    Alert.alert('Delete this page?', 'It is removed from this phone. This cannot be undone.', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: async () => {
          await deleteBlurt(b.id);
          setOpen(null);
          await load();
        },
      },
    ]);
  };

  const renderPage = (b: Blurt) => (
    <Pressable key={b.id} style={styles.page} onPress={() => setOpen(b)}>
      {b.photoFile ? (
        <Image source={{ uri: photoUri(b.photoFile) }} style={styles.pageImg} resizeMode="cover" />
      ) : (
        <Text style={styles.pageText} numberOfLines={7}>
          {b.text ?? ''}
        </Text>
      )}
      <View style={styles.pageFoot}>
        <View style={[styles.markDot, { backgroundColor: MARK_COLOR[b.selfMark] }]} />
        <Text style={styles.pageFootText}>
          {fmtDate(b.ts)} · {SELF_MARK_LABEL[b.selfMark]}
        </Text>
      </View>
    </Pressable>
  );

  // ── Views ──
  let title = 'Your pages';
  let body: React.ReactNode;

  if (topicId) {
    title = topic ? shortName(topic.name) : 'Topic';
    const list = blurts.filter((b) => b.topicId === topicId).sort((a, b) => a.ts - b.ts);
    body =
      list.length === 0 ? (
        <EmptyState
          icon="document-text-outline"
          title="No pages yet"
          body="Blurt this topic from Subjects and your page lands here."
        />
      ) : (
        <View style={styles.card}>
          {list.map((b, i) => {
            const cmp = compareToLastTime(list[i - 1]?.selfMark, b.selfMark);
            return (
              <Pressable
                key={b.id}
                style={[styles.historyItem, i === list.length - 1 && styles.rowLast]}
                onPress={() => setOpen(b)}
              >
                <View style={styles.historyHead}>
                  <View style={[styles.markDot, { backgroundColor: MARK_COLOR[b.selfMark] }]} />
                  <Text style={styles.historyHeadText}>
                    {fmtDate(b.ts)} · {SELF_MARK_LABEL[b.selfMark]}
                  </Text>
                  {cmp && (
                    <Text style={styles.historyCmp}>
                      {cmp === 'more'
                        ? 'more than before'
                        : cmp === 'same'
                          ? 'same as before'
                          : 'less than before'}
                    </Text>
                  )}
                </View>
                {b.photoFile && (
                  <Image
                    source={{ uri: photoUri(b.photoFile) }}
                    style={styles.historyImg}
                    resizeMode="cover"
                  />
                )}
                {!!b.text && (
                  <Text style={styles.historyText} numberOfLines={b.photoFile ? 3 : 12}>
                    {b.text}
                  </Text>
                )}
              </Pressable>
            );
          })}
        </View>
      );
  } else if (subjectId) {
    title = subject ? subjectDisplayName(subject.name) : 'Subject';
    const mine = blurts.filter((b) => b.subjectId === subjectId);
    const byDomain = new Map<string, Map<string, Blurt[]>>();
    for (const b of mine) {
      const t = topicById.get(b.topicId);
      if (!t) continue;
      const d = domainOf(t.name);
      const topicsMap = byDomain.get(d) ?? new Map<string, Blurt[]>();
      const arr = topicsMap.get(t.id) ?? [];
      arr.push(b);
      topicsMap.set(t.id, arr);
      byDomain.set(d, topicsMap);
    }
    const domains = [...byDomain.entries()].sort(([a], [b]) => a.localeCompare(b));
    body =
      domains.length === 0 ? (
        <EmptyState
          icon="document-text-outline"
          title="No pages yet"
          body="Blurt a topic from Subjects and your page lands here, filed by topic."
        />
      ) : (
        <>
          <Text style={styles.intro}>
            Your exam-week pack: every blurt for this subject, filed by topic.
          </Text>
          {domains.map(([domain, topicsMap]) => (
            <View key={domain}>
              <Text style={styles.domain}>{domain}</Text>
              <View style={styles.card}>
                {[...topicsMap.entries()].map(([tid, list]) => (
                  <View key={tid}>
                    <Pressable onPress={() => navigation.push('Blurts', { topicId: tid })}>
                      <Text style={styles.topicTitle}>
                        {shortName(topicById.get(tid)?.name ?? '')} ›
                      </Text>
                    </Pressable>
                    <ScrollView
                      horizontal
                      showsHorizontalScrollIndicator={false}
                      contentContainerStyle={styles.strip}
                    >
                      {[...list].sort((a, b) => b.ts - a.ts).map(renderPage)}
                    </ScrollView>
                  </View>
                ))}
              </View>
            </View>
          ))}
        </>
      );
  } else {
    const counts = new Map<string, number>();
    for (const b of blurts) counts.set(b.subjectId, (counts.get(b.subjectId) ?? 0) + 1);
    const withPages = subjects.filter((s) => (counts.get(s.id) ?? 0) > 0);
    body =
      withPages.length === 0 ? (
        <EmptyState
          icon="document-text-outline"
          title="No pages yet"
          body="Pick a topic in Subjects, write what you remember, then check your notes. Your pages collect here."
        />
      ) : (
        <View style={styles.card}>
          {withPages.map((s, i) => (
            <Pressable
              key={s.id}
              style={[styles.row, i === withPages.length - 1 && styles.rowLast]}
              onPress={() => navigation.push('Blurts', { subjectId: s.id })}
            >
              <View
                style={[
                  styles.dot,
                  { backgroundColor: TILE_PALETTE[subjects.indexOf(s) % TILE_PALETTE.length].bg },
                ]}
              />
              <View style={{ flex: 1 }}>
                <Text style={styles.rowTitle} numberOfLines={1}>
                  {subjectDisplayName(s.name)}
                </Text>
              </View>
              <Text style={styles.count}>
                {counts.get(s.id)} {counts.get(s.id) === 1 ? 'page' : 'pages'}
              </Text>
            </Pressable>
          ))}
        </View>
      );
  }

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.header}>
        <Pressable onPress={() => navigation.goBack()} style={styles.backBtn}>
          <Text style={styles.backText}>‹ Back</Text>
        </Pressable>
        <Text style={styles.headerTitle} numberOfLines={1}>
          {title}
        </Text>
        <View style={styles.backBtn} />
      </View>
      <ScrollView contentContainerStyle={styles.content}>
        {body}
        {blurts.length > 0 && (
          <Text style={styles.footer}>
            Pages stay on this phone only{bytes > 0 ? ` · ${fmtBytes(bytes)} of photos` : ''}.
          </Text>
        )}
      </ScrollView>

      <Modal visible={!!open} animationType="fade" onRequestClose={() => setOpen(null)}>
        {open && (
          <SafeAreaView style={styles.modalBg}>
            <View style={styles.modalBar}>
              <Pressable onPress={() => setOpen(null)}>
                <Text style={styles.modalBtn}>Close</Text>
              </Pressable>
              <Pressable onPress={() => onDelete(open)}>
                <Text style={styles.modalDelete}>Delete</Text>
              </Pressable>
            </View>
            {open.photoFile ? (
              <Image
                source={{ uri: photoUri(open.photoFile) }}
                style={styles.modalImg}
                resizeMode="contain"
              />
            ) : null}
            {!!open.text && (
              <ScrollView style={open.photoFile ? { maxHeight: 160 } : { flex: 1 }}>
                <Text style={styles.modalText}>{open.text}</Text>
              </ScrollView>
            )}
            <Text style={styles.modalMeta}>
              {topicById.get(open.topicId) ? shortName(topicById.get(open.topicId)!.name) : ''} ·{' '}
              {fmtDate(open.ts)} · {SELF_MARK_LABEL[open.selfMark]} · said {open.felt} · saved{' '}
              {open.saved}
            </Text>
          </SafeAreaView>
        )}
      </Modal>
    </SafeAreaView>
  );
}
