import React, { useState } from 'react';
import { Image, Pressable, SafeAreaView, ScrollView, StyleSheet, View } from 'react-native';
import { NativeStackScreenProps } from '@react-navigation/native-stack';

import Glow from '../../components/ui/Glow';
import { Text } from '../../components/ui/Text';
import type { OnboardingStackParamList } from '../../navigation/OnboardingNavigator';
import type { ExamLevel } from '../../types/models';

type Props = NativeStackScreenProps<OnboardingStackParamList, 'OnboardingExamLevel'>;

const LEVELS: {
  label: string;
  value: ExamLevel;
  age: string;
  desc: string;
}[] = [
  {
    label: 'GCSE',
    value: 'GCSE',
    age: 'Ages 14–16 · Year 10 & 11',
    desc: '57 subjects from AQA, Edexcel and OCR',
  },
  {
    label: 'A Level',
    value: 'A_LEVEL',
    age: 'Ages 16–18 · Year 12 & 13',
    desc: '73 subjects from AQA, Edexcel, OCR and Pearson International',
  },
];

export default function OnboardingExamLevelScreen({ navigation }: Props) {
  const [selected, setSelected] = useState<ExamLevel | null>(null);

  const onNext = () => {
    if (!selected) return;
    navigation.navigate('OnboardingSubjects', { examLevel: selected });
  };

  return (
    <SafeAreaView style={styles.safe}>
      <Glow tone="growing" />
      <ScrollView style={styles.scroll} contentContainerStyle={styles.container}>
        {/* Hero */}
        <View style={styles.hero}>
          <Image
            source={require('../../../assets/icon.png')}
            style={styles.logo}
            resizeMode="cover"
          />
          <Text style={styles.title}>Welcome to NailExams</Text>
          <Text style={styles.subtitle}>
            Let's get your revision set up.{'\n'}What are you studying for?
          </Text>
        </View>

        {/* Step dots — step 1 of 3 */}
        <View style={styles.dots}>
          <View style={[styles.dot, styles.dotActive]} />
          <View style={styles.dot} />
          <View style={styles.dot} />
        </View>

        {/* Level cards */}
        <View style={styles.cards}>
          {LEVELS.map((level) => {
            const isSelected = selected === level.value;
            return (
              <Pressable
                key={level.value}
                style={[styles.card, isSelected && styles.cardSelected]}
                onPress={() => setSelected(level.value)}
                accessibilityRole="radio"
                accessibilityState={{ checked: isSelected }}
              >
                <View style={styles.cardRow}>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.cardTitle}>{level.label}</Text>
                    <Text style={styles.cardAge}>{level.age}</Text>
                  </View>
                  <View style={[styles.radio, isSelected && styles.radioSelected]}>
                    {isSelected && <View style={styles.radioDot} />}
                  </View>
                </View>

                <Text style={styles.cardDesc}>{level.desc}</Text>
              </Pressable>
            );
          })}
        </View>
      </ScrollView>

      <View style={styles.footer}>
        <Pressable
          style={[styles.nextBtn, !selected && { opacity: 0.4 }]}
          onPress={onNext}
          disabled={!selected}
        >
          <Text style={styles.nextBtnText}>Continue</Text>
        </Pressable>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: '#FFFFFF' },
  scroll: { flex: 1 },
  container: { paddingHorizontal: 20, paddingBottom: 16 },

  hero: { alignItems: 'center', paddingTop: 40, paddingBottom: 28 },
  logo: {
    width: 72,
    height: 72,
    borderRadius: 18,
    marginBottom: 18,
  },
  title: {
    fontSize: 29,
    lineHeight: 35,
    fontWeight: '800',
    letterSpacing: -0.6,
    color: '#14201B',
    marginBottom: 6,
    textAlign: 'center',
  },
  subtitle: { fontSize: 16, color: '#45524B', lineHeight: 22, textAlign: 'center' },

  dots: { flexDirection: 'row', justifyContent: 'center', gap: 6, marginBottom: 28 },
  dot: { width: 6, height: 6, borderRadius: 3, backgroundColor: '#E1E6DC' },
  dotActive: { width: 20, backgroundColor: '#14201B', borderRadius: 3 },

  cards: { gap: 12 },
  card: {
    borderRadius: 22,
    borderWidth: 2,
    borderColor: 'transparent',
    padding: 18,
    backgroundColor: '#F5F7F2',
  },
  cardSelected: { borderColor: '#14201B' },
  cardRow: { flexDirection: 'row', alignItems: 'center' },
  cardTitle: { fontSize: 21, fontWeight: '800', color: '#14201B', marginBottom: 2 },
  cardAge: { fontSize: 14, color: '#45524B' },
  radio: {
    width: 26,
    height: 26,
    borderRadius: 13,
    borderWidth: 2,
    borderColor: '#A9B5AC',
    alignItems: 'center',
    justifyContent: 'center',
  },
  radioSelected: { borderColor: '#14201B', backgroundColor: '#14201B' },
  radioDot: { width: 8, height: 8, borderRadius: 4, backgroundColor: '#FFF' },
  cardDesc: { fontSize: 14, color: '#45524B', lineHeight: 20, marginTop: 10 },

  footer: { paddingHorizontal: 20, paddingTop: 10, paddingBottom: 24 },
  nextBtn: {
    backgroundColor: '#14201B',
    borderRadius: 18,
    paddingVertical: 17,
    alignItems: 'center',
  },
  nextBtnText: { color: '#FFF', fontSize: 16, fontWeight: '700' },
});
