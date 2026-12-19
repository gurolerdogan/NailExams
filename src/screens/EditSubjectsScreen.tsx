import React, { useMemo, useState } from 'react';
import { Alert, Pressable, SafeAreaView, StyleSheet, View } from 'react-native';
import { NativeStackScreenProps } from '@react-navigation/native-stack';

import { Text } from '../components/ui/Text';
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
import { loadBlurts } from '../services/storage/blurtStorage';
import { loadMarks, loadRedoItems } from '../services/storage/marksStorage';
import { subjectDisplayName } from '../utils/subjectDisplay';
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
  removeConfirmCopy,
  switchConfirmCopy,
  type SubjectData,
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
    hint: { fontSize: 15, color: theme.colors.textSecondary, lineHeight: 21 },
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
    saveBtnText: { color: theme.colors.buttonPrimaryText, fontSize: 16, fontWeight: '600' },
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
      // Exam dates / hidden papers of subjects that go (R6-7); a switch carries a subject-wide date.
      const cleaned = cleanProfileForDiff(profile, diff);
      const gone = [...diff.removed, ...diff.switches.map((sw) => sw.from)].map((s) => s.id);

      if (gone.length > 0) {
        // Saving deletes the logs of subjects that go, so always ask when there is something to lose.
        const [attempts, topics, blurts, entries, redoItems] = await Promise.all([
          loadAttempts(),
          loadTopics(),
          loadBlurts(),
          loadMarks(),
          loadRedoItems(),
        ]);
        const dataOf = (id: string): SubjectData => {
          const own = (x: { subjectId: string }) => x.subjectId === id;
          return {
            hasMarks: entries.some(own) || redoItems.some(own),
            hasRatings:
              attempts.some(own) ||
              blurts.some(own) ||
              topics.some((t) => own(t) && (t.confidence ?? 0) > 0),
          };
        };
        const removing = diff.removed
          .map((s) => ({ name: subjectDisplayName(s.name), ...dataOf(s.id) }))
          .filter((s) => s.hasMarks || s.hasRatings);
        if (removing.length > 0) {
          // Name only the subjects whose marks go when any do.
          const withMarks = removing.filter((s) => s.hasMarks);
          const copy = removeConfirmCopy(
            (withMarks.length > 0 ? withMarks : removing).map((s) => s.name),
            { hasMarks: withMarks.length > 0, hasRatings: true },
          );
          if (!(await confirmAsync(copy.title, copy.body, copy.confirm, copy.cancel))) return;
        }
        for (const sw of diff.switches) {
          const data = dataOf(sw.from.id);
          const datesLost = cleaned.datesLost.includes(sw.subject);
          if (!data.hasMarks && !data.hasRatings && !datesLost) continue;
          const copy = switchConfirmCopy(sw, { ...data, datesLost });
          if (!(await confirmAsync(copy.title, copy.body, copy.confirm, copy.cancel))) return;
        }

        // The pre-beta topic plan is kept on the device but never shown: take the subject out of
        // its future quietly, past days stay as history.
        const plan = await loadPlan();
        if (plan) {
          await savePlan(dropSubjectsFromPlan(plan, gone, ts, toISODate(new Date())));
        }
        const config = await loadPlanConfig();
        if (config.subjectIds.some((id) => gone.includes(id))) {
          await savePlanConfig(dropSubjectsFromConfig(config, gone));
        }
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
