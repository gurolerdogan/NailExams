import React, { useMemo, useState } from 'react';
import { Alert, Pressable, SafeAreaView, StyleSheet, Text, View } from 'react-native';
import { NativeStackScreenProps } from '@react-navigation/native-stack';

import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import { loadTopics, saveProfile, saveSubjects } from '../services/storage/nailexamsStorage';
import { toISODate } from '../utils/examDates';
import {
  loadPlan,
  loadPlanConfig,
  savePlan,
  savePlanConfig,
} from '../services/storage/planStorage';
import { loadAttempts } from '../services/storage/practiceStorage';
import { uuid } from '../utils/id';
import { now } from '../utils/time';
import { logEvent } from '../services/logging/logEvent';
import { preloadGcseTopicsForSubjects } from '../services/seed/preloadGcseTopics';
import type { SettingsStackParamList } from '../navigation/SettingsNavigator';
import type { Theme } from '../themes';
import SubjectBoardPicker from '../components/subjects/SubjectBoardPicker';
import { pickerColorsFromTheme } from '../components/subjects/pickerColors';
import {
  cleanProfileForDiff,
  diffSubjects,
  dropSubjectsFromConfig,
  dropSubjectsFromPlan,
  picksFromSubjects,
  planHasSubject,
  switchConfirmCopy,
  type SubjectPick,
} from '../components/subjects/subjectPicks';

type Props = NativeStackScreenProps<SettingsStackParamList, 'EditSubjects'>;

function confirmAsync(
  title: string,
  body: string,
  confirm: string,
  cancel: string,
): Promise<boolean> {
  return new Promise((resolve) => {
    Alert.alert(
      title,
      body || undefined,
      [
        { text: cancel, style: 'cancel', onPress: () => resolve(false) },
        { text: confirm, style: 'destructive', onPress: () => resolve(true) },
      ],
      { cancelable: true, onDismiss: () => resolve(false) },
    );
  });
}

function createStyles(theme: Theme) {
  return StyleSheet.create({
    safe: { flex: 1, backgroundColor: theme.colors.screenBg },
    hint: { fontSize: 13, color: theme.colors.sectionLabel, fontWeight: '500', lineHeight: 18 },
    footer: {
      padding: 16,
      paddingBottom: 24,
      backgroundColor: theme.colors.screenBg,
      borderTopWidth: 0.5,
      borderTopColor: theme.colors.cardBorder,
    },
    saveBtn: {
      backgroundColor: theme.colors.buttonPrimaryBg,
      borderRadius: theme.radii.button,
      paddingVertical: 15,
      alignItems: 'center',
    },
    saveBtnText: { color: theme.colors.buttonPrimaryText, fontSize: 15, fontWeight: '600' },
    disabled: { opacity: 0.5 },
    emptyText: { flex: 1, textAlign: 'center', marginTop: 40, color: theme.colors.textMuted },
    container: { flex: 1, padding: 16 },
  });
}

/** Settings → Subjects. Same subject-first picker as onboarding; nothing changes until Save. */
export default function EditSubjectsScreen({ navigation }: Props) {
  const { profile, subjects, refreshUserData } = useAuth();
  const { theme } = useTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);
  const colors = useMemo(() => pickerColorsFromTheme(theme), [theme]);

  const level = profile?.examLevel;
  const [picks, setPicks] = useState<SubjectPick[]>(() =>
    level ? picksFromSubjects(level, subjects) : [],
  );
  const [busy, setBusy] = useState(false);

  if (!level) {
    return (
      <View style={styles.container}>
        <Text style={styles.emptyText}>Profile not loaded yet.</Text>
      </View>
    );
  }

  const onSave = async () => {
    if (busy || picks.length === 0) return;
    const ts = now();
    const diff = diffSubjects({ level, original: subjects, picks, ts, newId: uuid });

    setBusy(true);
    try {
      const plan = await loadPlan();

      // Removing a subject outright keeps the 1.x rule: blocked while it is in the active plan.
      const blocked = diff.removed.filter((s) => planHasSubject(plan, s.id));
      if (blocked.length > 0) {
        const names = blocked.map((s) => s.name).join(', ');
        const plural = blocked.length > 1;
        Alert.alert(
          'Clear your plan first',
          `${names} ${plural ? 'are' : 'is'} included in your active study plan.\n\nGo to the Plan tab and clear it before removing ${plural ? 'these subjects' : 'this subject'}.`,
        );
        return;
      }

      // A board switch is remove + add. Confirm only when there is something to lose.
      const dropFromPlan: string[] = [];
      // Exam dates / hidden papers of subjects that go (R6-7); a switch carries a subject-wide date.
      const cleaned = cleanProfileForDiff(profile, diff);
      if (diff.switches.length > 0) {
        const [attempts, topics] = await Promise.all([loadAttempts(), loadTopics()]);
        for (const sw of diff.switches) {
          const id = sw.from.id;
          const hasData =
            attempts.some((a) => a.subjectId === id) ||
            topics.some((t) => t.subjectId === id && (t.confidence ?? 0) > 0);
          const inPlan = planHasSubject(plan, id);
          const datesLost = cleaned.datesLost.includes(sw.subject);
          if (hasData || inPlan || datesLost) {
            const copy = switchConfirmCopy(sw, { hasData, inPlan, datesLost });
            const ok = await confirmAsync(copy.title, copy.body, copy.confirm, copy.cancel);
            if (!ok) return;
          }
          if (inPlan) dropFromPlan.push(id);
        }
      }

      if (plan && dropFromPlan.length > 0) {
        await savePlan(dropSubjectsFromPlan(plan, dropFromPlan, ts, toISODate(new Date())));
        const config = await loadPlanConfig();
        await savePlanConfig(dropSubjectsFromConfig(config, dropFromPlan));
      }

      await saveSubjects(diff.next);
      if (cleaned.changed) {
        await saveProfile({
          ...profile,
          examDates: cleaned.examDates,
          hiddenPaperIds: cleaned.hiddenPaperIds,
          updatedAt: ts,
        });
      }
      await preloadGcseTopicsForSubjects({ examLevel: level, subjects: diff.added });
      await refreshUserData();
      await logEvent('subjects_updated', { count: diff.next.length });
      navigation.goBack();
    } catch (e: any) {
      Alert.alert('Save failed', String(e?.message ?? e));
    } finally {
      setBusy(false);
    }
  };

  const n = picks.length;
  const header = (
    <Text style={styles.hint}>
      {level === 'GCSE' ? 'GCSE' : 'A Level'} · tap a subject to pick or change its exam board
    </Text>
  );

  return (
    <SafeAreaView style={styles.safe}>
      <SubjectBoardPicker
        level={level}
        picks={picks}
        onChange={setPicks}
        colors={colors}
        header={header}
      />

      <View style={styles.footer}>
        <Pressable
          style={[styles.saveBtn, (busy || n === 0) && styles.disabled]}
          onPress={onSave}
          disabled={busy || n === 0}
          accessibilityRole="button"
        >
          <Text style={styles.saveBtnText}>
            {busy ? 'Saving…' : `Save ${n} subject${n !== 1 ? 's' : ''}`}
          </Text>
        </Pressable>
      </View>
    </SafeAreaView>
  );
}
