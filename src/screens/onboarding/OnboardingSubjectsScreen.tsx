import React, { useState } from 'react';
import { Pressable, SafeAreaView, StyleSheet, View } from 'react-native';
import { NativeStackScreenProps } from '@react-navigation/native-stack';

import { Text } from '../../components/ui/Text';
import type { OnboardingStackParamList } from '../../navigation/OnboardingNavigator';
import { useTheme } from '../../context/ThemeContext';
import { WARN_SUBJECTS_GCSE } from '../../context/PlusContext';
import SubjectBoardPicker from '../../components/subjects/SubjectBoardPicker';
import { ONBOARDING_PICKER_COLORS } from '../../components/subjects/pickerColors';
import { capFor, type SubjectPick } from '../../components/subjects/subjectPicks';
import { logEvent } from '../../services/logging/logEvent';

type Props = NativeStackScreenProps<OnboardingStackParamList, 'OnboardingSubjects'>;

/** Step 2 of 3: "What are you studying?" — subject first, then board (2.0 spec). */
export default function OnboardingSubjectsScreen({ navigation, route }: Props) {
  const { examLevel } = route.params;
  const { theme } = useTheme();
  const [picks, setPicks] = useState<SubjectPick[]>([]);
  const isGCSE = examLevel === 'GCSE';
  const cap = capFor(examLevel);
  const n = picks.length;

  const onNext = () => {
    if (n === 0) return;
    navigation.navigate('OnboardingConfirm', {
      examLevel,
      subjectNames: picks.map((p) => p.catalogName),
      unconfirmedNames: picks.filter((p) => p.notSure).map((p) => p.catalogName),
    });
  };

  const header = (
    <View>
      <View style={styles.header}>
        <Text style={styles.title} accessibilityRole="header">
          What are you studying?
        </Text>
        <Text style={styles.subtitle}>
          {isGCSE
            ? "Pick your GCSEs. You'll choose the exam board next."
            : "Pick your A Levels. You'll choose the exam board next."}
        </Text>
      </View>
      {/* Step dots — step 2 of 3 */}
      <View style={styles.dots}>
        <View style={styles.dot} />
        <View style={[styles.dot, styles.dotActive]} />
        <View style={styles.dot} />
      </View>
    </View>
  );

  const countLine =
    isGCSE && n >= WARN_SUBJECTS_GCSE
      ? `${n} subjects. That's a lot, but it's your call.`
      : `${n} of ${cap}`;

  return (
    <SafeAreaView style={styles.safe}>
      <SubjectBoardPicker
        level={examLevel}
        picks={picks}
        onChange={setPicks}
        colors={ONBOARDING_PICKER_COLORS}
        header={header}
        bottomInset={24}
        // Analytics: display subject + board only. Never the search text (free text typed by minors).
        onSheetShown={(entry) => {
          void logEvent('onboarding_board_sheet_shown', {
            subject: entry.subject,
            level: examLevel,
          });
        }}
        onPicked={(pick) => {
          void logEvent('onboarding_subject_picked', {
            subject: pick.subject,
            board: pick.board,
            not_sure: pick.notSure,
          });
        }}
      />

      {/* Sticky footer */}
      <View style={styles.footer}>
        <Text style={[styles.count, isGCSE && n >= WARN_SUBJECTS_GCSE && styles.countWarn]}>
          {countLine}
        </Text>
        <Pressable
          style={[
            styles.nextBtn,
            { backgroundColor: theme.colors.buttonPrimaryBg, borderRadius: theme.radii.button },
            n === 0 && styles.disabled,
          ]}
          onPress={onNext}
          disabled={n === 0}
          accessibilityRole="button"
          accessibilityState={{ disabled: n === 0 }}
        >
          <Text style={[styles.nextBtnText, { color: theme.colors.buttonPrimaryText }]}>
            {n === 0
              ? 'Pick at least one subject'
              : `Continue with ${n} subject${n !== 1 ? 's' : ''}`}
          </Text>
        </Pressable>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: '#FFFFFF' },

  header: { marginBottom: 12 },
  title: {
    fontSize: 29,
    lineHeight: 35,
    fontWeight: '800',
    letterSpacing: -0.6,
    color: '#14201B',
    marginBottom: 6,
  },
  subtitle: { fontSize: 16, color: '#45524B', lineHeight: 22 },

  dots: { flexDirection: 'row', gap: 6, marginBottom: 8 },
  dot: { width: 6, height: 6, borderRadius: 3, backgroundColor: '#E1E6DC' },
  dotActive: { width: 20, backgroundColor: '#14201B', borderRadius: 3 },

  footer: {
    paddingHorizontal: 20,
    paddingBottom: 32,
    paddingTop: 10,
    backgroundColor: '#FFFFFF',
    borderTopWidth: 0.5,
    borderTopColor: '#F0F0F0',
  },
  count: { textAlign: 'center', fontSize: 15, color: '#45524B', marginBottom: 8 },
  countWarn: { color: '#B26A00' },
  nextBtn: { paddingVertical: 16, alignItems: 'center' },
  nextBtnText: { fontSize: 16, fontWeight: '700' },
  disabled: { opacity: 0.4 },
});
