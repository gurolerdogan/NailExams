import React, { useMemo, useState } from 'react';
import { Alert, Pressable, SafeAreaView, ScrollView, StyleSheet, View } from 'react-native';
import { NativeStackScreenProps } from '@react-navigation/native-stack';

import { Ionicons } from '@expo/vector-icons';

import Glow from '../../components/ui/Glow';
import { Text } from '../../components/ui/Text';
import { useAuth } from '../../context/AuthContext';
import {
  saveProfile,
  saveSubjects,
  setOnboardingDone,
} from '../../services/storage/nailexamsStorage';
import type { OnboardingStackParamList } from '../../navigation/OnboardingNavigator';
import type { Subject, UserProfile } from '../../types/models';
import { now } from '../../utils/time';
import { uuid } from '../../utils/id';
import { logEvent } from '../../services/logging/logEvent';
import { preloadTopicsForSubjects } from '../../services/seed/preloadGcseTopics';
import { TILE_PALETTE } from '../../constants/palette';
import { subjectDisplayName } from '../../utils/subjectDisplay';

type Props = NativeStackScreenProps<OnboardingStackParamList, 'OnboardingConfirm'>;

export default function OnboardingConfirmScreen({ route, navigation }: Props) {
  const { examLevel, subjectNames, unconfirmedNames } = route.params;
  const { refreshOnboarding, refreshUserData } = useAuth();
  const [busy, setBusy] = useState(false);

  const levelLabel = examLevel === 'A_LEVEL' ? 'A Level' : 'GCSE';

  const onFinish = async () => {
    if (busy) return;
    try {
      setBusy(true);
      const timestamp = now();
      const profile: UserProfile = { examLevel, createdAt: timestamp, updatedAt: timestamp };
      const unconfirmed = new Set(unconfirmedNames ?? []);
      const subjects: Subject[] = subjectNames.map((name) => ({
        id: uuid(),
        name,
        examLevel,
        createdAt: timestamp,
        updatedAt: timestamp,
        ...(unconfirmed.has(name) ? { boardUnconfirmed: true } : {}),
      }));
      await saveProfile(profile);
      await saveSubjects(subjects);
      await preloadTopicsForSubjects({ examLevel: profile.examLevel, subjects });
      await refreshUserData();
      await logEvent('onboarding_completed', { level: examLevel, subjectsCount: subjects.length });
      await setOnboardingDone(true);
      await refreshOnboarding();
    } catch {
      Alert.alert('Something went wrong', 'Unable to continue. Please try again.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <SafeAreaView style={styles.safe}>
      <Glow tone="growing" />
      <ScrollView style={styles.scroll} contentContainerStyle={styles.content}>
        {/* Header */}
        <View style={styles.header}>
          <Text style={styles.title}>You're all set!</Text>
          <Text style={styles.subtitle}>
            {levelLabel} · {subjectNames.length} subject{subjectNames.length !== 1 ? 's' : ''}
          </Text>
        </View>

        {/* Step dots — step 3 of 3 */}
        <View style={styles.dots}>
          <View style={styles.dot} />
          <View style={styles.dot} />
          <View style={[styles.dot, styles.dotActive]} />
        </View>

        {/* Subject tiles (read-only confirmation) */}
        <View style={styles.grid}>
          {subjectNames.map((name, idx) => {
            const palette = TILE_PALETTE[idx % TILE_PALETTE.length];
            return (
              <View key={name} style={styles.row}>
                <View style={[styles.tile, { backgroundColor: palette.bg }]}>
                  <Text style={[styles.tileText, { color: palette.text }]}>
                    {subjectDisplayName(name).charAt(0)}
                  </Text>
                </View>
                <Text style={styles.rowName} numberOfLines={2}>
                  {name}
                </Text>
                <Ionicons name="checkmark-circle" size={24} color="#1D9E75" />
              </View>
            );
          })}
        </View>

        <View style={styles.infoBox}>
          <Text style={styles.infoText}>
            Next: do a few past-paper questions, mark them, and log what you got. That's what fills
            your bars. You can change subjects later in Settings.
          </Text>
        </View>

        <View style={{ height: 100 }} />
      </ScrollView>

      {/* Sticky footer */}
      <View style={styles.footer}>
        <Pressable
          style={[styles.finishBtn, busy && { opacity: 0.6 }]}
          onPress={onFinish}
          disabled={busy}
        >
          <Text style={styles.finishBtnText}>{busy ? 'Setting up…' : 'Start NailExams'}</Text>
        </Pressable>
        <Pressable onPress={() => navigation.goBack()} style={styles.backLink}>
          <Text style={styles.backLinkText}>Change subjects</Text>
        </Pressable>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: '#FFFFFF' },
  scroll: { flex: 1 },
  content: { paddingHorizontal: 20, paddingTop: 20, paddingBottom: 16 },

  header: { marginBottom: 16 },
  title: {
    fontSize: 29,
    lineHeight: 35,
    fontWeight: '800',
    letterSpacing: -0.6,
    color: '#14201B',
    marginBottom: 6,
  },
  subtitle: { fontSize: 16, color: '#45524B', lineHeight: 22 },

  dots: { flexDirection: 'row', gap: 6, marginBottom: 24 },
  dot: { width: 6, height: 6, borderRadius: 3, backgroundColor: '#E1E6DC' },
  dotActive: { width: 20, backgroundColor: '#14201B', borderRadius: 3 },

  grid: { gap: 8, marginBottom: 18 },
  tile: { width: 44, height: 44, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },

  tileText: { fontSize: 19, fontWeight: '800' },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    padding: 12,
    borderRadius: 20,
    backgroundColor: '#F5F7F2',
  },
  rowName: { flex: 1, fontSize: 16, lineHeight: 21, fontWeight: '700', color: '#14201B' },

  infoBox: { backgroundColor: '#FDF3DE', borderRadius: 20, padding: 16 },
  infoText: { fontSize: 15, color: '#14201B', lineHeight: 21 },

  footer: {
    paddingHorizontal: 20,
    paddingBottom: 32,
    paddingTop: 12,
    backgroundColor: '#FFFFFF',
    borderTopWidth: 0.5,
    borderTopColor: '#F0F0F0',
    gap: 10,
  },
  finishBtn: {
    backgroundColor: '#14201B',
    borderRadius: 18,
    paddingVertical: 17,
    alignItems: 'center',
  },
  finishBtnText: { color: '#FFF', fontSize: 16, fontWeight: '700' },
  backLink: { alignItems: 'center', paddingVertical: 4 },
  backLinkText: { fontSize: 15, fontWeight: '600', color: '#0E6B4E' },
});
