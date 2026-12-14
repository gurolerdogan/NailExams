import React, { useMemo, useState } from 'react';
import { Alert, Pressable, SafeAreaView, ScrollView, StyleSheet, Text, View } from 'react-native';
import { NativeStackScreenProps } from '@react-navigation/native-stack';

import { useAuth } from '../../context/AuthContext';
import {
  saveProfile,
  saveSubjects,
  setOnboardingDone,
} from '../../services/storage/nailexamsStorage';
import { markMigrationCardSeen } from '../../services/storage/marksCardStorage';
import type { OnboardingStackParamList } from '../../navigation/OnboardingNavigator';
import type { Subject, UserProfile } from '../../types/models';
import { now } from '../../utils/time';
import { uuid } from '../../utils/id';
import { logEvent } from '../../services/logging/logEvent';
import { preloadTopicsForSubjects } from '../../services/seed/preloadGcseTopics';
import { TILE_PALETTE } from '../../constants/palette';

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
      await markMigrationCardSeen(); // started on marks: nothing to explain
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
              <View key={name} style={[styles.tile, { backgroundColor: palette.bg }]}>
                <View style={styles.checkCircle}>
                  <Text style={styles.checkMark}>✓</Text>
                </View>
                <Text style={[styles.tileName, { color: palette.text }]} numberOfLines={2}>
                  {name}
                </Text>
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
          <Text style={styles.finishBtnText}>{busy ? 'Setting up…' : 'Start NailExams →'}</Text>
        </Pressable>
        <Pressable onPress={() => navigation.goBack()} style={styles.backLink}>
          <Text style={styles.backLinkText}>← Change subjects</Text>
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
  title: { fontSize: 24, fontWeight: '700', color: '#1C1C1E', marginBottom: 4 },
  subtitle: { fontSize: 13, color: '#888' },

  dots: { flexDirection: 'row', gap: 6, marginBottom: 24 },
  dot: { width: 6, height: 6, borderRadius: 3, backgroundColor: '#E0E0E0' },
  dotActive: { width: 20, backgroundColor: '#1C1C1E', borderRadius: 3 },

  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginBottom: 20 },
  tile: {
    width: '30.5%',
    borderRadius: 16,
    padding: 10,
    paddingBottom: 12,
    alignItems: 'center',
    borderWidth: 2,
    borderColor: '#1C1C1E',
    minHeight: 80,
    justifyContent: 'flex-start',
    gap: 6,
  },
  checkCircle: {
    width: 18,
    height: 18,
    borderRadius: 9,
    backgroundColor: '#1C1C1E',
    alignItems: 'center',
    justifyContent: 'center',
  },
  checkMark: { fontSize: 10, color: '#FFF', fontWeight: '700' },
  tileName: { fontSize: 11, fontWeight: '600', textAlign: 'center', lineHeight: 15 },

  infoBox: {
    backgroundColor: '#F8F8F8',
    borderRadius: 14,
    padding: 14,
  },
  infoText: { fontSize: 12, color: '#888', lineHeight: 18, textAlign: 'center' },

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
    backgroundColor: '#1C1C1E',
    borderRadius: 16,
    paddingVertical: 16,
    alignItems: 'center',
  },
  finishBtnText: { color: '#FFF', fontSize: 15, fontWeight: '600' },
  backLink: { alignItems: 'center', paddingVertical: 4 },
  backLinkText: { fontSize: 13, color: '#888' },
});
