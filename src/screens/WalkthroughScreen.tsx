import React, { useRef, useState } from 'react';
import {
  Dimensions,
  FlatList,
  Pressable,
  SafeAreaView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';

const { width: W } = Dimensions.get('window');

type IoniconName = React.ComponentProps<typeof Ionicons>['name'];

type Slide = {
  icon: IoniconName;
  iconBg: string;
  iconColor: string;
  title: string;
  body: string;
};

/** How the app works, once, after onboarding (build 11). Copy matches Ready as it is now. */
export const SLIDES: Slide[] = [
  {
    icon: 'create-outline',
    iconBg: '#E6F1FB',
    iconColor: '#0C447C',
    title: 'Do questions.\nLog your marks.',
    body: 'Do some past-paper questions and mark them. Then tap + Log marks and put in what you got. Three questions or a whole paper, it all counts.',
  },
  {
    icon: 'bar-chart-outline',
    iconBg: '#EAF3DE',
    iconColor: '#27500A',
    title: 'Watch your\nbars fill',
    body: 'Every exam paper gets a bar. Until you have logged 20 marks it shows how many more, like 8 more. Then it shows your %: the marks you got, out of what those questions were worth.',
  },
  {
    icon: 'refresh-outline',
    iconBg: '#FBEAF0',
    iconColor: '#72243E',
    title: 'Win back the\nones you dropped',
    body: 'Questions you dropped marks on go on your redo list, right on Ready. They come back a few days later for another go.',
  },
  {
    icon: 'play-circle-outline',
    iconBg: '#EEEDFE',
    iconColor: '#3C3489',
    title: 'Next up tells you\nwhat to do',
    body: "The big button on Ready is the next thing on today's list. Tap it to start. Today has the rest, sized to the minutes you have.",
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
    <View style={styles.slide}>
      <View style={styles.illustrationArea}>
        <View style={[styles.iconWrap, { backgroundColor: item.iconBg }]}>
          <Ionicons name={item.icon} size={72} color={item.iconColor} />
        </View>
      </View>
      <Text
        style={styles.title}
        accessibilityRole="header"
        accessibilityLabel={item.title.replace('\n', ' ')}
      >
        {item.title}
      </Text>
      <Text style={styles.body}>{item.body}</Text>
    </View>
  );

  return (
    <SafeAreaView style={styles.container}>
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
    color: '#1C1C1E',
    textAlign: 'center',
    paddingTop: 16,
    paddingBottom: 4,
  },

  list: { flex: 1 },

  slide: {
    width: W,
    flex: 1,
    paddingHorizontal: 32,
    paddingTop: 24,
  },

  illustrationArea: {
    alignItems: 'center',
    marginBottom: 36,
  },
  iconWrap: {
    width: 140,
    height: 140,
    borderRadius: 36,
    alignItems: 'center',
    justifyContent: 'center',
  },

  title: {
    fontSize: 26,
    fontWeight: '700',
    color: '#1C1C1E',
    lineHeight: 34,
    marginBottom: 14,
  },
  body: {
    fontSize: 15,
    color: '#555',
    lineHeight: 23,
  },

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
    backgroundColor: '#E0E0E0',
  },
  dotActive: {
    backgroundColor: '#1C1C1E',
    width: 20,
  },

  btn: {
    backgroundColor: '#1C1C1E',
    borderRadius: 16,
    paddingVertical: 15,
    alignItems: 'center',
    width: '100%',
  },
  btnText: {
    color: '#FFF',
    fontSize: 15,
    fontWeight: '600',
  },

  skipBtn: {
    paddingVertical: 4,
    height: 28,
    justifyContent: 'center',
  },
  skipText: {
    fontSize: 13,
    color: '#AAA',
  },
});
