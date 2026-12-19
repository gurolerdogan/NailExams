import React from 'react';
import { View } from 'react-native';
import ViewShot from 'react-native-view-shot';
import { Text } from '../ui/Text';

export type WeeklyCardBar = { key: string; label: string; percent: number; color: string };

type Props = {
  cardRef: React.RefObject<any>;
  /** e.g. "23–29 Nov" */
  rangeLabel: string;
  banked: number;
  wonBack: number;
  redone: number;
  /** Only when the student turned "Show my bars" on. */
  bars?: WeeklyCardBar[];
};

const MAX_BARS = 6;

/**
 * "Show someone" weekly card. Rendered visibly in Ready's preview sheet and captured with
 * ViewShot; the student shares it themselves via the share sheet. Nothing is posted anywhere.
 * No ready % and no scores unless the student turns them on; no streak, no comparison with others.
 */
export default function WeeklyCard({
  cardRef,
  rangeLabel,
  banked,
  wonBack,
  redone,
  bars = [],
}: Props) {
  const stats = [
    { n: banked, label: banked === 1 ? 'mark banked' : 'marks banked' },
    { n: wonBack, label: 'won back' },
    { n: redone, label: redone === 1 ? 'question redone' : 'questions redone' },
  ].filter((s, i) => i === 0 || s.n > 0);

  return (
    <ViewShot ref={cardRef} options={{ format: 'png', quality: 1 }}>
      <View
        style={{ width: 280, backgroundColor: '#0A0A0C', borderRadius: 20, overflow: 'hidden' }}
      >
        <View style={{ backgroundColor: '#1D9E75', padding: 20 }}>
          <Text
            style={{
              color: 'rgba(255,255,255,0.8)',
              fontSize: 10,
              fontWeight: '600',
              letterSpacing: 0.8,
              textTransform: 'uppercase',
              marginBottom: 8,
            }}
          >
            NailExams · {rangeLabel}
          </Text>
          <Text style={{ color: '#FFF', fontSize: 22, fontWeight: '800' }}>My revision week</Text>
        </View>

        <View style={{ padding: 20, gap: 10 }}>
          {stats.map((s) => (
            <View key={s.label} style={{ flexDirection: 'row', alignItems: 'baseline', gap: 8 }}>
              <Text style={{ color: '#FFF', fontSize: 26, fontWeight: '800' }}>{s.n}</Text>
              <Text style={{ color: '#BBB', fontSize: 14 }}>{s.label}</Text>
            </View>
          ))}
          {bars.slice(0, MAX_BARS).map((b) => (
            <View key={b.key} style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
              <Text style={{ color: '#DDD', fontSize: 12, width: 92 }} numberOfLines={1}>
                {b.label}
              </Text>
              <View style={{ flex: 1, height: 8, borderRadius: 4, backgroundColor: '#2A2A2E' }}>
                <View
                  style={{
                    width: `${Math.max(b.percent, 3)}%`,
                    height: 8,
                    borderRadius: 4,
                    backgroundColor: b.color,
                  }}
                />
              </View>
              <Text style={{ color: '#DDD', fontSize: 12, width: 34, textAlign: 'right' }}>
                {b.percent}%
              </Text>
            </View>
          ))}
        </View>

        <View
          style={{
            flexDirection: 'row',
            justifyContent: 'flex-end',
            paddingHorizontal: 20,
            paddingBottom: 16,
          }}
        >
          <Text style={{ color: '#777', fontSize: 10 }}>nailexams.com</Text>
        </View>
      </View>
    </ViewShot>
  );
}
