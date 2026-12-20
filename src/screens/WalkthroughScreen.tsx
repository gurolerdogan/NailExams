import React, { useRef, useState } from 'react';
import {
  Dimensions,
  FlatList,
  Pressable,
  SafeAreaView,
  ScrollView,
  StyleSheet,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import Glow from '../components/ui/Glow';
import StepBars from '../components/ui/StepBars';
import { Text } from '../components/ui/Text';

const { width: W, height: H } = Dimensions.get('window');
const SHORT = H < 700;

type IoniconName = React.ComponentProps<typeof Ionicons>['name'];

type Slide = {
  icon: IoniconName;
  title: string;
  body: string;
};

/** The idea, once, after onboarding. Where to tap is ReadyTour's job, on the real screen after it. */
export const SLIDES: Slide[] = [
  {
    icon: 'create-outline',
    title: 'Do questions.\nLog your marks.',
    body: 'Do some past-paper questions and mark them. Then tap the + at the bottom and put in what you got. Three questions or a whole paper, it all counts.',
  },
  {
    icon: 'bar-chart-outline',
    title: 'Watch your\nbars fill',
    body: 'Every exam paper gets five bars. Until you have logged 20 marks it shows how many to go, like 8 more marks. Then it shows your %: the marks you got, out of what those questions were worth.',
  },
  {
    icon: 'refresh-outline',
    title: 'Win back the\nones you dropped',
    body: 'Questions you dropped marks on go on your redo list, right on the Nail it tab. They come back a few days later for another go.',
  },
];

type Props = {
  onDone: () => void;
};

export default function WalkthroughScreen({ onDone }: Props) {
  const [index, setIndex] = useState(0);
  const listRef = useRef<FlatList<Slide>>(null);
  const isLast = index === SLIDES.length - 1;

  const advance = () => {
    if (isLast) {
      onDone();
    } else {
      const next = index + 1;
      listRef.current?.scrollToIndex({ index: next, animated: true });
      setIndex(next);
    }
  };

  const renderSlide = ({ item }: { item: Slide }) => (
    <ScrollView style={styles.page} contentContainerStyle={styles.slide}>
      <View style={styles.illustrationArea}>
        {item.icon === 'bar-chart-outline' ? (
          <StepBars percent={68} width={SHORT ? 130 : 210} height={SHORT ? 84 : 140} />
        ) : (
          <View style={styles.iconWrap}>
            <Ionicons name={item.icon} size={SHORT ? 42 : 68} color="#FFFFFF" />
          </View>
        )}
      </View>
      <Text
        style={styles.title}
        accessibilityRole="header"
        accessibilityLabel={item.title.replace('\n', ' ')}
      >
        {item.title}
      </Text>
      <Text style={styles.body}>{item.body}</Text>
    </ScrollView>
  );

  return (
    <SafeAreaView style={styles.container}>
      <Glow tone="growing" height={420} />
      {/* Wordmark */}
      <Text style={styles.wordmark}>NailExams</Text>

      {/* Slides */}
      <FlatList
        ref={listRef}
        data={SLIDES}
        keyExtractor={(_, i) => String(i)}
        renderItem={renderSlide}
        horizontal
        pagingEnabled
        showsHorizontalScrollIndicator={false}
        onMomentumScrollEnd={(e) => {
          const i = Math.round(e.nativeEvent.contentOffset.x / W);
          setIndex(i);
        }}
        getItemLayout={(_, i) => ({ length: W, offset: W * i, index: i })}
        style={styles.list}
      />

      {/* Footer */}
      <View style={styles.footer}>
        {/* Dots */}
        <View style={styles.dots}>
          {SLIDES.map((_, i) => (
            <View key={i} style={[styles.dot, i === index && styles.dotActive]} />
          ))}
        </View>

        {/* Primary button */}
        <Pressable style={styles.btn} onPress={advance} accessibilityRole="button">
          <Text style={styles.btnText}>{isLast ? 'Get started' : 'Next'}</Text>
        </Pressable>

        {/* Skip */}
        {!isLast && (
          <Pressable onPress={onDone} style={styles.skipBtn} accessibilityRole="button">
            <Text style={styles.skipText}>Skip intro</Text>
          </Pressable>
        )}
        {isLast && <View style={styles.skipBtn} />}
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#FFFFFF',
  },

  wordmark: {
    fontSize: 17,
    fontWeight: '700',
    color: '#14201B',
    textAlign: 'center',
    paddingTop: 16,
    paddingBottom: 4,
  },

  list: { flex: 1 },

  page: { width: W },
  slide: { paddingHorizontal: 32, paddingTop: SHORT ? 8 : 24, paddingBottom: 16 },

  illustrationArea: {
    height: SHORT ? 88 : 150,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: SHORT ? 18 : 40,
  },
  iconWrap: {
    width: SHORT ? 84 : 140,
    height: SHORT ? 84 : 140,
    borderRadius: SHORT ? 28 : 44,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#14201B',
  },

  title: {
    fontSize: 32,
    lineHeight: 38,
    fontWeight: '800',
    letterSpacing: -0.7,
    color: '#14201B',
    marginBottom: 14,
  },
  body: { fontSize: 17, lineHeight: 25, color: '#45524B' },

  footer: {
    paddingHorizontal: 32,
    paddingBottom: 24,
    alignItems: 'center',
    gap: 12,
  },

  dots: {
    flexDirection: 'row',
    gap: 7,
    marginBottom: 4,
  },
  dot: {
    width: 7,
    height: 7,
    borderRadius: 4,
    backgroundColor: '#E1E6DC',
  },
  dotActive: {
    backgroundColor: '#14201B',
    width: 20,
  },

  btn: {
    backgroundColor: '#14201B',
    borderRadius: 18,
    paddingVertical: 17,
    alignItems: 'center',
    width: '100%',
  },
  btnText: { color: '#FFF', fontSize: 16, fontWeight: '700' },

  skipBtn: {
    paddingVertical: 4,
    height: 28,
    justifyContent: 'center',
  },
  skipText: { fontSize: 15, color: '#45524B' },
});
